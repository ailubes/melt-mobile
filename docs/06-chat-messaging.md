# Component Deep-Dive: Chat & Messaging System

## Overview

The chat interface is the core of the application. It needs to handle real-time messaging, threads, file attachments, reactions, and the elevation system integration.

---

## 1. Message Service (Backend)

```typescript
// src/services/message-service.ts
import { db } from '../db';
import { BroadcastService } from '../realtime/broadcast-service';
import { FileService } from './file-service';
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

export interface SendMessageInput {
  channelId: string;
  content: string;
  parentId?: string; // For thread replies
  attachments?: {
    fileId?: string;
    url?: string;
    type: 'file' | 'link';
  }[];
}

export interface UpdateMessageInput {
  content: string;
}

export class MessageService {
  constructor(
    private broadcastService: BroadcastService,
    private fileService: FileService
  ) {}

  /**
   * Send a new message
   */
  async sendMessage(
    userId: string,
    input: SendMessageInput
  ): Promise<Message> {
    // Verify channel access
    const channel = await db.channels.findById(input.channelId);
    if (!channel) {
      throw new NotFoundError('Channel not found');
    }

    const hasAccess = await db.projectMemberships.exists({
      projectId: channel.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to channel');
    }

    // Validate parent message if replying to thread
    if (input.parentId) {
      const parent = await db.messages.findById(input.parentId);
      if (!parent || parent.channelId !== input.channelId) {
        throw new ValidationError('Invalid parent message');
      }
    }

    // Parse content
    const { html, mentions, links } = await this.parseContent(input.content);

    // Create message
    const message = await db.messages.create({
      channelId: input.channelId,
      userId,
      parentId: input.parentId,
      content: input.content,
      contentHtml: html,
      contentType: 'text',
      metadata: {
        mentions,
        links,
      },
    });

    // Process attachments
    if (input.attachments && input.attachments.length > 0) {
      await this.processAttachments(message.id, input.attachments);
    }

    // Get full message with user data
    const fullMessage = await this.getMessageWithDetails(message.id);

    // Broadcast to channel
    await this.broadcastService.broadcastNewMessage(fullMessage, channel);

    return fullMessage;
  }

  /**
   * Edit a message
   */
  async editMessage(
    userId: string,
    messageId: string,
    input: UpdateMessageInput
  ): Promise<Message> {
    const message = await db.messages.findById(messageId);

    if (!message) {
      throw new NotFoundError('Message not found');
    }

    // Only author can edit
    if (message.userId !== userId) {
      throw new ForbiddenError('Cannot edit this message');
    }

    // Can only edit within 24 hours
    const messageAge = Date.now() - new Date(message.createdAt).getTime();
    if (messageAge > 24 * 60 * 60 * 1000) {
      throw new ValidationError('Cannot edit messages older than 24 hours');
    }

    // Parse new content
    const { html, mentions, links } = await this.parseContent(input.content);

    const updatedMessage = await db.messages.update(messageId, {
      content: input.content,
      contentHtml: html,
      metadata: { mentions, links },
      editedAt: new Date(),
      editCount: (message.editCount || 0) + 1,
    });

    const fullMessage = await this.getMessageWithDetails(messageId);

    await this.broadcastService.broadcastMessageUpdate(fullMessage);

    return fullMessage;
  }

  /**
   * Delete a message
   */
  async deleteMessage(userId: string, messageId: string): Promise<void> {
    const message = await db.messages.findById(messageId);

    if (!message) {
      throw new NotFoundError('Message not found');
    }

    // Check permission (author or channel admin)
    const channel = await db.channels.findById(message.channelId);
    const membership = await db.projectMemberships.findOne({
      projectId: channel.projectId,
      userId,
    });

    const canDelete = message.userId === userId || 
      membership?.role === 'owner' || 
      membership?.role === 'admin';

    if (!canDelete) {
      throw new ForbiddenError('Cannot delete this message');
    }

    // Soft delete
    await db.messages.update(messageId, { deletedAt: new Date() });

    await this.broadcastService.broadcastMessageDelete(messageId, message.channelId);
  }

  /**
   * Add reaction to message
   */
  async addReaction(
    userId: string,
    messageId: string,
    emoji: string
  ): Promise<void> {
    const message = await db.messages.findById(messageId);

    if (!message) {
      throw new NotFoundError('Message not found');
    }

    // Verify access
    const channel = await db.channels.findById(message.channelId);
    const hasAccess = await db.projectMemberships.exists({
      projectId: channel.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to channel');
    }

    // Add reaction (upsert to handle duplicates)
    await db.messageReactions.upsert({
      messageId,
      userId,
      emoji,
    });

    await this.broadcastService.broadcastReaction(
      messageId,
      message.channelId,
      userId,
      emoji,
      'added'
    );
  }

  /**
   * Remove reaction from message
   */
  async removeReaction(
    userId: string,
    messageId: string,
    emoji: string
  ): Promise<void> {
    const message = await db.messages.findById(messageId);

    if (!message) {
      throw new NotFoundError('Message not found');
    }

    await db.messageReactions.delete({
      messageId,
      userId,
      emoji,
    });

    await this.broadcastService.broadcastReaction(
      messageId,
      message.channelId,
      userId,
      emoji,
      'removed'
    );
  }

  /**
   * Get messages for a channel with pagination
   */
  async getChannelMessages(
    userId: string,
    channelId: string,
    options: {
      limit?: number;
      before?: Date;
      after?: Date;
    } = {}
  ): Promise<{ messages: Message[]; hasMore: boolean }> {
    const channel = await db.channels.findById(channelId);

    if (!channel) {
      throw new NotFoundError('Channel not found');
    }

    const hasAccess = await db.projectMemberships.exists({
      projectId: channel.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to channel');
    }

    const limit = options.limit || 50;

    const messages = await db.messages.findByChannel(channelId, {
      limit: limit + 1, // Fetch one extra to check if there's more
      before: options.before,
      after: options.after,
      includeDeleted: false,
    });

    const hasMore = messages.length > limit;
    if (hasMore) {
      messages.pop(); // Remove the extra message
    }

    // Get full details for each message
    const fullMessages = await Promise.all(
      messages.map(m => this.getMessageWithDetails(m.id))
    );

    return { messages: fullMessages, hasMore };
  }

  /**
   * Get thread messages
   */
  async getThreadMessages(
    userId: string,
    parentMessageId: string
  ): Promise<{ parent: Message; replies: Message[] }> {
    const parent = await db.messages.findById(parentMessageId);

    if (!parent) {
      throw new NotFoundError('Message not found');
    }

    const channel = await db.channels.findById(parent.channelId);
    const hasAccess = await db.projectMemberships.exists({
      projectId: channel.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to channel');
    }

    const replies = await db.messages.findByParentId(parentMessageId);

    const [fullParent, fullReplies] = await Promise.all([
      this.getMessageWithDetails(parentMessageId),
      Promise.all(replies.map(r => this.getMessageWithDetails(r.id))),
    ]);

    return { parent: fullParent, replies: fullReplies };
  }

  /**
   * Mark channel as read
   */
  async markChannelRead(
    userId: string,
    channelId: string,
    lastReadMessageId: string
  ): Promise<void> {
    const channel = await db.channels.findById(channelId);

    if (!channel) {
      throw new NotFoundError('Channel not found');
    }

    await db.channelReadStates.upsert({
      channelId,
      userId,
      lastReadMessageId,
      lastReadAt: new Date(),
    });
  }

  // Private helper methods

  private async parseContent(content: string): Promise<{
    html: string;
    mentions: string[];
    links: string[];
  }> {
    // Extract @mentions
    const mentionRegex = /@\[([^\]]+)\]\(([a-f0-9-]+)\)/g;
    const mentions: string[] = [];
    let match;
    while ((match = mentionRegex.exec(content)) !== null) {
      mentions.push(match[2]); // User ID
    }

    // Extract links
    const linkRegex = /https?:\/\/[^\s]+/g;
    const links = content.match(linkRegex) || [];

    // Convert markdown to HTML
    let html = marked(content, {
      breaks: true,
      gfm: true,
    });

    // Sanitize HTML
    html = sanitizeHtml(html, {
      allowedTags: ['p', 'br', 'strong', 'em', 'a', 'code', 'pre', 'ul', 'ol', 'li', 'blockquote', 'mark'],
      allowedAttributes: {
        'a': ['href', 'target', 'rel'],
      },
    });

    // Convert @mentions to styled spans
    html = html.replace(
      /@\[([^\]]+)\]\(([a-f0-9-]+)\)/g,
      '<span class="mention" data-user-id="$2">@$1</span>'
    );

    return { html, mentions, links };
  }

  private async processAttachments(
    messageId: string,
    attachments: SendMessageInput['attachments']
  ): Promise<void> {
    if (!attachments) return;

    for (let i = 0; i < attachments.length; i++) {
      const attachment = attachments[i];

      if (attachment.type === 'file' && attachment.fileId) {
        await db.messageAttachments.create({
          messageId,
          fileId: attachment.fileId,
          attachmentType: 'file',
          position: i,
        });
      } else if (attachment.type === 'link' && attachment.url) {
        // Fetch link preview (could be async job)
        const embedData = await this.fetchLinkPreview(attachment.url);
        
        await db.messageAttachments.create({
          messageId,
          attachmentType: 'link',
          url: attachment.url,
          embedData,
          position: i,
        });
      }
    }
  }

  private async fetchLinkPreview(url: string): Promise<any> {
    // In production, use a service like unfurl or link-preview-js
    // For now, return minimal data
    try {
      const response = await fetch(url, { method: 'HEAD' });
      return {
        url,
        title: url,
        contentType: response.headers.get('content-type'),
      };
    } catch {
      return { url };
    }
  }

  private async getMessageWithDetails(messageId: string): Promise<Message> {
    const message = await db.messages.findById(messageId);
    if (!message) throw new NotFoundError('Message not found');

    const [user, attachments, reactions, threadCount] = await Promise.all([
      db.users.findById(message.userId),
      db.messageAttachments.findByMessageId(messageId),
      db.messageReactions.findByMessageId(messageId),
      message.parentId ? 0 : db.messages.countByParentId(messageId),
    ]);

    return {
      ...message,
      user: user ? {
        id: user.id,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
      } : null,
      attachments,
      reactions: this.aggregateReactions(reactions),
      threadCount,
    };
  }

  private aggregateReactions(reactions: MessageReaction[]): AggregatedReaction[] {
    const map = new Map<string, { emoji: string; count: number; users: string[] }>();

    for (const r of reactions) {
      const existing = map.get(r.emoji);
      if (existing) {
        existing.count++;
        existing.users.push(r.userId);
      } else {
        map.set(r.emoji, { emoji: r.emoji, count: 1, users: [r.userId] });
      }
    }

    return Array.from(map.values());
  }
}
```

---

## 2. Frontend Chat Components

### 2.1 Chat Container

```tsx
// src/components/chat/chat-container.tsx
import { useState, useRef, useEffect, useCallback } from 'react';
import { useMessages } from '../../hooks/use-messages';
import { useTyping } from '../../hooks/use-typing';
import { useSocket } from '../../hooks/use-socket';
import { MessageList } from './message-list';
import { MessageInput } from './message-input';
import { TypingIndicator } from './typing-indicator';
import { ThreadPanel } from './thread-panel';
import { ChannelHeader } from './channel-header';
import { ChannelSearch } from '../search/channel-search';
import { cn } from '../../lib/utils';

interface ChatContainerProps {
  channelId: string;
  projectId: string;
  projectSlug: string;
}

export function ChatContainer({ channelId, projectId, projectSlug }: ChatContainerProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [activeThread, setActiveThread] = useState<string | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);

  const {
    messages,
    isLoading,
    isFetchingMore,
    hasMore,
    fetchMore,
    sendMessage,
    editMessage,
    deleteMessage,
    addReaction,
    removeReaction,
  } = useMessages({ channelId });

  const { typingUsers, handleTyping, handleStopTyping } = useTyping(channelId);
  const { markChannelRead } = useSocket();

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (messagesEndRef.current && !isFetchingMore) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isFetchingMore]);

  // Mark as read when viewing
  useEffect(() => {
    if (messages.length > 0) {
      const lastMessage = messages[0]; // Messages are newest first
      markChannelRead(channelId, lastMessage.id);
    }
  }, [messages, channelId, markChannelRead]);

  // Handle scroll to load more
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const target = e.target as HTMLDivElement;
    // Load more when scrolled near top
    if (target.scrollTop < 100 && hasMore && !isFetchingMore) {
      fetchMore();
    }
  }, [hasMore, isFetchingMore, fetchMore]);

  // Handle sending a message
  const handleSendMessage = async (content: string, attachments?: any[]) => {
    await sendMessage.mutateAsync(content);
    handleStopTyping();
  };

  // Handle opening a thread
  const handleOpenThread = (messageId: string) => {
    setActiveThread(messageId);
  };

  // Handle search result click
  const handleSearchResultClick = (messageId: string) => {
    setHighlightedMessageId(messageId);
    // Scroll to message
    const element = document.getElementById(`message-${messageId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    // Clear highlight after animation
    setTimeout(() => setHighlightedMessageId(null), 2000);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'f') {
        e.preventDefault();
        setShowSearch(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="flex h-full">
      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Channel header */}
        <ChannelHeader 
          channelId={channelId}
          onSearchClick={() => setShowSearch(true)}
        />

        {/* Search bar (conditional) */}
        {showSearch && (
          <ChannelSearch
            channelId={channelId}
            projectId={projectId}
            onResultClick={handleSearchResultClick}
            onClose={() => setShowSearch(false)}
          />
        )}

        {/* Messages area */}
        <div 
          className="flex-1 overflow-y-auto"
          onScroll={handleScroll}
        >
          {/* Load more indicator */}
          {isFetchingMore && (
            <div className="text-center py-4 text-gray-500 text-sm">
              Loading more messages...
            </div>
          )}

          {/* Message list */}
          <MessageList
            messages={messages}
            isLoading={isLoading}
            projectSlug={projectSlug}
            highlightedMessageId={highlightedMessageId}
            onReply={handleOpenThread}
            onEdit={(messageId, content) => editMessage.mutate({ messageId, content })}
            onDelete={(messageId) => deleteMessage.mutate(messageId)}
            onReactionAdd={(messageId, emoji) => addReaction.mutate({ messageId, emoji })}
            onReactionRemove={(messageId, emoji) => removeReaction.mutate({ messageId, emoji })}
          />

          {/* Scroll anchor */}
          <div ref={messagesEndRef} />
        </div>

        {/* Typing indicator */}
        <TypingIndicator users={typingUsers} />

        {/* Message input */}
        <MessageInput
          channelId={channelId}
          projectId={projectId}
          onSend={handleSendMessage}
          onTyping={handleTyping}
          disabled={sendMessage.isPending}
        />
      </div>

      {/* Thread panel (conditional) */}
      {activeThread && (
        <ThreadPanel
          parentMessageId={activeThread}
          projectSlug={projectSlug}
          onClose={() => setActiveThread(null)}
        />
      )}
    </div>
  );
}
```

### 2.2 Message List Component

```tsx
// src/components/chat/message-list.tsx
import { useMemo } from 'react';
import { MessageItem } from './message-item';
import { DateDivider } from './date-divider';
import { useAuthStore } from '../../stores/auth-store';
import { isSameDay, isToday, isYesterday, format } from 'date-fns';

interface MessageListProps {
  messages: MessagePayload[];
  isLoading: boolean;
  projectSlug: string;
  highlightedMessageId?: string | null;
  onReply: (messageId: string) => void;
  onEdit: (messageId: string, content: string) => void;
  onDelete: (messageId: string) => void;
  onReactionAdd: (messageId: string, emoji: string) => void;
  onReactionRemove: (messageId: string, emoji: string) => void;
}

export function MessageList({
  messages,
  isLoading,
  projectSlug,
  highlightedMessageId,
  onReply,
  onEdit,
  onDelete,
  onReactionAdd,
  onReactionRemove,
}: MessageListProps) {
  const currentUserId = useAuthStore(state => state.user?.id);

  // Group messages by date and consecutive author
  const groupedMessages = useMemo(() => {
    const groups: (MessagePayload | { type: 'date-divider'; date: Date })[] = [];
    let lastDate: Date | null = null;
    let lastUserId: string | null = null;
    let lastTime: number = 0;

    // Messages are newest first, so we reverse for display
    const sortedMessages = [...messages].reverse();

    for (const message of sortedMessages) {
      const messageDate = new Date(message.createdAt);
      
      // Add date divider if new day
      if (!lastDate || !isSameDay(messageDate, lastDate)) {
        groups.push({ type: 'date-divider', date: messageDate });
        lastUserId = null; // Reset grouping on new day
      }

      // Determine if we should show avatar (new author or >5 min gap)
      const timeDiff = messageDate.getTime() - lastTime;
      const showAvatar = message.user.id !== lastUserId || timeDiff > 5 * 60 * 1000;

      groups.push({
        ...message,
        _showAvatar: showAvatar,
      } as any);

      lastDate = messageDate;
      lastUserId = message.user.id;
      lastTime = messageDate.getTime();
    }

    return groups;
  }, [messages]);

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-gray-500">Loading messages...</div>
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-gray-500">
          <p className="text-lg mb-2">No messages yet</p>
          <p className="text-sm">Be the first to say something!</p>
        </div>
      </div>
    );
  }

  return (
    <div className="py-4">
      {groupedMessages.map((item, index) => {
        if ('type' in item && item.type === 'date-divider') {
          return <DateDivider key={`date-${index}`} date={item.date} />;
        }

        const message = item as MessagePayload & { _showAvatar?: boolean };
        const isOwn = message.user.id === currentUserId;
        const isHighlighted = message.id === highlightedMessageId;

        return (
          <MessageItem
            key={message.id}
            id={`message-${message.id}`}
            message={message}
            isOwn={isOwn}
            showAvatar={message._showAvatar ?? true}
            projectSlug={projectSlug}
            isHighlighted={isHighlighted}
            onReply={() => onReply(message.id)}
            onEdit={(content) => onEdit(message.id, content)}
            onDelete={() => onDelete(message.id)}
            onReactionAdd={(emoji) => onReactionAdd(message.id, emoji)}
            onReactionRemove={(emoji) => onReactionRemove(message.id, emoji)}
          />
        );
      })}
    </div>
  );
}

// Date divider component
function DateDivider({ date }: { date: Date }) {
  let label: string;

  if (isToday(date)) {
    label = 'Today';
  } else if (isYesterday(date)) {
    label = 'Yesterday';
  } else {
    label = format(date, 'EEEE, MMMM d');
  }

  return (
    <div className="flex items-center gap-4 my-4 px-4">
      <div className="flex-1 border-t border-gray-200 dark:border-gray-700" />
      <span className="text-xs text-gray-500 font-medium">{label}</span>
      <div className="flex-1 border-t border-gray-200 dark:border-gray-700" />
    </div>
  );
}
```

### 2.3 Message Input Component

```tsx
// src/components/chat/message-input.tsx
import { useState, useRef, useCallback, useEffect } from 'react';
import { 
  Send, 
  Paperclip, 
  Smile, 
  AtSign,
  X,
  Image as ImageIcon,
  File,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../ui/popover';
import { EmojiPicker } from './emoji-picker';
import { MentionSuggestions } from './mention-suggestions';
import { FileUploadPreview } from './file-upload-preview';
import { useFileUpload } from '../../hooks/use-file-upload';
import { cn } from '../../lib/utils';

interface MessageInputProps {
  channelId: string;
  projectId: string;
  onSend: (content: string, attachments?: any[]) => Promise<void>;
  onTyping: () => void;
  disabled?: boolean;
  placeholder?: string;
  replyingTo?: MessagePayload | null;
  onCancelReply?: () => void;
}

export function MessageInput({
  channelId,
  projectId,
  onSend,
  onTyping,
  disabled,
  placeholder = 'Type a message...',
  replyingTo,
  onCancelReply,
}: MessageInputProps) {
  const [content, setContent] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showMentions, setShowMentions] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionPosition, setMentionPosition] = useState({ start: 0, end: 0 });
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { uploads, uploadFile, cancelUpload } = useFileUpload({
    projectId,
    onComplete: (file) => {
      // File uploaded, will be attached on send
    },
  });

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [content]);

  // Handle content change
  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newContent = e.target.value;
    setContent(newContent);
    onTyping();

    // Check for @mention trigger
    const cursorPos = e.target.selectionStart;
    const textBeforeCursor = newContent.slice(0, cursorPos);
    const mentionMatch = textBeforeCursor.match(/@(\w*)$/);

    if (mentionMatch) {
      setShowMentions(true);
      setMentionQuery(mentionMatch[1]);
      setMentionPosition({
        start: cursorPos - mentionMatch[0].length,
        end: cursorPos,
      });
    } else {
      setShowMentions(false);
    }
  };

  // Handle key down
  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Send on Enter (without Shift)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }

    // Handle mention navigation
    if (showMentions) {
      if (e.key === 'Escape') {
        setShowMentions(false);
      }
      // Arrow keys and Enter are handled by MentionSuggestions
    }
  };

  // Handle send
  const handleSend = async () => {
    const trimmedContent = content.trim();
    
    if (!trimmedContent && uploads.length === 0) {
      return;
    }

    // Collect uploaded file IDs
    const attachments = uploads
      .filter(u => u.status === 'complete')
      .map(u => ({ fileId: u.fileId, type: 'file' as const }));

    try {
      await onSend(trimmedContent, attachments);
      setContent('');
      // Clear uploads after successful send
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  // Handle emoji select
  const handleEmojiSelect = (emoji: string) => {
    const cursorPos = textareaRef.current?.selectionStart || content.length;
    const newContent = content.slice(0, cursorPos) + emoji + content.slice(cursorPos);
    setContent(newContent);
    setShowEmojiPicker(false);
    
    // Restore focus
    setTimeout(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(cursorPos + emoji.length, cursorPos + emoji.length);
    }, 0);
  };

  // Handle mention select
  const handleMentionSelect = (user: { id: string; displayName: string }) => {
    const beforeMention = content.slice(0, mentionPosition.start);
    const afterMention = content.slice(mentionPosition.end);
    const mentionText = `@[${user.displayName}](${user.id}) `;
    
    const newContent = beforeMention + mentionText + afterMention;
    setContent(newContent);
    setShowMentions(false);

    // Restore focus
    setTimeout(() => {
      textareaRef.current?.focus();
      const newCursorPos = mentionPosition.start + mentionText.length;
      textareaRef.current?.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);
  };

  // Handle file select
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    for (const file of Array.from(files)) {
      await uploadFile(file);
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Handle paste (for images)
  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) {
          await uploadFile(file);
        }
      }
    }
  };

  return (
    <div className="border-t bg-white dark:bg-gray-950 p-4">
      {/* Reply preview */}
      {replyingTo && (
        <div className="flex items-center gap-2 mb-2 p-2 bg-gray-50 dark:bg-gray-900 rounded text-sm">
          <div className="flex-1 truncate">
            <span className="text-gray-500">Replying to </span>
            <span className="font-medium">{replyingTo.user.displayName}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={onCancelReply} className="h-6 w-6 p-0">
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* File upload previews */}
      {uploads.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {uploads.map((upload) => (
            <FileUploadPreview
              key={upload.fileId}
              upload={upload}
              onCancel={() => cancelUpload(upload.fileId)}
            />
          ))}
        </div>
      )}

      {/* Input area */}
      <div className="flex items-end gap-2">
        {/* Attachment button */}
        <div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFileSelect}
            className="hidden"
            accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt"
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="h-9 w-9 p-0"
          >
            <Paperclip className="w-5 h-5" />
          </Button>
        </div>

        {/* Text input */}
        <div className="flex-1 relative">
          <Textarea
            ref={textareaRef}
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={placeholder}
            disabled={disabled}
            className="min-h-[40px] max-h-[200px] resize-none pr-20"
            rows={1}
          />

          {/* Inline buttons */}
          <div className="absolute right-2 bottom-2 flex items-center gap-1">
            {/* Emoji picker */}
            <Popover open={showEmojiPicker} onOpenChange={setShowEmojiPicker}>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                  <Smile className="w-4 h-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-0" align="end">
                <EmojiPicker onSelect={handleEmojiSelect} />
              </PopoverContent>
            </Popover>

            {/* Mention button */}
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={() => {
                const cursorPos = textareaRef.current?.selectionStart || content.length;
                setContent(content.slice(0, cursorPos) + '@' + content.slice(cursorPos));
                setTimeout(() => {
                  textareaRef.current?.focus();
                  textareaRef.current?.setSelectionRange(cursorPos + 1, cursorPos + 1);
                }, 0);
              }}
            >
              <AtSign className="w-4 h-4" />
            </Button>
          </div>

          {/* Mention suggestions dropdown */}
          {showMentions && (
            <MentionSuggestions
              query={mentionQuery}
              projectId={projectId}
              onSelect={handleMentionSelect}
              onClose={() => setShowMentions(false)}
            />
          )}
        </div>

        {/* Send button */}
        <Button
          onClick={handleSend}
          disabled={disabled || (!content.trim() && uploads.length === 0)}
          className="h-9"
        >
          <Send className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
```

### 2.4 Reactions Component

```tsx
// src/components/chat/message-reactions.tsx
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '../ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../ui/popover';
import { EmojiPicker } from './emoji-picker';
import { useAuthStore } from '../../stores/auth-store';
import { cn } from '../../lib/utils';

interface MessageReactionsProps {
  reactions: {
    emoji: string;
    count: number;
    users: string[];
  }[];
  messageId: string;
  onAdd: (emoji: string) => void;
  onRemove: (emoji: string) => void;
}

export function MessageReactions({
  reactions,
  messageId,
  onAdd,
  onRemove,
}: MessageReactionsProps) {
  const [showPicker, setShowPicker] = useState(false);
  const currentUserId = useAuthStore(state => state.user?.id);

  const handleReactionClick = (reaction: typeof reactions[0]) => {
    const hasReacted = reaction.users.includes(currentUserId || '');
    if (hasReacted) {
      onRemove(reaction.emoji);
    } else {
      onAdd(reaction.emoji);
    }
  };

  const handleAddNew = (emoji: string) => {
    onAdd(emoji);
    setShowPicker(false);
  };

  if (reactions.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-1 mt-1">
      {reactions.map((reaction) => {
        const hasReacted = reaction.users.includes(currentUserId || '');
        
        return (
          <button
            key={reaction.emoji}
            onClick={() => handleReactionClick(reaction)}
            className={cn(
              'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-sm',
              'border transition-colors',
              hasReacted
                ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950 dark:border-blue-800'
                : 'bg-gray-50 border-gray-200 hover:bg-gray-100 dark:bg-gray-900 dark:border-gray-700'
            )}
          >
            <span>{reaction.emoji}</span>
            <span className="text-xs font-medium">{reaction.count}</span>
          </button>
        );
      })}

      {/* Add reaction button */}
      <Popover open={showPicker} onOpenChange={setShowPicker}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <Plus className="w-3 h-3" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="start">
          <EmojiPicker onSelect={handleAddNew} />
        </PopoverContent>
      </Popover>
    </div>
  );
}
```

### 2.5 Thread Panel

```tsx
// src/components/chat/thread-panel.tsx
import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { X, MessageSquare } from 'lucide-react';
import { Button } from '../ui/button';
import { MessageItem } from './message-item';
import { MessageInput } from './message-input';
import { TypingIndicator } from './typing-indicator';
import { useTyping } from '../../hooks/use-typing';
import { api } from '../../lib/api-client';

interface ThreadPanelProps {
  parentMessageId: string;
  projectSlug: string;
  onClose: () => void;
}

export function ThreadPanel({ parentMessageId, projectSlug, onClose }: ThreadPanelProps) {
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch thread
  const { data: thread, isLoading } = useQuery({
    queryKey: ['thread', parentMessageId],
    queryFn: () => api.messages.getThread(parentMessageId),
  });

  const { typingUsers, handleTyping, handleStopTyping } = useTyping(parentMessageId);

  // Send reply mutation
  const sendReplyMutation = useMutation({
    mutationFn: (content: string) => api.messages.send({
      channelId: thread?.parent.channelId!,
      content,
      parentId: parentMessageId,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['thread', parentMessageId] });
      queryClient.invalidateQueries({ queryKey: ['messages'] });
    },
  });

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread?.replies.length]);

  const handleSend = async (content: string) => {
    await sendReplyMutation.mutateAsync(content);
    handleStopTyping();
  };

  return (
    <div className="w-96 border-l flex flex-col bg-white dark:bg-gray-950">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5" />
          <h3 className="font-semibold">Thread</h3>
          {thread && (
            <span className="text-sm text-gray-500">
              {thread.replies.length} {thread.replies.length === 1 ? 'reply' : 'replies'}
            </span>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      {/* Thread content */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="p-4 text-center text-gray-500">Loading...</div>
        ) : thread ? (
          <>
            {/* Parent message */}
            <div className="border-b">
              <MessageItem
                message={thread.parent}
                isOwn={false}
                showAvatar={true}
                projectSlug={projectSlug}
                isThreadParent
              />
            </div>

            {/* Replies */}
            <div className="p-2">
              {thread.replies.length === 0 ? (
                <div className="text-center py-8 text-gray-500 text-sm">
                  No replies yet. Start the conversation!
                </div>
              ) : (
                thread.replies.map((reply, index) => (
                  <MessageItem
                    key={reply.id}
                    message={reply}
                    isOwn={false}
                    showAvatar={index === 0 || reply.user.id !== thread.replies[index - 1]?.user.id}
                    projectSlug={projectSlug}
                    compact
                  />
                ))
              )}
              <div ref={messagesEndRef} />
            </div>
          </>
        ) : null}
      </div>

      {/* Typing indicator */}
      <TypingIndicator users={typingUsers} />

      {/* Input */}
      <MessageInput
        channelId={thread?.parent.channelId || ''}
        projectId={thread?.parent.projectId || ''}
        onSend={handleSend}
        onTyping={handleTyping}
        disabled={sendReplyMutation.isPending}
        placeholder="Reply in thread..."
      />
    </div>
  );
}
```

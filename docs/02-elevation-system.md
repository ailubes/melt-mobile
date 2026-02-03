# Component Deep-Dive: Message Elevation System

## Overview

The elevation system transforms casual chat messages into structured project artifacts (tasks, notes, decisions). This is the core differentiator of the platform.

---

## 1. Backend Implementation

### 1.1 Elevation Service

```typescript
// src/services/elevation-service.ts
import { db } from '../db';
import { BroadcastService } from '../realtime/broadcast-service';
import { ActivityLogger } from './activity-logger';

export type ElevationType = 'task' | 'note' | 'decision';

export interface ElevateToTaskInput {
  messageId: string;
  title: string;
  description?: string;
  assigneeId?: string;
  dueDate?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  labels?: string[];
}

export interface ElevateToNoteInput {
  messageId: string;
  title: string;
  content?: string;
  folderPath?: string;
  tags?: string[];
}

export interface ElevateToDecisionInput {
  messageId: string;
  title: string;
  description?: string;
  context?: string;
  category?: string;
  decidedById?: string;
  relatedMessageIds?: string[];
}

export class ElevationService {
  constructor(
    private broadcastService: BroadcastService,
    private activityLogger: ActivityLogger
  ) {}

  /**
   * Elevate a message to a task
   */
  async elevateToTask(
    userId: string,
    input: ElevateToTaskInput
  ): Promise<{ message: Message; task: Task }> {
    // Get the source message with validation
    const message = await this.getAndValidateMessage(input.messageId, userId);
    
    // Check if already elevated
    if (message.elevatedTo) {
      throw new ConflictError('Message has already been elevated', {
        elevatedTo: message.elevatedTo,
      });
    }

    // Get channel and project context
    const channel = await db.channels.findById(message.channelId);
    const project = await db.projects.findById(channel.projectId);

    // Start transaction
    return db.transaction(async (tx) => {
      // Create the task
      const task = await tx.tasks.create({
        projectId: project.id,
        channelId: channel.id,
        title: input.title,
        description: input.description || message.content,
        status: 'todo',
        priority: input.priority || 'medium',
        assigneeId: input.assigneeId,
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        sourceMessageId: message.id,
        labels: input.labels || [],
        createdBy: userId,
      });

      // Update message with elevation reference
      const updatedMessage = await tx.messages.update(message.id, {
        elevatedTo: {
          type: 'task',
          id: task.id,
          title: task.title,
        },
      });

      // Log activity
      await this.activityLogger.log({
        projectId: project.id,
        userId,
        action: 'elevated_to_task',
        entityType: 'task',
        entityId: task.id,
        data: {
          taskTitle: task.title,
          sourceMessageId: message.id,
          channelName: channel.name,
        },
      });

      return { message: updatedMessage, task };
    }).then(async (result) => {
      // Broadcast updates (outside transaction)
      await this.broadcastService.broadcastMessageUpdate(result.message);
      await this.broadcastService.broadcastTaskCreated(result.task);
      
      // Notify assignee if different from creator
      if (result.task.assigneeId && result.task.assigneeId !== userId) {
        await this.notifyTaskAssignment(result.task, userId);
      }

      return result;
    });
  }

  /**
   * Elevate a message to a note
   */
  async elevateToNote(
    userId: string,
    input: ElevateToNoteInput
  ): Promise<{ message: Message; note: Note }> {
    const message = await this.getAndValidateMessage(input.messageId, userId);
    
    if (message.elevatedTo) {
      throw new ConflictError('Message has already been elevated');
    }

    const channel = await db.channels.findById(message.channelId);
    const project = await db.projects.findById(channel.projectId);

    return db.transaction(async (tx) => {
      // Build note content from message
      const noteContent = input.content || this.formatMessageAsNote(message);

      const note = await tx.notes.create({
        projectId: project.id,
        title: input.title,
        content: noteContent,
        contentHtml: this.markdownToHtml(noteContent),
        contentType: 'markdown',
        folderPath: input.folderPath || '/',
        tags: input.tags || [],
        sourceMessageId: message.id,
        createdBy: userId,
      });

      const updatedMessage = await tx.messages.update(message.id, {
        elevatedTo: {
          type: 'note',
          id: note.id,
          title: note.title,
        },
      });

      await this.activityLogger.log({
        projectId: project.id,
        userId,
        action: 'elevated_to_note',
        entityType: 'note',
        entityId: note.id,
        data: {
          noteTitle: note.title,
          sourceMessageId: message.id,
        },
      });

      return { message: updatedMessage, note };
    }).then(async (result) => {
      await this.broadcastService.broadcastMessageUpdate(result.message);
      await this.broadcastService.broadcastNoteCreated(result.note);
      return result;
    });
  }

  /**
   * Elevate a message to a decision
   */
  async elevateToDecision(
    userId: string,
    input: ElevateToDecisionInput
  ): Promise<{ message: Message; decision: Decision }> {
    const message = await this.getAndValidateMessage(input.messageId, userId);
    
    if (message.elevatedTo) {
      throw new ConflictError('Message has already been elevated');
    }

    const channel = await db.channels.findById(message.channelId);
    const project = await db.projects.findById(channel.projectId);

    // Optionally include related messages (thread context)
    let relatedMessageIds = input.relatedMessageIds || [];
    
    // If message is part of a thread, suggest including siblings
    if (message.parentId && relatedMessageIds.length === 0) {
      const threadMessages = await db.messages.findByParentId(message.parentId);
      relatedMessageIds = threadMessages
        .filter(m => m.id !== message.id)
        .slice(-5) // Last 5 messages for context
        .map(m => m.id);
    }

    return db.transaction(async (tx) => {
      const decision = await tx.decisions.create({
        projectId: project.id,
        channelId: channel.id,
        title: input.title,
        description: input.description || message.content,
        context: input.context || '',
        category: input.category || 'other',
        decidedBy: input.decidedById || userId,
        decidedAt: new Date(),
        sourceMessageId: message.id,
        relatedMessageIds,
        status: 'active',
        createdBy: userId,
      });

      const updatedMessage = await tx.messages.update(message.id, {
        elevatedTo: {
          type: 'decision',
          id: decision.id,
          title: decision.title,
        },
      });

      await this.activityLogger.log({
        projectId: project.id,
        userId,
        action: 'elevated_to_decision',
        entityType: 'decision',
        entityId: decision.id,
        data: {
          decisionTitle: decision.title,
          category: decision.category,
          sourceMessageId: message.id,
        },
      });

      return { message: updatedMessage, decision };
    }).then(async (result) => {
      await this.broadcastService.broadcastMessageUpdate(result.message);
      await this.broadcastService.broadcastDecisionCreated(result.decision);
      return result;
    });
  }

  /**
   * Get suggestions for elevation based on message content
   */
  async getSuggestions(messageId: string): Promise<ElevationSuggestions> {
    const message = await db.messages.findById(messageId);
    if (!message) {
      throw new NotFoundError('Message not found');
    }

    const content = message.content.toLowerCase();
    const suggestions: ElevationSuggestions = {
      recommendedType: null,
      task: null,
      note: null,
      decision: null,
    };

    // Task indicators
    const taskIndicators = [
      'need to', 'should', 'must', 'will do', 'let\'s do',
      'action item', 'todo', 'to-do', 'task:', 'assign',
      'by friday', 'by monday', 'deadline', 'due date',
    ];
    
    // Decision indicators  
    const decisionIndicators = [
      'let\'s go with', 'decided', 'we\'ll use', 'final answer',
      'approved', 'confirmed', 'agreed', 'settled on',
      'the plan is', 'we chose', 'selected',
    ];

    // Note indicators
    const noteIndicators = [
      'remember', 'note:', 'important:', 'fyi', 'for reference',
      'specification', 'requirements', 'details:',
    ];

    // Check for task patterns
    if (taskIndicators.some(i => content.includes(i))) {
      suggestions.recommendedType = 'task';
      suggestions.task = await this.suggestTaskDetails(message);
    }

    // Check for decision patterns
    if (decisionIndicators.some(i => content.includes(i))) {
      suggestions.recommendedType = 'decision';
      suggestions.decision = await this.suggestDecisionDetails(message);
    }

    // Check for note patterns
    if (noteIndicators.some(i => content.includes(i))) {
      suggestions.recommendedType = suggestions.recommendedType || 'note';
      suggestions.note = await this.suggestNoteDetails(message);
    }

    // If no specific pattern, default based on length
    if (!suggestions.recommendedType) {
      if (message.content.length > 500) {
        suggestions.recommendedType = 'note';
        suggestions.note = await this.suggestNoteDetails(message);
      }
    }

    return suggestions;
  }

  // Private helper methods

  private async getAndValidateMessage(messageId: string, userId: string): Promise<Message> {
    const message = await db.messages.findById(messageId);
    
    if (!message) {
      throw new NotFoundError('Message not found');
    }

    // Verify user has access to the channel
    const channel = await db.channels.findById(message.channelId);
    const hasAccess = await db.projectMemberships.exists({
      projectId: channel.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to this message');
    }

    return message;
  }

  private async suggestTaskDetails(message: Message): Promise<TaskSuggestion> {
    const content = message.content;
    
    // Extract potential title (first sentence or first 100 chars)
    let title = content.split(/[.!?\n]/)[0].trim();
    if (title.length > 100) {
      title = title.substring(0, 97) + '...';
    }

    // Look for @mentions to suggest assignee
    const mentionMatch = content.match(/@\[([a-f0-9-]+)\]/);
    const suggestedAssigneeId = mentionMatch ? mentionMatch[1] : null;

    // Look for date patterns
    const dateMatch = this.extractDate(content);

    return {
      title,
      description: content,
      assigneeId: suggestedAssigneeId,
      dueDate: dateMatch,
      priority: this.detectPriority(content),
    };
  }

  private async suggestDecisionDetails(message: Message): Promise<DecisionSuggestion> {
    const content = message.content;
    
    // Extract the decision statement
    let title = content;
    
    // Look for decision patterns and extract
    const patterns = [
      /let's go with (.+?)(?:\.|$)/i,
      /decided (?:to |on )?(.+?)(?:\.|$)/i,
      /we'll use (.+?)(?:\.|$)/i,
      /agreed (?:to |on )?(.+?)(?:\.|$)/i,
    ];

    for (const pattern of patterns) {
      const match = content.match(pattern);
      if (match) {
        title = match[1].trim();
        break;
      }
    }

    if (title.length > 200) {
      title = title.substring(0, 197) + '...';
    }

    // Detect category based on keywords
    const category = this.detectDecisionCategory(content);

    return {
      title,
      description: content,
      category,
      context: '',
    };
  }

  private async suggestNoteDetails(message: Message): Promise<NoteSuggestion> {
    const content = message.content;
    
    // Extract title from first line or heading
    let title = content.split('\n')[0].replace(/^#+\s*/, '').trim();
    if (title.length > 100) {
      title = title.substring(0, 97) + '...';
    }

    // Detect tags from content
    const tags = this.extractTags(content);

    return {
      title,
      content,
      tags,
    };
  }

  private extractDate(content: string): string | null {
    const today = new Date();
    
    // Relative dates
    if (/\btomorrow\b/i.test(content)) {
      const date = new Date(today);
      date.setDate(date.getDate() + 1);
      return date.toISOString().split('T')[0];
    }
    
    if (/\bnext week\b/i.test(content)) {
      const date = new Date(today);
      date.setDate(date.getDate() + 7);
      return date.toISOString().split('T')[0];
    }

    // Day names
    const dayMatch = content.match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
    if (dayMatch) {
      const dayName = dayMatch[1].toLowerCase();
      const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const targetDay = days.indexOf(dayName);
      const currentDay = today.getDay();
      let daysUntil = targetDay - currentDay;
      if (daysUntil <= 0) daysUntil += 7;
      
      const date = new Date(today);
      date.setDate(date.getDate() + daysUntil);
      return date.toISOString().split('T')[0];
    }

    // Explicit dates (Jan 15, January 15, 1/15, etc.)
    const datePatterns = [
      /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/,
      /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?\b/i,
    ];

    for (const pattern of datePatterns) {
      const match = content.match(pattern);
      if (match) {
        // Parse and return date
        // Implementation depends on pattern
      }
    }

    return null;
  }

  private detectPriority(content: string): 'low' | 'medium' | 'high' | 'urgent' {
    const lower = content.toLowerCase();
    
    if (/\b(urgent|asap|immediately|critical|emergency)\b/.test(lower)) {
      return 'urgent';
    }
    if (/\b(important|high priority|priority|crucial)\b/.test(lower)) {
      return 'high';
    }
    if (/\b(when you can|low priority|eventually|someday)\b/.test(lower)) {
      return 'low';
    }
    
    return 'medium';
  }

  private detectDecisionCategory(content: string): string {
    const lower = content.toLowerCase();
    
    if (/\b(design|color|layout|ui|ux|visual|font|logo)\b/.test(lower)) {
      return 'design';
    }
    if (/\b(price|cost|budget|money|revenue|margin)\b/.test(lower)) {
      return 'pricing';
    }
    if (/\b(code|api|database|server|technical|architecture)\b/.test(lower)) {
      return 'technical';
    }
    if (/\b(deadline|timeline|schedule|milestone|launch)\b/.test(lower)) {
      return 'timeline';
    }
    if (/\b(scope|feature|requirement|specification)\b/.test(lower)) {
      return 'scope';
    }
    
    return 'other';
  }

  private extractTags(content: string): string[] {
    const tags: Set<string> = new Set();
    
    // Look for hashtags
    const hashtagMatches = content.match(/#(\w+)/g);
    if (hashtagMatches) {
      hashtagMatches.forEach(tag => tags.add(tag.substring(1).toLowerCase()));
    }

    // Look for common topic keywords
    const topicPatterns = [
      { pattern: /\b(design|visual|ui|ux)\b/i, tag: 'design' },
      { pattern: /\b(technical|code|development)\b/i, tag: 'technical' },
      { pattern: /\b(marketing|promotion|advertising)\b/i, tag: 'marketing' },
      { pattern: /\b(finance|budget|cost)\b/i, tag: 'finance' },
    ];

    for (const { pattern, tag } of topicPatterns) {
      if (pattern.test(content)) {
        tags.add(tag);
      }
    }

    return Array.from(tags).slice(0, 5); // Max 5 tags
  }

  private formatMessageAsNote(message: Message): string {
    const timestamp = new Date(message.createdAt).toLocaleDateString();
    return `> From conversation on ${timestamp}\n\n${message.content}`;
  }

  private markdownToHtml(markdown: string): string {
    // Use a markdown parser like marked or remark
    // For now, basic conversion
    return `<p>${markdown.replace(/\n/g, '</p><p>')}</p>`;
  }

  private async notifyTaskAssignment(task: Task, assignedBy: string): Promise<void> {
    // Queue notification for assignee
    await notificationQueue.add('task_assigned', {
      taskId: task.id,
      assigneeId: task.assigneeId,
      assignedBy,
    });
  }
}

// Type definitions
interface ElevationSuggestions {
  recommendedType: ElevationType | null;
  task: TaskSuggestion | null;
  note: NoteSuggestion | null;
  decision: DecisionSuggestion | null;
}

interface TaskSuggestion {
  title: string;
  description: string;
  assigneeId: string | null;
  dueDate: string | null;
  priority: 'low' | 'medium' | 'high' | 'urgent';
}

interface NoteSuggestion {
  title: string;
  content: string;
  tags: string[];
}

interface DecisionSuggestion {
  title: string;
  description: string;
  category: string;
  context: string;
}
```

### 1.2 Elevation API Routes

```typescript
// src/routes/elevation.routes.ts
import { Router } from 'express';
import { z } from 'zod';
import { ElevationService } from '../services/elevation-service';
import { validateBody } from '../middleware/validation';
import { requireAuth } from '../middleware/auth';

const router = Router();

// Validation schemas
const elevateToTaskSchema = z.object({
  title: z.string().min(1).max(500),
  description: z.string().optional(),
  assigneeId: z.string().uuid().optional(),
  dueDate: z.string().datetime().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  labels: z.array(z.string()).optional(),
});

const elevateToNoteSchema = z.object({
  title: z.string().min(1).max(500),
  content: z.string().optional(),
  folderPath: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

const elevateToDecisionSchema = z.object({
  title: z.string().min(1).max(500),
  description: z.string().optional(),
  context: z.string().optional(),
  category: z.string().optional(),
  decidedById: z.string().uuid().optional(),
  relatedMessageIds: z.array(z.string().uuid()).optional(),
});

// Get elevation suggestions for a message
router.get(
  '/messages/:messageId/elevation-suggestions',
  requireAuth,
  async (req, res, next) => {
    try {
      const { messageId } = req.params;
      const suggestions = await elevationService.getSuggestions(messageId);
      res.json({ data: suggestions });
    } catch (error) {
      next(error);
    }
  }
);

// Elevate message to task
router.post(
  '/messages/:messageId/elevate/task',
  requireAuth,
  validateBody(elevateToTaskSchema),
  async (req, res, next) => {
    try {
      const { messageId } = req.params;
      const userId = req.user.id;
      
      const result = await elevationService.elevateToTask(userId, {
        messageId,
        ...req.body,
      });

      res.status(201).json({
        data: {
          message: result.message,
          task: result.task,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Elevate message to note
router.post(
  '/messages/:messageId/elevate/note',
  requireAuth,
  validateBody(elevateToNoteSchema),
  async (req, res, next) => {
    try {
      const { messageId } = req.params;
      const userId = req.user.id;
      
      const result = await elevationService.elevateToNote(userId, {
        messageId,
        ...req.body,
      });

      res.status(201).json({
        data: {
          message: result.message,
          note: result.note,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Elevate message to decision
router.post(
  '/messages/:messageId/elevate/decision',
  requireAuth,
  validateBody(elevateToDecisionSchema),
  async (req, res, next) => {
    try {
      const { messageId } = req.params;
      const userId = req.user.id;
      
      const result = await elevationService.elevateToDecision(userId, {
        messageId,
        ...req.body,
      });

      res.status(201).json({
        data: {
          message: result.message,
          decision: result.decision,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
```

---

## 2. Frontend Implementation

### 2.1 Elevation Menu Component

```tsx
// src/components/elevation/elevate-menu.tsx
import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { 
  CheckSquare, 
  FileText, 
  Zap, 
  MoreHorizontal,
  Copy,
  Bookmark,
  Link,
  Trash2,
} from 'lucide-react';
import { CreateTaskModal } from './create-task-modal';
import { CreateNoteModal } from './create-note-modal';
import { CreateDecisionModal } from './create-decision-modal';

interface ElevateMenuProps {
  message: MessagePayload;
  onDelete?: () => void;
  onBookmark?: () => void;
}

export function ElevateMenu({ message, onDelete, onBookmark }: ElevateMenuProps) {
  const [activeModal, setActiveModal] = useState<'task' | 'note' | 'decision' | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const handleCopyText = () => {
    navigator.clipboard.writeText(message.content);
    // Show toast
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/messages/${message.id}`;
    navigator.clipboard.writeText(url);
    // Show toast
  };

  // Don't show elevation options if already elevated
  const isElevated = !!message.elevatedTo;

  return (
    <>
      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <button
            className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 
                       opacity-0 group-hover:opacity-100 transition-opacity"
            aria-label="Message actions"
          >
            <MoreHorizontal className="w-4 h-4 text-gray-500" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onClick={handleCopyText}>
            <Copy className="w-4 h-4 mr-2" />
            Copy text
          </DropdownMenuItem>

          <DropdownMenuItem onClick={onBookmark}>
            <Bookmark className="w-4 h-4 mr-2" />
            Bookmark
          </DropdownMenuItem>

          {!isElevated && (
            <>
              <DropdownMenuSeparator />
              
              <DropdownMenuItem onClick={() => setActiveModal('task')}>
                <CheckSquare className="w-4 h-4 mr-2 text-blue-500" />
                Create Task
              </DropdownMenuItem>

              <DropdownMenuItem onClick={() => setActiveModal('note')}>
                <FileText className="w-4 h-4 mr-2 text-green-500" />
                Save as Note
              </DropdownMenuItem>

              <DropdownMenuItem onClick={() => setActiveModal('decision')}>
                <Zap className="w-4 h-4 mr-2 text-amber-500" />
                Mark as Decision
              </DropdownMenuItem>
            </>
          )}

          <DropdownMenuSeparator />

          <DropdownMenuItem onClick={handleCopyLink}>
            <Link className="w-4 h-4 mr-2" />
            Copy link
          </DropdownMenuItem>

          {onDelete && (
            <DropdownMenuItem 
              onClick={onDelete}
              className="text-red-600 focus:text-red-600"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Modals */}
      <CreateTaskModal
        open={activeModal === 'task'}
        onClose={() => setActiveModal(null)}
        message={message}
      />

      <CreateNoteModal
        open={activeModal === 'note'}
        onClose={() => setActiveModal(null)}
        message={message}
      />

      <CreateDecisionModal
        open={activeModal === 'decision'}
        onClose={() => setActiveModal(null)}
        message={message}
      />
    </>
  );
}
```

### 2.2 Create Task Modal

```tsx
// src/components/elevation/create-task-modal.tsx
import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { Calendar } from '../ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { CalendarIcon, Loader2, MessageSquare } from 'lucide-react';
import { format } from 'date-fns';
import { api } from '../../lib/api-client';
import { useProjectContext } from '../../hooks/use-project-context';
import { cn } from '../../lib/utils';

interface CreateTaskModalProps {
  open: boolean;
  onClose: () => void;
  message: MessagePayload;
}

export function CreateTaskModal({ open, onClose, message }: CreateTaskModalProps) {
  const queryClient = useQueryClient();
  const { projectId, projectMembers } = useProjectContext();
  
  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');

  // Fetch suggestions when modal opens
  const suggestionsQuery = useQuery({
    queryKey: ['elevation-suggestions', message.id],
    queryFn: () => api.elevation.getSuggestions(message.id),
    enabled: open,
  });

  // Apply suggestions when loaded
  useEffect(() => {
    if (suggestionsQuery.data?.task) {
      const suggestion = suggestionsQuery.data.task;
      setTitle(suggestion.title);
      setDescription(suggestion.description);
      setAssigneeId(suggestion.assigneeId);
      setPriority(suggestion.priority);
      if (suggestion.dueDate) {
        setDueDate(new Date(suggestion.dueDate));
      }
    }
  }, [suggestionsQuery.data]);

  // Create task mutation
  const createTaskMutation = useMutation({
    mutationFn: () => api.elevation.elevateToTask(message.id, {
      title,
      description,
      assigneeId: assigneeId || undefined,
      dueDate: dueDate?.toISOString(),
      priority,
    }),
    onSuccess: (data) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      
      // Show success toast
      toast.success(`Task "${data.task.title}" created`);
      
      onClose();
      resetForm();
    },
    onError: (error) => {
      toast.error('Failed to create task');
      console.error(error);
    },
  });

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setAssigneeId(null);
    setDueDate(null);
    setPriority('medium');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    createTaskMutation.mutate();
  };

  const handleClose = () => {
    onClose();
    resetForm();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create Task from Message</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title"
              autoFocus
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Task description"
              rows={3}
            />
            
            {/* Source indicator */}
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <MessageSquare className="w-3 h-3" />
              <span>From conversation in #{message.channelName}</span>
            </div>
          </div>

          {/* Assignee and Due Date row */}
          <div className="grid grid-cols-2 gap-4">
            {/* Assignee */}
            <div className="space-y-2">
              <Label>Assignee</Label>
              <Select value={assigneeId || ''} onValueChange={setAssigneeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Unassigned</SelectItem>
                  {projectMembers.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      <div className="flex items-center gap-2">
                        <Avatar className="w-5 h-5">
                          <AvatarImage src={member.avatarUrl} />
                          <AvatarFallback>
                            {member.displayName.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <span>{member.displayName}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Due Date */}
            <div className="space-y-2">
              <Label>Due Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'w-full justify-start text-left font-normal',
                      !dueDate && 'text-gray-500'
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dueDate ? format(dueDate, 'PPP') : 'Select date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={dueDate || undefined}
                    onSelect={(date) => setDueDate(date || null)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Priority */}
          <div className="space-y-2">
            <Label>Priority</Label>
            <div className="flex gap-2">
              {(['low', 'medium', 'high', 'urgent'] as const).map((p) => (
                <Button
                  key={p}
                  type="button"
                  variant={priority === p ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setPriority(p)}
                  className={cn(
                    priority === p && {
                      low: 'bg-gray-500',
                      medium: 'bg-blue-500',
                      high: 'bg-orange-500',
                      urgent: 'bg-red-500',
                    }[p]
                  )}
                >
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </Button>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={handleClose}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={!title.trim() || createTaskMutation.isPending}
            >
              {createTaskMutation.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Create Task
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

### 2.3 Create Decision Modal

```tsx
// src/components/elevation/create-decision-modal.tsx
import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { Checkbox } from '../ui/checkbox';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Loader2, MessageSquare, Zap } from 'lucide-react';
import { api } from '../../lib/api-client';
import { useProjectContext } from '../../hooks/use-project-context';

interface CreateDecisionModalProps {
  open: boolean;
  onClose: () => void;
  message: MessagePayload;
}

const DECISION_CATEGORIES = [
  { value: 'design', label: '🎨 Design', icon: '🎨' },
  { value: 'technical', label: '⚙️ Technical', icon: '⚙️' },
  { value: 'pricing', label: '💰 Pricing', icon: '💰' },
  { value: 'timeline', label: '📅 Timeline', icon: '📅' },
  { value: 'scope', label: '📦 Scope', icon: '📦' },
  { value: 'business', label: '💼 Business', icon: '💼' },
  { value: 'other', label: '📋 Other', icon: '📋' },
];

export function CreateDecisionModal({ open, onClose, message }: CreateDecisionModalProps) {
  const queryClient = useQueryClient();
  const { projectId, projectMembers } = useProjectContext();
  
  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [context, setContext] = useState('');
  const [category, setCategory] = useState('other');
  const [decidedById, setDecidedById] = useState<string | null>(null);
  const [includeThreadContext, setIncludeThreadContext] = useState(false);
  const [relatedMessages, setRelatedMessages] = useState<string[]>([]);

  // Fetch suggestions
  const suggestionsQuery = useQuery({
    queryKey: ['elevation-suggestions', message.id],
    queryFn: () => api.elevation.getSuggestions(message.id),
    enabled: open,
  });

  // Fetch thread context if message is part of a thread
  const threadQuery = useQuery({
    queryKey: ['thread', message.parentId || message.id],
    queryFn: () => api.messages.getThread(message.parentId || message.id),
    enabled: open && (!!message.parentId || message.threadCount > 0),
  });

  // Apply suggestions
  useEffect(() => {
    if (suggestionsQuery.data?.decision) {
      const suggestion = suggestionsQuery.data.decision;
      setTitle(suggestion.title);
      setDescription(suggestion.description);
      setCategory(suggestion.category);
    }
  }, [suggestionsQuery.data]);

  // Create decision mutation
  const createDecisionMutation = useMutation({
    mutationFn: () => api.elevation.elevateToDecision(message.id, {
      title,
      description,
      context,
      category,
      decidedById: decidedById || undefined,
      relatedMessageIds: includeThreadContext ? relatedMessages : undefined,
    }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      queryClient.invalidateQueries({ queryKey: ['decisions', projectId] });
      
      toast.success(`Decision recorded: "${data.decision.title}"`);
      
      onClose();
      resetForm();
    },
    onError: (error) => {
      toast.error('Failed to record decision');
      console.error(error);
    },
  });

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setContext('');
    setCategory('other');
    setDecidedById(null);
    setIncludeThreadContext(false);
    setRelatedMessages([]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    createDecisionMutation.mutate();
  };

  // Calculate thread context
  const threadMessages = threadQuery.data?.messages || [];
  const contextMessages = threadMessages.filter(m => m.id !== message.id).slice(-5);

  useEffect(() => {
    if (includeThreadContext) {
      setRelatedMessages(contextMessages.map(m => m.id));
    } else {
      setRelatedMessages([]);
    }
  }, [includeThreadContext, threadQuery.data]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-500" />
            Mark as Decision
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Decision Title */}
          <div className="space-y-2">
            <Label htmlFor="decision-title">Decision</Label>
            <Input
              id="decision-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What was decided?"
              autoFocus
            />
            <p className="text-xs text-gray-500">
              State the decision clearly and concisely
            </p>
          </div>

          {/* Context */}
          <div className="space-y-2">
            <Label htmlFor="context">Context (why was this decided?)</Label>
            <Textarea
              id="context"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Explain the reasoning behind this decision..."
              rows={3}
            />
          </div>

          {/* Category and Decision Maker row */}
          <div className="grid grid-cols-2 gap-4">
            {/* Category */}
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DECISION_CATEGORIES.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Decision Maker */}
            <div className="space-y-2">
              <Label>Made by</Label>
              <Select 
                value={decidedById || message.user.id} 
                onValueChange={setDecidedById}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {projectMembers.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      <div className="flex items-center gap-2">
                        <Avatar className="w-5 h-5">
                          <AvatarImage src={member.avatarUrl} />
                          <AvatarFallback>
                            {member.displayName.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <span>{member.displayName}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Thread context option */}
          {contextMessages.length > 0 && (
            <div className="space-y-3 p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="include-context"
                  checked={includeThreadContext}
                  onCheckedChange={(checked) => 
                    setIncludeThreadContext(checked as boolean)
                  }
                />
                <Label htmlFor="include-context" className="cursor-pointer">
                  Include {contextMessages.length} related messages from thread
                </Label>
              </div>

              {includeThreadContext && (
                <div className="space-y-2 pl-6">
                  {contextMessages.map((msg) => (
                    <div 
                      key={msg.id}
                      className="text-xs text-gray-600 dark:text-gray-400 
                                 border-l-2 border-gray-200 pl-2"
                    >
                      <span className="font-medium">{msg.user.displayName}:</span>{' '}
                      {msg.content.substring(0, 100)}
                      {msg.content.length > 100 && '...'}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Source indicator */}
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <MessageSquare className="w-3 h-3" />
            <span>
              Recording decision from {message.user.displayName} in #{message.channelName}
            </span>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={!title.trim() || createDecisionMutation.isPending}
              className="bg-amber-500 hover:bg-amber-600"
            >
              {createDecisionMutation.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Record Decision
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

### 2.4 Elevated Message Indicator

```tsx
// src/components/chat/elevated-indicator.tsx
import { Link } from 'next/link';
import { CheckSquare, FileText, Zap } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ElevatedIndicatorProps {
  elevatedTo: {
    type: 'task' | 'note' | 'decision';
    id: string;
    title: string;
  };
  projectSlug: string;
}

const ELEVATION_CONFIG = {
  task: {
    icon: CheckSquare,
    label: 'Created task',
    color: 'text-blue-600 bg-blue-50 border-blue-200',
    href: (projectSlug: string, id: string) => `/${projectSlug}/tasks/${id}`,
  },
  note: {
    icon: FileText,
    label: 'Saved as note',
    color: 'text-green-600 bg-green-50 border-green-200',
    href: (projectSlug: string, id: string) => `/${projectSlug}/notes/${id}`,
  },
  decision: {
    icon: Zap,
    label: 'Marked as decision',
    color: 'text-amber-600 bg-amber-50 border-amber-200',
    href: (projectSlug: string, id: string) => `/${projectSlug}/decisions/${id}`,
  },
};

export function ElevatedIndicator({ elevatedTo, projectSlug }: ElevatedIndicatorProps) {
  const config = ELEVATION_CONFIG[elevatedTo.type];
  const Icon = config.icon;
  const href = config.href(projectSlug, elevatedTo.id);

  return (
    <Link
      href={href}
      className={cn(
        'inline-flex items-center gap-2 px-3 py-1.5 mt-2',
        'text-sm rounded-md border',
        'hover:opacity-80 transition-opacity',
        config.color
      )}
    >
      <Icon className="w-4 h-4" />
      <span className="font-medium">{config.label}:</span>
      <span className="truncate max-w-[200px]">{elevatedTo.title}</span>
    </Link>
  );
}
```

### 2.5 Integration in Message Item

```tsx
// src/components/chat/message-item.tsx
import { memo } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { ElevateMenu } from '../elevation/elevate-menu';
import { ElevatedIndicator } from './elevated-indicator';
import { MessageReactions } from './message-reactions';
import { MessageAttachments } from './message-attachments';
import { formatRelativeTime } from '../../lib/utils';
import { cn } from '../../lib/utils';

interface MessageItemProps {
  message: MessagePayload;
  isOwn: boolean;
  showAvatar: boolean;
  projectSlug: string;
  onDelete?: () => void;
  onReply?: () => void;
}

export const MessageItem = memo(function MessageItem({
  message,
  isOwn,
  showAvatar,
  projectSlug,
  onDelete,
  onReply,
}: MessageItemProps) {
  const isPending = (message as any)._isPending;

  return (
    <div
      className={cn(
        'group flex gap-3 px-4 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-900',
        isPending && 'opacity-60'
      )}
    >
      {/* Avatar column */}
      <div className="w-10 flex-shrink-0">
        {showAvatar && (
          <Avatar className="w-10 h-10">
            <AvatarImage src={message.user.avatarUrl} />
            <AvatarFallback>
              {message.user.displayName.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        )}
      </div>

      {/* Content column */}
      <div className="flex-1 min-w-0">
        {/* Header (only shown when avatar is shown) */}
        {showAvatar && (
          <div className="flex items-baseline gap-2 mb-0.5">
            <span className="font-semibold text-sm">
              {message.user.displayName}
            </span>
            <span className="text-xs text-gray-500">
              {formatRelativeTime(message.createdAt)}
            </span>
            {message.editedAt && (
              <span className="text-xs text-gray-400">(edited)</span>
            )}
          </div>
        )}

        {/* Message content */}
        <div 
          className="text-sm prose prose-sm dark:prose-invert max-w-none"
          dangerouslySetInnerHTML={{ __html: message.contentHtml }}
        />

        {/* Attachments */}
        {message.attachments.length > 0 && (
          <MessageAttachments attachments={message.attachments} />
        )}

        {/* Elevated indicator */}
        {message.elevatedTo && (
          <ElevatedIndicator 
            elevatedTo={message.elevatedTo} 
            projectSlug={projectSlug}
          />
        )}

        {/* Reactions */}
        {message.reactions.length > 0 && (
          <MessageReactions 
            reactions={message.reactions}
            messageId={message.id}
          />
        )}
      </div>

      {/* Actions column */}
      <div className="flex items-start gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        {!isPending && (
          <>
            <button
              onClick={onReply}
              className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700"
              aria-label="Reply"
            >
              <MessageSquareIcon className="w-4 h-4 text-gray-500" />
            </button>
            
            <ElevateMenu 
              message={message}
              onDelete={isOwn ? onDelete : undefined}
            />
          </>
        )}
      </div>
    </div>
  );
});
```

---

## 3. Testing

### 3.1 Backend Unit Tests

```typescript
// src/services/__tests__/elevation-service.test.ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ElevationService } from '../elevation-service';
import { db } from '../../db';
import { BroadcastService } from '../../realtime/broadcast-service';

// Mock dependencies
vi.mock('../../db');
vi.mock('../../realtime/broadcast-service');

describe('ElevationService', () => {
  let service: ElevationService;
  let mockBroadcast: BroadcastService;

  beforeEach(() => {
    mockBroadcast = new BroadcastService(null as any);
    service = new ElevationService(mockBroadcast, null as any);
    vi.clearAllMocks();
  });

  describe('elevateToTask', () => {
    it('should create task from message', async () => {
      const mockMessage = {
        id: 'msg-1',
        channelId: 'ch-1',
        content: 'We need to contact the printer by Friday',
        elevatedTo: null,
      };

      const mockChannel = { id: 'ch-1', projectId: 'proj-1' };
      const mockProject = { id: 'proj-1' };

      vi.mocked(db.messages.findById).mockResolvedValue(mockMessage);
      vi.mocked(db.channels.findById).mockResolvedValue(mockChannel);
      vi.mocked(db.projects.findById).mockResolvedValue(mockProject);
      vi.mocked(db.projectMemberships.exists).mockResolvedValue(true);

      const mockTask = {
        id: 'task-1',
        title: 'Contact printer',
        projectId: 'proj-1',
      };

      vi.mocked(db.transaction).mockImplementation(async (fn) => {
        const tx = {
          tasks: { create: vi.fn().mockResolvedValue(mockTask) },
          messages: { update: vi.fn().mockResolvedValue({ ...mockMessage, elevatedTo: { type: 'task', id: 'task-1' } }) },
        };
        return fn(tx);
      });

      const result = await service.elevateToTask('user-1', {
        messageId: 'msg-1',
        title: 'Contact printer',
      });

      expect(result.task.title).toBe('Contact printer');
      expect(result.message.elevatedTo.type).toBe('task');
    });

    it('should throw if message already elevated', async () => {
      const mockMessage = {
        id: 'msg-1',
        elevatedTo: { type: 'task', id: 'existing-task' },
      };

      vi.mocked(db.messages.findById).mockResolvedValue(mockMessage);
      vi.mocked(db.channels.findById).mockResolvedValue({ projectId: 'proj-1' });
      vi.mocked(db.projectMemberships.exists).mockResolvedValue(true);

      await expect(
        service.elevateToTask('user-1', { messageId: 'msg-1', title: 'Test' })
      ).rejects.toThrow('Message has already been elevated');
    });
  });

  describe('getSuggestions', () => {
    it('should detect task patterns', async () => {
      const mockMessage = {
        id: 'msg-1',
        content: 'We need to contact the printer by Friday',
      };

      vi.mocked(db.messages.findById).mockResolvedValue(mockMessage);

      const suggestions = await service.getSuggestions('msg-1');

      expect(suggestions.recommendedType).toBe('task');
      expect(suggestions.task?.priority).toBeDefined();
    });

    it('should detect decision patterns', async () => {
      const mockMessage = {
        id: 'msg-1',
        content: "Let's go with the blue design at $45",
      };

      vi.mocked(db.messages.findById).mockResolvedValue(mockMessage);

      const suggestions = await service.getSuggestions('msg-1');

      expect(suggestions.recommendedType).toBe('decision');
    });

    it('should extract due dates from content', async () => {
      const mockMessage = {
        id: 'msg-1',
        content: 'This needs to be done by tomorrow',
      };

      vi.mocked(db.messages.findById).mockResolvedValue(mockMessage);

      const suggestions = await service.getSuggestions('msg-1');

      expect(suggestions.task?.dueDate).toBeDefined();
    });
  });
});
```

### 3.2 Frontend Component Tests

```typescript
// src/components/elevation/__tests__/create-task-modal.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CreateTaskModal } from '../create-task-modal';
import { api } from '../../../lib/api-client';

vi.mock('../../../lib/api-client');

const mockMessage = {
  id: 'msg-1',
  content: 'We need to order samples',
  user: { id: 'user-1', displayName: 'Maria' },
  channelName: 'general',
};

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    {children}
  </QueryClientProvider>
);

describe('CreateTaskModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryClient.clear();
  });

  it('renders with message content', async () => {
    vi.mocked(api.elevation.getSuggestions).mockResolvedValue({
      task: {
        title: 'Order samples',
        description: 'We need to order samples',
        priority: 'medium',
      },
    });

    render(
      <CreateTaskModal 
        open={true} 
        onClose={() => {}} 
        message={mockMessage} 
      />,
      { wrapper }
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('Order samples')).toBeInTheDocument();
    });
  });

  it('submits task creation', async () => {
    vi.mocked(api.elevation.getSuggestions).mockResolvedValue({ task: null });
    vi.mocked(api.elevation.elevateToTask).mockResolvedValue({
      task: { id: 'task-1', title: 'Test task' },
      message: { ...mockMessage, elevatedTo: { type: 'task', id: 'task-1' } },
    });

    const onClose = vi.fn();

    render(
      <CreateTaskModal 
        open={true} 
        onClose={onClose} 
        message={mockMessage} 
      />,
      { wrapper }
    );

    await userEvent.type(screen.getByLabelText(/title/i), 'Test task');
    await userEvent.click(screen.getByRole('button', { name: /create task/i }));

    await waitFor(() => {
      expect(api.elevation.elevateToTask).toHaveBeenCalledWith('msg-1', 
        expect.objectContaining({ title: 'Test task' })
      );
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('disables submit when title is empty', () => {
    vi.mocked(api.elevation.getSuggestions).mockResolvedValue({ task: null });

    render(
      <CreateTaskModal 
        open={true} 
        onClose={() => {}} 
        message={mockMessage} 
      />,
      { wrapper }
    );

    expect(screen.getByRole('button', { name: /create task/i })).toBeDisabled();
  });
});
```

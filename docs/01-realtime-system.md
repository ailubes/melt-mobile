# Component Deep-Dive: Real-Time System

## 1. WebSocket Server Implementation

### 1.1 Server Setup with Socket.io

```typescript
// src/realtime/socket-server.ts
import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { verifyToken } from '../auth/jwt';
import { logger } from '../lib/logger';

// Type definitions
interface AuthenticatedSocket extends Socket {
  user: {
    id: string;
    email: string;
    displayName: string;
    avatarUrl?: string;
  };
  activeChannel?: string;
  activeProject?: string;
}

interface ServerToClientEvents {
  // Messages
  'message:new': (message: MessagePayload) => void;
  'message:updated': (message: MessagePayload) => void;
  'message:deleted': (data: { messageId: string; channelId: string }) => void;
  'message:reaction_added': (data: ReactionPayload) => void;
  'message:reaction_removed': (data: ReactionPayload) => void;
  
  // Typing
  'typing:update': (data: TypingPayload) => void;
  
  // Presence
  'presence:update': (data: PresencePayload) => void;
  'presence:bulk': (data: PresencePayload[]) => void;
  
  // Tasks
  'task:created': (task: TaskPayload) => void;
  'task:updated': (task: TaskPayload) => void;
  'task:deleted': (data: { taskId: string; projectId: string }) => void;
  
  // Decisions
  'decision:created': (decision: DecisionPayload) => void;
  'decision:updated': (decision: DecisionPayload) => void;
  
  // Notes
  'note:created': (note: NotePayload) => void;
  'note:updated': (note: NotePayload) => void;
  
  // Files
  'file:uploaded': (file: FilePayload) => void;
  'file:deleted': (data: { fileId: string; projectId: string }) => void;
  
  // Channel activity (for sidebar badges)
  'channel:activity': (data: ChannelActivityPayload) => void;
  'channel:read': (data: { channelId: string; userId: string; messageId: string }) => void;
  
  // Errors
  'error': (data: { code: string; message: string }) => void;
}

interface ClientToServerEvents {
  // Subscriptions
  'channel:join': (channelId: string, callback: (success: boolean) => void) => void;
  'channel:leave': (channelId: string) => void;
  'project:join': (projectId: string, callback: (success: boolean) => void) => void;
  'project:leave': (projectId: string) => void;
  
  // Typing
  'typing:start': (channelId: string) => void;
  'typing:stop': (channelId: string) => void;
  
  // Presence
  'presence:update': (status: 'online' | 'away' | 'dnd' | 'offline') => void;
  
  // Read receipts
  'channel:mark_read': (data: { channelId: string; messageId: string }) => void;
}

interface InterServerEvents {
  ping: () => void;
}

interface SocketData {
  user: AuthenticatedSocket['user'];
}

export class SocketServer {
  private io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
  private redis: ReturnType<typeof createClient>;
  private presenceManager: PresenceManager;
  private typingManager: TypingManager;

  constructor(httpServer: HttpServer) {
    this.io = new Server(httpServer, {
      cors: {
        origin: process.env.FRONTEND_URL,
        credentials: true,
      },
      pingInterval: 25000,
      pingTimeout: 20000,
      transports: ['websocket', 'polling'],
    });

    this.setupRedisAdapter();
    this.setupMiddleware();
    this.setupEventHandlers();
    
    this.presenceManager = new PresenceManager(this.redis, this.io);
    this.typingManager = new TypingManager(this.redis, this.io);
  }

  private async setupRedisAdapter() {
    const pubClient = createClient({ url: process.env.REDIS_URL });
    const subClient = pubClient.duplicate();
    
    await Promise.all([pubClient.connect(), subClient.connect()]);
    
    this.redis = pubClient;
    this.io.adapter(createAdapter(pubClient, subClient));
    
    logger.info('Socket.io Redis adapter connected');
  }

  private setupMiddleware() {
    // Authentication middleware
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token || 
                      socket.handshake.headers.authorization?.replace('Bearer ', '');
        
        if (!token) {
          return next(new Error('Authentication required'));
        }

        const payload = await verifyToken(token);
        const user = await this.getUserById(payload.userId);
        
        if (!user) {
          return next(new Error('User not found'));
        }

        (socket as AuthenticatedSocket).user = {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
        };

        next();
      } catch (error) {
        logger.error('Socket authentication failed', { error });
        next(new Error('Invalid token'));
      }
    });
  }

  private setupEventHandlers() {
    this.io.on('connection', async (socket: AuthenticatedSocket) => {
      const userId = socket.user.id;
      
      logger.info('Client connected', { userId, socketId: socket.id });

      // Join user's personal room
      socket.join(`user:${userId}`);

      // Auto-join organization rooms
      const userOrgs = await this.getUserOrganizations(userId);
      for (const org of userOrgs) {
        socket.join(`org:${org.id}`);
      }

      // Set initial presence
      await this.presenceManager.setOnline(userId, socket.id);

      // Broadcast presence to relevant users
      await this.broadcastPresenceToContacts(userId, 'online');

      // Send current presence of contacts
      const contactPresence = await this.presenceManager.getContactsPresence(userId);
      socket.emit('presence:bulk', contactPresence);

      // Handle channel subscription
      socket.on('channel:join', async (channelId, callback) => {
        const hasAccess = await this.verifyChannelAccess(userId, channelId);
        
        if (!hasAccess) {
          socket.emit('error', { code: 'FORBIDDEN', message: 'No access to channel' });
          callback(false);
          return;
        }

        // Leave previous channel if any
        if (socket.activeChannel) {
          socket.leave(`channel:${socket.activeChannel}`);
          await this.typingManager.stopTyping(socket.activeChannel, userId);
        }

        socket.join(`channel:${channelId}`);
        socket.activeChannel = channelId;

        // Track active channel for presence
        await this.redis.hSet(`user:${userId}:state`, 'activeChannel', channelId);

        callback(true);
        
        logger.debug('User joined channel', { userId, channelId });
      });

      socket.on('channel:leave', async (channelId) => {
        socket.leave(`channel:${channelId}`);
        await this.typingManager.stopTyping(channelId, userId);
        
        if (socket.activeChannel === channelId) {
          socket.activeChannel = undefined;
          await this.redis.hDel(`user:${userId}:state`, 'activeChannel');
        }
      });

      // Handle project subscription
      socket.on('project:join', async (projectId, callback) => {
        const hasAccess = await this.verifyProjectAccess(userId, projectId);
        
        if (!hasAccess) {
          socket.emit('error', { code: 'FORBIDDEN', message: 'No access to project' });
          callback(false);
          return;
        }

        socket.join(`project:${projectId}`);
        socket.activeProject = projectId;
        callback(true);
      });

      socket.on('project:leave', (projectId) => {
        socket.leave(`project:${projectId}`);
        if (socket.activeProject === projectId) {
          socket.activeProject = undefined;
        }
      });

      // Handle typing indicators
      socket.on('typing:start', async (channelId) => {
        if (socket.activeChannel === channelId) {
          await this.typingManager.startTyping(channelId, userId, socket.user.displayName);
        }
      });

      socket.on('typing:stop', async (channelId) => {
        await this.typingManager.stopTyping(channelId, userId);
      });

      // Handle presence updates
      socket.on('presence:update', async (status) => {
        await this.presenceManager.updateStatus(userId, status);
        await this.broadcastPresenceToContacts(userId, status);
      });

      // Handle read receipts
      socket.on('channel:mark_read', async ({ channelId, messageId }) => {
        await this.updateReadState(userId, channelId, messageId);
        
        // Broadcast to other users in channel (for read receipts UI)
        socket.to(`channel:${channelId}`).emit('channel:read', {
          channelId,
          userId,
          messageId,
        });
      });

      // Handle disconnection
      socket.on('disconnect', async (reason) => {
        logger.info('Client disconnected', { userId, socketId: socket.id, reason });

        // Clean up typing state
        if (socket.activeChannel) {
          await this.typingManager.stopTyping(socket.activeChannel, userId);
        }

        // Check if user has other connections before marking offline
        const remainingSockets = await this.io.in(`user:${userId}`).fetchSockets();
        
        if (remainingSockets.length === 0) {
          await this.presenceManager.setOffline(userId);
          await this.broadcastPresenceToContacts(userId, 'offline');
        }
      });
    });
  }

  // Public methods for broadcasting from API routes
  public broadcastToChannel(channelId: string, event: keyof ServerToClientEvents, data: any) {
    this.io.to(`channel:${channelId}`).emit(event, data);
  }

  public broadcastToProject(projectId: string, event: keyof ServerToClientEvents, data: any) {
    this.io.to(`project:${projectId}`).emit(event, data);
  }

  public broadcastToUser(userId: string, event: keyof ServerToClientEvents, data: any) {
    this.io.to(`user:${userId}`).emit(event, data);
  }

  public broadcastToOrg(orgId: string, event: keyof ServerToClientEvents, data: any) {
    this.io.to(`org:${orgId}`).emit(event, data);
  }

  // Helper methods (implement based on your DB layer)
  private async getUserById(userId: string) { /* ... */ }
  private async getUserOrganizations(userId: string) { /* ... */ }
  private async verifyChannelAccess(userId: string, channelId: string) { /* ... */ }
  private async verifyProjectAccess(userId: string, projectId: string) { /* ... */ }
  private async updateReadState(userId: string, channelId: string, messageId: string) { /* ... */ }
  private async broadcastPresenceToContacts(userId: string, status: string) { /* ... */ }
}
```

### 1.2 Presence Manager

```typescript
// src/realtime/presence-manager.ts
import { RedisClientType } from 'redis';
import { Server } from 'socket.io';

export interface PresenceData {
  status: 'online' | 'away' | 'dnd' | 'offline';
  lastSeen: number;
  activeChannel?: string;
  socketId?: string;
}

export interface PresencePayload {
  userId: string;
  status: PresenceData['status'];
  lastSeen: number;
}

export class PresenceManager {
  private redis: RedisClientType;
  private io: Server;
  
  // TTL for presence data (5 minutes)
  private readonly PRESENCE_TTL = 300;
  
  // Key prefix
  private readonly KEY_PREFIX = 'presence:';

  constructor(redis: RedisClientType, io: Server) {
    this.redis = redis;
    this.io = io;
    
    // Start cleanup job for stale presence
    this.startCleanupJob();
  }

  async setOnline(userId: string, socketId: string): Promise<void> {
    const key = `${this.KEY_PREFIX}${userId}`;
    const data: PresenceData = {
      status: 'online',
      lastSeen: Date.now(),
      socketId,
    };
    
    await this.redis.hSet(key, {
      status: data.status,
      lastSeen: data.lastSeen.toString(),
      socketId: data.socketId,
    });
    
    // Set TTL - will auto-expire if heartbeat stops
    await this.redis.expire(key, this.PRESENCE_TTL);
  }

  async setOffline(userId: string): Promise<void> {
    const key = `${this.KEY_PREFIX}${userId}`;
    
    await this.redis.hSet(key, {
      status: 'offline',
      lastSeen: Date.now().toString(),
    });
    
    await this.redis.hDel(key, 'socketId');
    
    // Keep offline status for a while (for "last seen" display)
    await this.redis.expire(key, 86400); // 24 hours
  }

  async updateStatus(userId: string, status: PresenceData['status']): Promise<void> {
    const key = `${this.KEY_PREFIX}${userId}`;
    
    await this.redis.hSet(key, {
      status,
      lastSeen: Date.now().toString(),
    });
    
    if (status !== 'offline') {
      await this.redis.expire(key, this.PRESENCE_TTL);
    }
  }

  async getPresence(userId: string): Promise<PresencePayload | null> {
    const key = `${this.KEY_PREFIX}${userId}`;
    const data = await this.redis.hGetAll(key);
    
    if (!data || !data.status) {
      return null;
    }
    
    return {
      userId,
      status: data.status as PresenceData['status'],
      lastSeen: parseInt(data.lastSeen, 10),
    };
  }

  async getMultiplePresence(userIds: string[]): Promise<PresencePayload[]> {
    const pipeline = this.redis.multi();
    
    for (const userId of userIds) {
      pipeline.hGetAll(`${this.KEY_PREFIX}${userId}`);
    }
    
    const results = await pipeline.exec();
    
    return userIds.map((userId, index) => {
      const data = results[index] as Record<string, string> | null;
      
      if (!data || !data.status) {
        return {
          userId,
          status: 'offline' as const,
          lastSeen: 0,
        };
      }
      
      return {
        userId,
        status: data.status as PresenceData['status'],
        lastSeen: parseInt(data.lastSeen, 10),
      };
    });
  }

  async getContactsPresence(userId: string): Promise<PresencePayload[]> {
    // Get all users who share a project with this user
    const contactIds = await this.getContactUserIds(userId);
    return this.getMultiplePresence(contactIds);
  }

  async refreshPresence(userId: string): Promise<void> {
    const key = `${this.KEY_PREFIX}${userId}`;
    const exists = await this.redis.exists(key);
    
    if (exists) {
      await this.redis.hSet(key, 'lastSeen', Date.now().toString());
      await this.redis.expire(key, this.PRESENCE_TTL);
    }
  }

  private startCleanupJob(): void {
    // Heartbeat refresh - called periodically by connected clients
    setInterval(async () => {
      // This is handled by Redis TTL, but we can add additional cleanup here
    }, 60000);
  }

  private async getContactUserIds(userId: string): Promise<string[]> {
    // Query DB for users who share projects with this user
    // This should be cached/optimized in production
    const query = `
      SELECT DISTINCT pm2.user_id
      FROM project_memberships pm1
      JOIN project_memberships pm2 ON pm1.project_id = pm2.project_id
      WHERE pm1.user_id = $1 AND pm2.user_id != $1
    `;
    // Execute query and return user IDs
    return [];
  }
}
```

### 1.3 Typing Indicator Manager

```typescript
// src/realtime/typing-manager.ts
import { RedisClientType } from 'redis';
import { Server } from 'socket.io';

export interface TypingUser {
  userId: string;
  displayName: string;
  startedAt: number;
}

export interface TypingPayload {
  channelId: string;
  users: TypingUser[];
}

export class TypingManager {
  private redis: RedisClientType;
  private io: Server;
  
  // Typing indicator expires after 5 seconds
  private readonly TYPING_TTL = 5;
  
  // Key prefix
  private readonly KEY_PREFIX = 'typing:';
  
  // Debounce broadcasts
  private broadcastTimers: Map<string, NodeJS.Timeout> = new Map();

  constructor(redis: RedisClientType, io: Server) {
    this.redis = redis;
    this.io = io;
    
    // Subscribe to typing expiration events
    this.setupExpirationListener();
  }

  async startTyping(channelId: string, userId: string, displayName: string): Promise<void> {
    const channelKey = `${this.KEY_PREFIX}${channelId}`;
    const userKey = `${channelKey}:${userId}`;
    
    // Store individual user typing state with TTL
    await this.redis.set(userKey, JSON.stringify({
      userId,
      displayName,
      startedAt: Date.now(),
    }), {
      EX: this.TYPING_TTL,
    });
    
    // Add to channel's typing set
    await this.redis.sAdd(channelKey, userId);
    await this.redis.expire(channelKey, this.TYPING_TTL);
    
    // Broadcast debounced
    this.debouncedBroadcast(channelId);
  }

  async stopTyping(channelId: string, userId: string): Promise<void> {
    const channelKey = `${this.KEY_PREFIX}${channelId}`;
    const userKey = `${channelKey}:${userId}`;
    
    await this.redis.del(userKey);
    await this.redis.sRem(channelKey, userId);
    
    // Broadcast immediately when someone stops
    await this.broadcastTypingState(channelId);
  }

  async getTypingUsers(channelId: string): Promise<TypingUser[]> {
    const channelKey = `${this.KEY_PREFIX}${channelId}`;
    const userIds = await this.redis.sMembers(channelKey);
    
    if (userIds.length === 0) {
      return [];
    }
    
    const pipeline = this.redis.multi();
    for (const userId of userIds) {
      pipeline.get(`${channelKey}:${userId}`);
    }
    
    const results = await pipeline.exec();
    
    const typingUsers: TypingUser[] = [];
    for (const result of results) {
      if (result) {
        try {
          typingUsers.push(JSON.parse(result as string));
        } catch {
          // Invalid data, skip
        }
      }
    }
    
    return typingUsers;
  }

  private async broadcastTypingState(channelId: string): Promise<void> {
    const users = await this.getTypingUsers(channelId);
    
    this.io.to(`channel:${channelId}`).emit('typing:update', {
      channelId,
      users,
    });
  }

  private debouncedBroadcast(channelId: string): void {
    // Clear existing timer
    const existingTimer = this.broadcastTimers.get(channelId);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }
    
    // Set new timer (debounce 100ms)
    const timer = setTimeout(() => {
      this.broadcastTypingState(channelId);
      this.broadcastTimers.delete(channelId);
    }, 100);
    
    this.broadcastTimers.set(channelId, timer);
  }

  private setupExpirationListener(): void {
    // Use Redis keyspace notifications for TTL expiration
    // This requires enabling notify-keyspace-events in Redis config
    const subscriber = this.redis.duplicate();
    
    subscriber.subscribe('__keyevent@0__:expired', (message) => {
      if (message.startsWith(this.KEY_PREFIX)) {
        // Extract channel ID and broadcast updated state
        const parts = message.replace(this.KEY_PREFIX, '').split(':');
        if (parts.length >= 1) {
          const channelId = parts[0];
          this.broadcastTypingState(channelId);
        }
      }
    });
  }
}
```

### 1.4 Message Broadcasting Service

```typescript
// src/realtime/broadcast-service.ts
import { SocketServer } from './socket-server';
import { db } from '../db';

export class BroadcastService {
  constructor(private socketServer: SocketServer) {}

  // Called after message is saved to DB
  async broadcastNewMessage(message: Message, channel: Channel): Promise<void> {
    const payload = await this.buildMessagePayload(message);
    
    // Broadcast to channel viewers
    this.socketServer.broadcastToChannel(channel.id, 'message:new', payload);
    
    // Broadcast activity to project (for users not viewing the channel)
    this.socketServer.broadcastToProject(channel.projectId, 'channel:activity', {
      channelId: channel.id,
      channelName: channel.name,
      preview: this.truncateContent(message.content, 100),
      userId: message.userId,
      userName: payload.user.displayName,
      messageId: message.id,
      timestamp: message.createdAt,
    });
    
    // Send push notifications to mentioned users not online
    await this.sendMentionNotifications(message, payload);
  }

  async broadcastMessageUpdate(message: Message): Promise<void> {
    const payload = await this.buildMessagePayload(message);
    this.socketServer.broadcastToChannel(message.channelId, 'message:updated', payload);
  }

  async broadcastMessageDelete(messageId: string, channelId: string): Promise<void> {
    this.socketServer.broadcastToChannel(channelId, 'message:deleted', {
      messageId,
      channelId,
    });
  }

  async broadcastReaction(
    messageId: string,
    channelId: string,
    userId: string,
    emoji: string,
    action: 'added' | 'removed'
  ): Promise<void> {
    const user = await db.users.findById(userId);
    
    const event = action === 'added' ? 'message:reaction_added' : 'message:reaction_removed';
    
    this.socketServer.broadcastToChannel(channelId, event, {
      messageId,
      channelId,
      userId,
      userName: user?.displayName,
      emoji,
    });
  }

  async broadcastTaskCreated(task: Task): Promise<void> {
    const payload = await this.buildTaskPayload(task);
    this.socketServer.broadcastToProject(task.projectId, 'task:created', payload);
  }

  async broadcastTaskUpdated(task: Task): Promise<void> {
    const payload = await this.buildTaskPayload(task);
    this.socketServer.broadcastToProject(task.projectId, 'task:updated', payload);
    
    // Notify assignee if changed
    if (task.assigneeId) {
      this.socketServer.broadcastToUser(task.assigneeId, 'task:updated', payload);
    }
  }

  async broadcastDecisionCreated(decision: Decision): Promise<void> {
    const payload = await this.buildDecisionPayload(decision);
    this.socketServer.broadcastToProject(decision.projectId, 'decision:created', payload);
  }

  async broadcastFileUploaded(file: FileRecord): Promise<void> {
    const payload = await this.buildFilePayload(file);
    this.socketServer.broadcastToProject(file.projectId, 'file:uploaded', payload);
  }

  // Helper methods
  private async buildMessagePayload(message: Message): Promise<MessagePayload> {
    const user = await db.users.findById(message.userId);
    const attachments = await db.messageAttachments.findByMessageId(message.id);
    const reactions = await db.messageReactions.findByMessageId(message.id);
    
    return {
      id: message.id,
      channelId: message.channelId,
      parentId: message.parentId,
      user: {
        id: user.id,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
      },
      content: message.content,
      contentHtml: message.contentHtml,
      attachments: attachments.map(a => ({
        id: a.id,
        type: a.attachmentType,
        url: a.url,
        file: a.file ? {
          id: a.file.id,
          name: a.file.originalName,
          size: a.file.sizeBytes,
          mimeType: a.file.mimeType,
          thumbnailUrl: a.file.thumbnailKey ? this.getFileUrl(a.file.thumbnailKey) : null,
        } : null,
      })),
      reactions: this.aggregateReactions(reactions),
      threadCount: await db.messages.countByParentId(message.id),
      elevatedTo: message.elevatedTo,
      createdAt: message.createdAt.toISOString(),
      editedAt: message.editedAt?.toISOString(),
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

  private truncateContent(content: string, maxLength: number): string {
    if (content.length <= maxLength) return content;
    return content.substring(0, maxLength - 3) + '...';
  }

  private async sendMentionNotifications(message: Message, payload: MessagePayload): Promise<void> {
    // Extract @mentions from message
    const mentions = this.extractMentions(message.content);
    
    for (const mentionedUserId of mentions) {
      // Check if user is online and viewing this channel
      const isViewing = await this.isUserViewingChannel(mentionedUserId, message.channelId);
      
      if (!isViewing) {
        // Queue push notification
        await this.queuePushNotification(mentionedUserId, {
          type: 'mention',
          title: `${payload.user.displayName} mentioned you`,
          body: this.truncateContent(message.content, 100),
          data: {
            channelId: message.channelId,
            messageId: message.id,
          },
        });
      }
    }
  }

  private extractMentions(content: string): string[] {
    // Match @[userId] or @username patterns
    const mentionRegex = /@\[([a-f0-9-]+)\]/g;
    const mentions: string[] = [];
    let match;
    
    while ((match = mentionRegex.exec(content)) !== null) {
      mentions.push(match[1]);
    }
    
    return mentions;
  }

  private async isUserViewingChannel(userId: string, channelId: string): Promise<boolean> {
    // Check Redis for user's active channel
    const activeChannel = await this.redis.hGet(`user:${userId}:state`, 'activeChannel');
    return activeChannel === channelId;
  }

  private async queuePushNotification(userId: string, notification: any): Promise<void> {
    // Add to notification queue (BullMQ)
    await notificationQueue.add('push', { userId, notification });
  }
}
```

---

## 2. Client-Side Real-Time Integration

### 2.1 Socket Client Hook

```typescript
// src/hooks/use-socket.ts
import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../stores/auth-store';
import { useQueryClient } from '@tanstack/react-query';

type ServerToClientEvents = {
  'message:new': (message: MessagePayload) => void;
  'message:updated': (message: MessagePayload) => void;
  'message:deleted': (data: { messageId: string; channelId: string }) => void;
  'message:reaction_added': (data: ReactionPayload) => void;
  'message:reaction_removed': (data: ReactionPayload) => void;
  'typing:update': (data: TypingPayload) => void;
  'presence:update': (data: PresencePayload) => void;
  'presence:bulk': (data: PresencePayload[]) => void;
  'task:created': (task: TaskPayload) => void;
  'task:updated': (task: TaskPayload) => void;
  'task:deleted': (data: { taskId: string; projectId: string }) => void;
  'decision:created': (decision: DecisionPayload) => void;
  'channel:activity': (data: ChannelActivityPayload) => void;
  'channel:read': (data: { channelId: string; userId: string; messageId: string }) => void;
  'error': (data: { code: string; message: string }) => void;
};

type ClientToServerEvents = {
  'channel:join': (channelId: string, callback: (success: boolean) => void) => void;
  'channel:leave': (channelId: string) => void;
  'project:join': (projectId: string, callback: (success: boolean) => void) => void;
  'project:leave': (projectId: string) => void;
  'typing:start': (channelId: string) => void;
  'typing:stop': (channelId: string) => void;
  'presence:update': (status: 'online' | 'away' | 'dnd' | 'offline') => void;
  'channel:mark_read': (data: { channelId: string; messageId: string }) => void;
};

let socketInstance: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;

export function useSocket() {
  const { token, isAuthenticated } = useAuthStore();
  const queryClient = useQueryClient();
  const reconnectAttempts = useRef(0);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      if (socketInstance) {
        socketInstance.disconnect();
        socketInstance = null;
      }
      return;
    }

    if (socketInstance?.connected) {
      return;
    }

    socketInstance = io(process.env.NEXT_PUBLIC_WS_URL!, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30000,
    });

    socketInstance.on('connect', () => {
      console.log('Socket connected');
      reconnectAttempts.current = 0;
    });

    socketInstance.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
    });

    socketInstance.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      reconnectAttempts.current++;
      
      // If auth error, force re-login
      if (error.message === 'Invalid token') {
        useAuthStore.getState().logout();
      }
    });

    // Global error handler
    socketInstance.on('error', (data) => {
      console.error('Socket error:', data);
    });

    return () => {
      // Don't disconnect on component unmount - keep connection alive
      // Only disconnect on logout (handled above)
    };
  }, [isAuthenticated, token]);

  const joinChannel = useCallback((channelId: string): Promise<boolean> => {
    return new Promise((resolve) => {
      if (!socketInstance?.connected) {
        resolve(false);
        return;
      }
      socketInstance.emit('channel:join', channelId, resolve);
    });
  }, []);

  const leaveChannel = useCallback((channelId: string) => {
    socketInstance?.emit('channel:leave', channelId);
  }, []);

  const joinProject = useCallback((projectId: string): Promise<boolean> => {
    return new Promise((resolve) => {
      if (!socketInstance?.connected) {
        resolve(false);
        return;
      }
      socketInstance.emit('project:join', projectId, resolve);
    });
  }, []);

  const leaveProject = useCallback((projectId: string) => {
    socketInstance?.emit('project:leave', projectId);
  }, []);

  const startTyping = useCallback((channelId: string) => {
    socketInstance?.emit('typing:start', channelId);
  }, []);

  const stopTyping = useCallback((channelId: string) => {
    socketInstance?.emit('typing:stop', channelId);
  }, []);

  const updatePresence = useCallback((status: 'online' | 'away' | 'dnd' | 'offline') => {
    socketInstance?.emit('presence:update', status);
  }, []);

  const markChannelRead = useCallback((channelId: string, messageId: string) => {
    socketInstance?.emit('channel:mark_read', { channelId, messageId });
  }, []);

  const on = useCallback(<E extends keyof ServerToClientEvents>(
    event: E,
    handler: ServerToClientEvents[E]
  ) => {
    socketInstance?.on(event, handler as any);
    return () => {
      socketInstance?.off(event, handler as any);
    };
  }, []);

  return {
    socket: socketInstance,
    isConnected: socketInstance?.connected ?? false,
    joinChannel,
    leaveChannel,
    joinProject,
    leaveProject,
    startTyping,
    stopTyping,
    updatePresence,
    markChannelRead,
    on,
  };
}
```

### 2.2 Channel Messages Hook with Real-Time

```typescript
// src/hooks/use-messages.ts
import { useEffect, useCallback, useRef } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSocket } from './use-socket';
import { useMessageStore } from '../stores/message-store';
import { api } from '../lib/api-client';

interface UseMessagesOptions {
  channelId: string;
  enabled?: boolean;
}

export function useMessages({ channelId, enabled = true }: UseMessagesOptions) {
  const queryClient = useQueryClient();
  const { joinChannel, leaveChannel, on } = useSocket();
  const { addPendingMessage, removePendingMessage, pendingMessages } = useMessageStore();
  const currentChannelRef = useRef(channelId);

  // Fetch messages with infinite scroll
  const messagesQuery = useInfiniteQuery({
    queryKey: ['messages', channelId],
    queryFn: async ({ pageParam }) => {
      const response = await api.messages.list({
        channelId,
        before: pageParam,
        limit: 50,
      });
      return response;
    },
    getNextPageParam: (lastPage) => 
      lastPage.pagination.hasMore ? lastPage.pagination.nextCursor : undefined,
    enabled: enabled && !!channelId,
    staleTime: 1000 * 60, // 1 minute
    refetchOnWindowFocus: false,
  });

  // Join channel and setup real-time listeners
  useEffect(() => {
    if (!enabled || !channelId) return;

    currentChannelRef.current = channelId;

    // Join channel room
    joinChannel(channelId);

    // Handle new messages
    const unsubNew = on('message:new', (message) => {
      if (message.channelId !== currentChannelRef.current) return;

      queryClient.setQueryData(['messages', channelId], (old: any) => {
        if (!old) return old;

        // Check if message already exists (dedup)
        const allMessages = old.pages.flatMap((p: any) => p.data);
        if (allMessages.some((m: any) => m.id === message.id)) {
          return old;
        }

        // Add to first page (newest messages)
        const newPages = [...old.pages];
        newPages[0] = {
          ...newPages[0],
          data: [message, ...newPages[0].data],
        };

        return { ...old, pages: newPages };
      });
    });

    // Handle message updates
    const unsubUpdate = on('message:updated', (message) => {
      if (message.channelId !== currentChannelRef.current) return;

      queryClient.setQueryData(['messages', channelId], (old: any) => {
        if (!old) return old;

        const newPages = old.pages.map((page: any) => ({
          ...page,
          data: page.data.map((m: any) => 
            m.id === message.id ? message : m
          ),
        }));

        return { ...old, pages: newPages };
      });
    });

    // Handle message deletions
    const unsubDelete = on('message:deleted', ({ messageId, channelId: msgChannelId }) => {
      if (msgChannelId !== currentChannelRef.current) return;

      queryClient.setQueryData(['messages', channelId], (old: any) => {
        if (!old) return old;

        const newPages = old.pages.map((page: any) => ({
          ...page,
          data: page.data.filter((m: any) => m.id !== messageId),
        }));

        return { ...old, pages: newPages };
      });
    });

    // Handle reactions
    const unsubReactionAdd = on('message:reaction_added', (data) => {
      if (data.channelId !== currentChannelRef.current) return;
      updateMessageReaction(queryClient, channelId, data, 'add');
    });

    const unsubReactionRemove = on('message:reaction_removed', (data) => {
      if (data.channelId !== currentChannelRef.current) return;
      updateMessageReaction(queryClient, channelId, data, 'remove');
    });

    // Cleanup
    return () => {
      leaveChannel(channelId);
      unsubNew();
      unsubUpdate();
      unsubDelete();
      unsubReactionAdd();
      unsubReactionRemove();
    };
  }, [channelId, enabled, joinChannel, leaveChannel, on, queryClient]);

  // Send message mutation with optimistic update
  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      return api.messages.create({ channelId, content });
    },
    onMutate: async (content) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['messages', channelId] });

      // Create optimistic message
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const optimisticMessage = createOptimisticMessage(content, tempId);
      
      addPendingMessage(tempId, optimisticMessage);

      return { tempId };
    },
    onSuccess: (data, _, context) => {
      removePendingMessage(context!.tempId);
      // The real message will arrive via WebSocket
    },
    onError: (error, _, context) => {
      removePendingMessage(context!.tempId);
      // Show error toast
      console.error('Failed to send message:', error);
    },
  });

  // Edit message
  const editMessage = useMutation({
    mutationFn: async ({ messageId, content }: { messageId: string; content: string }) => {
      return api.messages.update(messageId, { content });
    },
    onMutate: async ({ messageId, content }) => {
      await queryClient.cancelQueries({ queryKey: ['messages', channelId] });

      // Optimistic update
      queryClient.setQueryData(['messages', channelId], (old: any) => {
        if (!old) return old;

        const newPages = old.pages.map((page: any) => ({
          ...page,
          data: page.data.map((m: any) =>
            m.id === messageId ? { ...m, content, editedAt: new Date().toISOString() } : m
          ),
        }));

        return { ...old, pages: newPages };
      });
    },
  });

  // Delete message
  const deleteMessage = useMutation({
    mutationFn: async (messageId: string) => {
      return api.messages.delete(messageId);
    },
    onMutate: async (messageId) => {
      await queryClient.cancelQueries({ queryKey: ['messages', channelId] });

      // Optimistic remove
      queryClient.setQueryData(['messages', channelId], (old: any) => {
        if (!old) return old;

        const newPages = old.pages.map((page: any) => ({
          ...page,
          data: page.data.filter((m: any) => m.id !== messageId),
        }));

        return { ...old, pages: newPages };
      });
    },
  });

  // Add reaction
  const addReaction = useMutation({
    mutationFn: async ({ messageId, emoji }: { messageId: string; emoji: string }) => {
      return api.messages.addReaction(messageId, emoji);
    },
  });

  // Remove reaction
  const removeReaction = useMutation({
    mutationFn: async ({ messageId, emoji }: { messageId: string; emoji: string }) => {
      return api.messages.removeReaction(messageId, emoji);
    },
  });

  // Combine fetched messages with pending (optimistic) messages
  const allMessages = useCallback(() => {
    const fetchedMessages = messagesQuery.data?.pages.flatMap(p => p.data) ?? [];
    const pending = Array.from(pendingMessages.values());
    return [...pending, ...fetchedMessages];
  }, [messagesQuery.data, pendingMessages]);

  return {
    messages: allMessages(),
    isLoading: messagesQuery.isLoading,
    isFetchingMore: messagesQuery.isFetchingNextPage,
    hasMore: messagesQuery.hasNextPage,
    fetchMore: messagesQuery.fetchNextPage,
    sendMessage,
    editMessage,
    deleteMessage,
    addReaction,
    removeReaction,
  };
}

// Helper functions
function createOptimisticMessage(content: string, tempId: string): MessagePayload {
  const user = useAuthStore.getState().user!;
  
  return {
    id: tempId,
    channelId: '', // Will be set by component
    parentId: null,
    user: {
      id: user.id,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
    },
    content,
    contentHtml: `<p>${content}</p>`,
    attachments: [],
    reactions: [],
    threadCount: 0,
    elevatedTo: null,
    createdAt: new Date().toISOString(),
    editedAt: null,
    _isPending: true, // Internal flag for UI
  };
}

function updateMessageReaction(
  queryClient: any,
  channelId: string,
  data: ReactionPayload,
  action: 'add' | 'remove'
) {
  queryClient.setQueryData(['messages', channelId], (old: any) => {
    if (!old) return old;

    const newPages = old.pages.map((page: any) => ({
      ...page,
      data: page.data.map((m: any) => {
        if (m.id !== data.messageId) return m;

        let reactions = [...m.reactions];
        const existingIdx = reactions.findIndex((r: any) => r.emoji === data.emoji);

        if (action === 'add') {
          if (existingIdx >= 0) {
            reactions[existingIdx] = {
              ...reactions[existingIdx],
              count: reactions[existingIdx].count + 1,
              users: [...reactions[existingIdx].users, data.userId],
            };
          } else {
            reactions.push({
              emoji: data.emoji,
              count: 1,
              users: [data.userId],
            });
          }
        } else {
          if (existingIdx >= 0) {
            if (reactions[existingIdx].count === 1) {
              reactions = reactions.filter((_, i) => i !== existingIdx);
            } else {
              reactions[existingIdx] = {
                ...reactions[existingIdx],
                count: reactions[existingIdx].count - 1,
                users: reactions[existingIdx].users.filter((u: string) => u !== data.userId),
              };
            }
          }
        }

        return { ...m, reactions };
      }),
    }));

    return { ...old, pages: newPages };
  });
}
```

### 2.3 Typing Indicator Hook

```typescript
// src/hooks/use-typing.ts
import { useState, useEffect, useRef, useCallback } from 'react';
import { useSocket } from './use-socket';

interface TypingUser {
  userId: string;
  displayName: string;
}

export function useTyping(channelId: string) {
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const { startTyping, stopTyping, on } = useSocket();
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isTypingRef = useRef(false);

  // Listen for typing updates
  useEffect(() => {
    const unsubscribe = on('typing:update', (data) => {
      if (data.channelId === channelId) {
        setTypingUsers(data.users);
      }
    });

    return () => {
      unsubscribe();
      setTypingUsers([]);
    };
  }, [channelId, on]);

  // Debounced typing handler
  const handleTyping = useCallback(() => {
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      startTyping(channelId);
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set new timeout to stop typing after 3 seconds of inactivity
    typingTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;
      stopTyping(channelId);
    }, 3000);
  }, [channelId, startTyping, stopTyping]);

  // Stop typing immediately (on send or blur)
  const handleStopTyping = useCallback(() => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    if (isTypingRef.current) {
      isTypingRef.current = false;
      stopTyping(channelId);
    }
  }, [channelId, stopTyping]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (isTypingRef.current) {
        stopTyping(channelId);
      }
    };
  }, [channelId, stopTyping]);

  return {
    typingUsers,
    handleTyping,
    handleStopTyping,
  };
}
```

### 2.4 Presence Hook

```typescript
// src/hooks/use-presence.ts
import { useState, useEffect, useCallback } from 'react';
import { useSocket } from './use-socket';
import { create } from 'zustand';

interface PresenceState {
  presenceMap: Map<string, { status: string; lastSeen: number }>;
  setPresence: (userId: string, data: { status: string; lastSeen: number }) => void;
  setBulkPresence: (items: Array<{ userId: string; status: string; lastSeen: number }>) => void;
}

export const usePresenceStore = create<PresenceState>((set) => ({
  presenceMap: new Map(),
  setPresence: (userId, data) =>
    set((state) => {
      const newMap = new Map(state.presenceMap);
      newMap.set(userId, data);
      return { presenceMap: newMap };
    }),
  setBulkPresence: (items) =>
    set((state) => {
      const newMap = new Map(state.presenceMap);
      for (const item of items) {
        newMap.set(item.userId, { status: item.status, lastSeen: item.lastSeen });
      }
      return { presenceMap: newMap };
    }),
}));

export function usePresence() {
  const { on, updatePresence } = useSocket();
  const { setPresence, setBulkPresence, presenceMap } = usePresenceStore();

  useEffect(() => {
    // Handle individual presence updates
    const unsubSingle = on('presence:update', (data) => {
      setPresence(data.userId, { status: data.status, lastSeen: data.lastSeen });
    });

    // Handle bulk presence (on initial connection)
    const unsubBulk = on('presence:bulk', (items) => {
      setBulkPresence(items);
    });

    return () => {
      unsubSingle();
      unsubBulk();
    };
  }, [on, setPresence, setBulkPresence]);

  // Auto-detect away status based on page visibility
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        updatePresence('away');
      } else {
        updatePresence('online');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [updatePresence]);

  const getUserPresence = useCallback((userId: string) => {
    return presenceMap.get(userId) ?? { status: 'offline', lastSeen: 0 };
  }, [presenceMap]);

  const isUserOnline = useCallback((userId: string) => {
    const presence = presenceMap.get(userId);
    return presence?.status === 'online' || presence?.status === 'away';
  }, [presenceMap]);

  return {
    presenceMap,
    getUserPresence,
    isUserOnline,
    updatePresence,
  };
}
```

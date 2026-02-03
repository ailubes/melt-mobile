# CollabCreate - Technical Architecture & Feature Design

## Document Overview

This document provides comprehensive technical architecture and feature specifications for a collaborative product creation platform that bridges real-time chat with structured project management.

---

## 1. System Architecture Overview

### 1.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                    │
├─────────────────┬─────────────────┬─────────────────┬───────────────────────┤
│   Web App       │   Mobile Web    │   Desktop App   │   Mobile Apps         │
│   (React/Next)  │   (PWA)         │   (Electron)    │   (React Native)      │
└────────┬────────┴────────┬────────┴────────┬────────┴───────────┬───────────┘
         │                 │                 │                    │
         └─────────────────┴────────┬────────┴────────────────────┘
                                    │
                          ┌─────────▼─────────┐
                          │   API Gateway     │
                          │   (Rate Limiting, │
                          │    Auth, Routing) │
                          └─────────┬─────────┘
                                    │
         ┌──────────────────────────┼──────────────────────────┐
         │                          │                          │
┌────────▼────────┐      ┌──────────▼──────────┐    ┌─────────▼─────────┐
│  REST API       │      │  WebSocket Server   │    │  Background Jobs  │
│  (Node.js/Go)   │      │  (Socket.io/WS)     │    │  (Bull/Redis)     │
│                 │      │                     │    │                   │
│  - Auth         │      │  - Real-time chat   │    │  - File processing│
│  - CRUD ops     │      │  - Presence         │    │  - Notifications  │
│  - File upload  │      │  - Typing indicators│    │  - Search indexing│
│  - Search       │      │  - Live updates     │    │  - Cleanup jobs   │
└────────┬────────┘      └──────────┬──────────┘    └─────────┬─────────┘
         │                          │                          │
         └──────────────────────────┼──────────────────────────┘
                                    │
                    ┌───────────────┼───────────────┐
                    │               │               │
           ┌────────▼────┐  ┌───────▼───────┐  ┌───▼───┐
           │ PostgreSQL  │  │    Redis      │  │  S3   │
           │             │  │               │  │  /R2  │
           │ - Users     │  │ - Sessions    │  │       │
           │ - Projects  │  │ - Cache       │  │ Files │
           │ - Messages  │  │ - Pub/Sub     │  │ Assets│
           │ - Tasks     │  │ - Rate limits │  │       │
           │ - Files meta│  │ - Presence    │  │       │
           └─────────────┘  └───────────────┘  └───────┘
```

### 1.2 Technology Stack Decisions

| Layer | Technology | Rationale |
|-------|------------|-----------|
| Frontend | Next.js 14 (App Router) | SSR for SEO, excellent DX, React ecosystem |
| Mobile | React Native + Expo | Code sharing with web, rapid development |
| API | Node.js + Fastify | Performance, WebSocket native support, JS ecosystem |
| Real-time | Socket.io | Mature, fallback support, rooms/namespaces |
| Database | PostgreSQL 16 | JSONB for flexibility, full-text search, reliability |
| Cache/Pub-Sub | Redis 7 | Presence, caching, job queues, pub/sub for scaling |
| File Storage | Cloudflare R2 | S3-compatible, no egress fees, global CDN |
| Search | Meilisearch | Fast, typo-tolerant, easy setup (or pg_trgm for MVP) |
| Background Jobs | BullMQ | Redis-based, reliable, good monitoring |
| Auth | Better-Auth or Lucia | Modern, flexible, self-hosted |
| Deployment | Railway / Fly.io | Simple scaling, good DX for small teams |

---

## 2. Database Schema Design

### 2.1 Core Entities

```sql
-- Organizations (for team tier)
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    plan VARCHAR(50) DEFAULT 'free', -- free, pro, team
    storage_used_bytes BIGINT DEFAULT 0,
    storage_limit_bytes BIGINT DEFAULT 1073741824, -- 1GB default
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    email_verified BOOLEAN DEFAULT FALSE,
    password_hash VARCHAR(255), -- NULL if OAuth only
    display_name VARCHAR(100) NOT NULL,
    avatar_url VARCHAR(500),
    status VARCHAR(50) DEFAULT 'active', -- active, suspended, deleted
    preferences JSONB DEFAULT '{
        "notifications": {
            "email": true,
            "push": true,
            "mentions_only": false
        },
        "theme": "system",
        "compact_mode": false
    }',
    last_seen_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Organization Memberships
CREATE TABLE org_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(50) DEFAULT 'member', -- owner, admin, member
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(org_id, user_id)
);

-- Projects
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    slug VARCHAR(100) NOT NULL,
    icon VARCHAR(50), -- emoji or icon identifier
    color VARCHAR(7), -- hex color
    status VARCHAR(50) DEFAULT 'active', -- active, archived, completed
    phase VARCHAR(50) DEFAULT 'ideation', -- ideation, definition, execution, review, completed
    settings JSONB DEFAULT '{
        "default_channel_id": null,
        "allow_guest_access": false
    }',
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    archived_at TIMESTAMPTZ,
    UNIQUE(org_id, slug)
);

-- Project Memberships
CREATE TABLE project_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(50) DEFAULT 'member', -- owner, admin, member, guest
    notification_level VARCHAR(50) DEFAULT 'all', -- all, mentions, none
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, user_id)
);

-- Channels (within projects)
CREATE TABLE channels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    description TEXT,
    channel_type VARCHAR(50) DEFAULT 'chat', -- chat, announcements, tasks
    is_default BOOLEAN DEFAULT FALSE,
    is_archived BOOLEAN DEFAULT FALSE,
    settings JSONB DEFAULT '{}',
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, slug)
);

-- Messages
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id UUID REFERENCES channels(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    parent_id UUID REFERENCES messages(id) ON DELETE CASCADE, -- for threads
    
    -- Content
    content TEXT NOT NULL,
    content_html TEXT, -- rendered HTML for rich text
    content_type VARCHAR(50) DEFAULT 'text', -- text, system, ai_summary
    
    -- Metadata
    metadata JSONB DEFAULT '{}', -- mentions, links, etc.
    
    -- Elevation tracking (when message becomes task/note/decision)
    elevated_to JSONB DEFAULT NULL, -- {"type": "task", "id": "uuid"} 
    
    -- Edit history
    edited_at TIMESTAMPTZ,
    edit_count INT DEFAULT 0,
    
    -- Soft delete
    deleted_at TIMESTAMPTZ,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Search vector
    search_vector TSVECTOR GENERATED ALWAYS AS (
        setweight(to_tsvector('english', coalesce(content, '')), 'A')
    ) STORED
);

-- Message Attachments (separate for query efficiency)
CREATE TABLE message_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
    file_id UUID REFERENCES files(id) ON DELETE SET NULL,
    attachment_type VARCHAR(50), -- file, link, embed
    url VARCHAR(1000), -- for links
    embed_data JSONB, -- for link previews
    position INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Message Reactions
CREATE TABLE message_reactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    emoji VARCHAR(50) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(message_id, user_id, emoji)
);

-- Read receipts / Last read tracking
CREATE TABLE channel_read_states (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id UUID REFERENCES channels(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    last_read_message_id UUID REFERENCES messages(id),
    last_read_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(channel_id, user_id)
);

-- Files
CREATE TABLE files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- File info
    original_name VARCHAR(500) NOT NULL,
    storage_key VARCHAR(500) NOT NULL, -- S3/R2 key
    mime_type VARCHAR(100),
    size_bytes BIGINT NOT NULL,
    
    -- Processing
    status VARCHAR(50) DEFAULT 'processing', -- processing, ready, failed
    thumbnail_key VARCHAR(500), -- for images/documents
    preview_data JSONB, -- dimensions, duration, page count, etc.
    
    -- Organization
    folder_path VARCHAR(500) DEFAULT '/',
    tags TEXT[] DEFAULT '{}',
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Tasks
CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    channel_id UUID REFERENCES channels(id) ON DELETE SET NULL,
    
    -- Content
    title VARCHAR(500) NOT NULL,
    description TEXT,
    description_html TEXT,
    
    -- Status & Priority
    status VARCHAR(50) DEFAULT 'todo', -- todo, in_progress, review, done, cancelled
    priority VARCHAR(50) DEFAULT 'medium', -- low, medium, high, urgent
    
    -- Assignment
    assignee_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- Dates
    due_date DATE,
    due_time TIME,
    completed_at TIMESTAMPTZ,
    
    -- Source tracking (which message created this)
    source_message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
    
    -- Position for manual ordering
    position FLOAT DEFAULT 0,
    
    -- Metadata
    labels TEXT[] DEFAULT '{}',
    checklist JSONB DEFAULT '[]', -- [{id, text, completed}]
    
    -- Created/Updated
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Task Comments (link back to messages for continuity)
CREATE TABLE task_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Notes
CREATE TABLE notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    
    -- Content
    title VARCHAR(500) NOT NULL,
    content TEXT,
    content_html TEXT,
    content_type VARCHAR(50) DEFAULT 'markdown', -- markdown, rich_text
    
    -- Organization
    folder_path VARCHAR(500) DEFAULT '/',
    tags TEXT[] DEFAULT '{}',
    is_pinned BOOLEAN DEFAULT FALSE,
    
    -- Source tracking
    source_message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
    
    -- Collaboration
    last_edited_by UUID REFERENCES users(id),
    
    -- Timestamps
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Decisions (elevated from chat)
CREATE TABLE decisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    channel_id UUID REFERENCES channels(id) ON DELETE SET NULL,
    
    -- Content
    title VARCHAR(500) NOT NULL,
    description TEXT,
    context TEXT, -- why this decision was made
    
    -- Decision details
    decided_by UUID REFERENCES users(id),
    decided_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Categorization
    category VARCHAR(100), -- design, technical, business, etc.
    tags TEXT[] DEFAULT '{}',
    
    -- Source tracking
    source_message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
    related_message_ids UUID[] DEFAULT '{}', -- discussion messages
    
    -- Status
    status VARCHAR(50) DEFAULT 'active', -- active, superseded, reversed
    superseded_by UUID REFERENCES decisions(id),
    
    -- Timestamps
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bookmarks (personal saves)
CREATE TABLE bookmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    
    -- What's bookmarked
    bookmarkable_type VARCHAR(50) NOT NULL, -- message, task, note, decision, file
    bookmarkable_id UUID NOT NULL,
    
    -- Organization
    collection VARCHAR(100) DEFAULT 'default',
    note TEXT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, bookmarkable_type, bookmarkable_id)
);

-- Activity Log (for timeline/history)
CREATE TABLE activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- What happened
    action VARCHAR(100) NOT NULL, -- created_task, completed_task, made_decision, etc.
    
    -- Reference to entity
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    
    -- Snapshot of relevant data at time of action
    data JSONB DEFAULT '{}',
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_messages_channel_created ON messages(channel_id, created_at DESC);
CREATE INDEX idx_messages_parent ON messages(parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX idx_messages_search ON messages USING GIN(search_vector);
CREATE INDEX idx_tasks_project_status ON tasks(project_id, status);
CREATE INDEX idx_tasks_assignee ON tasks(assignee_id) WHERE assignee_id IS NOT NULL;
CREATE INDEX idx_files_project ON files(project_id);
CREATE INDEX idx_files_org ON files(org_id);
CREATE INDEX idx_activities_project_created ON activities(project_id, created_at DESC);
CREATE INDEX idx_decisions_project ON decisions(project_id, decided_at DESC);
```

### 2.2 Key Schema Design Decisions

**1. Elevation Tracking**
Messages that become tasks/notes/decisions maintain a reference via `elevated_to` JSONB and the artifact maintains `source_message_id`. This creates bidirectional linking - you can see in chat that a message became a task, and in the task you can see its conversational origin.

**2. Soft Deletes**
Messages and files use `deleted_at` for soft deletes, preserving referential integrity and allowing recovery.

**3. JSONB for Flexibility**
Settings, preferences, metadata, and checklists use JSONB for schema flexibility without migration overhead.

**4. Search Vector**
PostgreSQL's built-in full-text search via `TSVECTOR` handles MVP search needs without additional infrastructure.

---

## 3. Real-Time Architecture

### 3.1 WebSocket Event Structure

```typescript
// Event types
type ServerToClientEvents = {
  // Messages
  'message:new': (data: MessagePayload) => void;
  'message:updated': (data: MessagePayload) => void;
  'message:deleted': (data: { messageId: string; channelId: string }) => void;
  'message:reaction': (data: ReactionPayload) => void;
  
  // Presence
  'presence:update': (data: PresencePayload) => void;
  'typing:start': (data: { channelId: string; userId: string; userName: string }) => void;
  'typing:stop': (data: { channelId: string; userId: string }) => void;
  
  // Tasks
  'task:created': (data: TaskPayload) => void;
  'task:updated': (data: TaskPayload) => void;
  'task:deleted': (data: { taskId: string; projectId: string }) => void;
  
  // Decisions
  'decision:created': (data: DecisionPayload) => void;
  
  // Notifications
  'notification:new': (data: NotificationPayload) => void;
  
  // Errors
  'error': (data: { code: string; message: string }) => void;
};

type ClientToServerEvents = {
  // Channel subscription
  'channel:join': (channelId: string) => void;
  'channel:leave': (channelId: string) => void;
  
  // Project subscription  
  'project:join': (projectId: string) => void;
  'project:leave': (projectId: string) => void;
  
  // Typing
  'typing:start': (channelId: string) => void;
  'typing:stop': (channelId: string) => void;
  
  // Presence
  'presence:update': (status: 'online' | 'away' | 'dnd') => void;
  
  // Read receipts
  'channel:mark_read': (data: { channelId: string; messageId: string }) => void;
};
```

### 3.2 Connection & Room Management

```typescript
// Server-side room structure
// Each user joins:
// - user:{userId} - for direct notifications
// - org:{orgId} - for org-wide updates
// - project:{projectId} - for each active project
// - channel:{channelId} - for each open channel

class SocketManager {
  private io: Server;
  private redis: Redis;
  
  async handleConnection(socket: AuthenticatedSocket) {
    const userId = socket.user.id;
    
    // Join user's personal room
    socket.join(`user:${userId}`);
    
    // Update presence in Redis
    await this.redis.hset(`presence:${userId}`, {
      status: 'online',
      socketId: socket.id,
      connectedAt: Date.now()
    });
    
    // Load user's organizations and auto-join
    const orgs = await this.getUserOrgs(userId);
    for (const org of orgs) {
      socket.join(`org:${org.id}`);
    }
    
    // Broadcast presence to relevant rooms
    this.broadcastPresence(userId, 'online');
    
    // Handle disconnect
    socket.on('disconnect', () => this.handleDisconnect(socket));
  }
  
  async handleChannelJoin(socket: AuthenticatedSocket, channelId: string) {
    // Verify access
    const hasAccess = await this.verifyChannelAccess(socket.user.id, channelId);
    if (!hasAccess) {
      socket.emit('error', { code: 'FORBIDDEN', message: 'No access to channel' });
      return;
    }
    
    socket.join(`channel:${channelId}`);
    
    // Track active channel for presence
    await this.redis.hset(`user_state:${socket.user.id}`, 'activeChannel', channelId);
  }
  
  async broadcastMessage(channelId: string, message: MessagePayload) {
    this.io.to(`channel:${channelId}`).emit('message:new', message);
    
    // Also notify project room for users who might have notifications
    // but aren't actively viewing the channel
    const channel = await this.getChannel(channelId);
    this.io.to(`project:${channel.projectId}`).emit('channel:activity', {
      channelId,
      preview: message.content.substring(0, 100),
      userId: message.userId
    });
  }
}
```

### 3.3 Scaling Strategy

For horizontal scaling (multiple server instances):

```typescript
// Using Redis adapter for Socket.io
import { createAdapter } from '@socket.io/redis-adapter';

const pubClient = createClient({ url: process.env.REDIS_URL });
const subClient = pubClient.duplicate();

io.adapter(createAdapter(pubClient, subClient));

// All socket events are now broadcast across all server instances
// via Redis pub/sub
```

---

## 4. Feature Specifications

### 4.1 Message Elevation System

The core differentiator - turning chat into structured artifacts.

#### 4.1.1 UI/UX Flow

```
┌─────────────────────────────────────────────────────────────────┐
│ Message in Chat                                                  │
├─────────────────────────────────────────────────────────────────┤
│ ┌─────┐                                                         │
│ │ 👤  │  Maria: Let's go with the blue hoodie design, price     │
│ └─────┘  point $45, sizes S-XXL                                 │
│                                                                  │
│          [React 👍] [Reply] [•••]  ←── More actions menu        │
└─────────────────────────────────────────────────────────────────┘

Click [•••] opens:
┌──────────────────────┐
│ 📋 Copy text         │
│ 🔖 Bookmark          │
│ ─────────────────    │
│ ✅ Create Task       │  ←── Elevation actions
│ 📝 Save as Note      │
│ ⚡ Mark as Decision  │
│ 📁 Add to Assets     │
│ ─────────────────    │
│ 🔗 Copy link         │
│ 🗑️ Delete            │
└──────────────────────┘
```

#### 4.1.2 "Create Task" Modal

```typescript
interface CreateTaskFromMessageProps {
  sourceMessage: Message;
  channelId: string;
  projectId: string;
}

// Pre-populated from message analysis
interface TaskDraft {
  title: string;           // AI-suggested or first line of message
  description: string;     // Full message content
  suggestedAssignee?: string; // If someone was @mentioned
  suggestedDueDate?: Date;   // If date mentioned in message
  relatedMessages: string[]; // Thread context if applicable
}
```

**Modal UI:**
```
┌─────────────────────────────────────────────────────────────────┐
│ Create Task from Message                                    [X] │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│ Title                                                           │
│ ┌─────────────────────────────────────────────────────────────┐ │
│ │ Finalize blue hoodie design specs                           │ │
│ └─────────────────────────────────────────────────────────────┘ │
│                                                                  │
│ Description                                                      │
│ ┌─────────────────────────────────────────────────────────────┐ │
│ │ Blue hoodie design, price point $45, sizes S-XXL            │ │
│ │                                                             │ │
│ │ 📎 From conversation in #designs                            │ │
│ └─────────────────────────────────────────────────────────────┘ │
│                                                                  │
│ Assignee                    Due Date                            │
│ ┌───────────────────┐       ┌───────────────────┐              │
│ │ 👤 Maria      ▼   │       │ 📅 Select date    │              │
│ └───────────────────┘       └───────────────────┘              │
│                                                                  │
│ Priority                                                         │
│ ○ Low  ● Medium  ○ High  ○ Urgent                              │
│                                                                  │
│                              [Cancel]  [Create Task]            │
└─────────────────────────────────────────────────────────────────┘
```

#### 4.1.3 Post-Elevation Display

After elevation, the original message shows an indicator:

```
┌─────────────────────────────────────────────────────────────────┐
│ ┌─────┐                                                         │
│ │ 👤  │  Maria: Let's go with the blue hoodie design, price     │
│ └─────┘  point $45, sizes S-XXL                                 │
│                                                                  │
│          ┌──────────────────────────────────────────┐           │
│          │ ✅ Created task: Finalize blue hoodie... │ ← Link    │
│          └──────────────────────────────────────────┘           │
└─────────────────────────────────────────────────────────────────┘
```

### 4.2 "Mark as Decision" Feature

Decisions are particularly important - they capture the "why" and "what" of project direction.

#### 4.2.1 Decision Creation Flow

```typescript
interface DecisionDraft {
  title: string;              // The decision itself
  description: string;        // Details
  context: string;            // Why this decision was made
  category: DecisionCategory; // design, technical, business, etc.
  relatedMessages: string[];  // Discussion that led to this
  decidedBy: string;          // Who made the call
}

type DecisionCategory = 
  | 'design'
  | 'technical'  
  | 'business'
  | 'pricing'
  | 'timeline'
  | 'scope'
  | 'other';
```

**Modal UI:**
```
┌─────────────────────────────────────────────────────────────────┐
│ Mark as Decision                                            [X] │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│ Decision                                                        │
│ ┌─────────────────────────────────────────────────────────────┐ │
│ │ Blue hoodie design selected at $45 price point              │ │
│ └─────────────────────────────────────────────────────────────┘ │
│                                                                  │
│ Context (why was this decided?)                                 │
│ ┌─────────────────────────────────────────────────────────────┐ │
│ │ Based on team vote and supplier pricing. Blue matches team  │ │
│ │ colors and $45 leaves good margin.                          │ │
│ └─────────────────────────────────────────────────────────────┘ │
│                                                                  │
│ Category                    Made by                             │
│ ┌───────────────────┐       ┌───────────────────┐              │
│ │ 🎨 Design     ▼   │       │ 👤 Maria      ▼   │              │
│ └───────────────────┘       └───────────────────┘              │
│                                                                  │
│ ☑️ Include 3 related messages from thread                       │
│                                                                  │
│                           [Cancel]  [Record Decision]           │
└─────────────────────────────────────────────────────────────────┘
```

#### 4.2.2 Decisions View

Project sidebar includes a "Decisions" panel:

```
┌─────────────────────────────────────────────────────────────────┐
│ Decisions                                    [+ New] [Filter ▼] │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│ 🎨 DESIGN                                                       │
│ ├─ ⚡ Blue hoodie design selected at $45           Jan 15       │
│ │     Made by Maria • View context →                            │
│ └─ ⚡ Logo placement: centered front               Jan 12       │
│       Made by Alex • View context →                             │
│                                                                  │
│ 💰 PRICING                                                       │
│ └─ ⚡ Wholesale minimum: 50 units                  Jan 10       │
│       Made by Maria • View context →                            │
│                                                                  │
│ 📦 SCOPE                                                        │
│ └─ ⚡ Launch with 3 products (hoodie, tee, cap)    Jan 8        │
│       Made by Team • View context →                             │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 4.3 Task Management

#### 4.3.1 Task Board View

```
┌─────────────────────────────────────────────────────────────────┐
│ Tasks                              [List | Board]  [+ New Task] │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│ TODO (4)           IN PROGRESS (2)      DONE (8)                │
│ ┌─────────────┐    ┌─────────────┐     ┌─────────────┐         │
│ │ Contact     │    │ Finalize    │     │ ✓ Choose   │         │
│ │ printer     │    │ hoodie      │     │   supplier │          │
│ │ 👤 Maria    │    │ design      │     │ 👤 Alex    │          │
│ │ 📅 Jan 20   │    │ 👤 Maria    │     │ ✓ Jan 10  │          │
│ │ 🔴 High     │    │ 📅 Jan 18   │     └─────────────┘         │
│ │             │    └─────────────┘     ┌─────────────┐         │
│ │ 💬 From     │    ┌─────────────┐     │ ✓ Set up  │          │
│ │ #suppliers  │    │ Get size    │     │   project  │          │
│ └─────────────┘    │ samples     │     │ 👤 Maria   │          │
│ ┌─────────────┐    │ 👤 Alex     │     │ ✓ Jan 5   │          │
│ │ Review      │    │ 📅 Jan 22   │     └─────────────┘         │
│ │ mockups     │    └─────────────┘     ┌─────────────┐         │
│ │ 👤 --       │                        │ ...        │          │
│ │ 📅 Jan 21   │                        └─────────────┘         │
│ └─────────────┘                                                 │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

#### 4.3.2 Task Detail Slide-Over

```
┌─────────────────────────────────────────────────────────────────┐
│ ← Back                                              [•••] [X]   │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│ ┌─────────────────────────────────────────────────────────────┐ │
│ │ ☐ Finalize blue hoodie design specs                        │ │
│ └─────────────────────────────────────────────────────────────┘ │
│                                                                  │
│ Status: In Progress ▼    Priority: 🟡 Medium ▼                  │
│                                                                  │
│ Assignee              Due Date                                  │
│ 👤 Maria              📅 January 18, 2025                       │
│                                                                  │
│ ─────────────────────────────────────────────────────────────   │
│                                                                  │
│ Description                                                      │
│ ┌─────────────────────────────────────────────────────────────┐ │
│ │ Blue hoodie design, price point $45, sizes S-XXL            │ │
│ │                                                             │ │
│ │ Checklist:                                                  │ │
│ │ ☑️ Confirm Pantone color code                               │ │
│ │ ☐ Get print file from designer                             │ │
│ │ ☐ Review sizing chart                                      │ │
│ └─────────────────────────────────────────────────────────────┘ │
│                                                                  │
│ ─────────────────────────────────────────────────────────────   │
│                                                                  │
│ 💬 From conversation                                            │
│ ┌─────────────────────────────────────────────────────────────┐ │
│ │ Maria in #designs • Jan 15                                  │ │
│ │ "Let's go with the blue hoodie design, price point $45..."  │ │
│ │                                           [View in chat →]  │ │
│ └─────────────────────────────────────────────────────────────┘ │
│                                                                  │
│ Activity                                                         │
│ • Maria added checklist item "Review sizing chart" - 2h ago     │
│ • Maria changed status to In Progress - 1d ago                  │
│ • Alex created this task from message - 3d ago                  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 4.4 Search System

#### 4.4.1 Global Search

```
┌─────────────────────────────────────────────────────────────────┐
│ 🔍 Search everything...                                    ⌘K  │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ 🔍 blue hoodie                                              [X] │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│ Filters: [All ▼] [Any time ▼] [Anyone ▼]                       │
│                                                                  │
│ ─────────────────────────────────────────────────────────────   │
│                                                                  │
│ DECISIONS (1)                                                   │
│ ┌─────────────────────────────────────────────────────────────┐ │
│ │ ⚡ Blue hoodie design selected at $45 price point          │ │
│ │    Made by Maria • Jan 15                                   │ │
│ └─────────────────────────────────────────────────────────────┘ │
│                                                                  │
│ TASKS (2)                                                       │
│ ┌─────────────────────────────────────────────────────────────┐ │
│ │ ✅ Finalize blue hoodie design specs                       │ │
│ │    Assigned to Maria • Due Jan 18 • In Progress             │ │
│ └─────────────────────────────────────────────────────────────┘ │
│ ┌─────────────────────────────────────────────────────────────┐ │
│ │ ☐ Order blue hoodie samples                                │ │
│ │    Assigned to Alex • Due Jan 25 • Todo                     │ │
│ └─────────────────────────────────────────────────────────────┘ │
│                                                                  │
│ MESSAGES (12)                                                   │
│ ┌─────────────────────────────────────────────────────────────┐ │
│ │ Maria in #designs • Jan 15                                  │ │
│ │ "Let's go with the blue hoodie design..."                   │ │
│ └─────────────────────────────────────────────────────────────┘ │
│ ┌─────────────────────────────────────────────────────────────┐ │
│ │ Alex in #designs • Jan 14                                   │ │
│ │ "I prefer the blue hoodie over the black one because..."    │ │
│ └─────────────────────────────────────────────────────────────┘ │
│ [Show 10 more messages...]                                      │
│                                                                  │
│ FILES (3)                                                       │
│ ┌───────────┐ ┌───────────┐ ┌───────────┐                      │
│ │ 🖼️        │ │ 🖼️        │ │ 📄        │                      │
│ │ hoodie-   │ │ hoodie-   │ │ hoodie-   │                      │
│ │ blue-v1   │ │ blue-v2   │ │ specs.pdf │                      │
│ └───────────┘ └───────────┘ └───────────┘                      │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

#### 4.4.2 Search Implementation

```typescript
// Unified search across all entity types
interface SearchRequest {
  query: string;
  projectId?: string;
  filters?: {
    types?: ('message' | 'task' | 'note' | 'decision' | 'file')[];
    dateRange?: { start: Date; end: Date };
    userId?: string;
    channelId?: string;
  };
  limit?: number;
  offset?: number;
}

interface SearchResult {
  type: 'message' | 'task' | 'note' | 'decision' | 'file';
  id: string;
  score: number;
  highlight: string; // Highlighted matching text
  data: Message | Task | Note | Decision | File;
  context?: {
    channelName?: string;
    projectName?: string;
    userName?: string;
  };
}

// PostgreSQL full-text search query
const searchQuery = `
  WITH search_results AS (
    -- Search messages
    SELECT 
      'message' as type,
      id,
      ts_rank(search_vector, plainto_tsquery('english', $1)) as score,
      ts_headline('english', content, plainto_tsquery('english', $1),
        'StartSel=<mark>, StopSel=</mark>, MaxWords=50, MinWords=20'
      ) as highlight,
      created_at,
      channel_id,
      user_id
    FROM messages
    WHERE search_vector @@ plainto_tsquery('english', $1)
      AND channel_id IN (SELECT id FROM channels WHERE project_id = $2)
      AND deleted_at IS NULL
    
    UNION ALL
    
    -- Search tasks
    SELECT 
      'task' as type,
      id,
      ts_rank(
        setweight(to_tsvector('english', title), 'A') ||
        setweight(to_tsvector('english', coalesce(description, '')), 'B'),
        plainto_tsquery('english', $1)
      ) as score,
      ts_headline('english', title || ' ' || coalesce(description, ''), 
        plainto_tsquery('english', $1),
        'StartSel=<mark>, StopSel=</mark>, MaxWords=50'
      ) as highlight,
      created_at,
      NULL as channel_id,
      created_by as user_id
    FROM tasks
    WHERE (
      to_tsvector('english', title) || 
      to_tsvector('english', coalesce(description, ''))
    ) @@ plainto_tsquery('english', $1)
      AND project_id = $2
    
    -- ... similar for notes, decisions, files
  )
  SELECT * FROM search_results
  ORDER BY score DESC, created_at DESC
  LIMIT $3 OFFSET $4
`;
```

### 4.5 File & Asset Management

#### 4.5.1 File Upload Pipeline

```typescript
// Upload flow
async function handleFileUpload(
  file: Express.Multer.File,
  context: { orgId: string; projectId: string; userId: string; messageId?: string }
): Promise<FileRecord> {
  
  // 1. Check storage quota
  const org = await db.organizations.findById(context.orgId);
  if (org.storage_used_bytes + file.size > org.storage_limit_bytes) {
    throw new StorageQuotaExceededError();
  }
  
  // 2. Generate storage key
  const fileId = generateUUID();
  const ext = path.extname(file.originalname);
  const storageKey = `${context.orgId}/${context.projectId}/${fileId}${ext}`;
  
  // 3. Upload to R2/S3
  await s3.putObject({
    Bucket: process.env.FILE_BUCKET,
    Key: storageKey,
    Body: file.buffer,
    ContentType: file.mimetype,
  });
  
  // 4. Create database record
  const fileRecord = await db.files.create({
    id: fileId,
    orgId: context.orgId,
    projectId: context.projectId,
    uploadedBy: context.userId,
    originalName: file.originalname,
    storageKey,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    status: 'processing',
  });
  
  // 5. Update org storage usage
  await db.organizations.incrementStorageUsed(context.orgId, file.size);
  
  // 6. Queue background processing
  await fileProcessingQueue.add('process-file', {
    fileId,
    storageKey,
    mimeType: file.mimetype,
  });
  
  return fileRecord;
}

// Background processor
fileProcessingQueue.process('process-file', async (job) => {
  const { fileId, storageKey, mimeType } = job.data;
  
  try {
    // Generate thumbnail for images
    if (mimeType.startsWith('image/')) {
      const thumbnail = await generateThumbnail(storageKey, {
        width: 400,
        height: 400,
        fit: 'inside',
      });
      
      const thumbnailKey = storageKey.replace(/(\.[^.]+)$/, '_thumb$1');
      await s3.putObject({
        Bucket: process.env.FILE_BUCKET,
        Key: thumbnailKey,
        Body: thumbnail,
      });
      
      // Get image dimensions
      const metadata = await sharp(await s3.getObject({ 
        Bucket: process.env.FILE_BUCKET, 
        Key: storageKey 
      }).Body).metadata();
      
      await db.files.update(fileId, {
        status: 'ready',
        thumbnailKey,
        previewData: {
          width: metadata.width,
          height: metadata.height,
        },
      });
    }
    
    // Generate preview for PDFs
    else if (mimeType === 'application/pdf') {
      const firstPage = await generatePdfPreview(storageKey);
      const previewKey = storageKey.replace('.pdf', '_preview.png');
      
      await s3.putObject({
        Bucket: process.env.FILE_BUCKET,
        Key: previewKey,
        Body: firstPage,
      });
      
      const pageCount = await getPdfPageCount(storageKey);
      
      await db.files.update(fileId, {
        status: 'ready',
        thumbnailKey: previewKey,
        previewData: { pageCount },
      });
    }
    
    // Other file types
    else {
      await db.files.update(fileId, { status: 'ready' });
    }
    
  } catch (error) {
    await db.files.update(fileId, { status: 'failed' });
    throw error;
  }
});
```

#### 4.5.2 Assets Library View

```
┌─────────────────────────────────────────────────────────────────┐
│ Assets                           [Upload ↑] [New Folder 📁]     │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│ 📁 / Designs / Hoodies                                          │
│                                                                  │
│ Filters: [All types ▼] [All tags ▼]        Sort: [Recent ▼]    │
│                                                                  │
│ ─────────────────────────────────────────────────────────────   │
│                                                                  │
│ ┌───────────┐ ┌───────────┐ ┌───────────┐ ┌───────────┐        │
│ │ 🖼️        │ │ 🖼️        │ │ 🖼️        │ │ 📄        │        │
│ │           │ │           │ │           │ │           │        │
│ │  [img]    │ │  [img]    │ │  [img]    │ │  [PDF]    │        │
│ │           │ │           │ │           │ │           │        │
│ │ hoodie-   │ │ hoodie-   │ │ hoodie-   │ │ size-     │        │
│ │ blue-v2   │ │ blue-v1   │ │ black-v1  │ │ chart.pdf │        │
│ │ ───────── │ │ ───────── │ │ ───────── │ │ ───────── │        │
│ │ 2.4 MB    │ │ 1.8 MB    │ │ 2.1 MB    │ │ 245 KB    │        │
│ │ Jan 16    │ │ Jan 14    │ │ Jan 14    │ │ Jan 12    │        │
│ └───────────┘ └───────────┘ └───────────┘ └───────────┘        │
│                                                                  │
│ ┌───────────┐ ┌───────────┐                                     │
│ │ 📁        │ │ 📁        │                                     │
│ │           │ │           │                                     │
│ │  Mockups  │ │  Final    │                                     │
│ │           │ │           │                                     │
│ │ 8 items   │ │ 3 items   │                                     │
│ └───────────┘ └───────────┘                                     │
│                                                                  │
│ Storage: 847 MB / 1 GB [════════════░░░░░░] 85%                │
│                                    [Upgrade for more →]         │
└─────────────────────────────────────────────────────────────────┘
```

---

## 5. API Design

### 5.1 REST API Structure

```
/api/v1
├── /auth
│   ├── POST   /register
│   ├── POST   /login
│   ├── POST   /logout
│   ├── POST   /refresh
│   └── POST   /forgot-password
│
├── /users
│   ├── GET    /me
│   ├── PATCH  /me
│   └── GET    /:id
│
├── /organizations
│   ├── GET    /                    # List user's orgs
│   ├── POST   /                    # Create org
│   ├── GET    /:orgId
│   ├── PATCH  /:orgId
│   ├── GET    /:orgId/members
│   ├── POST   /:orgId/members      # Invite member
│   └── DELETE /:orgId/members/:userId
│
├── /projects
│   ├── GET    /                    # List projects (query: orgId)
│   ├── POST   /
│   ├── GET    /:projectId
│   ├── PATCH  /:projectId
│   ├── DELETE /:projectId
│   ├── GET    /:projectId/members
│   └── POST   /:projectId/members
│
├── /channels
│   ├── GET    /                    # List channels (query: projectId)
│   ├── POST   /
│   ├── GET    /:channelId
│   ├── PATCH  /:channelId
│   └── DELETE /:channelId
│
├── /messages
│   ├── GET    /                    # List messages (query: channelId, before, after, limit)
│   ├── POST   /
│   ├── GET    /:messageId
│   ├── PATCH  /:messageId
│   ├── DELETE /:messageId
│   ├── POST   /:messageId/reactions
│   ├── DELETE /:messageId/reactions/:emoji
│   └── POST   /:messageId/elevate  # Convert to task/note/decision
│
├── /tasks
│   ├── GET    /                    # List tasks (query: projectId, status, assignee)
│   ├── POST   /
│   ├── GET    /:taskId
│   ├── PATCH  /:taskId
│   ├── DELETE /:taskId
│   └── POST   /:taskId/comments
│
├── /notes
│   ├── GET    /                    # List notes (query: projectId)
│   ├── POST   /
│   ├── GET    /:noteId
│   ├── PATCH  /:noteId
│   └── DELETE /:noteId
│
├── /decisions
│   ├── GET    /                    # List decisions (query: projectId, category)
│   ├── POST   /
│   ├── GET    /:decisionId
│   ├── PATCH  /:decisionId
│   └── POST   /:decisionId/supersede
│
├── /files
│   ├── GET    /                    # List files (query: projectId, folder)
│   ├── POST   /upload              # multipart upload
│   ├── GET    /:fileId
│   ├── GET    /:fileId/download    # Signed download URL
│   ├── PATCH  /:fileId             # Update metadata
│   └── DELETE /:fileId
│
├── /search
│   └── GET    /                    # Global search (query: q, projectId, types, etc.)
│
└── /activity
    └── GET    /                    # Activity feed (query: projectId)
```

### 5.2 Example API Responses

```typescript
// GET /api/v1/messages?channelId=xxx&limit=50&before=2025-01-15T10:00:00Z

{
  "data": [
    {
      "id": "msg_abc123",
      "channelId": "ch_xyz789",
      "user": {
        "id": "usr_def456",
        "displayName": "Maria",
        "avatarUrl": "https://..."
      },
      "content": "Let's go with the blue hoodie design, price point $45, sizes S-XXL",
      "contentHtml": "<p>Let's go with the blue hoodie design...</p>",
      "attachments": [],
      "reactions": [
        { "emoji": "👍", "count": 2, "users": ["usr_abc", "usr_def"] }
      ],
      "threadCount": 3,
      "elevatedTo": {
        "type": "decision",
        "id": "dec_ghi789",
        "title": "Blue hoodie design selected at $45 price point"
      },
      "createdAt": "2025-01-15T09:32:00Z",
      "editedAt": null
    },
    // ... more messages
  ],
  "pagination": {
    "hasMore": true,
    "nextCursor": "2025-01-15T08:00:00Z"
  }
}

// POST /api/v1/messages/:messageId/elevate
{
  "type": "task",
  "data": {
    "title": "Finalize blue hoodie design specs",
    "description": "Blue hoodie design, price point $45, sizes S-XXL",
    "assigneeId": "usr_def456",
    "dueDate": "2025-01-18",
    "priority": "medium"
  }
}

// Response
{
  "message": {
    "id": "msg_abc123",
    "elevatedTo": {
      "type": "task",
      "id": "tsk_jkl012"
    }
    // ... rest of message
  },
  "task": {
    "id": "tsk_jkl012",
    "title": "Finalize blue hoodie design specs",
    "status": "todo",
    "sourceMessageId": "msg_abc123",
    // ... rest of task
  }
}
```

---

## 6. Frontend Architecture

### 6.1 Component Structure

```
src/
├── app/                          # Next.js App Router
│   ├── (auth)/
│   │   ├── login/
│   │   └── register/
│   ├── (dashboard)/
│   │   ├── layout.tsx            # Main app shell
│   │   ├── [orgSlug]/
│   │   │   ├── page.tsx          # Org overview
│   │   │   ├── settings/
│   │   │   └── [projectSlug]/
│   │   │       ├── page.tsx      # Project view (chat + sidebar)
│   │   │       ├── tasks/
│   │   │       ├── notes/
│   │   │       ├── decisions/
│   │   │       ├── assets/
│   │   │       └── settings/
│   └── api/                      # API routes (if needed)
│
├── components/
│   ├── ui/                       # Base UI components (shadcn/ui style)
│   │   ├── button.tsx
│   │   ├── dialog.tsx
│   │   ├── dropdown-menu.tsx
│   │   └── ...
│   │
│   ├── chat/
│   │   ├── message-list.tsx
│   │   ├── message-item.tsx
│   │   ├── message-input.tsx
│   │   ├── message-actions.tsx
│   │   ├── thread-view.tsx
│   │   ├── typing-indicator.tsx
│   │   └── reactions-picker.tsx
│   │
│   ├── elevation/                # Message → artifact conversion
│   │   ├── elevate-menu.tsx
│   │   ├── create-task-modal.tsx
│   │   ├── create-note-modal.tsx
│   │   └── create-decision-modal.tsx
│   │
│   ├── tasks/
│   │   ├── task-board.tsx
│   │   ├── task-list.tsx
│   │   ├── task-card.tsx
│   │   ├── task-detail.tsx
│   │   └── task-filters.tsx
│   │
│   ├── files/
│   │   ├── file-upload.tsx
│   │   ├── file-grid.tsx
│   │   ├── file-preview.tsx
│   │   └── storage-indicator.tsx
│   │
│   ├── search/
│   │   ├── global-search.tsx
│   │   ├── search-results.tsx
│   │   └── search-filters.tsx
│   │
│   └── layout/
│       ├── sidebar.tsx
│       ├── project-nav.tsx
│       ├── channel-list.tsx
│       └── user-menu.tsx
│
├── hooks/
│   ├── use-socket.ts             # WebSocket connection
│   ├── use-messages.ts           # Message fetching & real-time
│   ├── use-presence.ts           # Online status
│   ├── use-typing.ts             # Typing indicators
│   └── use-search.ts
│
├── stores/                       # Zustand stores
│   ├── auth-store.ts
│   ├── project-store.ts
│   ├── channel-store.ts
│   ├── message-store.ts
│   └── ui-store.ts
│
├── lib/
│   ├── api-client.ts             # Fetch wrapper
│   ├── socket-client.ts          # Socket.io client
│   ├── utils.ts
│   └── validators.ts
│
└── types/
    ├── api.ts
    ├── models.ts
    └── socket.ts
```

### 6.2 State Management Strategy

```typescript
// Using Zustand for client state + React Query for server state

// stores/message-store.ts
import { create } from 'zustand';

interface MessageState {
  // Optimistic updates
  pendingMessages: Map<string, Message>;
  
  // Local UI state
  replyingTo: Message | null;
  editingMessageId: string | null;
  
  // Actions
  setReplyingTo: (message: Message | null) => void;
  setEditingMessage: (id: string | null) => void;
  addPendingMessage: (tempId: string, message: Message) => void;
  removePendingMessage: (tempId: string) => void;
}

export const useMessageStore = create<MessageState>((set) => ({
  pendingMessages: new Map(),
  replyingTo: null,
  editingMessageId: null,
  
  setReplyingTo: (message) => set({ replyingTo: message }),
  setEditingMessage: (id) => set({ editingMessageId: id }),
  
  addPendingMessage: (tempId, message) => 
    set((state) => {
      const newMap = new Map(state.pendingMessages);
      newMap.set(tempId, message);
      return { pendingMessages: newMap };
    }),
    
  removePendingMessage: (tempId) =>
    set((state) => {
      const newMap = new Map(state.pendingMessages);
      newMap.delete(tempId);
      return { pendingMessages: newMap };
    }),
}));

// hooks/use-messages.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export function useMessages(channelId: string) {
  const queryClient = useQueryClient();
  const socket = useSocket();
  
  // Fetch messages
  const query = useInfiniteQuery({
    queryKey: ['messages', channelId],
    queryFn: ({ pageParam }) => 
      api.messages.list({ channelId, before: pageParam, limit: 50 }),
    getNextPageParam: (lastPage) => 
      lastPage.pagination.hasMore ? lastPage.pagination.nextCursor : undefined,
  });
  
  // Real-time updates
  useEffect(() => {
    const handleNewMessage = (message: Message) => {
      queryClient.setQueryData(['messages', channelId], (old) => {
        // Add message to cache
        return addMessageToCache(old, message);
      });
    };
    
    socket.on('message:new', handleNewMessage);
    return () => socket.off('message:new', handleNewMessage);
  }, [channelId, socket, queryClient]);
  
  // Send message mutation
  const sendMessage = useMutation({
    mutationFn: (content: string) => api.messages.create({ channelId, content }),
    onMutate: async (content) => {
      // Optimistic update
      const tempId = `temp-${Date.now()}`;
      const optimisticMessage = createOptimisticMessage(content, tempId);
      useMessageStore.getState().addPendingMessage(tempId, optimisticMessage);
      return { tempId };
    },
    onSuccess: (data, _, context) => {
      useMessageStore.getState().removePendingMessage(context.tempId);
    },
    onError: (_, __, context) => {
      useMessageStore.getState().removePendingMessage(context.tempId);
      // Show error toast
    },
  });
  
  return { ...query, sendMessage };
}
```

---

## 7. Security Considerations

### 7.1 Authentication & Authorization

```typescript
// Middleware for API routes
async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  try {
    const session = await validateSession(token);
    req.user = session.user;
    req.session = session;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid session' });
  }
}

// Resource authorization
async function canAccessChannel(userId: string, channelId: string): Promise<boolean> {
  const channel = await db.channels.findById(channelId);
  if (!channel) return false;
  
  const membership = await db.projectMemberships.findOne({
    projectId: channel.projectId,
    userId,
  });
  
  return !!membership;
}

// Row-level security in PostgreSQL
CREATE POLICY channel_access ON messages
  FOR ALL
  TO authenticated_user
  USING (
    channel_id IN (
      SELECT c.id FROM channels c
      JOIN project_memberships pm ON pm.project_id = c.project_id
      WHERE pm.user_id = current_user_id()
    )
  );
```

### 7.2 File Security

```typescript
// Signed URLs for file access (expire in 1 hour)
async function getSignedDownloadUrl(fileId: string, userId: string): Promise<string> {
  const file = await db.files.findById(fileId);
  
  // Verify access
  const hasAccess = await canAccessFile(userId, file);
  if (!hasAccess) {
    throw new ForbiddenError();
  }
  
  const command = new GetObjectCommand({
    Bucket: process.env.FILE_BUCKET,
    Key: file.storageKey,
    ResponseContentDisposition: `attachment; filename="${file.originalName}"`,
  });
  
  return getSignedUrl(s3, command, { expiresIn: 3600 });
}
```

### 7.3 Rate Limiting

```typescript
// Redis-based rate limiting
const rateLimiters = {
  messages: new RateLimiter({
    keyPrefix: 'rl:messages',
    points: 30,        // 30 messages
    duration: 60,      // per minute
  }),
  
  uploads: new RateLimiter({
    keyPrefix: 'rl:uploads',
    points: 10,        // 10 uploads
    duration: 60,      // per minute
  }),
  
  search: new RateLimiter({
    keyPrefix: 'rl:search',
    points: 20,        // 20 searches
    duration: 60,      // per minute
  }),
};
```

---

## 8. MVP Implementation Roadmap

### Phase 1: Foundation (Weeks 1-3)
- [ ] Database schema setup
- [ ] Authentication system
- [ ] User registration/login
- [ ] Organization & project creation
- [ ] Basic channel CRUD

### Phase 2: Core Chat (Weeks 4-6)
- [ ] Message sending/receiving
- [ ] WebSocket integration
- [ ] Real-time updates
- [ ] Message threads
- [ ] Typing indicators
- [ ] Basic file uploads

### Phase 3: Elevation System (Weeks 7-8)
- [ ] "Create Task" from message
- [ ] "Save as Note" from message
- [ ] "Mark as Decision" from message
- [ ] Bidirectional linking (message ↔ artifact)

### Phase 4: Views & Search (Weeks 9-10)
- [ ] Task list/board views
- [ ] Notes view
- [ ] Decisions view
- [ ] Global search
- [ ] Assets library

### Phase 5: Polish & Launch Prep (Weeks 11-12)
- [ ] Storage quota tracking
- [ ] Onboarding flow
- [ ] Settings & preferences
- [ ] Bug fixes & performance
- [ ] Beta user testing

---

## 9. Appendix: Key Technical Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Monolith vs Microservices | Monolith | Simpler for MVP, can extract later |
| Real-time | Socket.io | Mature, handles reconnection, rooms |
| DB | PostgreSQL | Proven, full-text search, JSONB |
| File storage | Cloudflare R2 | S3-compatible, no egress fees |
| Auth | Self-hosted (Lucia/Better-Auth) | Control, no vendor lock-in |
| Frontend state | Zustand + React Query | Simple, performant, good DX |
| Deployment | Railway/Fly.io | Easy scaling, good pricing |

---

*Document version: 1.0*
*Last updated: January 2025*

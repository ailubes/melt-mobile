# 🫟 Melt - Database Schema & Migrations

## Overview

This document defines the complete PostgreSQL database schema for Melt, including:
- Table definitions with constraints
- Indexes for performance
- Migration files
- Seed data for development

---

## 1. Schema Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           MELT DATABASE SCHEMA                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────┐               │
│  │    users     │────<│org_memberships│>────│organizations │               │
│  └──────────────┘     └──────────────┘     └──────────────┘               │
│         │                                          │                        │
│         │              ┌──────────────┐           │                        │
│         └─────────────<│project_      │>──────────┘                        │
│                        │memberships   │                                     │
│         ┌──────────────└──────────────┘                                    │
│         │                     │                                             │
│         ▼                     ▼                                             │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────┐               │
│  │   projects   │────<│   channels   │────<│   messages   │               │
│  └──────────────┘     └──────────────┘     └──────────────┘               │
│         │                     │                    │                        │
│         │                     │                    ├────────────────┐       │
│         │                     │                    │                │       │
│         ▼                     ▼                    ▼                ▼       │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────┐ ┌──────────┐ │
│  │    tasks     │     │  decisions   │     │  reactions   │ │attachments│ │
│  └──────────────┘     └──────────────┘     └──────────────┘ └──────────┘ │
│         │                     │                                             │
│         ▼                     │                                             │
│  ┌──────────────┐            │              ┌──────────────┐               │
│  │task_comments │            │              │    files     │               │
│  └──────────────┘            │              └──────────────┘               │
│                              │                     │                        │
│  ┌──────────────┐            │              ┌──────────────┐               │
│  │    notes     │────────────┴──────────────│  activities  │               │
│  └──────────────┘                           └──────────────┘               │
│                                                                             │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────┐               │
│  │notifications │     │push_tokens   │     │read_states   │               │
│  └──────────────┘     └──────────────┘     └──────────────┘               │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Table Definitions

### 2.1 Users & Authentication

```sql
-- ============================================
-- USERS TABLE
-- ============================================
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    email_verification_token VARCHAR(64),
    password_hash VARCHAR(255) NOT NULL,
    password_reset_token VARCHAR(255),
    password_reset_expires_at TIMESTAMPTZ,
    
    -- Profile
    display_name VARCHAR(100) NOT NULL,
    avatar_url VARCHAR(500),
    timezone VARCHAR(50) DEFAULT 'UTC',
    locale VARCHAR(10) DEFAULT 'en',
    
    -- Security
    failed_login_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    token_version INTEGER NOT NULL DEFAULT 0,
    last_login_at TIMESTAMPTZ,
    last_active_at TIMESTAMPTZ,
    
    -- Preferences (JSONB for flexibility)
    preferences JSONB NOT NULL DEFAULT '{
        "theme": "system",
        "sounds_enabled": true,
        "haptics_enabled": true,
        "notification_email": true,
        "notification_push": true
    }'::jsonb,
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    -- Constraints
    CONSTRAINT email_lowercase CHECK (email = LOWER(email)),
    CONSTRAINT display_name_length CHECK (LENGTH(display_name) >= 2)
);

-- Indexes
CREATE INDEX idx_users_email ON users(email) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_email_verification ON users(email_verification_token) WHERE email_verification_token IS NOT NULL;
CREATE INDEX idx_users_password_reset ON users(password_reset_token) WHERE password_reset_token IS NOT NULL;
CREATE INDEX idx_users_last_active ON users(last_active_at DESC) WHERE deleted_at IS NULL;

-- ============================================
-- PUSH TOKENS (for notifications)
-- ============================================
CREATE TABLE push_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(500) NOT NULL,
    platform VARCHAR(20) NOT NULL, -- 'ios', 'android', 'web'
    device_name VARCHAR(100),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT valid_platform CHECK (platform IN ('ios', 'android', 'web')),
    UNIQUE(user_id, token)
);

CREATE INDEX idx_push_tokens_user ON push_tokens(user_id) WHERE is_active = TRUE;
```

### 2.2 Organizations

```sql
-- ============================================
-- ORGANIZATIONS TABLE
-- ============================================
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    logo_url VARCHAR(500),
    
    -- Billing
    plan VARCHAR(20) NOT NULL DEFAULT 'free',
    plan_started_at TIMESTAMPTZ,
    plan_expires_at TIMESTAMPTZ,
    stripe_customer_id VARCHAR(100),
    stripe_subscription_id VARCHAR(100),
    
    -- Storage
    storage_limit_bytes BIGINT NOT NULL DEFAULT 1073741824, -- 1 GB
    storage_used_bytes BIGINT NOT NULL DEFAULT 0,
    
    -- Settings
    settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    
    -- Ownership
    owner_id UUID NOT NULL REFERENCES users(id),
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    CONSTRAINT valid_plan CHECK (plan IN ('free', 'pro', 'team', 'enterprise')),
    CONSTRAINT slug_format CHECK (slug ~ '^[a-z0-9-]+$'),
    CONSTRAINT storage_positive CHECK (storage_used_bytes >= 0)
);

CREATE INDEX idx_organizations_slug ON organizations(slug) WHERE deleted_at IS NULL;
CREATE INDEX idx_organizations_owner ON organizations(owner_id);
CREATE INDEX idx_organizations_stripe ON organizations(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;

-- ============================================
-- ORGANIZATION MEMBERSHIPS
-- ============================================
CREATE TABLE org_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL DEFAULT 'member',
    
    invited_by UUID REFERENCES users(id),
    invited_at TIMESTAMPTZ,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT valid_org_role CHECK (role IN ('owner', 'admin', 'member')),
    UNIQUE(org_id, user_id)
);

CREATE INDEX idx_org_memberships_org ON org_memberships(org_id);
CREATE INDEX idx_org_memberships_user ON org_memberships(user_id);

-- ============================================
-- ORGANIZATION INVITES
-- ============================================
CREATE TABLE org_invites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'member',
    token VARCHAR(64) NOT NULL UNIQUE,
    invited_by UUID NOT NULL REFERENCES users(id),
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT valid_invite_role CHECK (role IN ('admin', 'member'))
);

CREATE INDEX idx_org_invites_token ON org_invites(token) WHERE accepted_at IS NULL;
CREATE INDEX idx_org_invites_email ON org_invites(email) WHERE accepted_at IS NULL;
```

### 2.3 Projects & Channels

```sql
-- ============================================
-- PROJECTS TABLE
-- ============================================
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    description TEXT,
    emoji VARCHAR(10) DEFAULT '📁',
    color VARCHAR(7) DEFAULT '#FF6B6B',
    
    -- Status
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    archived_at TIMESTAMPTZ,
    
    -- Ownership
    created_by UUID NOT NULL REFERENCES users(id),
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    CONSTRAINT valid_project_status CHECK (status IN ('active', 'archived')),
    CONSTRAINT slug_format CHECK (slug ~ '^[a-z0-9-]+$'),
    CONSTRAINT color_format CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
    UNIQUE(org_id, slug)
);

CREATE INDEX idx_projects_org ON projects(org_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_projects_status ON projects(org_id, status) WHERE deleted_at IS NULL;

-- ============================================
-- PROJECT MEMBERSHIPS
-- ============================================
CREATE TABLE project_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL DEFAULT 'member',
    
    -- Notification preferences for this project
    notify_all_messages BOOLEAN NOT NULL DEFAULT FALSE,
    notify_mentions BOOLEAN NOT NULL DEFAULT TRUE,
    notify_tasks BOOLEAN NOT NULL DEFAULT TRUE,
    
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT valid_project_role CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
    UNIQUE(project_id, user_id)
);

CREATE INDEX idx_project_memberships_project ON project_memberships(project_id);
CREATE INDEX idx_project_memberships_user ON project_memberships(user_id);

-- ============================================
-- CHANNELS TABLE
-- ============================================
CREATE TABLE channels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    
    name VARCHAR(80) NOT NULL,
    slug VARCHAR(80) NOT NULL,
    description VARCHAR(500),
    
    -- Type
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    is_private BOOLEAN NOT NULL DEFAULT FALSE,
    
    -- Stats (denormalized for performance)
    message_count INTEGER NOT NULL DEFAULT 0,
    last_message_at TIMESTAMPTZ,
    
    -- Ownership
    created_by UUID NOT NULL REFERENCES users(id),
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    archived_at TIMESTAMPTZ,
    
    CONSTRAINT slug_format CHECK (slug ~ '^[a-z0-9-]+$'),
    UNIQUE(project_id, slug)
);

CREATE INDEX idx_channels_project ON channels(project_id) WHERE archived_at IS NULL;
CREATE INDEX idx_channels_last_activity ON channels(project_id, last_message_at DESC);
```

### 2.4 Messages & Reactions

```sql
-- ============================================
-- MESSAGES TABLE
-- ============================================
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id UUID NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),
    
    -- Threading
    parent_id UUID REFERENCES messages(id) ON DELETE CASCADE,
    thread_count INTEGER NOT NULL DEFAULT 0,
    
    -- Content
    content TEXT NOT NULL,
    content_html TEXT, -- Rendered markdown
    content_type VARCHAR(20) NOT NULL DEFAULT 'text',
    
    -- Metadata extracted from content
    metadata JSONB NOT NULL DEFAULT '{
        "mentions": [],
        "links": [],
        "emoji_count": 0
    }'::jsonb,
    
    -- Elevation (when message becomes task/note/decision)
    elevated_to JSONB, -- { "type": "task", "id": "uuid", "title": "..." }
    
    -- Edit tracking
    edited_at TIMESTAMPTZ,
    edit_count INTEGER NOT NULL DEFAULT 0,
    
    -- Full-text search
    search_vector TSVECTOR,
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    CONSTRAINT valid_content_type CHECK (content_type IN ('text', 'system', 'file'))
);

-- Indexes for messages
CREATE INDEX idx_messages_channel ON messages(channel_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_messages_user ON messages(user_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_messages_thread ON messages(parent_id, created_at ASC) WHERE parent_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_messages_search ON messages USING GIN(search_vector) WHERE deleted_at IS NULL;
CREATE INDEX idx_messages_elevated ON messages(channel_id) WHERE elevated_to IS NOT NULL AND deleted_at IS NULL;

-- Trigger to update search vector
CREATE OR REPLACE FUNCTION messages_search_vector_trigger() RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector := to_tsvector('english', COALESCE(NEW.content, ''));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER messages_search_update
    BEFORE INSERT OR UPDATE OF content ON messages
    FOR EACH ROW EXECUTE FUNCTION messages_search_vector_trigger();

-- Trigger to update channel stats
CREATE OR REPLACE FUNCTION update_channel_stats() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE channels SET 
            message_count = message_count + 1,
            last_message_at = NEW.created_at
        WHERE id = NEW.channel_id;
    ELSIF TG_OP = 'DELETE' OR (TG_OP = 'UPDATE' AND NEW.deleted_at IS NOT NULL) THEN
        UPDATE channels SET message_count = message_count - 1 WHERE id = OLD.channel_id;
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER messages_channel_stats
    AFTER INSERT OR UPDATE OF deleted_at OR DELETE ON messages
    FOR EACH ROW EXECUTE FUNCTION update_channel_stats();

-- ============================================
-- MESSAGE REACTIONS
-- ============================================
CREATE TABLE message_reactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    emoji VARCHAR(20) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    UNIQUE(message_id, user_id, emoji)
);

CREATE INDEX idx_reactions_message ON message_reactions(message_id);

-- ============================================
-- MESSAGE ATTACHMENTS
-- ============================================
CREATE TABLE message_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    
    attachment_type VARCHAR(20) NOT NULL, -- 'file', 'link'
    
    -- For file attachments
    file_id UUID REFERENCES files(id) ON DELETE SET NULL,
    
    -- For link attachments
    url VARCHAR(2000),
    embed_data JSONB, -- { title, description, image_url, site_name }
    
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT valid_attachment_type CHECK (attachment_type IN ('file', 'link')),
    CONSTRAINT has_file_or_url CHECK (
        (attachment_type = 'file' AND file_id IS NOT NULL) OR
        (attachment_type = 'link' AND url IS NOT NULL)
    )
);

CREATE INDEX idx_attachments_message ON message_attachments(message_id);
```

### 2.5 Tasks

```sql
-- ============================================
-- TASKS TABLE
-- ============================================
CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    channel_id UUID REFERENCES channels(id) ON DELETE SET NULL,
    source_message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
    
    -- Content
    title VARCHAR(500) NOT NULL,
    description TEXT,
    
    -- Status & Priority
    status VARCHAR(20) NOT NULL DEFAULT 'todo',
    priority VARCHAR(20) NOT NULL DEFAULT 'medium',
    
    -- Assignment
    assignee_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- Dates
    due_date DATE,
    due_time TIME,
    completed_at TIMESTAMPTZ,
    
    -- Organization
    labels TEXT[] NOT NULL DEFAULT '{}',
    checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
    position FLOAT NOT NULL DEFAULT 0,
    
    -- Ownership
    created_by UUID NOT NULL REFERENCES users(id),
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    CONSTRAINT valid_status CHECK (status IN ('todo', 'in_progress', 'review', 'done', 'cancelled')),
    CONSTRAINT valid_priority CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    CONSTRAINT title_not_empty CHECK (LENGTH(TRIM(title)) > 0)
);

-- Indexes
CREATE INDEX idx_tasks_project ON tasks(project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_tasks_project_status ON tasks(project_id, status, position) WHERE deleted_at IS NULL;
CREATE INDEX idx_tasks_assignee ON tasks(assignee_id, status) WHERE assignee_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_tasks_due_date ON tasks(due_date) WHERE due_date IS NOT NULL AND status != 'done' AND deleted_at IS NULL;
CREATE INDEX idx_tasks_source_message ON tasks(source_message_id) WHERE source_message_id IS NOT NULL;

-- Full-text search for tasks
ALTER TABLE tasks ADD COLUMN search_vector TSVECTOR;

CREATE OR REPLACE FUNCTION tasks_search_vector_trigger() RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector := 
        setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
        setweight(to_tsvector('english', COALESCE(NEW.description, '')), 'B');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tasks_search_update
    BEFORE INSERT OR UPDATE OF title, description ON tasks
    FOR EACH ROW EXECUTE FUNCTION tasks_search_vector_trigger();

CREATE INDEX idx_tasks_search ON tasks USING GIN(search_vector) WHERE deleted_at IS NULL;

-- ============================================
-- TASK COMMENTS
-- ============================================
CREATE TABLE task_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_task_comments_task ON task_comments(task_id, created_at) WHERE deleted_at IS NULL;
```

### 2.6 Decisions

```sql
-- ============================================
-- DECISIONS TABLE
-- ============================================
CREATE TABLE decisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    channel_id UUID REFERENCES channels(id) ON DELETE SET NULL,
    source_message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
    
    -- Content
    title VARCHAR(500) NOT NULL,
    description TEXT NOT NULL,
    context TEXT, -- Why this decision was made
    
    -- Categorization
    category VARCHAR(30) NOT NULL DEFAULT 'other',
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    tags TEXT[] NOT NULL DEFAULT '{}',
    
    -- Relationships
    superseded_by UUID REFERENCES decisions(id) ON DELETE SET NULL,
    related_message_ids UUID[] NOT NULL DEFAULT '{}',
    
    -- Who decided
    decided_by UUID NOT NULL REFERENCES users(id),
    decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Ownership
    created_by UUID NOT NULL REFERENCES users(id),
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    CONSTRAINT valid_category CHECK (category IN ('design', 'technical', 'pricing', 'timeline', 'scope', 'business', 'other')),
    CONSTRAINT valid_decision_status CHECK (status IN ('active', 'superseded', 'reversed')),
    CONSTRAINT title_not_empty CHECK (LENGTH(TRIM(title)) > 0)
);

-- Indexes
CREATE INDEX idx_decisions_project ON decisions(project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_decisions_project_category ON decisions(project_id, category) WHERE deleted_at IS NULL AND status = 'active';
CREATE INDEX idx_decisions_project_timeline ON decisions(project_id, decided_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_decisions_source_message ON decisions(source_message_id) WHERE source_message_id IS NOT NULL;

-- Full-text search for decisions
ALTER TABLE decisions ADD COLUMN search_vector TSVECTOR;

CREATE OR REPLACE FUNCTION decisions_search_vector_trigger() RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector := 
        setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
        setweight(to_tsvector('english', COALESCE(NEW.description, '')), 'B') ||
        setweight(to_tsvector('english', COALESCE(NEW.context, '')), 'C');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER decisions_search_update
    BEFORE INSERT OR UPDATE OF title, description, context ON decisions
    FOR EACH ROW EXECUTE FUNCTION decisions_search_vector_trigger();

CREATE INDEX idx_decisions_search ON decisions USING GIN(search_vector) WHERE deleted_at IS NULL;
```

### 2.7 Notes

```sql
-- ============================================
-- NOTES TABLE
-- ============================================
CREATE TABLE notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    source_message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
    
    -- Content
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    content_html TEXT,
    
    -- Organization
    folder_path VARCHAR(500) DEFAULT '/',
    tags TEXT[] NOT NULL DEFAULT '{}',
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    
    -- Ownership
    created_by UUID NOT NULL REFERENCES users(id),
    last_edited_by UUID REFERENCES users(id),
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    CONSTRAINT title_not_empty CHECK (LENGTH(TRIM(title)) > 0)
);

-- Indexes
CREATE INDEX idx_notes_project ON notes(project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_notes_folder ON notes(project_id, folder_path) WHERE deleted_at IS NULL;
CREATE INDEX idx_notes_pinned ON notes(project_id, is_pinned DESC, updated_at DESC) WHERE deleted_at IS NULL;

-- Full-text search
ALTER TABLE notes ADD COLUMN search_vector TSVECTOR;

CREATE OR REPLACE FUNCTION notes_search_vector_trigger() RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector := 
        setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
        setweight(to_tsvector('english', COALESCE(NEW.content, '')), 'B');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER notes_search_update
    BEFORE INSERT OR UPDATE OF title, content ON notes
    FOR EACH ROW EXECUTE FUNCTION notes_search_vector_trigger();

CREATE INDEX idx_notes_search ON notes USING GIN(search_vector) WHERE deleted_at IS NULL;
```

### 2.8 Files

```sql
-- ============================================
-- FILES TABLE
-- ============================================
CREATE TABLE files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    
    -- File info
    original_name VARCHAR(500) NOT NULL,
    storage_key VARCHAR(500) NOT NULL UNIQUE,
    mime_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL,
    
    -- Organization
    folder_path VARCHAR(500) DEFAULT '/',
    
    -- Processing
    status VARCHAR(20) NOT NULL DEFAULT 'pending_upload',
    thumbnail_key VARCHAR(500),
    preview_data JSONB, -- For images: dimensions, for PDFs: page count, etc.
    
    -- Ownership
    uploaded_by UUID NOT NULL REFERENCES users(id),
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    CONSTRAINT valid_file_status CHECK (status IN ('pending_upload', 'processing', 'ready', 'failed')),
    CONSTRAINT positive_size CHECK (size_bytes > 0)
);

-- Indexes
CREATE INDEX idx_files_project ON files(project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_files_project_folder ON files(project_id, folder_path) WHERE deleted_at IS NULL;
CREATE INDEX idx_files_org ON files(org_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_files_name_search ON files USING GIN(original_name gin_trgm_ops) WHERE deleted_at IS NULL;
CREATE INDEX idx_files_mime ON files(project_id, mime_type) WHERE deleted_at IS NULL;

-- Update org storage on file changes
CREATE OR REPLACE FUNCTION update_org_storage() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE organizations SET storage_used_bytes = storage_used_bytes + NEW.size_bytes WHERE id = NEW.org_id;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE organizations SET storage_used_bytes = storage_used_bytes - OLD.size_bytes WHERE id = OLD.org_id;
    ELSIF TG_OP = 'UPDATE' AND OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
        UPDATE organizations SET storage_used_bytes = storage_used_bytes - OLD.size_bytes WHERE id = OLD.org_id;
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER files_storage_update
    AFTER INSERT OR DELETE OR UPDATE OF deleted_at ON files
    FOR EACH ROW EXECUTE FUNCTION update_org_storage();
```

### 2.9 Activities & Notifications

```sql
-- ============================================
-- ACTIVITIES TABLE (Audit Log)
-- ============================================
CREATE TABLE activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),
    
    -- What happened
    action VARCHAR(50) NOT NULL,
    entity_type VARCHAR(30) NOT NULL,
    entity_id UUID NOT NULL,
    
    -- Additional data
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    
    -- Timestamp
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_activities_project ON activities(project_id, created_at DESC);
CREATE INDEX idx_activities_entity ON activities(entity_type, entity_id, created_at DESC);
CREATE INDEX idx_activities_user ON activities(user_id, created_at DESC);

-- Partition by month for large tables (optional, for scale)
-- CREATE TABLE activities_y2025m01 PARTITION OF activities FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');

-- ============================================
-- NOTIFICATIONS TABLE
-- ============================================
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Content
    type VARCHAR(30) NOT NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT,
    
    -- Navigation
    data JSONB NOT NULL DEFAULT '{}'::jsonb, -- { project_id, channel_id, message_id, task_id, etc. }
    
    -- State
    read_at TIMESTAMPTZ,
    clicked_at TIMESTAMPTZ,
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    
    CONSTRAINT valid_notification_type CHECK (type IN (
        'mention', 'message', 'task_assigned', 'task_due', 
        'task_completed', 'decision_made', 'file_shared', 
        'project_invite', 'system'
    ))
);

-- Indexes
CREATE INDEX idx_notifications_user ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications(user_id, created_at DESC) WHERE read_at IS NULL;

-- ============================================
-- READ STATES (for unread counts)
-- ============================================
CREATE TABLE read_states (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    channel_id UUID NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
    
    last_read_at TIMESTAMPTZ NOT NULL,
    last_read_message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    UNIQUE(user_id, channel_id)
);

CREATE INDEX idx_read_states_user ON read_states(user_id);
CREATE INDEX idx_read_states_channel ON read_states(channel_id);
```

### 2.10 Extensions & Utilities

```sql
-- ============================================
-- REQUIRED EXTENSIONS
-- ============================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";      -- UUID generation
CREATE EXTENSION IF NOT EXISTS "pg_trgm";        -- Trigram search for filenames
CREATE EXTENSION IF NOT EXISTS "btree_gist";     -- For exclusion constraints

-- ============================================
-- UPDATED_AT TRIGGER FUNCTION
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables with updated_at
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN 
        SELECT table_name 
        FROM information_schema.columns 
        WHERE column_name = 'updated_at' 
        AND table_schema = 'public'
    LOOP
        EXECUTE format('
            DROP TRIGGER IF EXISTS update_%I_updated_at ON %I;
            CREATE TRIGGER update_%I_updated_at
            BEFORE UPDATE ON %I
            FOR EACH ROW EXECUTE FUNCTION update_updated_at();
        ', t, t, t, t);
    END LOOP;
END;
$$ LANGUAGE plpgsql;
```

---

## 3. Migration Files

### Migration 001: Initial Schema

```sql
-- migrations/001_initial_schema.sql
-- Description: Create initial database schema
-- Created: 2025-01-29

BEGIN;

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- [Include all CREATE TABLE statements from above]

COMMIT;
```

### Migration 002: Add Indexes

```sql
-- migrations/002_add_indexes.sql
-- Description: Add performance indexes
-- Created: 2025-01-29

BEGIN;

-- [Include all CREATE INDEX statements]

COMMIT;
```

### Migration 003: Add Full-Text Search

```sql
-- migrations/003_add_fts.sql
-- Description: Add full-text search capabilities
-- Created: 2025-01-29

BEGIN;

-- Add search vectors and triggers for messages, tasks, decisions, notes

COMMIT;
```

### Running Migrations

```bash
# Using node-pg-migrate
npm install node-pg-migrate pg

# Run migrations
DATABASE_URL=postgres://user:pass@localhost:5432/melt npx node-pg-migrate up

# Rollback
DATABASE_URL=postgres://user:pass@localhost:5432/melt npx node-pg-migrate down

# Create new migration
npx node-pg-migrate create add_feature_name
```

---

## 4. Seed Data

```sql
-- seeds/development.sql
-- Development seed data

BEGIN;

-- Create test organization
INSERT INTO organizations (id, name, slug, owner_id, plan) VALUES
    ('11111111-1111-1111-1111-111111111111', 'Melt Demo', 'melt-demo', '00000000-0000-0000-0000-000000000001', 'pro');

-- Create test users
INSERT INTO users (id, email, password_hash, display_name, email_verified) VALUES
    ('00000000-0000-0000-0000-000000000001', 'alex@melt.app', '$2a$12$...', 'Alex Demo', true),
    ('00000000-0000-0000-0000-000000000002', 'sarah@melt.app', '$2a$12$...', 'Sarah Designer', true),
    ('00000000-0000-0000-0000-000000000003', 'mike@melt.app', '$2a$12$...', 'Mike Developer', true);

-- Add users to org
INSERT INTO org_memberships (org_id, user_id, role) VALUES
    ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'owner'),
    ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000002', 'member'),
    ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000003', 'member');

-- Create demo project
INSERT INTO projects (id, org_id, name, slug, emoji, color, created_by) VALUES
    ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Album Release', 'album-release', '🎵', '#FF6B6B', '00000000-0000-0000-0000-000000000001');

-- Add users to project
INSERT INTO project_memberships (project_id, user_id, role) VALUES
    ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000001', 'owner'),
    ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000002', 'member'),
    ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000003', 'member');

-- Create default channel
INSERT INTO channels (id, project_id, name, slug, is_default, created_by) VALUES
    ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', 'general', 'general', true, '00000000-0000-0000-0000-000000000001'),
    ('33333333-3333-3333-3333-333333333334', '22222222-2222-2222-2222-222222222222', 'design', 'design', false, '00000000-0000-0000-0000-000000000002');

-- Create sample messages
INSERT INTO messages (id, channel_id, user_id, content) VALUES
    ('44444444-4444-4444-4444-444444444441', '33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000001', 'Hey team! Let''s finalize the album cover this week 🎨'),
    ('44444444-4444-4444-4444-444444444442', '33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000002', 'I''ve got 3 concepts ready to share!'),
    ('44444444-4444-4444-4444-444444444443', '33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000001', 'Perfect! @Sarah can you upload them by Friday?');

-- Create sample tasks
INSERT INTO tasks (id, project_id, channel_id, source_message_id, title, status, priority, assignee_id, due_date, created_by) VALUES
    ('55555555-5555-5555-5555-555555555551', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444443', 'Upload album cover concepts', 'in_progress', 'high', '00000000-0000-0000-0000-000000000002', CURRENT_DATE + 3, '00000000-0000-0000-0000-000000000001'),
    ('55555555-5555-5555-5555-555555555552', '22222222-2222-2222-2222-222222222222', NULL, NULL, 'Review mixing notes', 'todo', 'medium', '00000000-0000-0000-0000-000000000003', CURRENT_DATE + 7, '00000000-0000-0000-0000-000000000001');

-- Create sample decision
INSERT INTO decisions (id, project_id, channel_id, title, description, context, category, decided_by, created_by) VALUES
    ('66666666-6666-6666-6666-666666666661', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', 'Go with blue color scheme', 'We decided to use the blue color palette for the album artwork', 'The band wanted something that reflects the melancholy tone of the new songs', 'design', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001');

COMMIT;
```

---

## 5. Database Conventions

### Naming Conventions

| Element | Convention | Example |
|---------|------------|---------|
| Tables | snake_case, plural | `users`, `project_memberships` |
| Columns | snake_case | `created_at`, `user_id` |
| Primary Keys | `id` (UUID) | `id UUID PRIMARY KEY` |
| Foreign Keys | `{table}_id` | `user_id`, `project_id` |
| Indexes | `idx_{table}_{columns}` | `idx_messages_channel` |
| Constraints | `{type}_{description}` | `valid_status`, `email_lowercase` |

### Common Patterns

```sql
-- Soft deletes
deleted_at TIMESTAMPTZ

-- Timestamps
created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()

-- Status enums as VARCHAR with CHECK
status VARCHAR(20) NOT NULL DEFAULT 'active'
CONSTRAINT valid_status CHECK (status IN ('active', 'archived'))

-- JSONB for flexible data
metadata JSONB NOT NULL DEFAULT '{}'::jsonb
preferences JSONB NOT NULL DEFAULT '{}'::jsonb

-- Arrays for simple lists
tags TEXT[] NOT NULL DEFAULT '{}'
labels TEXT[] NOT NULL DEFAULT '{}'

-- Full-text search
search_vector TSVECTOR
CREATE INDEX ... USING GIN(search_vector)
```

### Query Patterns

```sql
-- Always filter by deleted_at for soft deletes
SELECT * FROM users WHERE deleted_at IS NULL;

-- Use COALESCE for optional joins
SELECT 
    t.*,
    COALESCE(u.display_name, 'Unknown') as assignee_name
FROM tasks t
LEFT JOIN users u ON t.assignee_id = u.id;

-- Use CTEs for complex queries
WITH active_projects AS (
    SELECT * FROM projects WHERE deleted_at IS NULL AND status = 'active'
)
SELECT * FROM active_projects WHERE org_id = $1;

-- Pagination with cursor
SELECT * FROM messages 
WHERE channel_id = $1 AND created_at < $2
ORDER BY created_at DESC
LIMIT 50;
```

---

## 6. Performance Considerations

### Index Strategy

1. **Primary queries** - Index columns used in WHERE clauses
2. **Foreign keys** - Always index FK columns
3. **Sorting** - Index columns used in ORDER BY
4. **Partial indexes** - Use WHERE clause for filtered indexes
5. **Composite indexes** - Order matters! Most selective first

### Query Optimization

```sql
-- Use EXPLAIN ANALYZE to check query plans
EXPLAIN ANALYZE SELECT * FROM messages WHERE channel_id = '...' ORDER BY created_at DESC LIMIT 50;

-- Check index usage
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_scan,
    idx_tup_read
FROM pg_stat_user_indexes
ORDER BY idx_scan DESC;
```

### Connection Pooling

```typescript
// Use PgBouncer or built-in pooling
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});
```

---

## 7. Backup & Recovery

```bash
# Daily backups
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql

# Point-in-time recovery (requires WAL archiving)
# Configure in postgresql.conf:
# wal_level = replica
# archive_mode = on
# archive_command = 'cp %p /backups/wal/%f'

# Restore
psql $DATABASE_URL < backup_20250129.sql
```

---

*Schema version: 1.0.0*
*Last updated: January 2025*

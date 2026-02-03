# 🫟 Melt Mobile App - Technical Architecture & Project Structure

## Overview

This document provides a comprehensive technical specification for the Melt mobile application built with React Native and Expo. It covers folder structure, component architecture, state management, API integration, and all key files needed to build the app.

---

## 1. Complete Folder Structure

```
melt-mobile/
├── .expo/                          # Expo configuration
├── .github/                        # GitHub workflows
├── android/                        # Android native files
├── ios/                            # iOS native files
├── src/
│   ├── app/                        # App entry & navigation
│   │   ├── _layout.tsx             # Root layout with providers
│   │   ├── index.tsx               # Entry point (redirects)
│   │   ├── (auth)/                 # Auth group (no tab bar)
│   │   │   ├── _layout.tsx
│   │   │   ├── login.tsx
│   │   │   ├── register.tsx
│   │   │   └── forgot-password.tsx
│   │   ├── (app)/                  # Main app group (with tab bar)
│   │   │   ├── _layout.tsx         # Tab navigator layout
│   │   │   ├── index.tsx           # Home/Activity feed
│   │   │   ├── chat/
│   │   │   │   ├── _layout.tsx
│   │   │   │   ├── index.tsx       # Channel list
│   │   │   │   └── [channelId].tsx # Channel messages
│   │   │   ├── tasks/
│   │   │   │   ├── _layout.tsx
│   │   │   │   ├── index.tsx       # Task board
│   │   │   │   └── [taskId].tsx    # Task detail
│   │   │   ├── decisions/
│   │   │   │   ├── _layout.tsx
│   │   │   │   ├── index.tsx       # Decisions list
│   │   │   │   └── [decisionId].tsx
│   │   │   ├── files/
│   │   │   │   ├── _layout.tsx
│   │   │   │   └── index.tsx       # File library
│   │   │   └── search/
│   │   │       └── index.tsx       # Global search
│   │   └── (modals)/               # Modal screens
│   │       ├── _layout.tsx
│   │       ├── new-task.tsx
│   │       ├── new-decision.tsx
│   │       ├── profile.tsx
│   │       └── settings.tsx
│   │
│   ├── components/                 # React components
│   │   ├── ui/                     # Base UI components
│   │   │   ├── Button.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Avatar.tsx
│   │   │   ├── Badge.tsx
│   │   │   ├── Icon.tsx
│   │   │   ├── Text.tsx
│   │   │   ├── Skeleton.tsx
│   │   │   ├── Toast.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── Dropdown.tsx
│   │   │   ├── Tabs.tsx
│   │   │   └── index.ts
│   │   │
│   │   ├── chat/                   # Chat-specific components
│   │   │   ├── MessageBubble.tsx
│   │   │   ├── MessageInput.tsx
│   │   │   ├── MessageReactions.tsx
│   │   │   ├── MessageThread.tsx
│   │   │   ├── TypingIndicator.tsx
│   │   │   ├── ChannelHeader.tsx
│   │   │   ├── ChannelListItem.tsx
│   │   │   ├── ElevationMenu.tsx
│   │   │   ├── ReactionPicker.tsx
│   │   │   ├── MentionInput.tsx
│   │   │   └── index.ts
│   │   │
│   │   ├── tasks/                  # Task components
│   │   │   ├── TaskCard.tsx
│   │   │   ├── TaskBoard.tsx
│   │   │   ├── TaskList.tsx
│   │   │   ├── TaskStatusBadge.tsx
│   │   │   ├── PriorityBadge.tsx
│   │   │   ├── KanbanColumn.tsx
│   │   │   ├── Checklist.tsx
│   │   │   └── index.ts
│   │   │
│   │   ├── decisions/              # Decision components
│   │   │   ├── DecisionCard.tsx
│   │   │   ├── DecisionList.tsx
│   │   │   ├── DecisionCategoryBadge.tsx
│   │   │   ├── DecisionStatusBadge.tsx
│   │   │   └── index.ts
│   │   │
│   │   ├── files/                  # File components
│   │   │   ├── FileCard.tsx
│   │   │   ├── FileGrid.tsx
│   │   │   ├── FileUpload.tsx
│   │   │   ├── ImagePreview.tsx
│   │   │   └── index.ts
│   │   │
│   │   ├── common/                 # Shared components
│   │   │   ├── EmptyState.tsx
│   │   │   ├── LoadingSpinner.tsx
│   │   │   ├── ErrorBoundary.tsx
│   │   │   ├── PullToRefresh.tsx
│   │   │   ├── SearchBar.tsx
│   │   │   ├── UserRow.tsx
│   │   │   ├── ProjectSelector.tsx
│   │   │   ├── PresenceIndicator.tsx
│   │   │   ├── TimeAgo.tsx
│   │   │   ├── MarkdownRenderer.tsx
│   │   │   └── index.ts
│   │   │
│   │   └── layout/                 # Layout components
│   │       ├── Header.tsx
│   │       ├── TabBar.tsx
│   │       ├── Sidebar.tsx
│   │       ├── SafeAreaWrapper.tsx
│   │       └── index.ts
│   │
│   ├── hooks/                      # Custom React hooks
│   │   ├── useAuth.ts
│   │   ├── useSocket.ts
│   │   ├── useChannel.ts
│   │   ├── useMessages.ts
│   │   ├── useTasks.ts
│   │   ├── useDecisions.ts
│   │   ├── useFiles.ts
│   │   ├── useSearch.ts
│   │   ├── usePresence.ts
│   │   ├── useTyping.ts
│   │   ├── useNotifications.ts
│   │   ├── useDebounce.ts
│   │   ├── useKeyboard.ts
│   │   └── index.ts
│   │
│   ├── stores/                     # Zustand stores
│   │   ├── authStore.ts
│   │   ├── uiStore.ts
│   │   ├── projectStore.ts
│   │   ├── presenceStore.ts
│   │   ├── notificationStore.ts
│   │   └── index.ts
│   │
│   ├── api/                        # API client & services
│   │   ├── client.ts               # Axios/fetch instance
│   │   ├── interceptors.ts         # Request/response interceptors
│   │   ├── socket.ts               # Socket.io client
│   │   ├── auth.ts                 # Auth API
│   │   ├── channels.ts             # Channel API
│   │   ├── messages.ts             # Message API
│   │   ├── tasks.ts                # Task API
│   │   ├── decisions.ts            # Decision API
│   │   ├── files.ts                # File API
│   │   ├── search.ts               # Search API
│   │   ├── users.ts                # User API
│   │   └── index.ts
│   │
│   ├── queries/                    # TanStack Query configs
│   │   ├── keys.ts                 # Query key factories
│   │   ├── channels.ts             # Channel queries
│   │   ├── messages.ts             # Message queries
│   │   ├── tasks.ts                # Task queries
│   │   ├── decisions.ts            # Decision queries
│   │   ├── files.ts                # File queries
│   │   └── index.ts
│   │
│   ├── types/                      # TypeScript types
│   │   ├── auth.ts
│   │   ├── user.ts
│   │   ├── channel.ts
│   │   ├── message.ts
│   │   ├── task.ts
│   │   ├── decision.ts
│   │   ├── file.ts
│   │   ├── project.ts
│   │   ├── notification.ts
│   │   ├── api.ts
│   │   └── index.ts
│   │
│   ├── constants/                  # App constants
│   │   ├── colors.ts               # Design system colors
│   │   ├── typography.ts           # Font styles
│   │   ├── spacing.ts              # Spacing scale
│   │   ├── shadows.ts              # Shadow definitions
│   │   ├── animations.ts           # Animation presets
│   │   ├── config.ts               # App config
│   │   └── index.ts
│   │
│   ├── theme/                      # Theme configuration
│   │   ├── index.ts                # Theme provider
│   │   ├── colors.ts               # Color palettes
│   │   ├── fonts.ts                # Font configuration
│   │   ├── components.ts           # Component theme overrides
│   │   └── utils.ts                # Theme utilities
│   │
│   ├── utils/                      # Utility functions
│   │   ├── date.ts                 # Date formatting
│   │   ├── string.ts               # String utilities
│   │   ├── validation.ts           # Form validation
│   │   ├── formatting.ts           # Text formatting
│   │   ├── storage.ts              # AsyncStorage helpers
│   │   ├── permissions.ts          # Permission handling
│   │   ├── notifications.ts        # Notification helpers
│   │   └── index.ts
│   │
│   └── lib/                        # Third-party lib configs
│       ├── react-query.ts          # Query client config
│       ├── socket.ts               # Socket.io setup
│       ├── sentry.ts               # Error tracking
│       └── index.ts
│
├── assets/                         # Static assets
│   ├── fonts/
│   │   ├── Nunito/
│   │   └── Baloo2/
│   ├── images/
│   │   ├── logo.png
│   │   ├── logo-dark.png
│   │   └── empty-states/
│   ├── icons/
│   ├── animations/
│   │   ├── melting.json
│   │   ├── celebration.json
│   │   └── typing.json
│   └── sounds/
│       ├── message-send.mp3
│       ├── notification.mp3
│       └── celebration.mp3
│
├── scripts/                        # Build scripts
│   └── generate-icons.js
│
├── tests/                          # Test files
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── .env.example                    # Environment template
├── .eslintrc.js
├── .prettierrc
├── babel.config.js
├── metro.config.js
├── tailwind.config.js              # NativeWind config
├── tsconfig.json
├── app.json                        # Expo config
├── package.json
└── eas.json                        # EAS Build config
```

---

## 2. Core Component Architecture

### 2.1 Component Hierarchy

```
RootLayout (app/_layout.tsx)
├── ThemeProvider
├── QueryClientProvider
├── AuthProvider
├── SocketProvider
├── NotificationProvider
└── Stack.Navigator
    ├── (auth) group
    │   ├── LoginScreen
    │   ├── RegisterScreen
    │   └── ForgotPasswordScreen
    └── (app) group
        └── Tab.Navigator (app/(app)/_layout.tsx)
            ├── HomeTab (index)
            ├── ChatTab (chat/)
            │   ├── ChannelListScreen
            │   └── ChannelScreen
            │       ├── ChannelHeader
            │       ├── MessageList
            │       │   └── MessageBubble[]
            │       │       ├── MessageContent
            │       │       ├── MessageReactions
            │       │       └── ElevationMenu (on long press)
            │       ├── TypingIndicator
            │       └── MessageInput
            ├── TasksTab (tasks/)
            │   ├── TaskBoardScreen
            │   │   └── KanbanBoard
            │   │       └── KanbanColumn[]
            │   │           └── TaskCard[]
            │   └── TaskDetailScreen
            ├── DecisionsTab (decisions/)
            └── FilesTab (files/)
```

### 2.2 Key Component Patterns

#### MessageBubble Component Tree
```typescript
// components/chat/MessageBubble.tsx
<MessageBubble message={message}>
  <View style={containerStyle}>
    <Avatar user={message.author} />
    <View style={contentStyle}>
      <MessageHeader>
        <Text>{author.name}</Text>
        <TimeAgo date={message.createdAt} />
      </MessageHeader>
      <MessageContent content={message.content} />
      {message.attachments?.map(file => 
        <AttachmentPreview file={file} />
      )}
      {message.elevatedTo && 
        <ElevationBadge type={message.elevatedTo.type} />
      }
      <MessageReactions 
        reactions={message.reactions}
        onAddReaction={handleAddReaction}
      />
    </View>
  </View>
</MessageBubble>
```

#### TaskCard Component Tree
```typescript
// components/tasks/TaskCard.tsx
<TaskCard task={task} onPress={handlePress}>
  <Card>
    <View>
      <TaskStatusBadge status={task.status} />
      <PriorityBadge priority={task.priority} />
    </View>
    <Text variant="heading">{task.title}</Text>
    {task.assignee && 
      <Avatar size="small" user={task.assignee} />
    }
    {task.checklist && 
      <ChecklistProgress items={task.checklist} />
    }
    {task.dueDate && 
      <DueDateBadge date={task.dueDate} />
    }
  </Card>
</TaskCard>
```

---

## 3. State Management Strategy

### 3.1 State Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      STATE MANAGEMENT LAYER                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │              SERVER STATE (TanStack Query)               │   │
│  │  - Messages, Channels, Tasks, Decisions, Files          │   │
│  │  - Caching, background sync, optimistic updates         │   │
│  │  - Infinite scroll pagination                           │   │
│  └──────────────────────────────────────────────────────────┘   │
│                              │                                   │
│  ┌───────────────────────────┼───────────────────────────────┐   │
│  │                           ▼                               │   │
│  │  ┌────────────────────────────────────────────────────┐  │   │
│  │  │            GLOBAL STATE (Zustand Stores)           │  │   │
│  │  ├────────────────────────────────────────────────────┤  │   │
│  │  │ authStore        │ User auth, tokens, session      │  │   │
│  │  │ uiStore          │ Theme, modals, toasts           │  │   │
│  │  │ projectStore     │ Current project, members        │  │   │
│  │  │ presenceStore    │ Online status, typing           │  │   │
│  │  │ notificationStore│ Push notifications, badges      │  │   │
│  │  └────────────────────────────────────────────────────┘  │   │
│  │                                                           │   │
│  │  ┌────────────────────────────────────────────────────┐  │   │
│  │  │            LOCAL STATE (React useState)            │  │   │
│  │  ├────────────────────────────────────────────────────┤  │   │
│  │  │ - Form inputs, UI toggles                          │  │   │
│  │  │ - Animation states                                 │  │   │
│  │  │ - Component-specific ephemeral state               │  │   │
│  │  └────────────────────────────────────────────────────┘  │   │
│  └───────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │              REAL-TIME STATE (Socket.io)                 │   │
│  │  - Live messages, typing indicators                      │   │
│  │  - Presence updates, read receipts                       │   │
│  │  - Task/decision real-time updates                       │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### 3.2 Zustand Store Definitions

#### Auth Store
```typescript
// stores/authStore.ts
interface AuthState {
  // State
  user: User | null;
  tokens: AuthTokens | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  // Actions
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<void>;
  updateUser: (data: Partial<User>) => void;
}
```

#### UI Store
```typescript
// stores/uiStore.ts
interface UIState {
  // Theme
  theme: 'light' | 'dark' | 'system';
  setTheme: (theme: UIState['theme']) => void;
  
  // Modals
  activeModal: string | null;
  modalData: Record<string, any>;
  openModal: (name: string, data?: any) => void;
  closeModal: () => void;
  
  // Toasts
  toasts: Toast[];
  showToast: (toast: Omit<Toast, 'id'>) => void;
  dismissToast: (id: string) => void;
  
  // Navigation
  currentProjectId: string | null;
  setCurrentProject: (id: string | null) => void;
}
```

#### Presence Store
```typescript
// stores/presenceStore.ts
interface PresenceState {
  // Online users by project
  onlineUsers: Map<string, UserPresence[]>;
  
  // Typing indicators by channel
  typingUsers: Map<string, TypingUser[]>;
  
  // Actions
  setUserOnline: (projectId: string, user: UserPresence) => void;
  setUserOffline: (projectId: string, userId: string) => void;
  setTyping: (channelId: string, users: TypingUser[]) => void;
}
```

### 3.3 TanStack Query Patterns

#### Query Key Factory
```typescript
// queries/keys.ts
export const queryKeys = {
  auth: {
    me: ['auth', 'me'],
  },
  projects: {
    all: ['projects'],
    detail: (id: string) => ['projects', id],
    members: (id: string) => ['projects', id, 'members'],
  },
  channels: {
    all: (projectId: string) => ['channels', projectId],
    detail: (id: string) => ['channels', id],
    messages: (id: string) => ['messages', id],
  },
  messages: {
    infinite: (channelId: string) => ['messages', channelId, 'infinite'],
    thread: (messageId: string) => ['messages', messageId, 'thread'],
  },
  tasks: {
    all: (projectId: string) => ['tasks', projectId],
    detail: (id: string) => ['tasks', id],
    board: (projectId: string) => ['tasks', projectId, 'board'],
  },
  decisions: {
    all: (projectId: string) => ['decisions', projectId],
    detail: (id: string) => ['decisions', id],
  },
  files: {
    all: (projectId: string) => ['files', projectId],
  },
  search: {
    results: (query: string) => ['search', query],
  },
};
```

#### Message Query Hook
```typescript
// queries/messages.ts
export function useChannelMessages(channelId: string) {
  return useInfiniteQuery({
    queryKey: queryKeys.messages.infinite(channelId),
    queryFn: ({ pageParam }) => 
      api.messages.getChannelMessages(channelId, {
        cursor: pageParam,
        limit: 50,
      }),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    select: (data) => ({
      pages: data.pages.flatMap(page => page.messages),
      pageParams: data.pageParams,
    }),
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: api.messages.send,
    onMutate: async (newMessage) => {
      // Optimistic update
      await queryClient.cancelQueries({
        queryKey: queryKeys.messages.infinite(newMessage.channelId),
      });
      
      const previousData = queryClient.getQueryData(
        queryKeys.messages.infinite(newMessage.channelId)
      );
      
      queryClient.setQueryData(
        queryKeys.messages.infinite(newMessage.channelId),
        (old) => addOptimisticMessage(old, newMessage)
      );
      
      return { previousData };
    },
    onError: (err, newMessage, context) => {
      // Rollback on error
      queryClient.setQueryData(
        queryKeys.messages.infinite(newMessage.channelId),
        context?.previousData
      );
    },
    onSettled: (data, error, newMessage) => {
      // Refetch to ensure consistency
      queryClient.invalidateQueries({
        queryKey: queryKeys.messages.infinite(newMessage.channelId),
      });
    },
  });
}
```

---

## 4. API Client Architecture

### 4.1 REST API Client

```typescript
// api/client.ts
import axios, { AxiosInstance, AxiosError } from 'axios';
import { useAuthStore } from '@/stores/authStore';
import { refreshAccessToken } from './auth';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL;

class ApiClient {
  private client: AxiosInstance;
  private refreshPromise: Promise<string> | null = null;
  
  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
    
    this.setupInterceptors();
  }
  
  private setupInterceptors() {
    // Request interceptor - add auth token
    this.client.interceptors.request.use(
      async (config) => {
        const token = useAuthStore.getState().tokens?.accessToken;
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );
    
    // Response interceptor - handle token refresh
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config;
        
        if (error.response?.status === 401 && originalRequest) {
          // Try to refresh token
          if (!this.refreshPromise) {
            this.refreshPromise = refreshAccessToken()
              .finally(() => {
                this.refreshPromise = null;
              });
          }
          
          try {
            const newToken = await this.refreshPromise;
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return this.client(originalRequest);
          } catch (refreshError) {
            // Refresh failed, logout user
            useAuthStore.getState().logout();
            return Promise.reject(refreshError);
          }
        }
        
        return Promise.reject(error);
      }
    );
  }
  
  get<T>(url: string, config = {}) {
    return this.client.get<T>(url, config).then(r => r.data);
  }
  
  post<T>(url: string, data?: any, config = {}) {
    return this.client.post<T>(url, data, config).then(r => r.data);
  }
  
  put<T>(url: string, data?: any, config = {}) {
    return this.client.put<T>(url, data, config).then(r => r.data);
  }
  
  patch<T>(url: string, data?: any, config = {}) {
    return this.client.patch<T>(url, data, config).then(r => r.data);
  }
  
  delete<T>(url: string, config = {}) {
    return this.client.delete<T>(url, config).then(r => r.data);
  }
}

export const apiClient = new ApiClient();
```

### 4.2 WebSocket Architecture

```typescript
// api/socket.ts
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '@/stores/authStore';
import { usePresenceStore } from '@/stores/presenceStore';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/queries/keys';

// Event type definitions
interface ServerToClientEvents {
  'message:new': (message: Message) => void;
  'message:updated': (message: Message) => void;
  'message:deleted': (data: { messageId: string; channelId: string }) => void;
  'message:reaction_added': (data: ReactionPayload) => void;
  'message:reaction_removed': (data: ReactionPayload) => void;
  'typing:update': (data: TypingPayload) => void;
  'presence:update': (data: PresencePayload) => void;
  'task:updated': (task: Task) => void;
  'decision:updated': (decision: Decision) => void;
  'channel:read': (data: { channelId: string; userId: string }) => void;
}

interface ClientToServerEvents {
  'channel:join': (channelId: string, callback: (success: boolean) => void) => void;
  'channel:leave': (channelId: string) => void;
  'typing:start': (channelId: string) => void;
  'typing:stop': (channelId: string) => void;
  'presence:update': (status: 'online' | 'away' | 'dnd' | 'offline') => void;
  'channel:mark_read': (data: { channelId: string; messageId: string }) => void;
}

class SocketManager {
  private socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private queryClient: ReturnType<typeof useQueryClient> | null = null;
  
  connect(queryClient: ReturnType<typeof useQueryClient>) {
    this.queryClient = queryClient;
    const token = useAuthStore.getState().tokens?.accessToken;
    
    if (!token) return;
    
    this.socket = io(process.env.EXPO_PUBLIC_WS_URL!, {
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: 1000,
    });
    
    this.setupEventHandlers();
  }
  
  private setupEventHandlers() {
    if (!this.socket) return;
    
    // Connection events
    this.socket.on('connect', () => {
      console.log('Socket connected');
      this.reconnectAttempts = 0;
    });
    
    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
    });
    
    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      this.reconnectAttempts++;
      
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        this.socket?.disconnect();
      }
    });
    
    // Message events
    this.socket.on('message:new', (message) => {
      // Update message cache
      this.queryClient?.setQueryData(
        queryKeys.messages.infinite(message.channelId),
        (old: any) => {
          if (!old) return old;
          return {
            ...old,
            pages: [
              { messages: [message] },
              ...old.pages.slice(1),
            ],
          };
        }
      );
    });
    
    this.socket.on('message:reaction_added', ({ messageId, channelId, reaction }) => {
      this.queryClient?.setQueryData(
        queryKeys.messages.infinite(channelId),
        (old: any) => updateMessageReaction(old, messageId, reaction, 'add')
      );
    });
    
    // Typing events
    this.socket.on('typing:update', ({ channelId, users }) => {
      usePresenceStore.getState().setTyping(channelId, users);
    });
    
    // Presence events
    this.socket.on('presence:update', ({ projectId, user, status }) => {
      const store = usePresenceStore.getState();
      if (status === 'offline') {
        store.setUserOffline(projectId, user.id);
      } else {
        store.setUserOnline(projectId, { ...user, status });
      }
    });
    
    // Task/Decision updates
    this.socket.on('task:updated', (task) => {
      this.queryClient?.invalidateQueries({
        queryKey: queryKeys.tasks.all(task.projectId),
      });
    });
  }
  
  // Public methods for components
  joinChannel(channelId: string) {
    return new Promise<boolean>((resolve) => {
      this.socket?.emit('channel:join', channelId, resolve);
    });
  }
  
  leaveChannel(channelId: string) {
    this.socket?.emit('channel:leave', channelId);
  }
  
  startTyping(channelId: string) {
    this.socket?.emit('typing:start', channelId);
  }
  
  stopTyping(channelId: string) {
    this.socket?.emit('typing:stop', channelId);
  }
  
  markChannelRead(channelId: string, messageId: string) {
    this.socket?.emit('channel:mark_read', { channelId, messageId });
  }
  
  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
  }
}

export const socketManager = new SocketManager();
```

### 4.3 API Service Modules

```typescript
// api/messages.ts
import { apiClient } from './client';
import { socketManager } from './socket';

export const messagesApi = {
  // Get messages with pagination
  getChannelMessages: (channelId: string, params: { cursor?: string; limit?: number }) =>
    apiClient.get<{ messages: Message[]; nextCursor?: string }>(
      `/channels/${channelId}/messages`,
      { params }
    ),
  
  // Send message via REST (fallback) or Socket
  send: (data: SendMessageInput) =>
    apiClient.post<Message>('/messages', data),
  
  // Update message
  update: (messageId: string, data: UpdateMessageInput) =>
    apiClient.patch<Message>(`/messages/${messageId}`, data),
  
  // Delete message
  delete: (messageId: string) =>
    apiClient.delete(`/messages/${messageId}`),
  
  // Add reaction
  addReaction: (messageId: string, emoji: string) =>
    apiClient.post(`/messages/${messageId}/reactions`, { emoji }),
  
  // Remove reaction
  removeReaction: (messageId: string, emoji: string) =>
    apiClient.delete(`/messages/${messageId}/reactions/${emoji}`),
  
  // Get thread replies
  getThread: (messageId: string) =>
    apiClient.get<Message[]>(`/messages/${messageId}/thread`),
  
  // Elevate message
  elevate: (messageId: string, type: ElevationType, data: any) =>
    apiClient.post(`/messages/${messageId}/elevate`, { type, ...data }),
};

// api/tasks.ts
export const tasksApi = {
  getProjectTasks: (projectId: string, filters?: TaskFilters) =>
    apiClient.get<Task[]>(`/projects/${projectId}/tasks`, { params: filters }),
  
  getTask: (taskId: string) =>
    apiClient.get<Task>(`/tasks/${taskId}`),
  
  create: (data: CreateTaskInput) =>
    apiClient.post<Task>('/tasks', data),
  
  update: (taskId: string, data: UpdateTaskInput) =>
    apiClient.patch<Task>(`/tasks/${taskId}`, data),
  
  delete: (taskId: string) =>
    apiClient.delete(`/tasks/${taskId}`),
  
  updateStatus: (taskId: string, status: TaskStatus) =>
    apiClient.patch(`/tasks/${taskId}/status`, { status }),
  
  updatePosition: (taskId: string, position: number, status: TaskStatus) =>
    apiClient.patch(`/tasks/${taskId}/position`, { position, status }),
};
```

---

## 5. Key Files to Create

### 5.1 Entry Point & Layouts

| File | Purpose |
|------|---------|
| `src/app/_layout.tsx` | Root layout with all providers (Theme, Query, Auth, Socket) |
| `src/app/(auth)/_layout.tsx` | Auth stack navigator (no tabs) |
| `src/app/(auth)/login.tsx` | Login screen with email/password |
| `src/app/(auth)/register.tsx` | Registration screen |
| `src/app/(app)/_layout.tsx` | Main tab navigator (Chat, Tasks, Decisions, Files) |
| `src/app/(app)/index.tsx` | Home/Activity feed screen |
| `src/app/(app)/chat/_layout.tsx` | Chat stack navigator |
| `src/app/(app)/chat/index.tsx` | Channel list screen |
| `src/app/(app)/chat/[channelId].tsx` | Channel messages screen |

### 5.2 Core Components

| File | Purpose |
|------|---------|
| `src/components/ui/Button.tsx` | Primary button with variants (primary, secondary, ghost) |
| `src/components/ui/Input.tsx` | Text input with label, error states |
| `src/components/ui/Card.tsx` | Card container with elevation |
| `src/components/ui/Avatar.tsx` | User avatar with presence indicator |
| `src/components/chat/MessageBubble.tsx` | Message display with reactions, elevation badge |
| `src/components/chat/MessageInput.tsx` | Input with mention support, file attach |
| `src/components/chat/ElevationMenu.tsx` | Long-press menu to elevate messages |
| `src/components/chat/MessageReactions.tsx` | Reaction picker and display |
| `src/components/tasks/TaskCard.tsx` | Task display for board/list views |
| `src/components/tasks/KanbanColumn.tsx` | Draggable column for task board |
| `src/components/common/EmptyState.tsx` | Empty state illustrations |
| `src/components/common/PresenceIndicator.tsx` | Online/away/offline indicator |

### 5.3 Hooks

| File | Purpose |
|------|---------|
| `src/hooks/useAuth.ts` | Auth state and actions |
| `src/hooks/useSocket.ts` | Socket connection and event emitters |
| `src/hooks/useChannel.ts` | Channel data and join/leave |
| `src/hooks/useMessages.ts` | Message list with infinite scroll |
| `src/hooks/useTyping.ts` | Typing indicator state |
| `src/hooks/usePresence.ts` | Online user tracking |

### 5.4 State Management

| File | Purpose |
|------|---------|
| `src/stores/authStore.ts` | Auth tokens, user, login/logout |
| `src/stores/uiStore.ts` | Theme, modals, toasts |
| `src/stores/presenceStore.ts` | Online users, typing indicators |
| `src/queries/keys.ts` | Query key factories |
| `src/queries/messages.ts` | Message query hooks |
| `src/queries/tasks.ts` | Task query hooks |

### 5.5 API & Types

| File | Purpose |
|------|---------|
| `src/api/client.ts` | Axios instance with interceptors |
| `src/api/socket.ts` | Socket.io client manager |
| `src/api/messages.ts` | Message API methods |
| `src/api/tasks.ts` | Task API methods |
| `src/types/message.ts` | Message, Reaction types |
| `src/types/task.ts` | Task, Checklist types |
| `src/types/user.ts` | User, Presence types |

### 5.6 Configuration

| File | Purpose |
|------|---------|
| `src/constants/colors.ts` | Design system colors |
| `src/constants/typography.ts` | Font families, sizes |
| `src/theme/index.ts` | NativeWind theme config |
| `src/lib/react-query.ts` | Query client configuration |

---

## 6. Navigation Structure

```typescript
// Navigation flow diagram

// Root Stack (app/_layout.tsx)
<Stack>
  // Auth Group - no tabs, full screen
  <Stack.Screen name="(auth)" options={{ headerShown: false }} />
  
  // Main App Group - with tabs
  <Stack.Screen name="(app)" options={{ headerShown: false }} />
  
  // Modals - presented as bottom sheets
  <Stack.Screen 
    name="(modals)/new-task" 
    options={{ presentation: 'modal' }} 
  />
  <Stack.Screen 
    name="(modals)/profile" 
    options={{ presentation: 'card' }} 
  />
</Stack>

// App Tabs (app/(app)/_layout.tsx)
<Tabs>
  <Tabs.Screen 
    name="index" 
    options={{ title: 'Home', tabBarIcon: HomeIcon }} 
  />
  <Tabs.Screen 
    name="chat" 
    options={{ title: 'Chat', tabBarIcon: ChatIcon }} 
  />
  <Tabs.Screen 
    name="tasks" 
    options={{ title: 'Tasks', tabBarIcon: TaskIcon }} 
  />
  <Tabs.Screen 
    name="decisions" 
    options={{ title: 'Decisions', tabBarIcon: DecisionIcon }} 
  />
  <Tabs.Screen 
    name="files" 
    options={{ title: 'Files', tabBarIcon: FileIcon }} 
  />
</Tabs>

// Chat Stack (app/(app)/chat/_layout.tsx)
<Stack>
  <Stack.Screen name="index" options={{ title: 'Channels' }} />
  <Stack.Screen 
    name="[channelId]" 
    options={{ header: ChannelHeader }} 
  />
</Stack>
```

---

## 7. Data Flow Patterns

### 7.1 Sending a Message

```
User types message -> MessageInput
         |
         v
  onSubmit pressed
         |
         v
  useSendMessage mutation
         |
    +----|----+
    |         |
    v         v
Optimistic  Socket emit
update      (optional)
    |         |
    v         v
  API POST /messages
         |
         v
  Server broadcasts
  to channel
         |
         v
  Other clients receive
  via socket 'message:new'
         |
         v
  Query cache updated
```

### 7.2 Elevating a Message

```
Long press message
         |
         v
  ElevationMenu opens
         |
         v
  Select 'Create Task'
         |
         v
  Navigate to NewTask modal
  with pre-filled data
         |
         v
  User adds details
         |
         v
  Submit elevation
         |
         v
  API POST /messages/:id/elevate
         |
         v
  Server creates task,
  updates message
         |
         v
  Broadcasts updates
         |
         v
  Client shows elevation
  badge on message
```

---

## 8. Performance Considerations

### 8.1 Message List Optimization

```typescript
// Use FlatList with optimizations
<FlatList
  data={messages}
  keyExtractor={(item) => item.id}
  renderItem={renderMessage}
  inverted // Newest at bottom
  maxToRenderPerBatch={10}
  windowSize={10}
  removeClippedSubviews={true}
  getItemLayout={(data, index) => ({
    length: ITEM_HEIGHT,
    offset: ITEM_HEIGHT * index,
    index,
  })}
  maintainVisibleContentPosition={{
    minIndexForVisible: 0,
  }}
/>
```

### 8.2 Image Optimization

```typescript
// Use Expo Image with caching
import { Image } from 'expo-image';

<Image
  source={{ uri: imageUrl }}
  contentFit="cover"
  cachePolicy="memory-disk"
  transition={200}
  style={styles.image}
/>
```

### 8.3 State Selectors

```typescript
// Use shallow equality for selectors
const user = useAuthStore(
  state => state.user,
  shallow
);

// Or use selectors for specific fields
const displayName = useAuthStore(
  state => state.user?.displayName
);
```

---

## 9. Security Considerations

- **Token Storage**: Use `expo-secure-store` for tokens
- **Certificate Pinning**: Configure for production API
- **Biometric Auth**: Optional unlock with Face ID/Touch ID
- **Screenshot Prevention**: For sensitive channels (optional)
- **Certificate Transparency**: Enable for API calls

---

## 10. Testing Strategy

| Type | Tools | Coverage |
|------|-------|----------|
| Unit | Jest | Utils, hooks, stores |
| Component | React Native Testing Library | UI components |
| Integration | MSW + RNTL | API integration |
| E2E | Maestro | Critical user flows |

---

## Summary

This architecture provides:

1. **Scalable folder structure** organized by feature
2. **Clean component hierarchy** with clear responsibilities
3. **Hybrid state management** with TanStack Query for server state, Zustand for global state
4. **Real-time integration** via Socket.io with fallback to REST
5. **Type-safe API layer** with automatic token refresh
6. **Optimized performance** for chat and task board
7. **Clear data flow patterns** for all core features

The architecture supports the core Melt features: real-time chat, message elevation, task management, decision tracking, and file management while maintaining a playful, responsive user experience.

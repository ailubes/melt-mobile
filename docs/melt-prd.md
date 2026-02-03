# 🫟 Melt - Product Requirements Document (PRD)

**Version:** 1.0  
**Last Updated:** January 2025  
**Status:** Draft  
**Author:** Product Team

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Product Vision & Strategy](#2-product-vision--strategy)
3. [Target Users & Personas](#3-target-users--personas)
4. [Core Features & User Stories](#4-core-features--user-stories)
5. [Technical Architecture](#5-technical-architecture)
6. [React Native + Expo Implementation](#6-react-native--expo-implementation)
7. [Data Models & API](#7-data-models--api)
8. [Design System Integration](#8-design-system-integration)
9. [Release Phases & Roadmap](#9-release-phases--roadmap)
10. [Success Metrics & KPIs](#10-success-metrics--kpis)
11. [App Store Requirements](#11-app-store-requirements)
12. [Risk Assessment](#12-risk-assessment)
13. [Appendices](#13-appendices)

---

## 1. Executive Summary

### 1.1 Product Overview

**Melt** is a collaborative workspace app designed for small creative teams (2-10 people) working on passion projects. It transforms the chaos of creative collaboration—scattered conversations, forgotten decisions, lost files—into organized, actionable outcomes while celebrating the messy creative process.

### 1.2 Problem Statement

Creative teams using existing tools face:
- **Fragmentation**: Conversations in Slack, tasks in Notion, files in Drive, decisions... nowhere
- **Context Loss**: Important decisions made in chat get buried and forgotten
- **Tool Fatigue**: Switching between 5+ apps kills creative flow
- **Formality Mismatch**: Enterprise tools feel too rigid for passion projects

### 1.3 Solution

Melt provides a unified, playful workspace where:
- **Chat is the center** - Natural conversation is the starting point
- **Elevation system** - Any message can become a task, note, or decision with one tap
- **Everything connected** - Tasks link back to the conversation that created them
- **Designed for creatives** - Playful, warm, celebrates "productive mess"

### 1.4 Key Differentiators

| Feature | Slack/Discord | Notion | Melt |
|---------|---------------|--------|------|
| Real-time chat | ✅ | ❌ | ✅ |
| Task management | ❌ (basic) | ✅ | ✅ |
| Decision tracking | ❌ | ❌ | ✅ |
| Message elevation | ❌ | ❌ | ✅ |
| Creative-first UX | ❌ | ❌ | ✅ |
| Mobile-first | ❌ | ❌ | ✅ |

### 1.5 Business Model

**Freemium SaaS** with storage-based tiers:

| Tier | Price | Storage | Members | Features |
|------|-------|---------|---------|----------|
| Free | $0 | 1 GB | 5 | Core features |
| Pro | $8/user/mo | 10 GB | Unlimited | + Priority support |
| Team | $15/user/mo | 50 GB | Unlimited | + Admin controls, SSO |

---

## 2. Product Vision & Strategy

### 2.1 Vision Statement

> "From creative mess to shipped magic" - Melt is where ideas flow together and become real things.

### 2.2 Mission

To give small creative teams a workspace that feels like their favorite coffee shop—warm, slightly chaotic, and where great things happen naturally.

### 2.3 Strategic Pillars

```
┌─────────────────────────────────────────────────────────────────┐
│                         MELT STRATEGY                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. MOBILE-FIRST           2. PLAYFUL UX                       │
│     ───────────               ──────────                        │
│     Built for phones          Celebrates mess                   │
│     Works offline             Characters & sounds               │
│     Quick actions             Delightful moments                │
│                                                                 │
│  3. ELEVATION CORE         4. CREATIVE TEAMS                   │
│     ──────────────            ───────────────                   │
│     Chat → Action             Musicians, artists                │
│     Nothing gets lost         YouTubers, podcasters             │
│     Connected context         Side projects                     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 2.4 Product Principles

1. **Mess is a feature** - Don't force organization; help when asked
2. **One tap to action** - Elevation should feel magical, not tedious
3. **Context is king** - Always know where something came from
4. **Mobile means mobile** - Not a "responsive web app"
5. **Delight in details** - Sounds, haptics, animations matter

---

## 3. Target Users & Personas

### 3.1 Primary Persona: "Creative Collaborator"

```
┌─────────────────────────────────────────────────────────────────┐
│  ALEX - THE BAND MANAGER                                        │
│  Age: 28 | Location: Austin, TX | Role: Project Lead            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  BACKGROUND                                                     │
│  • Manages a 4-person indie band                               │
│  • Coordinates album release, merch, tour planning             │
│  • Uses phone for 80% of work communication                    │
│  • Currently juggles: iMessage, Notion, Google Drive, Notes    │
│                                                                 │
│  FRUSTRATIONS                                                   │
│  • "We decided on the album cover in a group chat 3 months     │
│     ago and now no one can find it"                            │
│  • "I have tasks in 3 different apps and miss deadlines"       │
│  • "Notion feels too corporate for our vibe"                   │
│                                                                 │
│  GOALS                                                          │
│  • Keep band organized without killing the creative energy     │
│  • Never lose an important decision again                      │
│  • Manage everything from phone while traveling                │
│                                                                 │
│  QUOTE                                                          │
│  "I need something that works with our chaos, not against it"  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 3.2 Secondary Persona: "Side Project Hustler"

```
┌─────────────────────────────────────────────────────────────────┐
│  MAYA - THE CONTENT CREATOR                                     │
│  Age: 24 | Location: LA | Role: YouTuber + Podcast Host        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  BACKGROUND                                                     │
│  • Runs a YouTube channel with 2 co-hosts                      │
│  • Also launching a podcast and merch line                     │
│  • Team of 3 + occasional freelancers                          │
│  • Works from phone/iPad 70% of the time                       │
│                                                                 │
│  FRUSTRATIONS                                                   │
│  • "Episode ideas get lost in our Discord"                     │
│  • "I can't remember why we chose that sponsor"                │
│  • "Asana is overkill but sticky notes aren't enough"          │
│                                                                 │
│  GOALS                                                          │
│  • Quick capture of ideas during recording sessions            │
│  • Track sponsor decisions with reasoning                      │
│  • Onboard freelancers without training                        │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 3.3 Tertiary Persona: "Passion Project Lead"

```
┌─────────────────────────────────────────────────────────────────┐
│  JORDAN - THE GAME DEV                                          │
│  Age: 32 | Location: Remote | Role: Indie Developer            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  BACKGROUND                                                     │
│  • Building an indie game with 5 remote friends               │
│  • Everyone has day jobs; this is nights/weekends             │
│  • Mix of artists, developers, musician                        │
│  • Timezone spread: US, UK, Australia                          │
│                                                                 │
│  FRUSTRATIONS                                                   │
│  • "We make decisions at 2am and forget them"                  │
│  • "Hard to track who's working on what"                       │
│  • "Free Slack history disappears"                             │
│                                                                 │
│  GOALS                                                          │
│  • Async-friendly decision making                              │
│  • Never pay enterprise prices for a hobby                     │
│  • Ship the game eventually!                                   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 3.4 User Segments

| Segment | Size Estimate | Characteristics |
|---------|---------------|-----------------|
| Musicians/Bands | 500K+ groups | High chat volume, decision-heavy |
| Content Creators | 1M+ teams | Quick capture, file-heavy |
| Indie Game Devs | 200K+ teams | Technical, async-heavy |
| Design Collectives | 300K+ teams | Visual, client work |
| Event Planners | 400K+ teams | Deadline-driven |

---

## 4. Core Features & User Stories

### 4.1 Feature Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      MELT FEATURE MAP                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐        │
│  │   💬 CHAT   │───▶│  ELEVATION  │───▶│   📋 TASK   │        │
│  │             │    │   SYSTEM    │    │   📝 NOTE   │        │
│  │  Messages   │    │             │    │   ⚡ DECISION│        │
│  │  Threads    │    │  Long-press │    │             │        │
│  │  Reactions  │    │  to convert │    │  Linked to  │        │
│  │  Mentions   │    │             │    │  source msg │        │
│  └─────────────┘    └─────────────┘    └─────────────┘        │
│         │                                      │                │
│         │           ┌─────────────┐           │                │
│         └──────────▶│   📁 FILES  │◀──────────┘                │
│                     │             │                             │
│                     │  Attached   │                             │
│                     │  Organized  │                             │
│                     │  Searchable │                             │
│                     └─────────────┘                             │
│                            │                                    │
│                     ┌─────────────┐                             │
│                     │   🔍 SEARCH │                             │
│                     │             │                             │
│                     │  Unified    │                             │
│                     │  Filtered   │                             │
│                     │  Fast       │                             │
│                     └─────────────┘                             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 4.2 Epic 1: Onboarding & Authentication

#### User Stories

| ID | Story | Priority | Points |
|----|-------|----------|--------|
| US-1.1 | As a new user, I can sign up with email/password so I can create an account | P0 | 3 |
| US-1.2 | As a new user, I can sign up with Apple/Google so I can start quickly | P0 | 5 |
| US-1.3 | As a new user, I see a fun onboarding flow that explains elevation | P0 | 5 |
| US-1.4 | As a new user, I can create my first project during onboarding | P0 | 3 |
| US-1.5 | As a user, I can invite teammates via link or email | P0 | 5 |
| US-1.6 | As a user, I can reset my password via email | P1 | 3 |
| US-1.7 | As a user, I stay logged in across app restarts | P0 | 2 |

#### Acceptance Criteria: US-1.3 (Onboarding Flow)

```gherkin
Feature: Onboarding Flow
  
  Scenario: New user completes onboarding
    Given I am a new user who just signed up
    When I launch the app for the first time
    Then I see a 4-screen onboarding flow
    And screen 1 shows the Melt mascot with welcome message
    And screen 2 explains chat functionality
    And screen 3 demonstrates elevation with animation
    And screen 4 prompts me to create first project
    And I can skip at any time
    And completion triggers celebration animation
```

### 4.3 Epic 2: Project & Channel Management

#### User Stories

| ID | Story | Priority | Points |
|----|-------|----------|--------|
| US-2.1 | As a user, I can create a new project with name and emoji | P0 | 3 |
| US-2.2 | As a user, I can create channels within a project | P0 | 3 |
| US-2.3 | As a user, I can switch between projects easily | P0 | 2 |
| US-2.4 | As a project owner, I can invite/remove members | P0 | 5 |
| US-2.5 | As a project owner, I can set member roles | P1 | 3 |
| US-2.6 | As a user, I can see all my projects in a list | P0 | 2 |
| US-2.7 | As a user, I can archive (not delete) old projects | P1 | 2 |
| US-2.8 | As a user, I can customize project with color/emoji | P2 | 2 |

### 4.4 Epic 3: Real-time Chat

#### User Stories

| ID | Story | Priority | Points |
|----|-------|----------|--------|
| US-3.1 | As a user, I can send text messages in a channel | P0 | 3 |
| US-3.2 | As a user, I can see messages appear in real-time | P0 | 5 |
| US-3.3 | As a user, I can reply to a message in a thread | P0 | 5 |
| US-3.4 | As a user, I can react to messages with emoji | P0 | 3 |
| US-3.5 | As a user, I can @mention teammates | P0 | 5 |
| US-3.6 | As a user, I can see typing indicators | P1 | 3 |
| US-3.7 | As a user, I can edit my recent messages | P1 | 3 |
| US-3.8 | As a user, I can delete my own messages | P1 | 2 |
| US-3.9 | As a user, I can share images in chat | P0 | 5 |
| US-3.10 | As a user, I can share files in chat | P1 | 5 |
| US-3.11 | As a user, I see unread indicators | P0 | 3 |
| US-3.12 | As a user, I can scroll to load message history | P0 | 3 |

#### Acceptance Criteria: US-3.1 (Send Message)

```gherkin
Feature: Send Message
  
  Scenario: User sends a text message
    Given I am in a channel
    And I have typed "Let's ship this!" in the input
    When I tap the send button
    Then the message appears immediately (optimistic)
    And I hear a soft "whoosh" sound
    And I feel a light haptic feedback
    And the input clears
    And other users see the message in real-time
    And the message shows my avatar and timestamp
```

### 4.5 Epic 4: Message Elevation ⭐ (Core Differentiator)

#### User Stories

| ID | Story | Priority | Points |
|----|-------|----------|--------|
| US-4.1 | As a user, I can long-press a message to see elevation options | P0 | 5 |
| US-4.2 | As a user, I can elevate a message to a Task | P0 | 8 |
| US-4.3 | As a user, I can elevate a message to a Note | P0 | 5 |
| US-4.4 | As a user, I can elevate a message to a Decision | P0 | 5 |
| US-4.5 | As a user, I see AI-suggested title and fields when elevating | P1 | 8 |
| US-4.6 | As a user, I can see "elevated" indicator on source message | P0 | 3 |
| US-4.7 | As a user, I can navigate from elevated item back to source | P0 | 3 |
| US-4.8 | As a user, I can include thread context when elevating | P1 | 5 |

#### Acceptance Criteria: US-4.2 (Elevate to Task)

```gherkin
Feature: Elevate Message to Task
  
  Scenario: User creates task from message
    Given I am viewing a message "Finish logo by Friday @alex"
    When I long-press the message
    Then I feel a medium haptic feedback
    And the message scales up slightly
    And a menu appears with elevation options
    When I tap "📋 Create Task"
    Then a modal appears with pre-filled fields:
      | Field    | Value                    |
      | Title    | Finish logo              |
      | Due Date | This Friday              |
      | Assignee | Alex (from @mention)     |
      | Priority | Medium (suggested)       |
    And I can edit any field
    When I tap "Create"
    Then I see a "✨" particle animation
    And I hear a satisfying "plop" sound
    And the task is created
    And the source message shows "📋 Created task: Finish logo"
    And the task shows "💬 From: #design channel"
```

### 4.6 Epic 5: Task Management

#### User Stories

| ID | Story | Priority | Points |
|----|-------|----------|--------|
| US-5.1 | As a user, I can view tasks in a list view | P0 | 3 |
| US-5.2 | As a user, I can view tasks in a board (Kanban) view | P0 | 8 |
| US-5.3 | As a user, I can create a task directly (not just elevate) | P0 | 3 |
| US-5.4 | As a user, I can mark a task complete with celebration | P0 | 3 |
| US-5.5 | As a user, I can assign tasks to teammates | P0 | 3 |
| US-5.6 | As a user, I can set due dates | P0 | 3 |
| US-5.7 | As a user, I can set priority (chill/soonish/spicy/fire) | P0 | 2 |
| US-5.8 | As a user, I can drag tasks between columns (mobile) | P1 | 8 |
| US-5.9 | As a user, I can add comments to tasks | P1 | 5 |
| US-5.10 | As a user, I can add checklist items to tasks | P2 | 5 |
| US-5.11 | As a user, I can filter tasks by status/assignee | P1 | 3 |
| US-5.12 | As a user, I see "My Tasks" across all projects | P1 | 5 |

### 4.7 Epic 6: Decision Tracking

#### User Stories

| ID | Story | Priority | Points |
|----|-------|----------|--------|
| US-6.1 | As a user, I can view decisions by category | P0 | 3 |
| US-6.2 | As a user, I can view decisions in a timeline | P1 | 5 |
| US-6.3 | As a user, I can create a decision directly | P0 | 3 |
| US-6.4 | As a user, I can categorize decisions (design/technical/etc) | P0 | 2 |
| US-6.5 | As a user, I can see who made the decision and when | P0 | 2 |
| US-6.6 | As a user, I can supersede a decision with a new one | P1 | 5 |
| US-6.7 | As a user, I can reverse a decision with a reason | P1 | 3 |
| US-6.8 | As a user, I can add context/reasoning to decisions | P0 | 2 |

### 4.8 Epic 7: File Management

#### User Stories

| ID | Story | Priority | Points |
|----|-------|----------|--------|
| US-7.1 | As a user, I can upload files from my device | P0 | 5 |
| US-7.2 | As a user, I can view an asset library for the project | P0 | 5 |
| US-7.3 | As a user, I can preview images and PDFs | P0 | 5 |
| US-7.4 | As a user, I can organize files in folders | P1 | 5 |
| US-7.5 | As a user, I can see storage usage and limits | P0 | 3 |
| US-7.6 | As a user, I can download files to my device | P0 | 3 |
| US-7.7 | As a user, I can share files externally via link | P2 | 5 |

### 4.9 Epic 8: Search

#### User Stories

| ID | Story | Priority | Points |
|----|-------|----------|--------|
| US-8.1 | As a user, I can search across all content types | P0 | 8 |
| US-8.2 | As a user, I can filter search by type (msg/task/decision) | P0 | 3 |
| US-8.3 | As a user, I can filter search by date range | P1 | 3 |
| US-8.4 | As a user, I can see search results with highlighted matches | P0 | 3 |
| US-8.5 | As a user, I can navigate directly to search results | P0 | 3 |
| US-8.6 | As a user, I can search within a specific channel | P1 | 3 |

### 4.10 Epic 9: Notifications

#### User Stories

| ID | Story | Priority | Points |
|----|-------|----------|--------|
| US-9.1 | As a user, I receive push notifications for @mentions | P0 | 5 |
| US-9.2 | As a user, I receive push notifications for task assignments | P0 | 3 |
| US-9.3 | As a user, I can customize notification preferences | P1 | 5 |
| US-9.4 | As a user, I can mute specific channels | P1 | 3 |
| US-9.5 | As a user, I can set Do Not Disturb hours | P2 | 3 |
| US-9.6 | As a user, I see in-app notification badges | P0 | 3 |

---

## 5. Technical Architecture

### 5.1 System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        MELT ARCHITECTURE                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    CLIENT LAYER                           │  │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐         │  │
│  │  │  iOS App   │  │ Android App│  │  Web App   │         │  │
│  │  │ (Expo)     │  │  (Expo)    │  │ (Next.js)  │         │  │
│  │  └─────┬──────┘  └─────┬──────┘  └─────┬──────┘         │  │
│  │        │               │               │                  │  │
│  └────────┼───────────────┼───────────────┼──────────────────┘  │
│           │               │               │                     │
│           └───────────────┼───────────────┘                     │
│                           │                                     │
│  ┌────────────────────────┼──────────────────────────────────┐  │
│  │                   API GATEWAY                              │  │
│  │                  (REST + WebSocket)                        │  │
│  └────────────────────────┼──────────────────────────────────┘  │
│                           │                                     │
│  ┌────────────────────────┼──────────────────────────────────┐  │
│  │                  SERVICE LAYER                             │  │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐         │  │
│  │  │  Auth   │ │  Chat   │ │  Task   │ │ Search  │         │  │
│  │  │ Service │ │ Service │ │ Service │ │ Service │         │  │
│  │  └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘         │  │
│  │       │           │           │           │               │  │
│  └───────┼───────────┼───────────┼───────────┼───────────────┘  │
│          │           │           │           │                  │
│  ┌───────┼───────────┼───────────┼───────────┼───────────────┐  │
│  │       ▼           ▼           ▼           ▼               │  │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐         │  │
│  │  │ Postgres│ │  Redis  │ │   S3    │ │  Queue  │         │  │
│  │  │   DB    │ │  Cache  │ │ Storage │ │ (Bull)  │         │  │
│  │  └─────────┘ └─────────┘ └─────────┘ └─────────┘         │  │
│  │                   DATA LAYER                               │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 5.2 Technology Stack

| Layer | Technology | Rationale |
|-------|------------|-----------|
| **Mobile App** | React Native + Expo | Cross-platform, fast iteration, OTA updates |
| **Web App** | Next.js 14 | SEO, SSR, shared components possible |
| **API Server** | Node.js + Fastify | Fast, TypeScript-native, WebSocket support |
| **Database** | PostgreSQL 16 | Reliable, full-text search, JSONB |
| **Cache** | Redis 7 | Presence, sessions, pub/sub |
| **File Storage** | Cloudflare R2 | S3-compatible, cost-effective |
| **Real-time** | Socket.io | Reliable, fallbacks, room support |
| **Queue** | BullMQ | Redis-based, reliable job processing |
| **Search** | PostgreSQL FTS | MVP; upgrade to Meilisearch later |
| **Push Notifications** | Expo Push + FCM/APNs | Native integration |
| **Hosting** | Railway / Fly.io | Easy deployment, auto-scaling |

### 5.3 Security Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     SECURITY LAYERS                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  TRANSPORT                                                      │
│  ├── TLS 1.3 for all connections                               │
│  ├── Certificate pinning in mobile apps                        │
│  └── HSTS headers                                               │
│                                                                 │
│  AUTHENTICATION                                                 │
│  ├── JWT access tokens (15min expiry)                          │
│  ├── Refresh token rotation (7 days)                           │
│  ├── Secure token storage (Keychain/Keystore)                  │
│  └── OAuth2 for social login                                   │
│                                                                 │
│  AUTHORIZATION                                                  │
│  ├── Role-based access control (RBAC)                          │
│  ├── Project-level permissions                                 │
│  └── Resource ownership checks                                 │
│                                                                 │
│  DATA PROTECTION                                                │
│  ├── Encryption at rest (AES-256)                              │
│  ├── Password hashing (bcrypt, cost 12)                        │
│  ├── PII handling compliance                                   │
│  └── Audit logging                                             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 6. React Native + Expo Implementation

### 6.1 Why Expo?

| Benefit | Description |
|---------|-------------|
| **Faster Development** | Hot reloading, instant previews |
| **OTA Updates** | Push updates without app store review |
| **Native APIs** | Camera, notifications, haptics out of box |
| **EAS Build** | Cloud builds for iOS/Android |
| **Expo Go** | Test on device without building |

### 6.2 Expo Configuration

```json
// app.json
{
  "expo": {
    "name": "Melt",
    "slug": "melt-app",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "automatic",
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#1A1A2E"
    },
    "assetBundlePatterns": ["**/*"],
    "ios": {
      "supportsTablet": false,
      "bundleIdentifier": "com.meltapp.melt",
      "buildNumber": "1",
      "infoPlist": {
        "NSCameraUsageDescription": "Melt needs camera access to share photos",
        "NSPhotoLibraryUsageDescription": "Melt needs photo library access to share images",
        "NSMicrophoneUsageDescription": "Melt needs microphone for voice messages"
      }
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#1A1A2E"
      },
      "package": "com.meltapp.melt",
      "versionCode": 1,
      "permissions": [
        "CAMERA",
        "READ_EXTERNAL_STORAGE",
        "WRITE_EXTERNAL_STORAGE",
        "RECORD_AUDIO",
        "VIBRATE"
      ]
    },
    "plugins": [
      "expo-router",
      "expo-secure-store",
      "expo-haptics",
      "expo-av",
      "expo-image-picker",
      "expo-document-picker",
      "expo-file-system",
      "expo-notifications",
      [
        "expo-build-properties",
        {
          "ios": {
            "useFrameworks": "static"
          }
        }
      ]
    ],
    "experiments": {
      "typedRoutes": true
    },
    "extra": {
      "eas": {
        "projectId": "your-project-id"
      }
    }
  }
}
```

### 6.3 Project Structure

```
melt-mobile/
├── app/                          # Expo Router (file-based routing)
│   ├── (auth)/                   # Auth group (not in tab bar)
│   │   ├── login.tsx
│   │   ├── register.tsx
│   │   ├── forgot-password.tsx
│   │   └── onboarding.tsx
│   ├── (main)/                   # Main app (with tab bar)
│   │   ├── (tabs)/
│   │   │   ├── _layout.tsx       # Tab navigator
│   │   │   ├── chat/
│   │   │   │   ├── index.tsx     # Channel list
│   │   │   │   └── [channelId].tsx
│   │   │   ├── tasks/
│   │   │   │   ├── index.tsx     # Task board
│   │   │   │   └── [taskId].tsx
│   │   │   ├── decisions/
│   │   │   │   ├── index.tsx
│   │   │   │   └── [decisionId].tsx
│   │   │   └── files/
│   │   │       └── index.tsx
│   │   ├── project/
│   │   │   ├── [projectId]/
│   │   │   │   └── settings.tsx
│   │   │   └── create.tsx
│   │   ├── search.tsx
│   │   └── settings.tsx
│   ├── _layout.tsx               # Root layout
│   └── index.tsx                 # Entry point (redirect)
│
├── components/
│   ├── ui/                       # Base UI components
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Card.tsx
│   │   ├── Badge.tsx
│   │   ├── Avatar.tsx
│   │   ├── Modal.tsx
│   │   └── BottomSheet.tsx
│   ├── chat/
│   │   ├── MessageList.tsx
│   │   ├── MessageItem.tsx
│   │   ├── MessageInput.tsx
│   │   ├── TypingIndicator.tsx
│   │   ├── ReactionPicker.tsx
│   │   └── ThreadPanel.tsx
│   ├── elevation/
│   │   ├── ElevationMenu.tsx
│   │   ├── CreateTaskModal.tsx
│   │   ├── CreateNoteModal.tsx
│   │   ├── CreateDecisionModal.tsx
│   │   └── ElevatedIndicator.tsx
│   ├── tasks/
│   │   ├── TaskBoard.tsx
│   │   ├── TaskColumn.tsx
│   │   ├── TaskCard.tsx
│   │   └── TaskDetail.tsx
│   ├── decisions/
│   │   ├── DecisionList.tsx
│   │   ├── DecisionCard.tsx
│   │   ├── DecisionTimeline.tsx
│   │   └── DecisionDetail.tsx
│   ├── files/
│   │   ├── AssetLibrary.tsx
│   │   ├── FileUpload.tsx
│   │   ├── FilePreview.tsx
│   │   └── StorageIndicator.tsx
│   ├── search/
│   │   ├── GlobalSearch.tsx
│   │   ├── SearchResults.tsx
│   │   └── SearchFilters.tsx
│   ├── navigation/
│   │   ├── TabBar.tsx
│   │   ├── Header.tsx
│   │   └── ProjectSwitcher.tsx
│   └── common/
│       ├── EmptyState.tsx
│       ├── LoadingSpinner.tsx
│       ├── ErrorBoundary.tsx
│       ├── Celebration.tsx
│       └── Character.tsx
│
├── hooks/
│   ├── useAuth.ts
│   ├── useSocket.ts
│   ├── useMessages.ts
│   ├── useTyping.ts
│   ├── usePresence.ts
│   ├── useTasks.ts
│   ├── useDecisions.ts
│   ├── useFiles.ts
│   ├── useSearch.ts
│   ├── useHaptics.ts
│   └── useSounds.ts
│
├── stores/
│   ├── authStore.ts
│   ├── projectStore.ts
│   ├── messageStore.ts
│   ├── presenceStore.ts
│   └── uiStore.ts
│
├── services/
│   ├── api.ts                    # API client
│   ├── socket.ts                 # WebSocket client
│   ├── storage.ts                # Secure storage
│   ├── notifications.ts          # Push notifications
│   └── analytics.ts              # Event tracking
│
├── utils/
│   ├── formatters.ts
│   ├── validators.ts
│   ├── constants.ts
│   └── helpers.ts
│
├── theme/
│   ├── colors.ts
│   ├── typography.ts
│   ├── spacing.ts
│   ├── shadows.ts
│   └── index.ts
│
├── assets/
│   ├── fonts/
│   │   ├── Nunito-Regular.ttf
│   │   ├── Nunito-Medium.ttf
│   │   ├── Nunito-SemiBold.ttf
│   │   ├── Nunito-Bold.ttf
│   │   └── Baloo2-Bold.ttf
│   ├── sounds/
│   │   ├── send.mp3
│   │   ├── receive.mp3
│   │   ├── complete.mp3
│   │   ├── error.mp3
│   │   └── tap.mp3
│   ├── animations/
│   │   ├── melting.json          # Lottie
│   │   ├── celebration.json
│   │   └── loading.json
│   └── images/
│       ├── icon.png
│       ├── splash.png
│       ├── adaptive-icon.png
│       └── onboarding/
│
├── types/
│   ├── api.ts
│   ├── models.ts
│   └── navigation.ts
│
├── app.json
├── eas.json
├── package.json
├── tsconfig.json
├── babel.config.js
└── metro.config.js
```

### 6.4 Key Dependencies

```json
// package.json (dependencies)
{
  "dependencies": {
    // Core
    "expo": "~50.0.0",
    "expo-router": "~3.4.0",
    "react": "18.2.0",
    "react-native": "0.73.0",
    
    // Navigation
    "@react-navigation/native": "^6.1.0",
    "@react-navigation/bottom-tabs": "^6.5.0",
    
    // State Management
    "zustand": "^4.5.0",
    "@tanstack/react-query": "^5.17.0",
    
    // UI & Animation
    "react-native-reanimated": "~3.6.0",
    "react-native-gesture-handler": "~2.14.0",
    "@gorhom/bottom-sheet": "^4.6.0",
    "lottie-react-native": "^6.5.0",
    "react-native-svg": "^14.1.0",
    
    // Expo Modules
    "expo-haptics": "~12.8.0",
    "expo-av": "~13.10.0",
    "expo-image-picker": "~14.7.0",
    "expo-document-picker": "~11.10.0",
    "expo-file-system": "~16.0.0",
    "expo-secure-store": "~12.8.0",
    "expo-notifications": "~0.27.0",
    "expo-constants": "~15.4.0",
    "expo-device": "~5.9.0",
    "expo-linking": "~6.2.0",
    "expo-splash-screen": "~0.26.0",
    "expo-status-bar": "~1.11.0",
    "expo-updates": "~0.24.0",
    
    // Networking
    "socket.io-client": "^4.7.0",
    "axios": "^1.6.0",
    
    // Forms
    "react-hook-form": "^7.49.0",
    "@hookform/resolvers": "^3.3.0",
    "zod": "^3.22.0",
    
    // Utilities
    "date-fns": "^3.2.0",
    "lodash": "^4.17.21",
    "nanoid": "^5.0.0"
  },
  "devDependencies": {
    "@babel/core": "^7.23.0",
    "@types/react": "~18.2.0",
    "typescript": "^5.3.0"
  }
}
```

### 6.5 Theme Configuration

```typescript
// theme/index.ts
export const theme = {
  colors: {
    // Brand
    primary: '#FF6B6B',
    secondary: '#4ECDC4',
    accent: '#FFE66D',
    
    // Entities
    message: '#6C5CE7',
    task: '#00B894',
    decision: '#FDCB6E',
    note: '#E17055',
    file: '#74B9FF',
    
    // Status
    todo: '#DFE6E9',
    doing: '#74B9FF',
    review: '#A29BFE',
    done: '#55EFC4',
    
    // Priority
    chill: '#81ECEC',
    soonish: '#74B9FF',
    spicy: '#FFEAA7',
    fire: '#FF7675',
    
    // Neutrals
    background: '#FAFAF9',
    surface: '#FFFFFF',
    border: '#E8E6E3',
    text: '#1C1917',
    textSecondary: '#78716C',
    textMuted: '#A8A29E',
    
    // Dark mode
    dark: {
      background: '#1A1A2E',
      surface: '#252542',
      elevated: '#2D2D4A',
      border: '#3D3D5C',
      text: '#F5F5F5',
      textSecondary: '#A0A0B0',
    },
  },
  
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  
  typography: {
    fontFamily: {
      regular: 'Nunito-Regular',
      medium: 'Nunito-Medium',
      semibold: 'Nunito-SemiBold',
      bold: 'Nunito-Bold',
      display: 'Baloo2-Bold',
    },
    sizes: {
      xs: 11,
      sm: 13,
      base: 15,
      lg: 17,
      xl: 20,
      '2xl': 24,
      '3xl': 30,
      '4xl': 36,
    },
  },
  
  borderRadius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    full: 9999,
  },
  
  shadows: {
    sm: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 1,
    },
    md: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 8,
      elevation: 3,
    },
    lg: {
      shadowColor: '#FF6B6B',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 5,
    },
  },
  
  animation: {
    spring: {
      damping: 15,
      stiffness: 150,
      mass: 1,
    },
    timing: {
      fast: 150,
      normal: 250,
      slow: 400,
    },
  },
};

export type Theme = typeof theme;
```

### 6.6 Core Hooks Implementation

```typescript
// hooks/useSocket.ts
import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../stores/authStore';
import { usePresenceStore } from '../stores/presenceStore';

const SOCKET_URL = process.env.EXPO_PUBLIC_SOCKET_URL;

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);
  const { accessToken, isAuthenticated } = useAuthStore();
  const { setUserOnline, setUserOffline, updatePresence } = usePresenceStore();

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      return;
    }

    // Create socket connection
    socketRef.current = io(SOCKET_URL, {
      auth: { token: accessToken },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 10,
    });

    const socket = socketRef.current;

    socket.on('connect', () => {
      console.log('Socket connected');
    });

    socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
    });

    socket.on('presence:bulk', (presenceMap) => {
      updatePresence(presenceMap);
    });

    socket.on('presence:update', ({ userId, status }) => {
      if (status === 'offline') {
        setUserOffline(userId);
      } else {
        setUserOnline(userId, status);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isAuthenticated, accessToken]);

  const joinChannel = useCallback((channelId: string) => {
    socketRef.current?.emit('channel:join', { channelId });
  }, []);

  const leaveChannel = useCallback((channelId: string) => {
    socketRef.current?.emit('channel:leave', { channelId });
  }, []);

  const startTyping = useCallback((channelId: string) => {
    socketRef.current?.emit('typing:start', { channelId });
  }, []);

  const stopTyping = useCallback((channelId: string) => {
    socketRef.current?.emit('typing:stop', { channelId });
  }, []);

  const markChannelRead = useCallback((channelId: string, messageId: string) => {
    socketRef.current?.emit('channel:read', { channelId, messageId });
  }, []);

  return {
    socket: socketRef.current,
    joinChannel,
    leaveChannel,
    startTyping,
    stopTyping,
    markChannelRead,
  };
}
```

```typescript
// hooks/useHaptics.ts
import * as Haptics from 'expo-haptics';
import { useCallback } from 'react';
import { useSettingsStore } from '../stores/settingsStore';

export function useHaptics() {
  const { hapticsEnabled } = useSettingsStore();

  const light = useCallback(() => {
    if (hapticsEnabled) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, [hapticsEnabled]);

  const medium = useCallback(() => {
    if (hapticsEnabled) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  }, [hapticsEnabled]);

  const heavy = useCallback(() => {
    if (hapticsEnabled) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }
  }, [hapticsEnabled]);

  const success = useCallback(() => {
    if (hapticsEnabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [hapticsEnabled]);

  const warning = useCallback(() => {
    if (hapticsEnabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
  }, [hapticsEnabled]);

  const error = useCallback(() => {
    if (hapticsEnabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }, [hapticsEnabled]);

  const selection = useCallback(() => {
    if (hapticsEnabled) {
      Haptics.selectionAsync();
    }
  }, [hapticsEnabled]);

  return {
    light,
    medium,
    heavy,
    success,
    warning,
    error,
    selection,
  };
}
```

```typescript
// hooks/useSounds.ts
import { Audio } from 'expo-av';
import { useCallback, useEffect, useRef } from 'react';
import { useSettingsStore } from '../stores/settingsStore';

const SOUNDS = {
  send: require('../assets/sounds/send.mp3'),
  receive: require('../assets/sounds/receive.mp3'),
  complete: require('../assets/sounds/complete.mp3'),
  error: require('../assets/sounds/error.mp3'),
  tap: require('../assets/sounds/tap.mp3'),
  elevation: require('../assets/sounds/elevation.mp3'),
};

export function useSounds() {
  const soundsRef = useRef<Record<string, Audio.Sound>>({});
  const { soundsEnabled } = useSettingsStore();

  useEffect(() => {
    // Pre-load sounds
    const loadSounds = async () => {
      for (const [name, source] of Object.entries(SOUNDS)) {
        const { sound } = await Audio.Sound.createAsync(source);
        soundsRef.current[name] = sound;
      }
    };

    loadSounds();

    return () => {
      // Unload sounds
      Object.values(soundsRef.current).forEach((sound) => {
        sound.unloadAsync();
      });
    };
  }, []);

  const play = useCallback(
    async (soundName: keyof typeof SOUNDS) => {
      if (!soundsEnabled) return;

      const sound = soundsRef.current[soundName];
      if (sound) {
        await sound.replayAsync();
      }
    },
    [soundsEnabled]
  );

  return {
    playSend: () => play('send'),
    playReceive: () => play('receive'),
    playComplete: () => play('complete'),
    playError: () => play('error'),
    playTap: () => play('tap'),
    playElevation: () => play('elevation'),
  };
}
```

### 6.7 EAS Build Configuration

```json
// eas.json
{
  "cli": {
    "version": ">= 5.9.0"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "ios": {
        "simulator": true
      },
      "android": {
        "buildType": "apk"
      },
      "env": {
        "EXPO_PUBLIC_API_URL": "https://dev-api.meltapp.com",
        "EXPO_PUBLIC_SOCKET_URL": "wss://dev-api.meltapp.com"
      }
    },
    "preview": {
      "distribution": "internal",
      "ios": {
        "resourceClass": "m-medium"
      },
      "env": {
        "EXPO_PUBLIC_API_URL": "https://staging-api.meltapp.com",
        "EXPO_PUBLIC_SOCKET_URL": "wss://staging-api.meltapp.com"
      }
    },
    "production": {
      "autoIncrement": true,
      "ios": {
        "resourceClass": "m-medium"
      },
      "env": {
        "EXPO_PUBLIC_API_URL": "https://api.meltapp.com",
        "EXPO_PUBLIC_SOCKET_URL": "wss://api.meltapp.com"
      }
    }
  },
  "submit": {
    "production": {
      "ios": {
        "appleId": "team@meltapp.com",
        "ascAppId": "1234567890",
        "appleTeamId": "ABCDE12345"
      },
      "android": {
        "serviceAccountKeyPath": "./google-play-key.json",
        "track": "production"
      }
    }
  }
}
```

---

## 7. Data Models & API

### 7.1 Core Data Models

```typescript
// types/models.ts

// User
interface User {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

// Organization
interface Organization {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  plan: 'free' | 'pro' | 'team';
  storageLimitBytes: number;
  storageUsedBytes: number;
  createdAt: string;
}

// Project
interface Project {
  id: string;
  orgId: string;
  name: string;
  slug: string;
  emoji?: string;
  color?: string;
  description?: string;
  isArchived: boolean;
  createdAt: string;
  createdBy: string;
  memberCount?: number;
}

// Channel
interface Channel {
  id: string;
  projectId: string;
  name: string;
  description?: string;
  isDefault: boolean;
  createdAt: string;
  lastActivityAt?: string;
  unreadCount?: number;
}

// Message
interface Message {
  id: string;
  channelId: string;
  userId: string;
  parentId?: string;           // For threads
  content: string;
  contentHtml?: string;
  contentType: 'text' | 'system';
  editedAt?: string;
  deletedAt?: string;
  elevatedTo?: {
    type: 'task' | 'note' | 'decision';
    id: string;
    title: string;
  };
  metadata?: {
    mentions: string[];
    links: string[];
  };
  createdAt: string;
  
  // Populated
  user?: User;
  attachments?: Attachment[];
  reactions?: Reaction[];
  threadCount?: number;
}

// Reaction
interface Reaction {
  emoji: string;
  count: number;
  users: string[];
  hasReacted: boolean;  // Current user
}

// Attachment
interface Attachment {
  id: string;
  fileId?: string;
  attachmentType: 'file' | 'link';
  url?: string;
  embedData?: {
    title?: string;
    description?: string;
    imageUrl?: string;
  };
  file?: File;
}

// Task
interface Task {
  id: string;
  projectId: string;
  channelId?: string;
  sourceMessageId?: string;
  title: string;
  description?: string;
  status: 'todo' | 'in_progress' | 'review' | 'done' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  assigneeId?: string;
  dueDate?: string;
  completedAt?: string;
  labels: string[];
  checklist: ChecklistItem[];
  position: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  
  // Populated
  assignee?: User;
  sourceMessage?: Message;
}

interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
}

// Decision
interface Decision {
  id: string;
  projectId: string;
  channelId?: string;
  sourceMessageId?: string;
  title: string;
  description: string;
  context?: string;
  category: 'design' | 'technical' | 'pricing' | 'timeline' | 'scope' | 'business' | 'other';
  status: 'active' | 'superseded' | 'reversed';
  supersededBy?: string;
  decidedBy: string;
  decidedAt: string;
  relatedMessageIds: string[];
  tags: string[];
  createdBy: string;
  createdAt: string;
  
  // Populated
  decidedByUser?: User;
  sourceMessage?: Message;
}

// Note
interface Note {
  id: string;
  projectId: string;
  sourceMessageId?: string;
  title: string;
  content: string;          // Markdown
  folderPath?: string;
  tags: string[];
  isPinned: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// File
interface File {
  id: string;
  projectId: string;
  orgId: string;
  originalName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  folderPath?: string;
  thumbnailKey?: string;
  status: 'pending_upload' | 'processing' | 'ready' | 'failed';
  uploadedBy: string;
  createdAt: string;
  
  // Generated
  downloadUrl?: string;
  thumbnailUrl?: string;
}
```

### 7.2 API Endpoints Summary

```yaml
# Authentication
POST   /api/v1/auth/register
POST   /api/v1/auth/login
POST   /api/v1/auth/refresh
POST   /api/v1/auth/logout
POST   /api/v1/auth/forgot-password
POST   /api/v1/auth/reset-password
GET    /api/v1/auth/me

# Organizations
GET    /api/v1/orgs
POST   /api/v1/orgs
GET    /api/v1/orgs/:orgId
PATCH  /api/v1/orgs/:orgId
GET    /api/v1/orgs/:orgId/members
POST   /api/v1/orgs/:orgId/members/invite

# Projects
GET    /api/v1/projects
POST   /api/v1/projects
GET    /api/v1/projects/:projectId
PATCH  /api/v1/projects/:projectId
DELETE /api/v1/projects/:projectId
GET    /api/v1/projects/:projectId/members
POST   /api/v1/projects/:projectId/members
DELETE /api/v1/projects/:projectId/members/:userId

# Channels
GET    /api/v1/projects/:projectId/channels
POST   /api/v1/projects/:projectId/channels
GET    /api/v1/channels/:channelId
PATCH  /api/v1/channels/:channelId
DELETE /api/v1/channels/:channelId

# Messages
GET    /api/v1/channels/:channelId/messages
POST   /api/v1/channels/:channelId/messages
GET    /api/v1/messages/:messageId
PATCH  /api/v1/messages/:messageId
DELETE /api/v1/messages/:messageId
GET    /api/v1/messages/:messageId/thread
POST   /api/v1/messages/:messageId/reactions
DELETE /api/v1/messages/:messageId/reactions/:emoji

# Elevation
GET    /api/v1/messages/:messageId/elevation-suggestions
POST   /api/v1/messages/:messageId/elevate/task
POST   /api/v1/messages/:messageId/elevate/note
POST   /api/v1/messages/:messageId/elevate/decision

# Tasks
GET    /api/v1/tasks
POST   /api/v1/tasks
GET    /api/v1/tasks/board
GET    /api/v1/tasks/:taskId
PATCH  /api/v1/tasks/:taskId
DELETE /api/v1/tasks/:taskId
POST   /api/v1/tasks/:taskId/reorder
POST   /api/v1/tasks/:taskId/comments

# Decisions
GET    /api/v1/decisions
POST   /api/v1/decisions
GET    /api/v1/decisions/by-category
GET    /api/v1/decisions/timeline
GET    /api/v1/decisions/:decisionId
PATCH  /api/v1/decisions/:decisionId
POST   /api/v1/decisions/:decisionId/supersede
POST   /api/v1/decisions/:decisionId/reverse

# Notes
GET    /api/v1/notes
POST   /api/v1/notes
GET    /api/v1/notes/:noteId
PATCH  /api/v1/notes/:noteId
DELETE /api/v1/notes/:noteId

# Files
GET    /api/v1/files
POST   /api/v1/files/upload
POST   /api/v1/files/upload/presigned
POST   /api/v1/files/:fileId/confirm
GET    /api/v1/files/:fileId
GET    /api/v1/files/:fileId/download
DELETE /api/v1/files/:fileId
GET    /api/v1/files/storage/usage

# Search
GET    /api/v1/search
GET    /api/v1/search/quick

# Notifications
GET    /api/v1/notifications
POST   /api/v1/notifications/register-device
PATCH  /api/v1/notifications/:notificationId/read
POST   /api/v1/notifications/mark-all-read
```

---

## 8. Design System Integration

### 8.1 Melt Design Tokens

Reference the full design system in `melt-design-system.md`. Key integration points:

```typescript
// Mapped to React Native
const designTokens = {
  // Brand gradient (for buttons, headers)
  gradientMelt: ['#FF6B6B', '#FFA07A', '#FFE66D', '#4ECDC4', '#95E1D3'],
  
  // Entity card tints
  entityTints: {
    message: 'rgba(108, 92, 231, 0.05)',
    task: 'rgba(0, 184, 148, 0.05)',
    decision: 'rgba(253, 203, 110, 0.08)',
    note: 'rgba(225, 112, 85, 0.05)',
    file: 'rgba(116, 185, 255, 0.05)',
  },
  
  // Priority with emoji
  priorities: {
    low: { emoji: '😌', label: 'Chill', color: '#81ECEC' },
    medium: { emoji: '🙂', label: 'Soonish', color: '#74B9FF' },
    high: { emoji: '😬', label: 'Spicy', color: '#FFEAA7' },
    urgent: { emoji: '🔥', label: 'FIRE', color: '#FF7675' },
  },
  
  // Status with emoji
  statuses: {
    todo: { emoji: '😴', label: 'Todo' },
    in_progress: { emoji: '🏃', label: 'Doing' },
    review: { emoji: '🧐', label: 'Review' },
    done: { emoji: '🥳', label: 'Done' },
  },
};
```

### 8.2 Animation Specifications

```typescript
// Reanimated animation configs
const animations = {
  // Spring for bouncy UI
  spring: {
    damping: 15,
    stiffness: 150,
    mass: 1,
  },
  
  // Card appearance
  cardEntrance: {
    opacity: withTiming(1, { duration: 250 }),
    transform: withSpring(0, { damping: 15, stiffness: 150 }),
  },
  
  // Celebration pop
  celebration: {
    scale: withSequence(
      withTiming(1.2, { duration: 100 }),
      withSpring(1, { damping: 10, stiffness: 200 })
    ),
  },
  
  // Message send
  messageSend: {
    opacity: withTiming(1, { duration: 150 }),
    translateY: withSpring(0, { damping: 20, stiffness: 300 }),
  },
};
```

### 8.3 Character System

```typescript
// Character states for empty states, loading, errors
const characters = {
  melty: '🫟',
  
  states: {
    loading: { emoji: '🫠', message: 'Gathering the goop...' },
    empty: { emoji: '😴', message: 'Nothing here yet' },
    error: { emoji: '🫠💦', message: 'Oops, something melted' },
    success: { emoji: '🥳', message: 'You did it!' },
    searching: { emoji: '🧐', message: 'Looking around...' },
  },
  
  emptyStates: {
    tasks: { emoji: '😴', title: 'No tasks yet!', subtitle: "What's on your mind?" },
    messages: { emoji: '👀', title: "It's quiet here...", subtitle: 'Too quiet' },
    decisions: { emoji: '🤔', title: 'No decisions recorded', subtitle: 'Capture the "why" for later' },
    files: { emoji: '📭', title: 'No files yet', subtitle: 'Drop something in!' },
    search: { emoji: '🔍', title: 'No results', subtitle: 'Try different keywords' },
  },
};
```

---

## 9. Release Phases & Roadmap

### 9.1 Phase Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        RELEASE ROADMAP                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  PHASE 1: FOUNDATION          PHASE 2: CORE              MVP   │
│  Weeks 1-4                    Weeks 5-8                   ▼    │
│  ──────────────               ──────────────                    │
│  • Auth & Onboarding          • Real-time chat                 │
│  • Project/Channel CRUD       • Message elevation              │
│  • Basic UI shell             • Task board                     │
│  • Navigation                 • Decisions view                 │
│                                                                 │
│  PHASE 3: POLISH              PHASE 4: LAUNCH                  │
│  Weeks 9-11                   Week 12                          │
│  ──────────────               ──────────────                    │
│  • File management            • App Store submission           │
│  • Search                     • Marketing site                 │
│  • Notifications              • Beta invites                   │
│  • Bug fixes & polish         • Monitoring setup               │
│                                                                 │
│  POST-MVP                                                       │
│  ──────────────                                                 │
│  • Notes feature                                                │
│  • Offline mode                                                 │
│  • Web companion                                                │
│  • Integrations                                                 │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 9.2 Detailed Phase Breakdown

#### Phase 1: Foundation (Weeks 1-4)

| Week | Focus | Deliverables |
|------|-------|--------------|
| 1 | Project Setup | Expo init, theme system, navigation, CI/CD |
| 2 | Auth | Register, login, secure storage, social auth |
| 3 | Onboarding | 4-screen flow, animations, project creation |
| 4 | Core Screens | Project list, channel list, settings shell |

**Exit Criteria:**
- [ ] User can register and login
- [ ] User can create/join a project
- [ ] Navigation between main screens works
- [ ] Dark mode toggle works

#### Phase 2: Core Features (Weeks 5-8)

| Week | Focus | Deliverables |
|------|-------|--------------|
| 5 | Chat Basics | Message list, input, send/receive |
| 6 | Chat Enhanced | Threads, reactions, typing, presence |
| 7 | Elevation | Long-press menu, create task/decision modals |
| 8 | Tasks & Decisions | Board view, list view, detail screens |

**Exit Criteria:**
- [ ] Real-time chat works reliably
- [ ] User can elevate message to task
- [ ] Task board with drag-drop works
- [ ] Decisions can be created and viewed

#### Phase 3: Polish (Weeks 9-11)

| Week | Focus | Deliverables |
|------|-------|--------------|
| 9 | Files | Upload, asset library, previews |
| 10 | Search & Notifications | Global search, push notifications |
| 11 | Polish | Animations, sounds, haptics, bug fixes |

**Exit Criteria:**
- [ ] File upload and preview works
- [ ] Search returns relevant results
- [ ] Push notifications arrive reliably
- [ ] App feels polished and delightful

#### Phase 4: Launch (Week 12)

| Day | Focus | Deliverables |
|-----|-------|--------------|
| 1-2 | Submission Prep | Screenshots, descriptions, privacy policy |
| 3-4 | iOS Submission | TestFlight, App Store review |
| 5 | Android Submission | Play Store internal testing |
| 6-7 | Beta Launch | Invite first users, monitoring |

**Exit Criteria:**
- [ ] App approved on App Store
- [ ] App approved on Play Store
- [ ] 50+ beta users onboarded
- [ ] No critical bugs in production

### 9.3 MVP Feature Set

```
MVP INCLUDES:
✅ Email/Social authentication
✅ Project & channel management
✅ Real-time messaging with threads
✅ Message reactions & mentions
✅ Elevation: Message → Task
✅ Elevation: Message → Decision
✅ Task board (Kanban) view
✅ Task list view
✅ Decision list & category view
✅ File upload & asset library
✅ Global search
✅ Push notifications
✅ Dark mode
✅ Sounds & haptics

MVP EXCLUDES (Post-MVP):
❌ Notes feature
❌ Offline mode
❌ Web app
❌ Third-party integrations
❌ Custom themes
❌ Voice messages
❌ Video calls
❌ AI features beyond suggestions
```

---

## 10. Success Metrics & KPIs

### 10.1 North Star Metric

**Weekly Active Elevations per Team**

> The number of messages elevated to tasks/decisions per week per active team.

Target: **5+ elevations/week** = healthy engaged team

### 10.2 Key Metrics Dashboard

```
┌─────────────────────────────────────────────────────────────────┐
│                      MELT METRICS                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ACQUISITION                    ACTIVATION                      │
│  ─────────────                  ───────────                     │
│  • App downloads                • Completed onboarding          │
│  • Registration rate            • Created first project         │
│  • Invite acceptance rate       • Sent first message            │
│                                 • Made first elevation          │
│  Target: 10K downloads M1       Target: 60% activation          │
│                                                                 │
│  ENGAGEMENT                     RETENTION                       │
│  ───────────                    ──────────                      │
│  • DAU / WAU / MAU              • D1 / D7 / D30 retention       │
│  • Messages per user/day        • Churn rate                    │
│  • Elevations per user/week     • Reactivation rate             │
│  • Tasks completed/week                                         │
│                                 Target: 40% D7, 25% D30         │
│  Target: 50% DAU/MAU                                           │
│                                                                 │
│  REVENUE                        SATISFACTION                    │
│  ────────                       ─────────────                   │
│  • MRR / ARR                    • App Store rating              │
│  • Conversion free→paid         • NPS score                     │
│  • ARPU                         • Support tickets               │
│  • LTV / CAC ratio                                              │
│                                 Target: 4.5+ stars, 50+ NPS     │
│  Target: 5% conversion                                          │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 10.3 Feature-Specific Metrics

| Feature | Metric | Target |
|---------|--------|--------|
| Elevation | % messages elevated | 2-5% |
| Tasks | Completion rate | 70%+ |
| Decisions | Decisions/project/month | 5+ |
| Search | Search success rate | 80%+ |
| Notifications | Open rate | 30%+ |

### 10.4 Technical Metrics

| Metric | Target |
|--------|--------|
| App crash rate | < 0.1% |
| API latency (p95) | < 200ms |
| WebSocket uptime | 99.9% |
| App size (iOS) | < 50MB |
| Cold start time | < 2s |

---

## 11. App Store Requirements

### 11.1 iOS App Store

#### App Information
```
App Name: Melt - Team Collaboration
Subtitle: From creative mess to magic
Category: Productivity (Primary), Social Networking (Secondary)
Age Rating: 4+ (No objectionable content)
```

#### Required Assets
```
├── Screenshots (6.7" iPhone 15 Pro Max)
│   ├── 01-chat.png (1290 × 2796)
│   ├── 02-elevation.png
│   ├── 03-tasks.png
│   ├── 04-decisions.png
│   └── 05-files.png
├── Screenshots (6.5" iPhone 14 Plus)
│   └── [Same set]
├── Screenshots (5.5" iPhone 8 Plus)
│   └── [Same set]
├── App Icon (1024 × 1024, no alpha)
├── App Preview Video (optional)
└── Privacy Policy URL
```

#### App Store Description
```
🫟 Melt - Where Creative Teams Actually Get Stuff Done

Tired of losing decisions in Discord? Tasks scattered across 5 apps? 
Melt brings your creative team together in one delightfully messy place.

✨ THE MAGIC: ELEVATION
Long-press any message to turn it into:
• 📋 A task (with due dates, assignments)
• ⚡ A decision (never forget the "why")
• 📝 A note (for reference later)

Everything stays connected. Always know where things came from.

🎨 BUILT FOR CREATIVES
• Musicians planning albums
• YouTubers managing content
• Designers running collectives
• Game devs shipping passion projects

💬 REAL-TIME CHAT
• Threads, reactions, @mentions
• File sharing and previews
• Typing indicators
• Works offline (coming soon)

📋 TASKS THAT MAKE SENSE
• Kanban board view
• Fun priority levels (Chill → FIRE 🔥)
• Assign to teammates
• Celebrate completions 🎉

⚡ DECISIONS THAT STICK
• Categorize by type (design, pricing, etc.)
• See the full timeline
• Never ask "why did we decide that?" again

🔍 FIND ANYTHING
• Search messages, tasks, decisions, files
• Filter by date, type, person
• Results in milliseconds

FREE FOREVER (for small teams)
• Up to 5 members
• 1 GB storage
• All core features

PRO ($8/user/month)
• Unlimited members
• 10 GB storage
• Priority support

---

Made with 🫟 for creative humans everywhere.
Questions? team@meltapp.com
```

#### Privacy Policy Requirements
- Data collection disclosure
- Third-party sharing
- Data retention
- User rights (deletion, export)
- Contact information

### 11.2 Google Play Store

#### Store Listing
```
Title: Melt - Team Chat & Tasks
Short Description: Creative collaboration. Chat, tasks, decisions. One place.
Category: Productivity
Content Rating: Everyone
```

#### Required Assets
```
├── Feature Graphic (1024 × 500)
├── App Icon (512 × 512)
├── Screenshots (Phone)
│   └── [Min 2, Max 8]
├── Screenshots (Tablet - optional)
└── Promo Video (YouTube link, optional)
```

#### Data Safety Section
```
Data collected:
• Personal info (email, name)
• Messages and files (encrypted)
• Usage data (analytics)

Data shared:
• None sold to third parties
• Crash reports to monitoring service

Security:
• Data encrypted in transit
• Data encrypted at rest
• User can request deletion
```

---

## 12. Risk Assessment

### 12.1 Technical Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| WebSocket scaling issues | Medium | High | Redis adapter, connection pooling |
| Message ordering bugs | Medium | High | Lamport timestamps, conflict resolution |
| Offline sync conflicts | High | Medium | Defer to post-MVP, design carefully |
| App rejection (stores) | Low | High | Follow guidelines, test thoroughly |
| Performance on old devices | Medium | Medium | Test on iPhone 8, Android Go |

### 12.2 Product Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Elevation not understood | Medium | High | Better onboarding, in-app hints |
| Users want more features | High | Medium | Focus on core, collect feedback |
| Competition releases similar | Low | Medium | Move fast, build community |
| Free tier abuse | Medium | Low | Rate limits, storage caps |

### 12.3 Business Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Low conversion to paid | Medium | High | Optimize free tier limits, value prop |
| High churn | Medium | High | Improve activation, engagement loops |
| Support overwhelm | Medium | Medium | Self-serve docs, in-app help |

---

## 13. Appendices

### 13.1 Glossary

| Term | Definition |
|------|------------|
| Elevation | Converting a message into a structured artifact (task/note/decision) |
| Channel | A conversation space within a project |
| Project | A workspace for a team (e.g., "Album Release 2024") |
| Thread | A reply chain attached to a specific message |
| Supersede | Replacing a decision with a newer one |

### 13.2 Related Documents

- `melt-design-system.md` - Full design system specification
- `collab-app-architecture.md` - System architecture deep-dive
- `01-realtime-system.md` - WebSocket implementation
- `02-elevation-system.md` - Elevation feature details
- `03-file-system.md` - File management
- `04-search-system.md` - Search implementation
- `05-task-management.md` - Task system
- `06-chat-messaging.md` - Chat implementation
- `07-decisions-system.md` - Decisions feature
- `08-auth-system.md` - Authentication

### 13.3 Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | Jan 2025 | Product Team | Initial PRD |

---

**Document Status:** Draft  
**Next Review:** Before Phase 1 kickoff  
**Owner:** Product Team  
**Stakeholders:** Engineering, Design, Leadership

---

*🫟 From creative mess to shipped magic*

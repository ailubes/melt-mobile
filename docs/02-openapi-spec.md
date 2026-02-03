# 🫟 Melt - OpenAPI Specification

## Overview

Complete REST API specification for the Melt collaborative workspace platform.

- **Base URL:** `https://api.melt.app/v1`
- **Authentication:** Bearer JWT tokens
- **Content-Type:** `application/json`

---

## OpenAPI 3.0 Specification

```yaml
openapi: 3.0.3
info:
  title: Melt API
  description: |
    REST API for Melt - the collaborative workspace for creative teams.
    
    ## Authentication
    Most endpoints require a Bearer token in the Authorization header:
    ```
    Authorization: Bearer <access_token>
    ```
    
    ## Rate Limiting
    - 100 requests/minute for authenticated users
    - 20 requests/minute for unauthenticated endpoints
    
    ## Pagination
    List endpoints use cursor-based pagination:
    - `limit`: Number of items (default 20, max 100)
    - `cursor`: Cursor for next page
    
    ## Errors
    All errors follow the format:
    ```json
    {
      "error": {
        "code": "ERROR_CODE",
        "message": "Human readable message",
        "details": {}
      }
    }
    ```
  version: 1.0.0
  contact:
    name: Melt API Support
    email: api@melt.app
    url: https://docs.melt.app

servers:
  - url: https://api.melt.app/v1
    description: Production
  - url: https://staging-api.melt.app/v1
    description: Staging
  - url: http://localhost:3001/v1
    description: Local development

tags:
  - name: Auth
    description: Authentication and account management
  - name: Users
    description: User profile and preferences
  - name: Organizations
    description: Organization management
  - name: Projects
    description: Project management
  - name: Channels
    description: Channel management
  - name: Messages
    description: Messaging and threads
  - name: Tasks
    description: Task management
  - name: Decisions
    description: Decision tracking
  - name: Notes
    description: Note management
  - name: Files
    description: File uploads and management
  - name: Search
    description: Search across all content
  - name: Notifications
    description: Notification management

paths:
  # ============================================
  # AUTHENTICATION
  # ============================================
  /auth/register:
    post:
      tags: [Auth]
      summary: Register new account
      operationId: register
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email, password, displayName]
              properties:
                email:
                  type: string
                  format: email
                  example: alex@example.com
                password:
                  type: string
                  format: password
                  minLength: 8
                  example: SecurePass123!
                displayName:
                  type: string
                  minLength: 2
                  maxLength: 100
                  example: Alex Smith
      responses:
        '201':
          description: Account created successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/AuthResponse'
        '400':
          $ref: '#/components/responses/BadRequest'
        '409':
          description: Email already registered
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'

  /auth/login:
    post:
      tags: [Auth]
      summary: Login with email and password
      operationId: login
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email, password]
              properties:
                email:
                  type: string
                  format: email
                password:
                  type: string
                  format: password
      responses:
        '200':
          description: Login successful
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/AuthResponse'
        '401':
          $ref: '#/components/responses/Unauthorized'
        '423':
          description: Account locked
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'

  /auth/refresh:
    post:
      tags: [Auth]
      summary: Refresh access token
      operationId: refreshToken
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [refreshToken]
              properties:
                refreshToken:
                  type: string
      responses:
        '200':
          description: Tokens refreshed
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/AuthResponse'
        '401':
          $ref: '#/components/responses/Unauthorized'

  /auth/logout:
    post:
      tags: [Auth]
      summary: Logout and invalidate tokens
      operationId: logout
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                refreshToken:
                  type: string
                allDevices:
                  type: boolean
                  default: false
      responses:
        '204':
          description: Logged out successfully

  /auth/forgot-password:
    post:
      tags: [Auth]
      summary: Request password reset
      operationId: forgotPassword
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email]
              properties:
                email:
                  type: string
                  format: email
      responses:
        '200':
          description: Reset email sent (if account exists)
          content:
            application/json:
              schema:
                type: object
                properties:
                  message:
                    type: string
                    example: If an account exists, a reset email has been sent

  /auth/reset-password:
    post:
      tags: [Auth]
      summary: Reset password with token
      operationId: resetPassword
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [token, password]
              properties:
                token:
                  type: string
                password:
                  type: string
                  format: password
                  minLength: 8
      responses:
        '200':
          description: Password reset successful
        '400':
          description: Invalid or expired token

  /auth/verify-email:
    post:
      tags: [Auth]
      summary: Verify email address
      operationId: verifyEmail
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [token]
              properties:
                token:
                  type: string
      responses:
        '200':
          description: Email verified successfully
        '400':
          description: Invalid or expired token

  # ============================================
  # USERS
  # ============================================
  /users/me:
    get:
      tags: [Users]
      summary: Get current user profile
      operationId: getCurrentUser
      responses:
        '200':
          description: Current user profile
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/User'
    
    patch:
      tags: [Users]
      summary: Update current user profile
      operationId: updateCurrentUser
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                displayName:
                  type: string
                  minLength: 2
                  maxLength: 100
                avatarUrl:
                  type: string
                  format: uri
                timezone:
                  type: string
                  example: America/New_York
                locale:
                  type: string
                  example: en
      responses:
        '200':
          description: Profile updated
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/User'

  /users/me/preferences:
    get:
      tags: [Users]
      summary: Get user preferences
      operationId: getPreferences
      responses:
        '200':
          description: User preferences
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/UserPreferences'
    
    patch:
      tags: [Users]
      summary: Update user preferences
      operationId: updatePreferences
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/UserPreferences'
      responses:
        '200':
          description: Preferences updated
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/UserPreferences'

  /users/me/change-password:
    post:
      tags: [Users]
      summary: Change password
      operationId: changePassword
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [currentPassword, newPassword]
              properties:
                currentPassword:
                  type: string
                  format: password
                newPassword:
                  type: string
                  format: password
                  minLength: 8
      responses:
        '200':
          description: Password changed
        '401':
          description: Current password incorrect

  # ============================================
  # ORGANIZATIONS
  # ============================================
  /organizations:
    get:
      tags: [Organizations]
      summary: List user's organizations
      operationId: listOrganizations
      responses:
        '200':
          description: List of organizations
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/Organization'

    post:
      tags: [Organizations]
      summary: Create organization
      operationId: createOrganization
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [name]
              properties:
                name:
                  type: string
                  minLength: 2
                  maxLength: 100
                  example: Creative Studio
      responses:
        '201':
          description: Organization created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Organization'

  /organizations/{orgId}:
    parameters:
      - $ref: '#/components/parameters/OrgId'
    
    get:
      tags: [Organizations]
      summary: Get organization
      operationId: getOrganization
      responses:
        '200':
          description: Organization details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Organization'
        '404':
          $ref: '#/components/responses/NotFound'

    patch:
      tags: [Organizations]
      summary: Update organization
      operationId: updateOrganization
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                name:
                  type: string
                  minLength: 2
                  maxLength: 100
                logoUrl:
                  type: string
                  format: uri
      responses:
        '200':
          description: Organization updated
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Organization'

  /organizations/{orgId}/members:
    parameters:
      - $ref: '#/components/parameters/OrgId'
    
    get:
      tags: [Organizations]
      summary: List organization members
      operationId: listOrgMembers
      responses:
        '200':
          description: List of members
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/OrgMember'

  /organizations/{orgId}/invites:
    parameters:
      - $ref: '#/components/parameters/OrgId'
    
    post:
      tags: [Organizations]
      summary: Invite user to organization
      operationId: inviteToOrg
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email]
              properties:
                email:
                  type: string
                  format: email
                role:
                  type: string
                  enum: [admin, member]
                  default: member
      responses:
        '200':
          description: Invitation sent
        '409':
          description: User already a member

  # ============================================
  # PROJECTS
  # ============================================
  /projects:
    get:
      tags: [Projects]
      summary: List projects
      operationId: listProjects
      parameters:
        - name: orgId
          in: query
          schema:
            type: string
            format: uuid
        - name: status
          in: query
          schema:
            type: string
            enum: [active, archived]
            default: active
      responses:
        '200':
          description: List of projects
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/Project'

    post:
      tags: [Projects]
      summary: Create project
      operationId: createProject
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [orgId, name]
              properties:
                orgId:
                  type: string
                  format: uuid
                name:
                  type: string
                  minLength: 1
                  maxLength: 100
                  example: Album Release 2025
                description:
                  type: string
                  maxLength: 500
                emoji:
                  type: string
                  maxLength: 10
                  default: "📁"
                color:
                  type: string
                  pattern: '^#[0-9A-Fa-f]{6}$'
                  default: "#FF6B6B"
      responses:
        '201':
          description: Project created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Project'
        '403':
          description: Not authorized to create projects in this org

  /projects/{projectId}:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    get:
      tags: [Projects]
      summary: Get project
      operationId: getProject
      responses:
        '200':
          description: Project details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ProjectWithDetails'
        '404':
          $ref: '#/components/responses/NotFound'

    patch:
      tags: [Projects]
      summary: Update project
      operationId: updateProject
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                name:
                  type: string
                  minLength: 1
                  maxLength: 100
                description:
                  type: string
                  maxLength: 500
                emoji:
                  type: string
                  maxLength: 10
                color:
                  type: string
                  pattern: '^#[0-9A-Fa-f]{6}$'
      responses:
        '200':
          description: Project updated
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Project'

    delete:
      tags: [Projects]
      summary: Delete project
      operationId: deleteProject
      responses:
        '204':
          description: Project deleted

  /projects/{projectId}/archive:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    post:
      tags: [Projects]
      summary: Archive project
      operationId: archiveProject
      responses:
        '200':
          description: Project archived
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Project'

  /projects/{projectId}/unarchive:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    post:
      tags: [Projects]
      summary: Unarchive project
      operationId: unarchiveProject
      responses:
        '200':
          description: Project unarchived
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Project'

  /projects/{projectId}/members:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    get:
      tags: [Projects]
      summary: List project members
      operationId: listProjectMembers
      responses:
        '200':
          description: List of members
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/ProjectMember'

    post:
      tags: [Projects]
      summary: Add member to project
      operationId: addProjectMember
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [userId]
              properties:
                userId:
                  type: string
                  format: uuid
                role:
                  type: string
                  enum: [admin, member, viewer]
                  default: member
      responses:
        '201':
          description: Member added

  /projects/{projectId}/members/{userId}:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
      - name: userId
        in: path
        required: true
        schema:
          type: string
          format: uuid
    
    patch:
      tags: [Projects]
      summary: Update member role
      operationId: updateProjectMember
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [role]
              properties:
                role:
                  type: string
                  enum: [admin, member, viewer]
      responses:
        '200':
          description: Member updated

    delete:
      tags: [Projects]
      summary: Remove member from project
      operationId: removeProjectMember
      responses:
        '204':
          description: Member removed

  /projects/{projectId}/invite-link:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    post:
      tags: [Projects]
      summary: Create invite link
      operationId: createInviteLink
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                role:
                  type: string
                  enum: [member, viewer]
                  default: member
                expiresIn:
                  type: integer
                  description: Hours until expiry
                  default: 168
                maxUses:
                  type: integer
                  description: Maximum uses (null = unlimited)
      responses:
        '201':
          description: Invite link created
          content:
            application/json:
              schema:
                type: object
                properties:
                  code:
                    type: string
                  url:
                    type: string
                    format: uri
                  expiresAt:
                    type: string
                    format: date-time

  # ============================================
  # CHANNELS
  # ============================================
  /projects/{projectId}/channels:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    get:
      tags: [Channels]
      summary: List channels
      operationId: listChannels
      responses:
        '200':
          description: List of channels
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/Channel'

    post:
      tags: [Channels]
      summary: Create channel
      operationId: createChannel
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [name]
              properties:
                name:
                  type: string
                  minLength: 1
                  maxLength: 80
                  example: design-feedback
                description:
                  type: string
                  maxLength: 500
                isPrivate:
                  type: boolean
                  default: false
      responses:
        '201':
          description: Channel created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Channel'

  /channels/{channelId}:
    parameters:
      - $ref: '#/components/parameters/ChannelId'
    
    get:
      tags: [Channels]
      summary: Get channel
      operationId: getChannel
      responses:
        '200':
          description: Channel details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Channel'

    patch:
      tags: [Channels]
      summary: Update channel
      operationId: updateChannel
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                name:
                  type: string
                  minLength: 1
                  maxLength: 80
                description:
                  type: string
                  maxLength: 500
      responses:
        '200':
          description: Channel updated
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Channel'

    delete:
      tags: [Channels]
      summary: Archive channel
      operationId: archiveChannel
      responses:
        '204':
          description: Channel archived

  # ============================================
  # MESSAGES
  # ============================================
  /channels/{channelId}/messages:
    parameters:
      - $ref: '#/components/parameters/ChannelId'
    
    get:
      tags: [Messages]
      summary: List messages
      operationId: listMessages
      parameters:
        - name: limit
          in: query
          schema:
            type: integer
            default: 50
            maximum: 100
        - name: before
          in: query
          description: Get messages before this ID
          schema:
            type: string
            format: uuid
        - name: after
          in: query
          description: Get messages after this ID
          schema:
            type: string
            format: uuid
      responses:
        '200':
          description: List of messages
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/Message'
                  hasMore:
                    type: boolean

    post:
      tags: [Messages]
      summary: Send message
      operationId: sendMessage
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [content]
              properties:
                content:
                  type: string
                  minLength: 1
                  maxLength: 10000
                parentId:
                  type: string
                  format: uuid
                  description: For thread replies
                attachmentIds:
                  type: array
                  items:
                    type: string
                    format: uuid
      responses:
        '201':
          description: Message sent
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Message'

  /messages/{messageId}:
    parameters:
      - $ref: '#/components/parameters/MessageId'
    
    get:
      tags: [Messages]
      summary: Get message
      operationId: getMessage
      responses:
        '200':
          description: Message details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Message'

    patch:
      tags: [Messages]
      summary: Edit message
      operationId: editMessage
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [content]
              properties:
                content:
                  type: string
                  minLength: 1
                  maxLength: 10000
      responses:
        '200':
          description: Message updated
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Message'
        '403':
          description: Can only edit own messages within 24 hours

    delete:
      tags: [Messages]
      summary: Delete message
      operationId: deleteMessage
      responses:
        '204':
          description: Message deleted

  /messages/{messageId}/thread:
    parameters:
      - $ref: '#/components/parameters/MessageId'
    
    get:
      tags: [Messages]
      summary: Get thread replies
      operationId: getThread
      parameters:
        - name: limit
          in: query
          schema:
            type: integer
            default: 50
      responses:
        '200':
          description: Thread with replies
          content:
            application/json:
              schema:
                type: object
                properties:
                  parent:
                    $ref: '#/components/schemas/Message'
                  replies:
                    type: array
                    items:
                      $ref: '#/components/schemas/Message'

  /messages/{messageId}/reactions:
    parameters:
      - $ref: '#/components/parameters/MessageId'
    
    post:
      tags: [Messages]
      summary: Add reaction
      operationId: addReaction
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [emoji]
              properties:
                emoji:
                  type: string
                  maxLength: 20
                  example: "👍"
      responses:
        '200':
          description: Reaction added

  /messages/{messageId}/reactions/{emoji}:
    parameters:
      - $ref: '#/components/parameters/MessageId'
      - name: emoji
        in: path
        required: true
        schema:
          type: string
    
    delete:
      tags: [Messages]
      summary: Remove reaction
      operationId: removeReaction
      responses:
        '204':
          description: Reaction removed

  # ============================================
  # ELEVATION
  # ============================================
  /messages/{messageId}/elevate/task:
    parameters:
      - $ref: '#/components/parameters/MessageId'
    
    post:
      tags: [Messages]
      summary: Elevate message to task
      operationId: elevateToTask
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [title]
              properties:
                title:
                  type: string
                  maxLength: 500
                description:
                  type: string
                assigneeId:
                  type: string
                  format: uuid
                dueDate:
                  type: string
                  format: date
                priority:
                  type: string
                  enum: [low, medium, high, urgent]
                  default: medium
      responses:
        '201':
          description: Task created from message
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Task'

  /messages/{messageId}/elevate/decision:
    parameters:
      - $ref: '#/components/parameters/MessageId'
    
    post:
      tags: [Messages]
      summary: Elevate message to decision
      operationId: elevateToDecision
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [title, description]
              properties:
                title:
                  type: string
                  maxLength: 500
                description:
                  type: string
                context:
                  type: string
                category:
                  type: string
                  enum: [design, technical, pricing, timeline, scope, business, other]
                  default: other
      responses:
        '201':
          description: Decision created from message
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Decision'

  /messages/{messageId}/elevate/note:
    parameters:
      - $ref: '#/components/parameters/MessageId'
    
    post:
      tags: [Messages]
      summary: Elevate message to note
      operationId: elevateToNote
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [title]
              properties:
                title:
                  type: string
                  maxLength: 500
                content:
                  type: string
                folderPath:
                  type: string
                  default: "/"
                tags:
                  type: array
                  items:
                    type: string
      responses:
        '201':
          description: Note created from message
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Note'

  # ============================================
  # TASKS
  # ============================================
  /projects/{projectId}/tasks:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    get:
      tags: [Tasks]
      summary: List tasks
      operationId: listTasks
      parameters:
        - name: status
          in: query
          schema:
            type: string
            enum: [todo, in_progress, review, done, cancelled]
        - name: assigneeId
          in: query
          schema:
            type: string
            format: uuid
        - name: priority
          in: query
          schema:
            type: string
            enum: [low, medium, high, urgent]
        - name: dueBefore
          in: query
          schema:
            type: string
            format: date
        - name: dueAfter
          in: query
          schema:
            type: string
            format: date
        - $ref: '#/components/parameters/Limit'
        - $ref: '#/components/parameters/Cursor'
      responses:
        '200':
          description: List of tasks
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/Task'
                  cursor:
                    type: string

    post:
      tags: [Tasks]
      summary: Create task
      operationId: createTask
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/TaskCreate'
      responses:
        '201':
          description: Task created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Task'

  /projects/{projectId}/tasks/board:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    get:
      tags: [Tasks]
      summary: Get task board (grouped by status)
      operationId: getTaskBoard
      parameters:
        - name: assigneeId
          in: query
          schema:
            type: string
            format: uuid
      responses:
        '200':
          description: Task board
          content:
            application/json:
              schema:
                type: object
                properties:
                  todo:
                    type: array
                    items:
                      $ref: '#/components/schemas/Task'
                  in_progress:
                    type: array
                    items:
                      $ref: '#/components/schemas/Task'
                  review:
                    type: array
                    items:
                      $ref: '#/components/schemas/Task'
                  done:
                    type: array
                    items:
                      $ref: '#/components/schemas/Task'

  /tasks/{taskId}:
    parameters:
      - $ref: '#/components/parameters/TaskId'
    
    get:
      tags: [Tasks]
      summary: Get task
      operationId: getTask
      responses:
        '200':
          description: Task details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/TaskWithDetails'

    patch:
      tags: [Tasks]
      summary: Update task
      operationId: updateTask
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/TaskUpdate'
      responses:
        '200':
          description: Task updated
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Task'

    delete:
      tags: [Tasks]
      summary: Delete task
      operationId: deleteTask
      responses:
        '204':
          description: Task deleted

  /tasks/{taskId}/reorder:
    parameters:
      - $ref: '#/components/parameters/TaskId'
    
    post:
      tags: [Tasks]
      summary: Reorder task
      operationId: reorderTask
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [status]
              properties:
                status:
                  type: string
                  enum: [todo, in_progress, review, done]
                afterTaskId:
                  type: string
                  format: uuid
                  description: Place after this task
                beforeTaskId:
                  type: string
                  format: uuid
                  description: Place before this task
      responses:
        '200':
          description: Task reordered
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Task'

  /tasks/{taskId}/comments:
    parameters:
      - $ref: '#/components/parameters/TaskId'
    
    get:
      tags: [Tasks]
      summary: List task comments
      operationId: listTaskComments
      responses:
        '200':
          description: List of comments
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/TaskComment'

    post:
      tags: [Tasks]
      summary: Add task comment
      operationId: addTaskComment
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [content]
              properties:
                content:
                  type: string
                  minLength: 1
                  maxLength: 2000
      responses:
        '201':
          description: Comment added
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/TaskComment'

  # ============================================
  # DECISIONS
  # ============================================
  /projects/{projectId}/decisions:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    get:
      tags: [Decisions]
      summary: List decisions
      operationId: listDecisions
      parameters:
        - name: category
          in: query
          schema:
            type: string
            enum: [design, technical, pricing, timeline, scope, business, other]
        - name: status
          in: query
          schema:
            type: string
            enum: [active, superseded, reversed]
            default: active
        - $ref: '#/components/parameters/Limit'
        - $ref: '#/components/parameters/Cursor'
      responses:
        '200':
          description: List of decisions
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/Decision'
                  cursor:
                    type: string

    post:
      tags: [Decisions]
      summary: Create decision
      operationId: createDecision
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/DecisionCreate'
      responses:
        '201':
          description: Decision created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Decision'

  /projects/{projectId}/decisions/by-category:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    get:
      tags: [Decisions]
      summary: Get decisions grouped by category
      operationId: getDecisionsByCategory
      responses:
        '200':
          description: Decisions by category
          content:
            application/json:
              schema:
                type: object
                additionalProperties:
                  type: array
                  items:
                    $ref: '#/components/schemas/Decision'

  /projects/{projectId}/decisions/timeline:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    get:
      tags: [Decisions]
      summary: Get decision timeline
      operationId: getDecisionTimeline
      parameters:
        - $ref: '#/components/parameters/Limit'
        - name: before
          in: query
          schema:
            type: string
            format: date-time
      responses:
        '200':
          description: Decision timeline
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/Decision'
                  hasMore:
                    type: boolean

  /decisions/{decisionId}:
    parameters:
      - $ref: '#/components/parameters/DecisionId'
    
    get:
      tags: [Decisions]
      summary: Get decision
      operationId: getDecision
      responses:
        '200':
          description: Decision details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/DecisionWithDetails'

    patch:
      tags: [Decisions]
      summary: Update decision
      operationId: updateDecision
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/DecisionUpdate'
      responses:
        '200':
          description: Decision updated
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Decision'

  /decisions/{decisionId}/supersede:
    parameters:
      - $ref: '#/components/parameters/DecisionId'
    
    post:
      tags: [Decisions]
      summary: Supersede decision with new one
      operationId: supersedeDecision
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/DecisionCreate'
      responses:
        '201':
          description: New decision created, old one superseded
          content:
            application/json:
              schema:
                type: object
                properties:
                  oldDecision:
                    $ref: '#/components/schemas/Decision'
                  newDecision:
                    $ref: '#/components/schemas/Decision'

  /decisions/{decisionId}/reverse:
    parameters:
      - $ref: '#/components/parameters/DecisionId'
    
    post:
      tags: [Decisions]
      summary: Reverse a decision
      operationId: reverseDecision
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [reason]
              properties:
                reason:
                  type: string
                  minLength: 1
      responses:
        '200':
          description: Decision reversed
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Decision'

  # ============================================
  # NOTES
  # ============================================
  /projects/{projectId}/notes:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    get:
      tags: [Notes]
      summary: List notes
      operationId: listNotes
      parameters:
        - name: folderPath
          in: query
          schema:
            type: string
        - name: tag
          in: query
          schema:
            type: string
        - $ref: '#/components/parameters/Limit'
        - $ref: '#/components/parameters/Cursor'
      responses:
        '200':
          description: List of notes
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/Note'
                  cursor:
                    type: string

    post:
      tags: [Notes]
      summary: Create note
      operationId: createNote
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/NoteCreate'
      responses:
        '201':
          description: Note created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Note'

  /notes/{noteId}:
    parameters:
      - $ref: '#/components/parameters/NoteId'
    
    get:
      tags: [Notes]
      summary: Get note
      operationId: getNote
      responses:
        '200':
          description: Note details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Note'

    patch:
      tags: [Notes]
      summary: Update note
      operationId: updateNote
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/NoteUpdate'
      responses:
        '200':
          description: Note updated
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Note'

    delete:
      tags: [Notes]
      summary: Delete note
      operationId: deleteNote
      responses:
        '204':
          description: Note deleted

  # ============================================
  # FILES
  # ============================================
  /projects/{projectId}/files:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    get:
      tags: [Files]
      summary: List files
      operationId: listFiles
      parameters:
        - name: folderPath
          in: query
          schema:
            type: string
        - name: mimeType
          in: query
          schema:
            type: string
        - $ref: '#/components/parameters/Limit'
        - $ref: '#/components/parameters/Cursor'
      responses:
        '200':
          description: List of files
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/File'
                  cursor:
                    type: string

  /projects/{projectId}/files/upload:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    post:
      tags: [Files]
      summary: Upload file (direct)
      operationId: uploadFile
      requestBody:
        required: true
        content:
          multipart/form-data:
            schema:
              type: object
              required: [file]
              properties:
                file:
                  type: string
                  format: binary
                folderPath:
                  type: string
                  default: "/"
      responses:
        '201':
          description: File uploaded
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/File'
        '413':
          description: File too large

  /projects/{projectId}/files/upload/presigned:
    parameters:
      - $ref: '#/components/parameters/ProjectId'
    
    post:
      tags: [Files]
      summary: Get presigned upload URL (for large files)
      operationId: getPresignedUpload
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [filename, mimeType, sizeBytes]
              properties:
                filename:
                  type: string
                mimeType:
                  type: string
                sizeBytes:
                  type: integer
                folderPath:
                  type: string
                  default: "/"
      responses:
        '200':
          description: Presigned URL
          content:
            application/json:
              schema:
                type: object
                properties:
                  fileId:
                    type: string
                    format: uuid
                  uploadUrl:
                    type: string
                    format: uri
                  expiresAt:
                    type: string
                    format: date-time

  /files/{fileId}:
    parameters:
      - $ref: '#/components/parameters/FileId'
    
    get:
      tags: [Files]
      summary: Get file details
      operationId: getFile
      responses:
        '200':
          description: File details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/File'

    delete:
      tags: [Files]
      summary: Delete file
      operationId: deleteFile
      responses:
        '204':
          description: File deleted

  /files/{fileId}/confirm:
    parameters:
      - $ref: '#/components/parameters/FileId'
    
    post:
      tags: [Files]
      summary: Confirm presigned upload
      operationId: confirmUpload
      responses:
        '200':
          description: Upload confirmed
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/File'

  /files/{fileId}/download:
    parameters:
      - $ref: '#/components/parameters/FileId'
    
    get:
      tags: [Files]
      summary: Get download URL
      operationId: getDownloadUrl
      responses:
        '200':
          description: Download URL
          content:
            application/json:
              schema:
                type: object
                properties:
                  url:
                    type: string
                    format: uri
                  expiresAt:
                    type: string
                    format: date-time

  /organizations/{orgId}/storage:
    parameters:
      - $ref: '#/components/parameters/OrgId'
    
    get:
      tags: [Files]
      summary: Get storage usage
      operationId: getStorageUsage
      responses:
        '200':
          description: Storage usage
          content:
            application/json:
              schema:
                type: object
                properties:
                  usedBytes:
                    type: integer
                  limitBytes:
                    type: integer
                  usagePercent:
                    type: number
                  breakdown:
                    type: array
                    items:
                      type: object
                      properties:
                        mimeType:
                          type: string
                        bytes:
                          type: integer
                        count:
                          type: integer

  # ============================================
  # SEARCH
  # ============================================
  /search:
    get:
      tags: [Search]
      summary: Search across all content
      operationId: search
      parameters:
        - name: q
          in: query
          required: true
          schema:
            type: string
            minLength: 2
        - name: projectId
          in: query
          schema:
            type: string
            format: uuid
        - name: types
          in: query
          description: Comma-separated types
          schema:
            type: string
            example: message,task,decision
        - name: channelId
          in: query
          schema:
            type: string
            format: uuid
        - name: userId
          in: query
          schema:
            type: string
            format: uuid
        - name: startDate
          in: query
          schema:
            type: string
            format: date
        - name: endDate
          in: query
          schema:
            type: string
            format: date
        - $ref: '#/components/parameters/Limit'
        - $ref: '#/components/parameters/Cursor'
      responses:
        '200':
          description: Search results
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/SearchResults'

  /search/quick:
    get:
      tags: [Search]
      summary: Quick search (autocomplete)
      operationId: quickSearch
      parameters:
        - name: q
          in: query
          required: true
          schema:
            type: string
            minLength: 2
        - name: projectId
          in: query
          schema:
            type: string
            format: uuid
      responses:
        '200':
          description: Quick search results
          content:
            application/json:
              schema:
                type: object
                properties:
                  results:
                    type: array
                    maxItems: 10
                    items:
                      $ref: '#/components/schemas/SearchResult'

  # ============================================
  # NOTIFICATIONS
  # ============================================
  /notifications:
    get:
      tags: [Notifications]
      summary: List notifications
      operationId: listNotifications
      parameters:
        - name: unreadOnly
          in: query
          schema:
            type: boolean
            default: false
        - $ref: '#/components/parameters/Limit'
        - $ref: '#/components/parameters/Cursor'
      responses:
        '200':
          description: List of notifications
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/Notification'
                  cursor:
                    type: string
                  unreadCount:
                    type: integer

  /notifications/mark-read:
    post:
      tags: [Notifications]
      summary: Mark notifications as read
      operationId: markNotificationsRead
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                ids:
                  type: array
                  items:
                    type: string
                    format: uuid
                  description: Specific IDs to mark, or omit for all
      responses:
        '200':
          description: Notifications marked as read

  /notifications/register-device:
    post:
      tags: [Notifications]
      summary: Register device for push notifications
      operationId: registerDevice
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [token, platform]
              properties:
                token:
                  type: string
                platform:
                  type: string
                  enum: [ios, android, web]
                deviceName:
                  type: string
      responses:
        '200':
          description: Device registered

# ============================================
# COMPONENTS
# ============================================
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT

  parameters:
    OrgId:
      name: orgId
      in: path
      required: true
      schema:
        type: string
        format: uuid

    ProjectId:
      name: projectId
      in: path
      required: true
      schema:
        type: string
        format: uuid

    ChannelId:
      name: channelId
      in: path
      required: true
      schema:
        type: string
        format: uuid

    MessageId:
      name: messageId
      in: path
      required: true
      schema:
        type: string
        format: uuid

    TaskId:
      name: taskId
      in: path
      required: true
      schema:
        type: string
        format: uuid

    DecisionId:
      name: decisionId
      in: path
      required: true
      schema:
        type: string
        format: uuid

    NoteId:
      name: noteId
      in: path
      required: true
      schema:
        type: string
        format: uuid

    FileId:
      name: fileId
      in: path
      required: true
      schema:
        type: string
        format: uuid

    Limit:
      name: limit
      in: query
      schema:
        type: integer
        default: 20
        minimum: 1
        maximum: 100

    Cursor:
      name: cursor
      in: query
      schema:
        type: string

  responses:
    BadRequest:
      description: Bad request
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/Error'

    Unauthorized:
      description: Unauthorized
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/Error'

    Forbidden:
      description: Forbidden
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/Error'

    NotFound:
      description: Resource not found
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/Error'

  schemas:
    Error:
      type: object
      properties:
        error:
          type: object
          properties:
            code:
              type: string
              example: VALIDATION_ERROR
            message:
              type: string
              example: Invalid input
            details:
              type: object

    AuthResponse:
      type: object
      properties:
        user:
          $ref: '#/components/schemas/User'
        accessToken:
          type: string
        refreshToken:
          type: string
        expiresIn:
          type: integer
          description: Seconds until access token expires

    User:
      type: object
      properties:
        id:
          type: string
          format: uuid
        email:
          type: string
          format: email
        displayName:
          type: string
        avatarUrl:
          type: string
          format: uri
        emailVerified:
          type: boolean
        timezone:
          type: string
        locale:
          type: string
        createdAt:
          type: string
          format: date-time

    UserPreferences:
      type: object
      properties:
        theme:
          type: string
          enum: [light, dark, system]
        soundsEnabled:
          type: boolean
        hapticsEnabled:
          type: boolean
        notificationEmail:
          type: boolean
        notificationPush:
          type: boolean

    Organization:
      type: object
      properties:
        id:
          type: string
          format: uuid
        name:
          type: string
        slug:
          type: string
        logoUrl:
          type: string
          format: uri
        plan:
          type: string
          enum: [free, pro, team, enterprise]
        storageLimitBytes:
          type: integer
        storageUsedBytes:
          type: integer
        createdAt:
          type: string
          format: date-time

    OrgMember:
      type: object
      properties:
        user:
          $ref: '#/components/schemas/User'
        role:
          type: string
          enum: [owner, admin, member]
        joinedAt:
          type: string
          format: date-time

    Project:
      type: object
      properties:
        id:
          type: string
          format: uuid
        orgId:
          type: string
          format: uuid
        name:
          type: string
        slug:
          type: string
        description:
          type: string
        emoji:
          type: string
        color:
          type: string
        status:
          type: string
          enum: [active, archived]
        createdAt:
          type: string
          format: date-time
        updatedAt:
          type: string
          format: date-time

    ProjectWithDetails:
      allOf:
        - $ref: '#/components/schemas/Project'
        - type: object
          properties:
            memberCount:
              type: integer
            channelCount:
              type: integer
            role:
              type: string
              description: Current user's role in project

    ProjectMember:
      type: object
      properties:
        user:
          $ref: '#/components/schemas/User'
        role:
          type: string
          enum: [owner, admin, member, viewer]
        joinedAt:
          type: string
          format: date-time

    Channel:
      type: object
      properties:
        id:
          type: string
          format: uuid
        projectId:
          type: string
          format: uuid
        name:
          type: string
        slug:
          type: string
        description:
          type: string
        isDefault:
          type: boolean
        isPrivate:
          type: boolean
        messageCount:
          type: integer
        lastMessageAt:
          type: string
          format: date-time
        unreadCount:
          type: integer
          description: Unread count for current user
        createdAt:
          type: string
          format: date-time

    Message:
      type: object
      properties:
        id:
          type: string
          format: uuid
        channelId:
          type: string
          format: uuid
        user:
          $ref: '#/components/schemas/User'
        parentId:
          type: string
          format: uuid
        content:
          type: string
        contentHtml:
          type: string
        contentType:
          type: string
          enum: [text, system, file]
        metadata:
          type: object
          properties:
            mentions:
              type: array
              items:
                type: string
            links:
              type: array
              items:
                type: string
        elevatedTo:
          type: object
          properties:
            type:
              type: string
              enum: [task, note, decision]
            id:
              type: string
              format: uuid
            title:
              type: string
        attachments:
          type: array
          items:
            $ref: '#/components/schemas/Attachment'
        reactions:
          type: array
          items:
            $ref: '#/components/schemas/Reaction'
        threadCount:
          type: integer
        editedAt:
          type: string
          format: date-time
        createdAt:
          type: string
          format: date-time

    Attachment:
      type: object
      properties:
        id:
          type: string
          format: uuid
        type:
          type: string
          enum: [file, link]
        file:
          $ref: '#/components/schemas/File'
        url:
          type: string
          format: uri
        embedData:
          type: object
          properties:
            title:
              type: string
            description:
              type: string
            imageUrl:
              type: string
            siteName:
              type: string

    Reaction:
      type: object
      properties:
        emoji:
          type: string
        count:
          type: integer
        users:
          type: array
          items:
            type: string
            format: uuid
        hasReacted:
          type: boolean
          description: Whether current user has reacted

    Task:
      type: object
      properties:
        id:
          type: string
          format: uuid
        projectId:
          type: string
          format: uuid
        channelId:
          type: string
          format: uuid
        sourceMessageId:
          type: string
          format: uuid
        title:
          type: string
        description:
          type: string
        status:
          type: string
          enum: [todo, in_progress, review, done, cancelled]
        priority:
          type: string
          enum: [low, medium, high, urgent]
        assignee:
          $ref: '#/components/schemas/User'
        dueDate:
          type: string
          format: date
        labels:
          type: array
          items:
            type: string
        checklist:
          type: array
          items:
            type: object
            properties:
              id:
                type: string
              text:
                type: string
              completed:
                type: boolean
        completedAt:
          type: string
          format: date-time
        createdBy:
          $ref: '#/components/schemas/User'
        createdAt:
          type: string
          format: date-time
        updatedAt:
          type: string
          format: date-time

    TaskWithDetails:
      allOf:
        - $ref: '#/components/schemas/Task'
        - type: object
          properties:
            sourceMessage:
              $ref: '#/components/schemas/Message'
            commentCount:
              type: integer

    TaskCreate:
      type: object
      required: [title]
      properties:
        title:
          type: string
          maxLength: 500
        description:
          type: string
        status:
          type: string
          enum: [todo, in_progress, review]
          default: todo
        priority:
          type: string
          enum: [low, medium, high, urgent]
          default: medium
        assigneeId:
          type: string
          format: uuid
        dueDate:
          type: string
          format: date
        labels:
          type: array
          items:
            type: string
        checklist:
          type: array
          items:
            type: object
            properties:
              text:
                type: string
              completed:
                type: boolean
                default: false

    TaskUpdate:
      type: object
      properties:
        title:
          type: string
          maxLength: 500
        description:
          type: string
        status:
          type: string
          enum: [todo, in_progress, review, done, cancelled]
        priority:
          type: string
          enum: [low, medium, high, urgent]
        assigneeId:
          type: string
          format: uuid
        dueDate:
          type: string
          format: date
        labels:
          type: array
          items:
            type: string
        checklist:
          type: array
          items:
            type: object
            properties:
              id:
                type: string
              text:
                type: string
              completed:
                type: boolean

    TaskComment:
      type: object
      properties:
        id:
          type: string
          format: uuid
        user:
          $ref: '#/components/schemas/User'
        content:
          type: string
        createdAt:
          type: string
          format: date-time

    Decision:
      type: object
      properties:
        id:
          type: string
          format: uuid
        projectId:
          type: string
          format: uuid
        channelId:
          type: string
          format: uuid
        sourceMessageId:
          type: string
          format: uuid
        title:
          type: string
        description:
          type: string
        context:
          type: string
        category:
          type: string
          enum: [design, technical, pricing, timeline, scope, business, other]
        status:
          type: string
          enum: [active, superseded, reversed]
        supersededBy:
          type: string
          format: uuid
        tags:
          type: array
          items:
            type: string
        decidedBy:
          $ref: '#/components/schemas/User'
        decidedAt:
          type: string
          format: date-time
        createdAt:
          type: string
          format: date-time
        updatedAt:
          type: string
          format: date-time

    DecisionWithDetails:
      allOf:
        - $ref: '#/components/schemas/Decision'
        - type: object
          properties:
            sourceMessage:
              $ref: '#/components/schemas/Message'
            supersededByDecision:
              $ref: '#/components/schemas/Decision'

    DecisionCreate:
      type: object
      required: [title, description]
      properties:
        title:
          type: string
          maxLength: 500
        description:
          type: string
        context:
          type: string
        category:
          type: string
          enum: [design, technical, pricing, timeline, scope, business, other]
          default: other
        tags:
          type: array
          items:
            type: string

    DecisionUpdate:
      type: object
      properties:
        title:
          type: string
          maxLength: 500
        description:
          type: string
        context:
          type: string
        category:
          type: string
          enum: [design, technical, pricing, timeline, scope, business, other]
        tags:
          type: array
          items:
            type: string

    Note:
      type: object
      properties:
        id:
          type: string
          format: uuid
        projectId:
          type: string
          format: uuid
        sourceMessageId:
          type: string
          format: uuid
        title:
          type: string
        content:
          type: string
        contentHtml:
          type: string
        folderPath:
          type: string
        tags:
          type: array
          items:
            type: string
        isPinned:
          type: boolean
        createdBy:
          $ref: '#/components/schemas/User'
        createdAt:
          type: string
          format: date-time
        updatedAt:
          type: string
          format: date-time

    NoteCreate:
      type: object
      required: [title]
      properties:
        title:
          type: string
          maxLength: 500
        content:
          type: string
        folderPath:
          type: string
          default: "/"
        tags:
          type: array
          items:
            type: string

    NoteUpdate:
      type: object
      properties:
        title:
          type: string
          maxLength: 500
        content:
          type: string
        folderPath:
          type: string
        tags:
          type: array
          items:
            type: string
        isPinned:
          type: boolean

    File:
      type: object
      properties:
        id:
          type: string
          format: uuid
        projectId:
          type: string
          format: uuid
        originalName:
          type: string
        mimeType:
          type: string
        sizeBytes:
          type: integer
        folderPath:
          type: string
        status:
          type: string
          enum: [pending_upload, processing, ready, failed]
        thumbnailUrl:
          type: string
          format: uri
        downloadUrl:
          type: string
          format: uri
        previewData:
          type: object
          properties:
            width:
              type: integer
            height:
              type: integer
            pageCount:
              type: integer
        uploadedBy:
          $ref: '#/components/schemas/User'
        createdAt:
          type: string
          format: date-time

    SearchResults:
      type: object
      properties:
        results:
          type: array
          items:
            $ref: '#/components/schemas/SearchResult'
        total:
          type: integer
        cursor:
          type: string
        facets:
          type: object
          properties:
            types:
              type: array
              items:
                type: object
                properties:
                  type:
                    type: string
                  count:
                    type: integer
            channels:
              type: array
              items:
                type: object
                properties:
                  id:
                    type: string
                  name:
                    type: string
                  count:
                    type: integer
        took:
          type: integer
          description: Query time in milliseconds

    SearchResult:
      type: object
      properties:
        type:
          type: string
          enum: [message, task, decision, note, file]
        id:
          type: string
          format: uuid
        score:
          type: number
        highlight:
          type: string
        title:
          type: string
        content:
          type: string
        context:
          type: object
          properties:
            projectId:
              type: string
            projectName:
              type: string
            channelId:
              type: string
            channelName:
              type: string
        createdAt:
          type: string
          format: date-time

    Notification:
      type: object
      properties:
        id:
          type: string
          format: uuid
        type:
          type: string
          enum: [mention, message, task_assigned, task_due, task_completed, decision_made, file_shared, project_invite, system]
        title:
          type: string
        body:
          type: string
        data:
          type: object
          properties:
            projectId:
              type: string
            channelId:
              type: string
            messageId:
              type: string
            taskId:
              type: string
            decisionId:
              type: string
        readAt:
          type: string
          format: date-time
        createdAt:
          type: string
          format: date-time

security:
  - bearerAuth: []
```

---

## WebSocket Events

In addition to the REST API, Melt uses WebSocket for real-time features:

### Connection

```javascript
// Connect with auth token
const socket = io('wss://api.melt.app', {
  auth: { token: accessToken }
});
```

### Client → Server Events

| Event | Payload | Description |
|-------|---------|-------------|
| `channel:join` | `{ channelId }` | Join a channel room |
| `channel:leave` | `{ channelId }` | Leave a channel room |
| `typing:start` | `{ channelId }` | Start typing indicator |
| `typing:stop` | `{ channelId }` | Stop typing indicator |
| `presence:update` | `{ status }` | Update presence (online/away/dnd) |
| `channel:read` | `{ channelId, messageId }` | Mark channel as read |

### Server → Client Events

| Event | Payload | Description |
|-------|---------|-------------|
| `message:new` | `Message` | New message in joined channel |
| `message:updated` | `Message` | Message edited |
| `message:deleted` | `{ messageId, channelId }` | Message deleted |
| `typing:update` | `{ channelId, users[] }` | Users currently typing |
| `presence:update` | `{ userId, status }` | User presence changed |
| `task:created` | `Task` | New task in project |
| `task:updated` | `Task` | Task changed |
| `decision:created` | `Decision` | New decision |
| `notification:new` | `Notification` | New notification |

---

*API Version: 1.0.0*
*Last Updated: January 2025*

# 🫟 Melt - Git Workflow & Development Conventions

## Overview

This document outlines our Git workflow, branching strategy, code review process, and development conventions.

---

## Table of Contents

1. [Branching Strategy](#1-branching-strategy)
2. [Commit Conventions](#2-commit-conventions)
3. [Pull Request Process](#3-pull-request-process)
4. [Code Review Guidelines](#4-code-review-guidelines)
5. [Release Process](#5-release-process)
6. [Code Style & Conventions](#6-code-style--conventions)
7. [Testing Standards](#7-testing-standards)
8. [Documentation Standards](#8-documentation-standards)

---

## 1. Branching Strategy

We use a simplified **GitHub Flow** with environment branches.

### Branch Types

```
main
  │
  ├── develop          (integration branch)
  │     │
  │     ├── feature/   (new features)
  │     ├── fix/       (bug fixes)
  │     ├── refactor/  (code improvements)
  │     ├── docs/      (documentation)
  │     └── chore/     (maintenance)
  │
  └── release/         (production releases)
```

### Branch Naming

```
<type>/<ticket-id>-<short-description>

Examples:
feature/MELT-123-user-authentication
fix/MELT-456-message-ordering-bug
refactor/MELT-789-cleanup-socket-handlers
docs/update-api-documentation
chore/upgrade-dependencies
```

### Branch Rules

| Branch | Protected | Requires PR | Requires Review | Auto Deploy |
|--------|-----------|-------------|-----------------|-------------|
| `main` | ✅ | ✅ | 2 approvals | Production |
| `develop` | ✅ | ✅ | 1 approval | Staging |
| `feature/*` | ❌ | - | - | Preview |
| `fix/*` | ❌ | - | - | Preview |

### Workflow

```
1. Create branch from develop
   git checkout develop
   git pull origin develop
   git checkout -b feature/MELT-123-new-feature

2. Make changes and commit
   git add .
   git commit -m "feat(auth): add login with Apple"

3. Push and create PR
   git push -u origin feature/MELT-123-new-feature
   # Create PR via GitHub

4. After review and approval
   # Squash and merge via GitHub

5. Delete branch
   git branch -d feature/MELT-123-new-feature
```

---

## 2. Commit Conventions

We follow **Conventional Commits** specification.

### Commit Message Format

```
<type>(<scope>): <subject>

[optional body]

[optional footer(s)]
```

### Types

| Type | Description | Example |
|------|-------------|---------|
| `feat` | New feature | `feat(tasks): add drag-and-drop reordering` |
| `fix` | Bug fix | `fix(auth): handle expired refresh tokens` |
| `docs` | Documentation | `docs(api): update authentication endpoints` |
| `style` | Formatting (no code change) | `style: fix eslint warnings` |
| `refactor` | Code restructuring | `refactor(socket): extract room management` |
| `perf` | Performance improvement | `perf(search): add index for full-text queries` |
| `test` | Adding tests | `test(messages): add unit tests for elevation` |
| `chore` | Maintenance | `chore: upgrade typescript to 5.3` |
| `ci` | CI/CD changes | `ci: add staging deployment workflow` |
| `revert` | Revert previous commit | `revert: feat(tasks): add drag-and-drop` |

### Scopes

Use the feature area or module:

```
auth, users, orgs, projects, channels, messages, 
tasks, decisions, notes, files, search, notifications,
socket, api, db, ui, nav, config
```

### Subject Rules

- Use imperative mood: "add" not "added" or "adds"
- Don't capitalize first letter
- No period at the end
- Max 72 characters

### Examples

**Good commits:**
```
feat(messages): add support for reactions

- Add reactions table and API endpoints
- Implement reaction picker component
- Add real-time reaction updates via WebSocket

Closes #123
```

```
fix(auth): prevent token refresh race condition

Multiple simultaneous requests could trigger parallel refresh
attempts, causing token invalidation. Add mutex lock to ensure
only one refresh happens at a time.

Fixes #456
```

**Bad commits:**
```
❌ Fixed bug
❌ WIP
❌ Updated stuff
❌ feat: Add new feature for handling user authentication with OAuth
```

### Git Hooks (Husky)

```json
// package.json
{
  "scripts": {
    "prepare": "husky install"
  },
  "lint-staged": {
    "*.{ts,tsx}": [
      "eslint --fix",
      "prettier --write"
    ],
    "*.{json,md}": [
      "prettier --write"
    ]
  }
}
```

```bash
# .husky/commit-msg
#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

npx --no -- commitlint --edit ${1}
```

```bash
# .husky/pre-commit
#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

npx lint-staged
```

```javascript
// commitlint.config.js
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [
      2,
      'always',
      [
        'auth', 'users', 'orgs', 'projects', 'channels',
        'messages', 'tasks', 'decisions', 'notes', 'files',
        'search', 'notifications', 'socket', 'api', 'db',
        'ui', 'nav', 'config', 'deps'
      ]
    ],
    'subject-case': [2, 'always', 'lower-case'],
  }
};
```

---

## 3. Pull Request Process

### PR Template

```markdown
<!-- .github/pull_request_template.md -->

## Description
<!-- What does this PR do? -->

## Type of Change
- [ ] 🚀 Feature
- [ ] 🐛 Bug fix
- [ ] 📝 Documentation
- [ ] ♻️ Refactor
- [ ] 🧪 Tests
- [ ] 🔧 Chore

## Related Issues
<!-- Link to related issues -->
Closes #

## Screenshots/Videos
<!-- If applicable -->

## Testing
<!-- How was this tested? -->
- [ ] Unit tests
- [ ] Integration tests
- [ ] Manual testing

## Checklist
- [ ] My code follows the project's style guidelines
- [ ] I have performed a self-review
- [ ] I have commented my code where necessary
- [ ] I have updated the documentation
- [ ] My changes generate no new warnings
- [ ] I have added tests that prove my fix/feature works
- [ ] New and existing tests pass locally
- [ ] Any dependent changes have been merged

## Notes for Reviewers
<!-- Anything specific reviewers should know -->
```

### PR Title Format

```
<type>(<scope>): <description> (#<issue-number>)

Examples:
feat(tasks): add drag-and-drop reordering (#123)
fix(auth): handle expired tokens gracefully (#456)
```

### PR Size Guidelines

| Size | Lines Changed | Review Time |
|------|---------------|-------------|
| XS | 0-50 | < 15 min |
| S | 51-200 | 15-30 min |
| M | 201-500 | 30-60 min |
| L | 501-1000 | 1-2 hours |
| XL | 1000+ | Consider splitting |

**Best practice:** Keep PRs under 400 lines when possible.

### PR Labels

| Label | Description |
|-------|-------------|
| `needs-review` | Ready for review |
| `in-progress` | Still being worked on |
| `blocked` | Waiting on something |
| `needs-tests` | Missing test coverage |
| `needs-docs` | Missing documentation |
| `breaking-change` | Contains breaking changes |
| `hotfix` | Critical fix for production |

### PR Workflow

```
1. Create PR
   - Fill out template completely
   - Add appropriate labels
   - Request reviewers
   - Link related issues

2. Automated Checks
   - CI builds and tests pass
   - Linting passes
   - Type checking passes
   - Coverage thresholds met

3. Code Review
   - At least 1 approval required (2 for main)
   - Address all comments
   - Re-request review after changes

4. Merge
   - Squash and merge (feature branches)
   - Merge commit (release branches)
   - Delete source branch after merge

5. Post-Merge
   - Verify deployment
   - Close related issues
   - Update documentation if needed
```

---

## 4. Code Review Guidelines

### For Authors

**Before requesting review:**
- [ ] Self-review your changes
- [ ] Run tests locally
- [ ] Check for console.logs and debug code
- [ ] Update types and documentation
- [ ] Keep changes focused (single responsibility)

**When receiving feedback:**
- Be open to suggestions
- Ask clarifying questions
- Explain your reasoning if you disagree
- Don't take feedback personally

### For Reviewers

**What to look for:**

1. **Correctness**
   - Does it do what it's supposed to?
   - Are edge cases handled?
   - Are errors handled appropriately?

2. **Design**
   - Is the code well-organized?
   - Does it follow existing patterns?
   - Is it over-engineered or under-engineered?

3. **Readability**
   - Is the code self-documenting?
   - Are names descriptive?
   - Is it easy to understand?

4. **Security**
   - Are inputs validated?
   - Is authentication/authorization correct?
   - Are there SQL injection risks?

5. **Performance**
   - Are there N+1 queries?
   - Are expensive operations optimized?
   - Is caching used appropriately?

6. **Testing**
   - Are critical paths tested?
   - Are edge cases covered?
   - Are tests meaningful?

### Review Comments

**Use prefixes to indicate severity:**

```
[nit] Consider renaming this variable for clarity
[suggestion] Could use optional chaining here
[question] Why is this needed here?
[important] This could cause a race condition
[blocking] This introduces a security vulnerability
```

**Be constructive:**
```
❌ "This is wrong"
✅ "This might cause issues because X. Consider Y instead."

❌ "Why did you do it this way?"
✅ "I'm curious about this approach - what was the reasoning?"

❌ "Use map instead"
✅ "Using map here would be more idiomatic: `items.map(x => x.id)`"
```

### Review Turnaround

| Priority | Target Response Time |
|----------|---------------------|
| Hotfix | < 1 hour |
| Normal | < 24 hours |
| Large PR | < 48 hours |

---

## 5. Release Process

### Versioning

We use **Semantic Versioning (SemVer)**:

```
MAJOR.MINOR.PATCH

1.0.0 → 1.0.1  (patch: bug fixes)
1.0.1 → 1.1.0  (minor: new features)
1.1.0 → 2.0.0  (major: breaking changes)
```

### Release Branch Workflow

```
1. Create release branch from develop
   git checkout develop
   git pull
   git checkout -b release/1.2.0

2. Final testing and fixes
   - QA on staging
   - Fix any issues on release branch
   - Update version numbers
   - Update CHANGELOG.md

3. Merge to main
   - Create PR: release/1.2.0 → main
   - Requires 2 approvals
   - Merge (not squash)

4. Tag release
   git checkout main
   git pull
   git tag -a v1.2.0 -m "Release 1.2.0"
   git push origin v1.2.0

5. Merge back to develop
   git checkout develop
   git merge main
   git push

6. Deploy
   - GitHub Action triggers on tag
   - Deploy to production
```

### Changelog Format

```markdown
# Changelog

## [1.2.0] - 2025-02-01

### Added
- Task drag-and-drop reordering (#123)
- Decision timeline view (#145)

### Changed
- Improved message search performance (#156)
- Updated onboarding flow (#167)

### Fixed
- Message ordering bug in threads (#178)
- Token refresh race condition (#189)

### Security
- Fixed XSS vulnerability in message rendering (#190)

## [1.1.0] - 2025-01-15
...
```

### Hotfix Process

```
1. Create hotfix branch from main
   git checkout main
   git pull
   git checkout -b hotfix/1.2.1-critical-auth-fix

2. Make fix
   - Minimal changes only
   - Add regression test

3. Merge to main (expedited review)
   - 1 approval minimum
   - Deploy immediately

4. Merge to develop
   git checkout develop
   git merge hotfix/1.2.1-critical-auth-fix

5. Tag and clean up
   git tag -a v1.2.1 -m "Hotfix 1.2.1"
   git branch -d hotfix/1.2.1-critical-auth-fix
```

---

## 6. Code Style & Conventions

### TypeScript

```typescript
// ✅ Good
interface User {
  id: string;
  email: string;
  displayName: string;
  createdAt: Date;
}

// Use explicit return types for functions
function getUserById(id: string): Promise<User | null> {
  return db.users.findById(id);
}

// Use const assertions for literals
const STATUS = {
  TODO: 'todo',
  IN_PROGRESS: 'in_progress',
  DONE: 'done',
} as const;

type Status = typeof STATUS[keyof typeof STATUS];

// ❌ Bad
interface user {  // Should be PascalCase
  ID: string;     // Should be camelCase
  email: any;     // Avoid 'any'
}

function getUser(id) {  // Missing types
  return db.users.findById(id);
}
```

### Naming Conventions

| Element | Convention | Example |
|---------|------------|---------|
| Variables | camelCase | `userName`, `isActive` |
| Functions | camelCase | `getUserById`, `handleClick` |
| Classes | PascalCase | `UserService`, `MessageHandler` |
| Interfaces | PascalCase | `User`, `CreateTaskInput` |
| Types | PascalCase | `Status`, `Priority` |
| Enums | PascalCase | `TaskStatus`, `UserRole` |
| Enum values | SCREAMING_SNAKE | `TaskStatus.IN_PROGRESS` |
| Constants | SCREAMING_SNAKE | `MAX_FILE_SIZE`, `API_URL` |
| Files | kebab-case | `user-service.ts`, `task-board.tsx` |
| Folders | kebab-case | `user-management/`, `api-routes/` |
| Components | PascalCase | `TaskCard.tsx`, `MessageList.tsx` |
| Hooks | camelCase, use prefix | `useAuth`, `useMessages` |

### File Organization

```typescript
// Order of imports
// 1. Node built-ins
import { readFile } from 'fs';

// 2. External dependencies
import { Router } from 'express';
import { z } from 'zod';

// 3. Internal modules (absolute paths)
import { db } from '@/lib/database';
import { UserService } from '@/services/user-service';

// 4. Relative imports
import { validateInput } from './validators';
import type { CreateUserInput } from './types';

// Order within a file
// 1. Type imports and definitions
// 2. Constants
// 3. Helper functions
// 4. Main exports
// 5. Default export (if any)
```

### React/React Native

```tsx
// ✅ Good component structure
import React, { useState, useCallback } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import type { Task } from '@/types';

interface TaskCardProps {
  task: Task;
  onPress?: (task: Task) => void;
  onComplete?: (taskId: string) => void;
}

export function TaskCard({ task, onPress, onComplete }: TaskCardProps) {
  const { colors } = useTheme();
  const [isPressed, setIsPressed] = useState(false);

  const handlePress = useCallback(() => {
    onPress?.(task);
  }, [task, onPress]);

  const handleComplete = useCallback(() => {
    onComplete?.(task.id);
  }, [task.id, onComplete]);

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      style={[
        styles.container,
        { backgroundColor: colors.surface },
        isPressed && styles.pressed,
      ]}
    >
      <Text style={styles.title}>{task.title}</Text>
      <Pressable onPress={handleComplete}>
        <Text>Complete</Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 12,
  },
  pressed: {
    opacity: 0.8,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
});
```

### API Routes

```typescript
// ✅ Good API route structure
import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { TaskService } from '@/services/task-service';
import { requireAuth } from '@/middleware/auth';
import { requireProjectAccess } from '@/middleware/project-access';

const createTaskSchema = z.object({
  title: z.string().min(1).max(500),
  description: z.string().optional(),
  assigneeId: z.string().uuid().optional(),
  dueDate: z.string().datetime().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
});

const tasksRoutes: FastifyPluginAsync = async (fastify) => {
  const taskService = new TaskService(fastify.db);

  // GET /projects/:projectId/tasks
  fastify.get<{
    Params: { projectId: string };
    Querystring: { status?: string; assigneeId?: string };
  }>(
    '/projects/:projectId/tasks',
    {
      preHandler: [requireAuth, requireProjectAccess('read')],
    },
    async (request, reply) => {
      const { projectId } = request.params;
      const { status, assigneeId } = request.query;

      const tasks = await taskService.listTasks({
        projectId,
        status,
        assigneeId,
      });

      return { data: tasks };
    }
  );

  // POST /projects/:projectId/tasks
  fastify.post<{
    Params: { projectId: string };
    Body: z.infer<typeof createTaskSchema>;
  }>(
    '/projects/:projectId/tasks',
    {
      preHandler: [requireAuth, requireProjectAccess('write')],
      schema: {
        body: createTaskSchema,
      },
    },
    async (request, reply) => {
      const { projectId } = request.params;
      const input = createTaskSchema.parse(request.body);

      const task = await taskService.createTask({
        ...input,
        projectId,
        createdBy: request.user.id,
      });

      reply.code(201);
      return task;
    }
  );
};

export default tasksRoutes;
```

### Error Handling

```typescript
// Custom error classes
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode: number = 400,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id: string) {
    super('NOT_FOUND', `${resource} with id ${id} not found`, 404);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super('UNAUTHORIZED', message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super('FORBIDDEN', message, 403);
  }
}

export class ValidationError extends AppError {
  constructor(details: Record<string, string[]>) {
    super('VALIDATION_ERROR', 'Validation failed', 400, { fields: details });
  }
}

// Usage in services
async function getTask(taskId: string, userId: string): Promise<Task> {
  const task = await db.tasks.findById(taskId);
  
  if (!task) {
    throw new NotFoundError('Task', taskId);
  }
  
  const hasAccess = await checkProjectAccess(task.projectId, userId);
  if (!hasAccess) {
    throw new ForbiddenError('You do not have access to this task');
  }
  
  return task;
}
```

---

## 7. Testing Standards

### Test Structure

```
tests/
├── unit/              # Unit tests (isolated)
│   ├── services/
│   └── utils/
├── integration/       # Integration tests (with DB)
│   ├── api/
│   └── services/
├── e2e/               # End-to-end tests
│   └── flows/
└── fixtures/          # Test data and mocks
```

### Naming Conventions

```typescript
// Test file: user-service.test.ts (same name + .test.ts)

describe('UserService', () => {
  describe('createUser', () => {
    it('should create a user with valid input', async () => {
      // ...
    });

    it('should throw ValidationError for invalid email', async () => {
      // ...
    });

    it('should hash the password before saving', async () => {
      // ...
    });
  });

  describe('getUserById', () => {
    it('should return user when found', async () => {
      // ...
    });

    it('should return null when not found', async () => {
      // ...
    });
  });
});
```

### Test Pattern (AAA)

```typescript
it('should create a task and return it', async () => {
  // Arrange
  const project = await createTestProject();
  const input = {
    title: 'Test Task',
    projectId: project.id,
  };

  // Act
  const result = await taskService.createTask(input);

  // Assert
  expect(result).toMatchObject({
    title: 'Test Task',
    status: 'todo',
    projectId: project.id,
  });
  expect(result.id).toBeDefined();
});
```

### Coverage Requirements

| Type | Minimum Coverage |
|------|-----------------|
| Unit tests | 80% |
| Integration tests | 60% |
| Critical paths | 100% |

### What to Test

**Always test:**
- Public API surface
- Business logic
- Error handling
- Edge cases
- Security-sensitive code

**Don't test:**
- Third-party libraries
- Simple getters/setters
- Framework code
- Private methods directly

### Mocking Guidelines

```typescript
// ✅ Good: Mock external dependencies
jest.mock('@/lib/email', () => ({
  sendEmail: jest.fn().mockResolvedValue(true),
}));

// ✅ Good: Use test database for integration tests
beforeAll(async () => {
  await db.migrate.latest();
});

afterEach(async () => {
  await db.truncateAll();
});

// ❌ Bad: Mock everything
jest.mock('@/services/user-service'); // Don't mock what you're testing
```

---

## 8. Documentation Standards

### Code Comments

```typescript
// ✅ Good: Explain WHY, not WHAT
// We use optimistic locking here to prevent race conditions
// when multiple users edit the same task simultaneously
const updatedTask = await db.tasks.update(taskId, {
  ...updates,
  version: task.version + 1,
});

// ✅ Good: Document complex algorithms
/**
 * Calculates the new position for a task when reordering.
 * Uses the midpoint between adjacent tasks to minimize
 * the need for rebalancing the entire list.
 * 
 * @param afterPosition - Position of the task above (null if first)
 * @param beforePosition - Position of the task below (null if last)
 * @returns The calculated position
 */
function calculatePosition(
  afterPosition: number | null,
  beforePosition: number | null
): number {
  // ...
}

// ❌ Bad: Obvious comments
// Increment counter by 1
counter++;

// Get user by id
const user = await getUserById(id);
```

### JSDoc for Public APIs

```typescript
/**
 * Creates a new task in the specified project.
 * 
 * @param input - The task creation parameters
 * @param input.title - The task title (required)
 * @param input.description - Optional task description
 * @param input.projectId - The project to create the task in
 * @param input.assigneeId - Optional user to assign the task to
 * @returns The created task
 * @throws {ValidationError} If input is invalid
 * @throws {NotFoundError} If project doesn't exist
 * @throws {ForbiddenError} If user lacks permission
 * 
 * @example
 * ```typescript
 * const task = await taskService.createTask({
 *   title: 'Design homepage',
 *   projectId: '123',
 *   assigneeId: '456',
 * });
 * ```
 */
async function createTask(input: CreateTaskInput): Promise<Task> {
  // ...
}
```

### README Structure

```markdown
# Component/Module Name

Brief description of what this does.

## Installation

## Usage

```typescript
// Basic example
```

## API Reference

### `functionName(params)`

Description of the function.

**Parameters:**
- `param1` (type): Description
- `param2` (type, optional): Description

**Returns:** Description of return value

**Example:**
```typescript
// Usage example
```

## Configuration

## Testing

## Contributing
```

---

## Quick Reference

### Git Commands Cheat Sheet

```bash
# Start new feature
git checkout develop
git pull
git checkout -b feature/MELT-123-description

# Save work in progress
git stash
git stash pop

# Amend last commit
git commit --amend

# Interactive rebase (clean up commits)
git rebase -i HEAD~3

# Squash all commits into one
git reset --soft develop
git commit -m "feat(scope): description"

# Undo last commit (keep changes)
git reset --soft HEAD~1

# See what changed
git diff develop...feature/my-branch
git log --oneline develop..HEAD
```

### PR Checklist

- [ ] Branch is up to date with develop
- [ ] All tests pass
- [ ] No linting errors
- [ ] Types are correct
- [ ] Documentation updated
- [ ] PR template filled out
- [ ] Reviewers assigned

---

*Follow these conventions for a smoother development experience! 🫟*

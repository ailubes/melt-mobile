# Component Deep-Dive: Task Management System

## Overview

The task system is intentionally simpler than full project management tools. Tasks can be created from messages (elevation) or directly, with board and list views.

---

## 1. Backend Implementation

### 1.1 Task Service

```typescript
// src/services/task-service.ts
import { db } from '../db';
import { BroadcastService } from '../realtime/broadcast-service';
import { ActivityLogger } from './activity-logger';

export interface CreateTaskInput {
  projectId: string;
  channelId?: string;
  title: string;
  description?: string;
  assigneeId?: string;
  dueDate?: Date;
  priority?: TaskPriority;
  labels?: string[];
  checklist?: ChecklistItem[];
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string | null;
  dueDate?: Date | null;
  labels?: string[];
  checklist?: ChecklistItem[];
  position?: number;
}

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done' | 'cancelled';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface TaskFilters {
  status?: TaskStatus[];
  priority?: TaskPriority[];
  assigneeId?: string;
  unassigned?: boolean;
  dueBefore?: Date;
  dueAfter?: Date;
  labels?: string[];
  search?: string;
}

export class TaskService {
  constructor(
    private broadcastService: BroadcastService,
    private activityLogger: ActivityLogger
  ) {}

  /**
   * Create a new task
   */
  async createTask(
    userId: string,
    input: CreateTaskInput
  ): Promise<Task> {
    // Verify project access
    const hasAccess = await db.projectMemberships.exists({
      projectId: input.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to project');
    }

    // Validate assignee if provided
    if (input.assigneeId) {
      const assigneeHasAccess = await db.projectMemberships.exists({
        projectId: input.projectId,
        userId: input.assigneeId,
      });

      if (!assigneeHasAccess) {
        throw new ValidationError('Assignee is not a project member');
      }
    }

    // Get max position for ordering
    const maxPosition = await db.tasks.getMaxPosition(input.projectId, 'todo');

    const task = await db.tasks.create({
      projectId: input.projectId,
      channelId: input.channelId,
      title: input.title,
      description: input.description,
      status: 'todo',
      priority: input.priority || 'medium',
      assigneeId: input.assigneeId,
      dueDate: input.dueDate,
      labels: input.labels || [],
      checklist: input.checklist || [],
      position: maxPosition + 1000, // Leave room for reordering
      createdBy: userId,
    });

    // Log activity
    await this.activityLogger.log({
      projectId: input.projectId,
      userId,
      action: 'created_task',
      entityType: 'task',
      entityId: task.id,
      data: { title: task.title },
    });

    // Broadcast
    await this.broadcastService.broadcastTaskCreated(task);

    // Notify assignee
    if (task.assigneeId && task.assigneeId !== userId) {
      await this.notifyTaskAssigned(task, userId);
    }

    return task;
  }

  /**
   * Update a task
   */
  async updateTask(
    userId: string,
    taskId: string,
    input: UpdateTaskInput
  ): Promise<Task> {
    const task = await db.tasks.findById(taskId);

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    // Verify access
    const hasAccess = await db.projectMemberships.exists({
      projectId: task.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to task');
    }

    // Validate new assignee if changing
    if (input.assigneeId !== undefined && input.assigneeId !== task.assigneeId) {
      if (input.assigneeId) {
        const assigneeHasAccess = await db.projectMemberships.exists({
          projectId: task.projectId,
          userId: input.assigneeId,
        });

        if (!assigneeHasAccess) {
          throw new ValidationError('Assignee is not a project member');
        }
      }
    }

    // Track what changed for activity log
    const changes: string[] = [];
    
    if (input.status && input.status !== task.status) {
      changes.push(`status to ${input.status}`);
      
      // Set completedAt when marking done
      if (input.status === 'done') {
        input = { ...input, completedAt: new Date() } as any;
      } else if (task.status === 'done') {
        // Reopening task
        input = { ...input, completedAt: null } as any;
      }
    }

    if (input.assigneeId !== undefined && input.assigneeId !== task.assigneeId) {
      changes.push(input.assigneeId ? 'assigned' : 'unassigned');
    }

    if (input.priority && input.priority !== task.priority) {
      changes.push(`priority to ${input.priority}`);
    }

    // Update task
    const updatedTask = await db.tasks.update(taskId, {
      ...input,
      updatedAt: new Date(),
    });

    // Log activity
    if (changes.length > 0) {
      await this.activityLogger.log({
        projectId: task.projectId,
        userId,
        action: 'updated_task',
        entityType: 'task',
        entityId: taskId,
        data: { changes, title: updatedTask.title },
      });
    }

    // Broadcast
    await this.broadcastService.broadcastTaskUpdated(updatedTask);

    // Notify new assignee
    if (input.assigneeId && input.assigneeId !== task.assigneeId && input.assigneeId !== userId) {
      await this.notifyTaskAssigned(updatedTask, userId);
    }

    return updatedTask;
  }

  /**
   * Update task status (convenience method)
   */
  async updateStatus(
    userId: string,
    taskId: string,
    status: TaskStatus
  ): Promise<Task> {
    return this.updateTask(userId, taskId, { status });
  }

  /**
   * Reorder tasks (drag and drop)
   */
  async reorderTask(
    userId: string,
    taskId: string,
    newStatus: TaskStatus,
    afterTaskId?: string,
    beforeTaskId?: string
  ): Promise<Task> {
    const task = await db.tasks.findById(taskId);

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    const hasAccess = await db.projectMemberships.exists({
      projectId: task.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to task');
    }

    let newPosition: number;

    if (afterTaskId && beforeTaskId) {
      // Position between two tasks
      const afterTask = await db.tasks.findById(afterTaskId);
      const beforeTask = await db.tasks.findById(beforeTaskId);
      
      if (afterTask && beforeTask) {
        newPosition = (afterTask.position + beforeTask.position) / 2;
      } else {
        newPosition = task.position;
      }
    } else if (afterTaskId) {
      // Position after a task (at end)
      const afterTask = await db.tasks.findById(afterTaskId);
      newPosition = afterTask ? afterTask.position + 1000 : task.position;
    } else if (beforeTaskId) {
      // Position before a task (at start)
      const beforeTask = await db.tasks.findById(beforeTaskId);
      newPosition = beforeTask ? beforeTask.position / 2 : task.position;
    } else {
      // No reference, put at end
      const maxPosition = await db.tasks.getMaxPosition(task.projectId, newStatus);
      newPosition = maxPosition + 1000;
    }

    // Check if we need to rebalance positions (when they get too close)
    if (this.needsRebalancing(newPosition)) {
      await this.rebalancePositions(task.projectId, newStatus);
      // Recalculate position after rebalancing
      newPosition = await this.calculatePosition(task.projectId, newStatus, afterTaskId, beforeTaskId);
    }

    const updatedTask = await db.tasks.update(taskId, {
      status: newStatus,
      position: newPosition,
      completedAt: newStatus === 'done' ? new Date() : (task.status === 'done' ? null : task.completedAt),
      updatedAt: new Date(),
    });

    if (newStatus !== task.status) {
      await this.activityLogger.log({
        projectId: task.projectId,
        userId,
        action: 'moved_task',
        entityType: 'task',
        entityId: taskId,
        data: { from: task.status, to: newStatus },
      });
    }

    await this.broadcastService.broadcastTaskUpdated(updatedTask);

    return updatedTask;
  }

  /**
   * Add comment to task
   */
  async addComment(
    userId: string,
    taskId: string,
    content: string
  ): Promise<TaskComment> {
    const task = await db.tasks.findById(taskId);

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    const hasAccess = await db.projectMemberships.exists({
      projectId: task.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to task');
    }

    const comment = await db.taskComments.create({
      taskId,
      userId,
      content,
    });

    await this.activityLogger.log({
      projectId: task.projectId,
      userId,
      action: 'commented_on_task',
      entityType: 'task',
      entityId: taskId,
      data: { preview: content.substring(0, 100) },
    });

    // Notify task assignee and creator
    const notifyUsers = new Set<string>();
    if (task.assigneeId && task.assigneeId !== userId) {
      notifyUsers.add(task.assigneeId);
    }
    if (task.createdBy && task.createdBy !== userId) {
      notifyUsers.add(task.createdBy);
    }

    for (const notifyUserId of notifyUsers) {
      await this.notifyTaskComment(task, comment, notifyUserId);
    }

    return comment;
  }

  /**
   * Update checklist item
   */
  async updateChecklistItem(
    userId: string,
    taskId: string,
    itemId: string,
    completed: boolean
  ): Promise<Task> {
    const task = await db.tasks.findById(taskId);

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    const hasAccess = await db.projectMemberships.exists({
      projectId: task.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to task');
    }

    const checklist = (task.checklist || []).map(item =>
      item.id === itemId ? { ...item, completed } : item
    );

    return this.updateTask(userId, taskId, { checklist });
  }

  /**
   * Delete a task
   */
  async deleteTask(userId: string, taskId: string): Promise<void> {
    const task = await db.tasks.findById(taskId);

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    // Only task creator or project admin can delete
    const membership = await db.projectMemberships.findOne({
      projectId: task.projectId,
      userId,
    });

    if (!membership) {
      throw new ForbiddenError('No access to task');
    }

    const canDelete = task.createdBy === userId || 
      membership.role === 'owner' || 
      membership.role === 'admin';

    if (!canDelete) {
      throw new ForbiddenError('Cannot delete this task');
    }

    await db.tasks.delete(taskId);

    await this.activityLogger.log({
      projectId: task.projectId,
      userId,
      action: 'deleted_task',
      entityType: 'task',
      entityId: taskId,
      data: { title: task.title },
    });

    this.broadcastService.broadcastToProject(task.projectId, 'task:deleted', {
      taskId,
      projectId: task.projectId,
    });
  }

  /**
   * List tasks with filters
   */
  async listTasks(
    userId: string,
    projectId: string,
    filters: TaskFilters = {},
    options: { limit?: number; offset?: number; sortBy?: string; sortOrder?: 'asc' | 'desc' } = {}
  ): Promise<{ tasks: Task[]; total: number }> {
    const hasAccess = await db.projectMemberships.exists({
      projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to project');
    }

    return db.tasks.findByProject(projectId, filters, options);
  }

  /**
   * Get tasks grouped by status (for board view)
   */
  async getTaskBoard(
    userId: string,
    projectId: string,
    filters: TaskFilters = {}
  ): Promise<Record<TaskStatus, Task[]>> {
    const { tasks } = await this.listTasks(userId, projectId, {
      ...filters,
      status: filters.status || ['todo', 'in_progress', 'review', 'done'],
    }, {
      sortBy: 'position',
      sortOrder: 'asc',
    });

    // Group by status
    const board: Record<TaskStatus, Task[]> = {
      todo: [],
      in_progress: [],
      review: [],
      done: [],
      cancelled: [],
    };

    for (const task of tasks) {
      board[task.status].push(task);
    }

    return board;
  }

  /**
   * Get task with full details
   */
  async getTaskDetails(
    userId: string,
    taskId: string
  ): Promise<TaskWithDetails> {
    const task = await db.tasks.findById(taskId);

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    const hasAccess = await db.projectMemberships.exists({
      projectId: task.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to task');
    }

    // Get related data
    const [comments, assignee, creator, sourceMessage, activities] = await Promise.all([
      db.taskComments.findByTaskId(taskId),
      task.assigneeId ? db.users.findById(task.assigneeId) : null,
      task.createdBy ? db.users.findById(task.createdBy) : null,
      task.sourceMessageId ? db.messages.findById(task.sourceMessageId) : null,
      db.activities.findByEntity('task', taskId, { limit: 20 }),
    ]);

    return {
      ...task,
      assignee,
      creator,
      comments,
      sourceMessage,
      activities,
    };
  }

  // Private helper methods

  private needsRebalancing(position: number): boolean {
    // Check if position has too many decimal places (positions getting too close)
    return position.toString().split('.')[1]?.length > 10;
  }

  private async rebalancePositions(projectId: string, status: TaskStatus): Promise<void> {
    const tasks = await db.tasks.findByProjectAndStatus(projectId, status, {
      sortBy: 'position',
      sortOrder: 'asc',
    });

    // Reassign positions with nice round numbers
    const updates = tasks.map((task, index) => ({
      id: task.id,
      position: (index + 1) * 1000,
    }));

    await db.tasks.bulkUpdatePositions(updates);
  }

  private async calculatePosition(
    projectId: string,
    status: TaskStatus,
    afterTaskId?: string,
    beforeTaskId?: string
  ): Promise<number> {
    if (afterTaskId && beforeTaskId) {
      const afterTask = await db.tasks.findById(afterTaskId);
      const beforeTask = await db.tasks.findById(beforeTaskId);
      if (afterTask && beforeTask) {
        return (afterTask.position + beforeTask.position) / 2;
      }
    }

    const maxPosition = await db.tasks.getMaxPosition(projectId, status);
    return maxPosition + 1000;
  }

  private async notifyTaskAssigned(task: Task, assignedBy: string): Promise<void> {
    await notificationQueue.add('task_assigned', {
      taskId: task.id,
      assigneeId: task.assigneeId,
      assignedBy,
      title: task.title,
    });
  }

  private async notifyTaskComment(task: Task, comment: TaskComment, notifyUserId: string): Promise<void> {
    await notificationQueue.add('task_comment', {
      taskId: task.id,
      commentId: comment.id,
      notifyUserId,
      title: task.title,
    });
  }
}
```

### 1.2 Task API Routes

```typescript
// src/routes/tasks.routes.ts
import { Router } from 'express';
import { z } from 'zod';
import { TaskService } from '../services/task-service';
import { requireAuth } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validation';

const router = Router();
const taskService = new TaskService(broadcastService, activityLogger);

// Validation schemas
const createTaskSchema = z.object({
  projectId: z.string().uuid(),
  channelId: z.string().uuid().optional(),
  title: z.string().min(1).max(500),
  description: z.string().optional(),
  assigneeId: z.string().uuid().optional(),
  dueDate: z.string().datetime().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  labels: z.array(z.string()).optional(),
  checklist: z.array(z.object({
    id: z.string(),
    text: z.string(),
    completed: z.boolean(),
  })).optional(),
});

const updateTaskSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  description: z.string().optional(),
  status: z.enum(['todo', 'in_progress', 'review', 'done', 'cancelled']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  labels: z.array(z.string()).optional(),
  checklist: z.array(z.object({
    id: z.string(),
    text: z.string(),
    completed: z.boolean(),
  })).optional(),
});

const listTasksSchema = z.object({
  projectId: z.string().uuid(),
  status: z.string().optional(), // Comma-separated
  priority: z.string().optional(),
  assigneeId: z.string().uuid().optional(),
  unassigned: z.coerce.boolean().optional(),
  dueBefore: z.string().datetime().optional(),
  dueAfter: z.string().datetime().optional(),
  labels: z.string().optional(),
  search: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).optional(),
  offset: z.coerce.number().min(0).optional(),
  sortBy: z.enum(['createdAt', 'dueDate', 'priority', 'title']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

// List tasks
router.get(
  '/',
  requireAuth,
  validateQuery(listTasksSchema),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { projectId, status, priority, assigneeId, unassigned, dueBefore, dueAfter, labels, search, limit, offset, sortBy, sortOrder } = req.query;

      const result = await taskService.listTasks(
        userId,
        projectId as string,
        {
          status: status ? (status as string).split(',') as any[] : undefined,
          priority: priority ? (priority as string).split(',') as any[] : undefined,
          assigneeId: assigneeId as string,
          unassigned: unassigned as boolean,
          dueBefore: dueBefore ? new Date(dueBefore as string) : undefined,
          dueAfter: dueAfter ? new Date(dueAfter as string) : undefined,
          labels: labels ? (labels as string).split(',') : undefined,
          search: search as string,
        },
        {
          limit: limit as number,
          offset: offset as number,
          sortBy: sortBy as string,
          sortOrder: sortOrder as any,
        }
      );

      res.json({ data: result });
    } catch (error) {
      next(error);
    }
  }
);

// Get task board (grouped by status)
router.get(
  '/board',
  requireAuth,
  validateQuery(z.object({
    projectId: z.string().uuid(),
    assigneeId: z.string().uuid().optional(),
    labels: z.string().optional(),
  })),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { projectId, assigneeId, labels } = req.query;

      const board = await taskService.getTaskBoard(
        userId,
        projectId as string,
        {
          assigneeId: assigneeId as string,
          labels: labels ? (labels as string).split(',') : undefined,
        }
      );

      res.json({ data: board });
    } catch (error) {
      next(error);
    }
  }
);

// Create task
router.post(
  '/',
  requireAuth,
  validateBody(createTaskSchema),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const task = await taskService.createTask(userId, {
        ...req.body,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined,
      });

      res.status(201).json({ data: task });
    } catch (error) {
      next(error);
    }
  }
);

// Get task details
router.get(
  '/:taskId',
  requireAuth,
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { taskId } = req.params;

      const task = await taskService.getTaskDetails(userId, taskId);

      res.json({ data: task });
    } catch (error) {
      next(error);
    }
  }
);

// Update task
router.patch(
  '/:taskId',
  requireAuth,
  validateBody(updateTaskSchema),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { taskId } = req.params;

      const task = await taskService.updateTask(userId, taskId, {
        ...req.body,
        dueDate: req.body.dueDate === null ? null : 
          req.body.dueDate ? new Date(req.body.dueDate) : undefined,
      });

      res.json({ data: task });
    } catch (error) {
      next(error);
    }
  }
);

// Reorder task (drag and drop)
router.post(
  '/:taskId/reorder',
  requireAuth,
  validateBody(z.object({
    status: z.enum(['todo', 'in_progress', 'review', 'done', 'cancelled']),
    afterTaskId: z.string().uuid().optional(),
    beforeTaskId: z.string().uuid().optional(),
  })),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { taskId } = req.params;
      const { status, afterTaskId, beforeTaskId } = req.body;

      const task = await taskService.reorderTask(
        userId,
        taskId,
        status,
        afterTaskId,
        beforeTaskId
      );

      res.json({ data: task });
    } catch (error) {
      next(error);
    }
  }
);

// Add comment
router.post(
  '/:taskId/comments',
  requireAuth,
  validateBody(z.object({ content: z.string().min(1).max(5000) })),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { taskId } = req.params;
      const { content } = req.body;

      const comment = await taskService.addComment(userId, taskId, content);

      res.status(201).json({ data: comment });
    } catch (error) {
      next(error);
    }
  }
);

// Update checklist item
router.patch(
  '/:taskId/checklist/:itemId',
  requireAuth,
  validateBody(z.object({ completed: z.boolean() })),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { taskId, itemId } = req.params;
      const { completed } = req.body;

      const task = await taskService.updateChecklistItem(userId, taskId, itemId, completed);

      res.json({ data: task });
    } catch (error) {
      next(error);
    }
  }
);

// Delete task
router.delete(
  '/:taskId',
  requireAuth,
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { taskId } = req.params;

      await taskService.deleteTask(userId, taskId);

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

export default router;
```

---

## 2. Frontend Implementation

### 2.1 Task Board Component

```tsx
// src/components/tasks/task-board.tsx
import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Plus, Filter, Users } from 'lucide-react';
import { Button } from '../ui/button';
import { TaskColumn } from './task-column';
import { TaskCard } from './task-card';
import { TaskFiltersPopover } from './task-filters-popover';
import { CreateTaskModal } from './create-task-modal';
import { TaskDetailSlideOver } from './task-detail-slide-over';
import { api } from '../../lib/api-client';
import { cn } from '../../lib/utils';

interface TaskBoardProps {
  projectId: string;
}

type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';

const COLUMNS: { id: TaskStatus; title: string; color: string }[] = [
  { id: 'todo', title: 'To Do', color: 'bg-gray-100' },
  { id: 'in_progress', title: 'In Progress', color: 'bg-blue-100' },
  { id: 'review', title: 'Review', color: 'bg-amber-100' },
  { id: 'done', title: 'Done', color: 'bg-green-100' },
];

export function TaskBoard({ projectId }: TaskBoardProps) {
  const queryClient = useQueryClient();
  
  const [filters, setFilters] = useState<{
    assigneeId?: string;
    labels?: string[];
  }>({});
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // Fetch board data
  const { data: board, isLoading } = useQuery({
    queryKey: ['task-board', projectId, filters],
    queryFn: () => api.tasks.getBoard({
      projectId,
      assigneeId: filters.assigneeId,
      labels: filters.labels?.join(','),
    }),
  });

  // Reorder mutation
  const reorderMutation = useMutation({
    mutationFn: ({ taskId, status, afterTaskId, beforeTaskId }: {
      taskId: string;
      status: TaskStatus;
      afterTaskId?: string;
      beforeTaskId?: string;
    }) => api.tasks.reorder(taskId, { status, afterTaskId, beforeTaskId }),
    onMutate: async ({ taskId, status, afterTaskId, beforeTaskId }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['task-board', projectId] });

      // Snapshot previous value
      const previousBoard = queryClient.getQueryData(['task-board', projectId, filters]);

      // Optimistically update
      queryClient.setQueryData(['task-board', projectId, filters], (old: any) => {
        if (!old) return old;

        const newBoard = { ...old };
        let task: Task | undefined;

        // Find and remove task from old column
        for (const col of Object.keys(newBoard)) {
          const idx = newBoard[col].findIndex((t: Task) => t.id === taskId);
          if (idx !== -1) {
            [task] = newBoard[col].splice(idx, 1);
            break;
          }
        }

        if (!task) return old;

        // Update task status
        task = { ...task, status };

        // Insert into new column at correct position
        const column = newBoard[status];
        if (afterTaskId) {
          const afterIdx = column.findIndex((t: Task) => t.id === afterTaskId);
          column.splice(afterIdx + 1, 0, task);
        } else if (beforeTaskId) {
          const beforeIdx = column.findIndex((t: Task) => t.id === beforeTaskId);
          column.splice(beforeIdx, 0, task);
        } else {
          column.push(task);
        }

        return newBoard;
      });

      return { previousBoard };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousBoard) {
        queryClient.setQueryData(['task-board', projectId, filters], context.previousBoard);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['task-board', projectId] });
    },
  });

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const task = findTaskById(active.id as string);
    setActiveTask(task || null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTask(null);

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Determine target status
    let targetStatus: TaskStatus;
    let afterTaskId: string | undefined;
    let beforeTaskId: string | undefined;

    // Check if dropped on a column
    if (COLUMNS.some(c => c.id === overId)) {
      targetStatus = overId as TaskStatus;
      // Add to end of column
    } else {
      // Dropped on a task
      const overTask = findTaskById(overId);
      if (!overTask) return;
      
      targetStatus = overTask.status as TaskStatus;
      
      // Determine position relative to over task
      const column = board?.[targetStatus] || [];
      const overIndex = column.findIndex((t: Task) => t.id === overId);
      
      if (overIndex > 0) {
        afterTaskId = column[overIndex - 1].id;
      }
      beforeTaskId = overId;
    }

    // Don't do anything if position hasn't changed
    const currentTask = findTaskById(activeId);
    if (currentTask?.status === targetStatus && !afterTaskId && !beforeTaskId) {
      return;
    }

    reorderMutation.mutate({
      taskId: activeId,
      status: targetStatus,
      afterTaskId,
      beforeTaskId,
    });
  };

  const findTaskById = useCallback((id: string): Task | undefined => {
    if (!board) return undefined;
    for (const tasks of Object.values(board)) {
      const task = (tasks as Task[]).find(t => t.id === id);
      if (task) return task;
    }
    return undefined;
  }, [board]);

  if (isLoading) {
    return (
      <div className="flex gap-4 p-4 overflow-x-auto">
        {COLUMNS.map(col => (
          <div key={col.id} className="flex-shrink-0 w-72">
            <div className="h-10 bg-gray-200 animate-pulse rounded mb-2" />
            <div className="space-y-2">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-24 bg-gray-100 animate-pulse rounded" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <h1 className="text-xl font-semibold">Tasks</h1>
        
        <div className="flex items-center gap-2">
          <TaskFiltersPopover
            filters={filters}
            onFiltersChange={setFilters}
            projectId={projectId}
          />
          
          <Button onClick={() => setShowCreateModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Task
          </Button>
        </div>
      </div>

      {/* Board */}
      <div className="flex-1 overflow-x-auto p-4">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-4 h-full min-w-max">
            {COLUMNS.map(column => (
              <TaskColumn
                key={column.id}
                id={column.id}
                title={column.title}
                color={column.color}
                tasks={board?.[column.id] || []}
                onTaskClick={setSelectedTaskId}
                onAddTask={() => {
                  setShowCreateModal(true);
                  // Could pre-set status here
                }}
              />
            ))}
          </div>

          <DragOverlay>
            {activeTask && (
              <TaskCard task={activeTask} isDragging />
            )}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Create modal */}
      <CreateTaskModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        projectId={projectId}
      />

      {/* Task detail slide-over */}
      <TaskDetailSlideOver
        taskId={selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
      />
    </div>
  );
}
```

### 2.2 Task Column Component

```tsx
// src/components/tasks/task-column.tsx
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { Button } from '../ui/button';
import { SortableTaskCard } from './sortable-task-card';
import { cn } from '../../lib/utils';

interface TaskColumnProps {
  id: string;
  title: string;
  color: string;
  tasks: Task[];
  onTaskClick: (taskId: string) => void;
  onAddTask: () => void;
}

export function TaskColumn({
  id,
  title,
  color,
  tasks,
  onTaskClick,
  onAddTask,
}: TaskColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div className="flex-shrink-0 w-72 flex flex-col">
      {/* Column header */}
      <div className={cn('flex items-center justify-between p-3 rounded-t-lg', color)}>
        <div className="flex items-center gap-2">
          <h3 className="font-medium">{title}</h3>
          <span className="text-sm text-gray-500 bg-white/50 px-2 py-0.5 rounded-full">
            {tasks.length}
          </span>
        </div>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={onAddTask}
          className="h-7 w-7 p-0"
        >
          <Plus className="w-4 h-4" />
        </Button>
      </div>

      {/* Task list */}
      <div
        ref={setNodeRef}
        className={cn(
          'flex-1 p-2 space-y-2 bg-gray-50 dark:bg-gray-900 rounded-b-lg min-h-[200px]',
          'transition-colors',
          isOver && 'bg-blue-50 dark:bg-blue-950'
        )}
      >
        <SortableContext
          items={tasks.map(t => t.id)}
          strategy={verticalListSortingStrategy}
        >
          {tasks.map(task => (
            <SortableTaskCard
              key={task.id}
              task={task}
              onClick={() => onTaskClick(task.id)}
            />
          ))}
        </SortableContext>

        {tasks.length === 0 && (
          <div className="text-center py-8 text-gray-400 text-sm">
            No tasks
          </div>
        )}
      </div>
    </div>
  );
}
```

### 2.3 Task Card Component

```tsx
// src/components/tasks/task-card.tsx
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Calendar, MessageSquare, CheckSquare2 } from 'lucide-react';
import { formatRelativeTime, cn } from '../../lib/utils';

interface TaskCardProps {
  task: Task;
  onClick?: () => void;
  isDragging?: boolean;
}

const PRIORITY_CONFIG = {
  low: { color: 'bg-gray-100 text-gray-600', label: 'Low' },
  medium: { color: 'bg-blue-100 text-blue-600', label: 'Medium' },
  high: { color: 'bg-orange-100 text-orange-600', label: 'High' },
  urgent: { color: 'bg-red-100 text-red-600', label: 'Urgent' },
};

export function TaskCard({ task, onClick, isDragging }: TaskCardProps) {
  const priorityConfig = PRIORITY_CONFIG[task.priority];
  
  // Calculate checklist progress
  const checklistTotal = task.checklist?.length || 0;
  const checklistCompleted = task.checklist?.filter(i => i.completed).length || 0;

  // Check if overdue
  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'done';

  return (
    <div
      onClick={onClick}
      className={cn(
        'bg-white dark:bg-gray-800 rounded-lg p-3 shadow-sm border cursor-pointer',
        'hover:shadow-md transition-shadow',
        isDragging && 'shadow-lg rotate-2 opacity-90'
      )}
    >
      {/* Labels */}
      {task.labels && task.labels.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {task.labels.slice(0, 3).map(label => (
            <Badge key={label} variant="secondary" className="text-xs">
              {label}
            </Badge>
          ))}
          {task.labels.length > 3 && (
            <Badge variant="secondary" className="text-xs">
              +{task.labels.length - 3}
            </Badge>
          )}
        </div>
      )}

      {/* Title */}
      <h4 className="font-medium text-sm mb-2 line-clamp-2">{task.title}</h4>

      {/* Meta row */}
      <div className="flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center gap-3">
          {/* Priority */}
          {task.priority !== 'medium' && (
            <Badge variant="secondary" className={cn('text-xs', priorityConfig.color)}>
              {priorityConfig.label}
            </Badge>
          )}

          {/* Due date */}
          {task.dueDate && (
            <div className={cn(
              'flex items-center gap-1',
              isOverdue && 'text-red-500'
            )}>
              <Calendar className="w-3 h-3" />
              <span>{formatRelativeTime(task.dueDate)}</span>
            </div>
          )}

          {/* Checklist progress */}
          {checklistTotal > 0 && (
            <div className="flex items-center gap-1">
              <CheckSquare2 className="w-3 h-3" />
              <span>{checklistCompleted}/{checklistTotal}</span>
            </div>
          )}

          {/* Source indicator */}
          {task.sourceMessageId && (
            <MessageSquare className="w-3 h-3 text-blue-500" title="Created from message" />
          )}
        </div>

        {/* Assignee */}
        {task.assignee && (
          <Avatar className="w-6 h-6">
            <AvatarImage src={task.assignee.avatarUrl} />
            <AvatarFallback className="text-xs">
              {task.assignee.displayName.charAt(0)}
            </AvatarFallback>
          </Avatar>
        )}
      </div>
    </div>
  );
}
```

### 2.4 Task Detail Slide-Over

```tsx
// src/components/tasks/task-detail-slide-over.tsx
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '../ui/sheet';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Checkbox } from '../ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  Calendar,
  User,
  Flag,
  MessageSquare,
  Link as LinkIcon,
  Plus,
  Trash2,
  MoreHorizontal,
} from 'lucide-react';
import { api } from '../../lib/api-client';
import { formatDate, cn } from '../../lib/utils';

interface TaskDetailSlideOverProps {
  taskId: string | null;
  onClose: () => void;
}

export function TaskDetailSlideOver({ taskId, onClose }: TaskDetailSlideOverProps) {
  const queryClient = useQueryClient();
  const [newComment, setNewComment] = useState('');
  const [newChecklistItem, setNewChecklistItem] = useState('');

  const { data: task, isLoading } = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => api.tasks.getDetails(taskId!),
    enabled: !!taskId,
  });

  const updateMutation = useMutation({
    mutationFn: (data: Partial<Task>) => api.tasks.update(taskId!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['task-board'] });
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: (content: string) => api.tasks.addComment(taskId!, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      setNewComment('');
    },
  });

  const handleStatusChange = (status: string) => {
    updateMutation.mutate({ status: status as any });
  };

  const handleChecklistToggle = (itemId: string, completed: boolean) => {
    const newChecklist = task?.checklist.map(item =>
      item.id === itemId ? { ...item, completed } : item
    );
    updateMutation.mutate({ checklist: newChecklist });
  };

  const handleAddChecklistItem = () => {
    if (!newChecklistItem.trim()) return;
    
    const newItem = {
      id: `item-${Date.now()}`,
      text: newChecklistItem,
      completed: false,
    };
    
    updateMutation.mutate({
      checklist: [...(task?.checklist || []), newItem],
    });
    setNewChecklistItem('');
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    addCommentMutation.mutate(newComment);
  };

  return (
    <Sheet open={!!taskId} onOpenChange={() => onClose()}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        {isLoading || !task ? (
          <div className="space-y-4">
            <div className="h-8 bg-gray-200 animate-pulse rounded" />
            <div className="h-24 bg-gray-100 animate-pulse rounded" />
          </div>
        ) : (
          <>
            <SheetHeader className="space-y-4">
              {/* Status checkbox and title */}
              <div className="flex items-start gap-3">
                <Checkbox
                  checked={task.status === 'done'}
                  onCheckedChange={(checked) => 
                    handleStatusChange(checked ? 'done' : 'todo')
                  }
                  className="mt-1"
                />
                <SheetTitle className="text-xl font-semibold">
                  {task.title}
                </SheetTitle>
              </div>

              {/* Quick actions */}
              <div className="flex items-center gap-2">
                <Select value={task.status} onValueChange={handleStatusChange}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todo">To Do</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="review">Review</SelectItem>
                    <SelectItem value="done">Done</SelectItem>
                  </SelectContent>
                </Select>

                <Select 
                  value={task.priority} 
                  onValueChange={(v) => updateMutation.mutate({ priority: v as any })}
                >
                  <SelectTrigger className="w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">🟢 Low</SelectItem>
                    <SelectItem value="medium">🟡 Medium</SelectItem>
                    <SelectItem value="high">🟠 High</SelectItem>
                    <SelectItem value="urgent">🔴 Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </SheetHeader>

            <div className="mt-6 space-y-6">
              {/* Metadata */}
              <div className="grid grid-cols-2 gap-4">
                {/* Assignee */}
                <div className="space-y-2">
                  <label className="text-sm text-gray-500 flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Assignee
                  </label>
                  <Select
                    value={task.assigneeId || 'unassigned'}
                    onValueChange={(v) => 
                      updateMutation.mutate({ assigneeId: v === 'unassigned' ? null : v })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Unassigned" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {/* Map project members here */}
                    </SelectContent>
                  </Select>
                </div>

                {/* Due date */}
                <div className="space-y-2">
                  <label className="text-sm text-gray-500 flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Due Date
                  </label>
                  <Input
                    type="date"
                    value={task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : ''}
                    onChange={(e) => 
                      updateMutation.mutate({ 
                        dueDate: e.target.value ? new Date(e.target.value).toISOString() : null 
                      })
                    }
                  />
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <label className="text-sm text-gray-500">Description</label>
                <Textarea
                  value={task.description || ''}
                  onChange={(e) => updateMutation.mutate({ description: e.target.value })}
                  placeholder="Add a description..."
                  rows={4}
                />
              </div>

              {/* Source message */}
              {task.sourceMessage && (
                <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg space-y-2">
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <MessageSquare className="w-4 h-4" />
                    <span>Created from conversation</span>
                  </div>
                  <blockquote className="border-l-2 border-gray-300 pl-3 text-sm">
                    <p className="text-gray-600">{task.sourceMessage.content}</p>
                    <footer className="text-xs text-gray-400 mt-1">
                      — {task.sourceMessage.user?.displayName} in #{task.sourceMessage.channel?.name}
                    </footer>
                  </blockquote>
                  <Button variant="link" size="sm" className="p-0 h-auto">
                    <LinkIcon className="w-3 h-3 mr-1" />
                    View in chat
                  </Button>
                </div>
              )}

              {/* Checklist */}
              <div className="space-y-2">
                <label className="text-sm text-gray-500">Checklist</label>
                <div className="space-y-2">
                  {task.checklist?.map((item) => (
                    <div key={item.id} className="flex items-center gap-2">
                      <Checkbox
                        checked={item.completed}
                        onCheckedChange={(checked) => 
                          handleChecklistToggle(item.id, checked as boolean)
                        }
                      />
                      <span className={cn(
                        'flex-1 text-sm',
                        item.completed && 'line-through text-gray-400'
                      )}>
                        {item.text}
                      </span>
                    </div>
                  ))}
                  
                  {/* Add checklist item */}
                  <div className="flex items-center gap-2">
                    <Plus className="w-4 h-4 text-gray-400" />
                    <Input
                      value={newChecklistItem}
                      onChange={(e) => setNewChecklistItem(e.target.value)}
                      placeholder="Add item..."
                      className="flex-1 h-8"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddChecklistItem();
                        }
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Comments */}
              <div className="space-y-4">
                <label className="text-sm text-gray-500">Comments</label>
                
                {/* Comment list */}
                <div className="space-y-3">
                  {task.comments?.map((comment) => (
                    <div key={comment.id} className="flex gap-3">
                      <Avatar className="w-8 h-8">
                        <AvatarImage src={comment.user?.avatarUrl} />
                        <AvatarFallback>
                          {comment.user?.displayName?.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">
                            {comment.user?.displayName}
                          </span>
                          <span className="text-xs text-gray-400">
                            {formatDate(comment.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm mt-1">{comment.content}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add comment */}
                <form onSubmit={handleSubmitComment} className="flex gap-2">
                  <Input
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Add a comment..."
                    className="flex-1"
                  />
                  <Button 
                    type="submit" 
                    disabled={!newComment.trim() || addCommentMutation.isPending}
                  >
                    Send
                  </Button>
                </form>
              </div>

              {/* Activity */}
              <div className="space-y-2">
                <label className="text-sm text-gray-500">Activity</label>
                <div className="space-y-2 text-sm text-gray-500">
                  {task.activities?.map((activity) => (
                    <div key={activity.id} className="flex items-center gap-2">
                      <span className="w-1 h-1 rounded-full bg-gray-300" />
                      <span>
                        {activity.user?.displayName} {activity.action}
                      </span>
                      <span className="text-xs">
                        {formatDate(activity.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
```

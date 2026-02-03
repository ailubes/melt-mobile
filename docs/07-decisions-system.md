# Component Deep-Dive: Decisions System

## Overview

Decisions are a first-class entity that captures the "why" behind project choices. They can be elevated from messages or created directly, and are searchable/filterable by category.

---

## 1. Backend Implementation

### 1.1 Decision Service

```typescript
// src/services/decision-service.ts
import { db } from '../db';
import { BroadcastService } from '../realtime/broadcast-service';
import { ActivityLogger } from './activity-logger';

export type DecisionCategory = 
  | 'design' 
  | 'technical' 
  | 'pricing' 
  | 'timeline' 
  | 'scope' 
  | 'business' 
  | 'other';

export type DecisionStatus = 'active' | 'superseded' | 'reversed';

export interface CreateDecisionInput {
  projectId: string;
  channelId?: string;
  title: string;
  description: string;
  context?: string;
  category: DecisionCategory;
  decidedById?: string;
  relatedMessageIds?: string[];
  tags?: string[];
}

export interface UpdateDecisionInput {
  title?: string;
  description?: string;
  context?: string;
  category?: DecisionCategory;
  status?: DecisionStatus;
  supersededBy?: string;
  tags?: string[];
}

export interface DecisionFilters {
  category?: DecisionCategory[];
  status?: DecisionStatus[];
  decidedById?: string;
  channelId?: string;
  dateRange?: {
    start?: Date;
    end?: Date;
  };
  search?: string;
  tags?: string[];
}

export class DecisionService {
  constructor(
    private broadcastService: BroadcastService,
    private activityLogger: ActivityLogger
  ) {}

  /**
   * Create a new decision
   */
  async createDecision(
    userId: string,
    input: CreateDecisionInput
  ): Promise<Decision> {
    // Verify project access
    const hasAccess = await db.projectMemberships.exists({
      projectId: input.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to project');
    }

    // Validate decidedBy user if provided
    if (input.decidedById) {
      const decidedByHasAccess = await db.projectMemberships.exists({
        projectId: input.projectId,
        userId: input.decidedById,
      });

      if (!decidedByHasAccess) {
        throw new ValidationError('Decision maker is not a project member');
      }
    }

    // Create decision
    const decision = await db.decisions.create({
      projectId: input.projectId,
      channelId: input.channelId,
      title: input.title,
      description: input.description,
      context: input.context || '',
      category: input.category,
      decidedBy: input.decidedById || userId,
      decidedAt: new Date(),
      relatedMessageIds: input.relatedMessageIds || [],
      tags: input.tags || [],
      status: 'active',
      createdBy: userId,
    });

    // Log activity
    await this.activityLogger.log({
      projectId: input.projectId,
      userId,
      action: 'created_decision',
      entityType: 'decision',
      entityId: decision.id,
      data: {
        title: decision.title,
        category: decision.category,
      },
    });

    // Broadcast
    await this.broadcastService.broadcastDecisionCreated(decision);

    return decision;
  }

  /**
   * Update a decision
   */
  async updateDecision(
    userId: string,
    decisionId: string,
    input: UpdateDecisionInput
  ): Promise<Decision> {
    const decision = await db.decisions.findById(decisionId);

    if (!decision) {
      throw new NotFoundError('Decision not found');
    }

    const hasAccess = await db.projectMemberships.exists({
      projectId: decision.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to decision');
    }

    // Track changes for activity log
    const changes: string[] = [];
    
    if (input.status && input.status !== decision.status) {
      changes.push(`status to ${input.status}`);
      
      // If superseding, validate the superseding decision exists
      if (input.status === 'superseded' && input.supersededBy) {
        const supersedingDecision = await db.decisions.findById(input.supersededBy);
        if (!supersedingDecision || supersedingDecision.projectId !== decision.projectId) {
          throw new ValidationError('Invalid superseding decision');
        }
      }
    }

    if (input.category && input.category !== decision.category) {
      changes.push(`category to ${input.category}`);
    }

    const updatedDecision = await db.decisions.update(decisionId, {
      ...input,
      updatedAt: new Date(),
    });

    if (changes.length > 0) {
      await this.activityLogger.log({
        projectId: decision.projectId,
        userId,
        action: 'updated_decision',
        entityType: 'decision',
        entityId: decisionId,
        data: { changes, title: updatedDecision.title },
      });
    }

    await this.broadcastService.broadcastDecisionUpdated(updatedDecision);

    return updatedDecision;
  }

  /**
   * Supersede a decision with a new one
   */
  async supersedeDecision(
    userId: string,
    oldDecisionId: string,
    newDecisionInput: CreateDecisionInput
  ): Promise<{ oldDecision: Decision; newDecision: Decision }> {
    const oldDecision = await db.decisions.findById(oldDecisionId);

    if (!oldDecision) {
      throw new NotFoundError('Decision not found');
    }

    // Create new decision
    const newDecision = await this.createDecision(userId, {
      ...newDecisionInput,
      context: newDecisionInput.context || 
        `This decision supersedes: "${oldDecision.title}"\n\n${oldDecision.description}`,
    });

    // Update old decision status
    const updatedOldDecision = await this.updateDecision(userId, oldDecisionId, {
      status: 'superseded',
      supersededBy: newDecision.id,
    });

    return {
      oldDecision: updatedOldDecision,
      newDecision,
    };
  }

  /**
   * Reverse a decision
   */
  async reverseDecision(
    userId: string,
    decisionId: string,
    reason: string
  ): Promise<Decision> {
    const decision = await db.decisions.findById(decisionId);

    if (!decision) {
      throw new NotFoundError('Decision not found');
    }

    const hasAccess = await db.projectMemberships.exists({
      projectId: decision.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to decision');
    }

    const updatedDecision = await db.decisions.update(decisionId, {
      status: 'reversed',
      context: `${decision.context}\n\n---\n\n**Reversed:** ${reason}`,
      updatedAt: new Date(),
    });

    await this.activityLogger.log({
      projectId: decision.projectId,
      userId,
      action: 'reversed_decision',
      entityType: 'decision',
      entityId: decisionId,
      data: { title: decision.title, reason },
    });

    await this.broadcastService.broadcastDecisionUpdated(updatedDecision);

    return updatedDecision;
  }

  /**
   * List decisions with filters
   */
  async listDecisions(
    userId: string,
    projectId: string,
    filters: DecisionFilters = {},
    options: { limit?: number; offset?: number; sortBy?: string; sortOrder?: 'asc' | 'desc' } = {}
  ): Promise<{ decisions: Decision[]; total: number }> {
    const hasAccess = await db.projectMemberships.exists({
      projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to project');
    }

    return db.decisions.findByProject(projectId, filters, {
      limit: options.limit || 50,
      offset: options.offset || 0,
      sortBy: options.sortBy || 'decidedAt',
      sortOrder: options.sortOrder || 'desc',
    });
  }

  /**
   * Get decision with full details
   */
  async getDecisionDetails(
    userId: string,
    decisionId: string
  ): Promise<DecisionWithDetails> {
    const decision = await db.decisions.findById(decisionId);

    if (!decision) {
      throw new NotFoundError('Decision not found');
    }

    const hasAccess = await db.projectMemberships.exists({
      projectId: decision.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to decision');
    }

    // Get related data
    const [
      decidedByUser,
      createdByUser,
      channel,
      sourceMessage,
      relatedMessages,
      supersededByDecision,
      activities,
    ] = await Promise.all([
      decision.decidedBy ? db.users.findById(decision.decidedBy) : null,
      decision.createdBy ? db.users.findById(decision.createdBy) : null,
      decision.channelId ? db.channels.findById(decision.channelId) : null,
      decision.sourceMessageId ? db.messages.findById(decision.sourceMessageId) : null,
      decision.relatedMessageIds?.length 
        ? db.messages.findByIds(decision.relatedMessageIds) 
        : [],
      decision.supersededBy ? db.decisions.findById(decision.supersededBy) : null,
      db.activities.findByEntity('decision', decisionId, { limit: 20 }),
    ]);

    return {
      ...decision,
      decidedByUser,
      createdByUser,
      channel,
      sourceMessage,
      relatedMessages,
      supersededByDecision,
      activities,
    };
  }

  /**
   * Get decisions grouped by category
   */
  async getDecisionsByCategory(
    userId: string,
    projectId: string,
    status: DecisionStatus = 'active'
  ): Promise<Record<DecisionCategory, Decision[]>> {
    const { decisions } = await this.listDecisions(userId, projectId, { status: [status] });

    const grouped: Record<DecisionCategory, Decision[]> = {
      design: [],
      technical: [],
      pricing: [],
      timeline: [],
      scope: [],
      business: [],
      other: [],
    };

    for (const decision of decisions) {
      grouped[decision.category].push(decision);
    }

    return grouped;
  }

  /**
   * Get timeline of decisions
   */
  async getDecisionTimeline(
    userId: string,
    projectId: string,
    options: { limit?: number; before?: Date } = {}
  ): Promise<Decision[]> {
    const hasAccess = await db.projectMemberships.exists({
      projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to project');
    }

    return db.decisions.findByProject(projectId, {
      dateRange: options.before ? { end: options.before } : undefined,
    }, {
      limit: options.limit || 20,
      sortBy: 'decidedAt',
      sortOrder: 'desc',
    }).then(r => r.decisions);
  }
}
```

### 1.2 Decision API Routes

```typescript
// src/routes/decisions.routes.ts
import { Router } from 'express';
import { z } from 'zod';
import { DecisionService } from '../services/decision-service';
import { requireAuth } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validation';

const router = Router();
const decisionService = new DecisionService(broadcastService, activityLogger);

const createDecisionSchema = z.object({
  projectId: z.string().uuid(),
  channelId: z.string().uuid().optional(),
  title: z.string().min(1).max(500),
  description: z.string().min(1).max(5000),
  context: z.string().max(5000).optional(),
  category: z.enum(['design', 'technical', 'pricing', 'timeline', 'scope', 'business', 'other']),
  decidedById: z.string().uuid().optional(),
  relatedMessageIds: z.array(z.string().uuid()).optional(),
  tags: z.array(z.string()).optional(),
});

const updateDecisionSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  description: z.string().max(5000).optional(),
  context: z.string().max(5000).optional(),
  category: z.enum(['design', 'technical', 'pricing', 'timeline', 'scope', 'business', 'other']).optional(),
  status: z.enum(['active', 'superseded', 'reversed']).optional(),
  supersededBy: z.string().uuid().optional(),
  tags: z.array(z.string()).optional(),
});

const listDecisionsSchema = z.object({
  projectId: z.string().uuid(),
  category: z.string().optional(),
  status: z.string().optional(),
  decidedById: z.string().uuid().optional(),
  channelId: z.string().uuid().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  search: z.string().optional(),
  tags: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).optional(),
  offset: z.coerce.number().min(0).optional(),
  sortBy: z.enum(['decidedAt', 'createdAt', 'title']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

// List decisions
router.get(
  '/',
  requireAuth,
  validateQuery(listDecisionsSchema),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { 
        projectId, category, status, decidedById, channelId, 
        startDate, endDate, search, tags, limit, offset, sortBy, sortOrder 
      } = req.query;

      const result = await decisionService.listDecisions(
        userId,
        projectId as string,
        {
          category: category ? (category as string).split(',') as any[] : undefined,
          status: status ? (status as string).split(',') as any[] : undefined,
          decidedById: decidedById as string,
          channelId: channelId as string,
          dateRange: (startDate || endDate) ? {
            start: startDate ? new Date(startDate as string) : undefined,
            end: endDate ? new Date(endDate as string) : undefined,
          } : undefined,
          search: search as string,
          tags: tags ? (tags as string).split(',') : undefined,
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

// Get decisions by category
router.get(
  '/by-category',
  requireAuth,
  validateQuery(z.object({
    projectId: z.string().uuid(),
    status: z.enum(['active', 'superseded', 'reversed']).optional(),
  })),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { projectId, status } = req.query;

      const result = await decisionService.getDecisionsByCategory(
        userId,
        projectId as string,
        status as any
      );

      res.json({ data: result });
    } catch (error) {
      next(error);
    }
  }
);

// Get decision timeline
router.get(
  '/timeline',
  requireAuth,
  validateQuery(z.object({
    projectId: z.string().uuid(),
    limit: z.coerce.number().min(1).max(50).optional(),
    before: z.string().datetime().optional(),
  })),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { projectId, limit, before } = req.query;

      const decisions = await decisionService.getDecisionTimeline(
        userId,
        projectId as string,
        {
          limit: limit as number,
          before: before ? new Date(before as string) : undefined,
        }
      );

      res.json({ data: decisions });
    } catch (error) {
      next(error);
    }
  }
);

// Create decision
router.post(
  '/',
  requireAuth,
  validateBody(createDecisionSchema),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const decision = await decisionService.createDecision(userId, req.body);
      res.status(201).json({ data: decision });
    } catch (error) {
      next(error);
    }
  }
);

// Get decision details
router.get(
  '/:decisionId',
  requireAuth,
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { decisionId } = req.params;

      const decision = await decisionService.getDecisionDetails(userId, decisionId);

      res.json({ data: decision });
    } catch (error) {
      next(error);
    }
  }
);

// Update decision
router.patch(
  '/:decisionId',
  requireAuth,
  validateBody(updateDecisionSchema),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { decisionId } = req.params;

      const decision = await decisionService.updateDecision(userId, decisionId, req.body);

      res.json({ data: decision });
    } catch (error) {
      next(error);
    }
  }
);

// Supersede decision
router.post(
  '/:decisionId/supersede',
  requireAuth,
  validateBody(createDecisionSchema.omit({ projectId: true })),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { decisionId } = req.params;

      const oldDecision = await db.decisions.findById(decisionId);
      if (!oldDecision) {
        return res.status(404).json({ error: 'Decision not found' });
      }

      const result = await decisionService.supersedeDecision(userId, decisionId, {
        ...req.body,
        projectId: oldDecision.projectId,
      });

      res.status(201).json({ data: result });
    } catch (error) {
      next(error);
    }
  }
);

// Reverse decision
router.post(
  '/:decisionId/reverse',
  requireAuth,
  validateBody(z.object({ reason: z.string().min(1).max(1000) })),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { decisionId } = req.params;
      const { reason } = req.body;

      const decision = await decisionService.reverseDecision(userId, decisionId, reason);

      res.json({ data: decision });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
```

---

## 2. Frontend Implementation

### 2.1 Decisions List View

```tsx
// src/components/decisions/decisions-view.tsx
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Zap,
  Plus,
  Filter,
  Grid3X3,
  List,
  Clock,
  Tag,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { DecisionCard } from './decision-card';
import { DecisionTimeline } from './decision-timeline';
import { CreateDecisionModal } from './create-decision-modal';
import { DecisionDetailSlideOver } from './decision-detail-slide-over';
import { api } from '../../lib/api-client';
import { cn } from '../../lib/utils';

interface DecisionsViewProps {
  projectId: string;
}

const CATEGORIES = [
  { value: 'all', label: 'All Categories', icon: '📋' },
  { value: 'design', label: 'Design', icon: '🎨' },
  { value: 'technical', label: 'Technical', icon: '⚙️' },
  { value: 'pricing', label: 'Pricing', icon: '💰' },
  { value: 'timeline', label: 'Timeline', icon: '📅' },
  { value: 'scope', label: 'Scope', icon: '📦' },
  { value: 'business', label: 'Business', icon: '💼' },
  { value: 'other', label: 'Other', icon: '📋' },
];

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active', color: 'bg-green-100 text-green-700' },
  { value: 'superseded', label: 'Superseded', color: 'bg-gray-100 text-gray-700' },
  { value: 'reversed', label: 'Reversed', color: 'bg-red-100 text-red-700' },
];

export function DecisionsView({ projectId }: DecisionsViewProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'timeline'>('grid');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('active');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedDecisionId, setSelectedDecisionId] = useState<string | null>(null);

  // Fetch decisions
  const { data, isLoading } = useQuery({
    queryKey: ['decisions', projectId, categoryFilter, statusFilter],
    queryFn: () => api.decisions.list({
      projectId,
      category: categoryFilter !== 'all' ? categoryFilter : undefined,
      status: statusFilter,
    }),
  });

  // Fetch by category for grid view
  const { data: categorizedData } = useQuery({
    queryKey: ['decisions-by-category', projectId, statusFilter],
    queryFn: () => api.decisions.byCategory({ projectId, status: statusFilter }),
    enabled: viewMode === 'grid' && categoryFilter === 'all',
  });

  const decisions = data?.decisions || [];

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-amber-500" />
          <h1 className="text-xl font-semibold">Decisions</h1>
          <Badge variant="secondary">{data?.total || 0}</Badge>
        </div>

        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex border rounded">
            <button
              onClick={() => setViewMode('grid')}
              className={cn(
                'p-2',
                viewMode === 'grid' && 'bg-gray-100 dark:bg-gray-800'
              )}
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('timeline')}
              className={cn(
                'p-2',
                viewMode === 'timeline' && 'bg-gray-100 dark:bg-gray-800'
              )}
            >
              <Clock className="w-4 h-4" />
            </button>
          </div>

          <Button onClick={() => setShowCreateModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Record Decision
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 p-4 border-b bg-gray-50 dark:bg-gray-900">
        {/* Category filter */}
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((cat) => (
              <SelectItem key={cat.value} value={cat.value}>
                <span className="flex items-center gap-2">
                  <span>{cat.icon}</span>
                  <span>{cat.label}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Status filter */}
        <div className="flex gap-1">
          {STATUS_OPTIONS.map((status) => (
            <button
              key={status.value}
              onClick={() => setStatusFilter(status.value)}
              className={cn(
                'px-3 py-1.5 rounded-full text-sm transition-colors',
                statusFilter === status.value
                  ? status.color
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              )}
            >
              {status.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-40 bg-gray-100 animate-pulse rounded-lg" />
            ))}
          </div>
        ) : viewMode === 'timeline' ? (
          <DecisionTimeline
            decisions={decisions}
            onDecisionClick={setSelectedDecisionId}
          />
        ) : categoryFilter === 'all' && categorizedData ? (
          // Grouped by category view
          <div className="space-y-8">
            {CATEGORIES.filter(c => c.value !== 'all').map((category) => {
              const categoryDecisions = categorizedData[category.value] || [];
              if (categoryDecisions.length === 0) return null;

              return (
                <div key={category.value}>
                  <h2 className="flex items-center gap-2 text-lg font-semibold mb-4">
                    <span>{category.icon}</span>
                    <span>{category.label}</span>
                    <Badge variant="secondary">{categoryDecisions.length}</Badge>
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {categoryDecisions.map((decision: any) => (
                      <DecisionCard
                        key={decision.id}
                        decision={decision}
                        onClick={() => setSelectedDecisionId(decision.id)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          // Flat grid view
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {decisions.map((decision: any) => (
              <DecisionCard
                key={decision.id}
                decision={decision}
                onClick={() => setSelectedDecisionId(decision.id)}
              />
            ))}
          </div>
        )}

        {!isLoading && decisions.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <Zap className="w-12 h-12 mx-auto mb-4 opacity-30" />
            <p className="text-lg">No decisions recorded yet</p>
            <p className="mt-2 text-sm">
              Record important decisions to keep track of the "why" behind your choices
            </p>
            <Button className="mt-4" onClick={() => setShowCreateModal(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Record First Decision
            </Button>
          </div>
        )}
      </div>

      {/* Create modal */}
      <CreateDecisionModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        projectId={projectId}
      />

      {/* Detail slide-over */}
      <DecisionDetailSlideOver
        decisionId={selectedDecisionId}
        onClose={() => setSelectedDecisionId(null)}
      />
    </div>
  );
}
```

### 2.2 Decision Card

```tsx
// src/components/decisions/decision-card.tsx
import { Zap, MessageSquare, Calendar, User, ArrowRight } from 'lucide-react';
import { Badge } from '../ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { formatRelativeTime, cn } from '../../lib/utils';

interface DecisionCardProps {
  decision: {
    id: string;
    title: string;
    description: string;
    category: string;
    status: string;
    decidedAt: string;
    decidedBy?: {
      id: string;
      displayName: string;
      avatarUrl?: string;
    };
    sourceMessageId?: string;
    tags?: string[];
  };
  onClick: () => void;
}

const CATEGORY_CONFIG: Record<string, { icon: string; color: string }> = {
  design: { icon: '🎨', color: 'bg-pink-100 text-pink-700' },
  technical: { icon: '⚙️', color: 'bg-blue-100 text-blue-700' },
  pricing: { icon: '💰', color: 'bg-green-100 text-green-700' },
  timeline: { icon: '📅', color: 'bg-purple-100 text-purple-700' },
  scope: { icon: '📦', color: 'bg-orange-100 text-orange-700' },
  business: { icon: '💼', color: 'bg-indigo-100 text-indigo-700' },
  other: { icon: '📋', color: 'bg-gray-100 text-gray-700' },
};

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  active: { label: 'Active', color: 'bg-green-100 text-green-700 border-green-200' },
  superseded: { label: 'Superseded', color: 'bg-gray-100 text-gray-500 border-gray-200' },
  reversed: { label: 'Reversed', color: 'bg-red-100 text-red-700 border-red-200' },
};

export function DecisionCard({ decision, onClick }: DecisionCardProps) {
  const categoryConfig = CATEGORY_CONFIG[decision.category] || CATEGORY_CONFIG.other;
  const statusConfig = STATUS_CONFIG[decision.status] || STATUS_CONFIG.active;

  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left p-4 rounded-lg border transition-all',
        'hover:shadow-md hover:border-amber-300',
        decision.status === 'superseded' && 'opacity-60',
        decision.status === 'reversed' && 'border-red-200'
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <Badge variant="secondary" className={cn('text-xs', categoryConfig.color)}>
          {categoryConfig.icon} {decision.category}
        </Badge>
        
        {decision.status !== 'active' && (
          <Badge variant="outline" className={cn('text-xs', statusConfig.color)}>
            {statusConfig.label}
          </Badge>
        )}
      </div>

      {/* Title */}
      <h3 className="font-semibold text-sm mb-2 line-clamp-2">
        {decision.title}
      </h3>

      {/* Description preview */}
      <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2 mb-3">
        {decision.description}
      </p>

      {/* Tags */}
      {decision.tags && decision.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {decision.tags.slice(0, 3).map((tag) => (
            <Badge key={tag} variant="outline" className="text-xs">
              {tag}
            </Badge>
          ))}
          {decision.tags.length > 3 && (
            <Badge variant="outline" className="text-xs">
              +{decision.tags.length - 3}
            </Badge>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t">
        <div className="flex items-center gap-3">
          {/* Decided by */}
          {decision.decidedBy && (
            <div className="flex items-center gap-1">
              <Avatar className="w-4 h-4">
                <AvatarImage src={decision.decidedBy.avatarUrl} />
                <AvatarFallback className="text-[8px]">
                  {decision.decidedBy.displayName.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <span>{decision.decidedBy.displayName}</span>
            </div>
          )}

          {/* Source indicator */}
          {decision.sourceMessageId && (
            <MessageSquare className="w-3 h-3 text-blue-500" title="From conversation" />
          )}
        </div>

        {/* Date */}
        <span>{formatRelativeTime(decision.decidedAt)}</span>
      </div>
    </button>
  );
}
```

### 2.3 Decision Timeline

```tsx
// src/components/decisions/decision-timeline.tsx
import { format } from 'date-fns';
import { Zap, ArrowRight } from 'lucide-react';
import { Badge } from '../ui/badge';
import { cn } from '../../lib/utils';

interface DecisionTimelineProps {
  decisions: any[];
  onDecisionClick: (id: string) => void;
}

export function DecisionTimeline({ decisions, onDecisionClick }: DecisionTimelineProps) {
  // Group decisions by month
  const grouped = decisions.reduce((acc, decision) => {
    const monthKey = format(new Date(decision.decidedAt), 'MMMM yyyy');
    if (!acc[monthKey]) {
      acc[monthKey] = [];
    }
    acc[monthKey].push(decision);
    return acc;
  }, {} as Record<string, typeof decisions>);

  return (
    <div className="space-y-8">
      {Object.entries(grouped).map(([month, monthDecisions]) => (
        <div key={month}>
          <h3 className="text-sm font-medium text-gray-500 mb-4">{month}</h3>
          
          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-200 dark:bg-gray-700" />

            {/* Decision items */}
            <div className="space-y-4">
              {monthDecisions.map((decision: any) => (
                <button
                  key={decision.id}
                  onClick={() => onDecisionClick(decision.id)}
                  className="relative flex items-start gap-4 w-full text-left group"
                >
                  {/* Timeline dot */}
                  <div className={cn(
                    'relative z-10 w-8 h-8 rounded-full flex items-center justify-center',
                    'bg-amber-100 text-amber-600 dark:bg-amber-900',
                    'group-hover:ring-2 group-hover:ring-amber-300 transition-all'
                  )}>
                    <Zap className="w-4 h-4" />
                  </div>

                  {/* Content */}
                  <div className={cn(
                    'flex-1 p-4 rounded-lg border bg-white dark:bg-gray-900',
                    'group-hover:border-amber-300 group-hover:shadow-sm transition-all',
                    decision.status === 'superseded' && 'opacity-60'
                  )}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Badge variant="secondary" className="text-xs mb-1">
                          {decision.category}
                        </Badge>
                        <h4 className="font-medium">{decision.title}</h4>
                        <p className="text-sm text-gray-600 mt-1 line-clamp-2">
                          {decision.description}
                        </p>
                      </div>
                      <span className="text-xs text-gray-500 whitespace-nowrap">
                        {format(new Date(decision.decidedAt), 'MMM d')}
                      </span>
                    </div>

                    {/* Superseded indicator */}
                    {decision.status === 'superseded' && decision.supersededBy && (
                      <div className="flex items-center gap-2 mt-2 text-xs text-gray-500">
                        <ArrowRight className="w-3 h-3" />
                        <span>Superseded by newer decision</span>
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
```

### 2.4 Decision Detail Slide-Over

```tsx
// src/components/decisions/decision-detail-slide-over.tsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '../ui/sheet';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import {
  Zap,
  MessageSquare,
  Link as LinkIcon,
  ArrowRight,
  RotateCcw,
  Pencil,
  MoreHorizontal,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { api } from '../../lib/api-client';
import { formatDate, cn } from '../../lib/utils';

interface DecisionDetailSlideOverProps {
  decisionId: string | null;
  onClose: () => void;
}

export function DecisionDetailSlideOver({ decisionId, onClose }: DecisionDetailSlideOverProps) {
  const queryClient = useQueryClient();

  const { data: decision, isLoading } = useQuery({
    queryKey: ['decision', decisionId],
    queryFn: () => api.decisions.getDetails(decisionId!),
    enabled: !!decisionId,
  });

  const reverseMutation = useMutation({
    mutationFn: (reason: string) => api.decisions.reverse(decisionId!, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['decision', decisionId] });
      queryClient.invalidateQueries({ queryKey: ['decisions'] });
    },
  });

  const handleReverse = () => {
    const reason = prompt('Why is this decision being reversed?');
    if (reason) {
      reverseMutation.mutate(reason);
    }
  };

  return (
    <Sheet open={!!decisionId} onOpenChange={() => onClose()}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        {isLoading || !decision ? (
          <div className="space-y-4">
            <div className="h-8 bg-gray-200 animate-pulse rounded" />
            <div className="h-32 bg-gray-100 animate-pulse rounded" />
          </div>
        ) : (
          <>
            <SheetHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="w-5 h-5 text-amber-500" />
                  <Badge variant="secondary">
                    {decision.category}
                  </Badge>
                  {decision.status !== 'active' && (
                    <Badge variant={decision.status === 'reversed' ? 'destructive' : 'secondary'}>
                      {decision.status}
                    </Badge>
                  )}
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm">
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem>
                      <Pencil className="w-4 h-4 mr-2" />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <ArrowRight className="w-4 h-4 mr-2" />
                      Supersede with new decision
                    </DropdownMenuItem>
                    {decision.status === 'active' && (
                      <DropdownMenuItem 
                        onClick={handleReverse}
                        className="text-red-600"
                      >
                        <RotateCcw className="w-4 h-4 mr-2" />
                        Reverse decision
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <SheetTitle className="text-xl mt-4">
                {decision.title}
              </SheetTitle>
            </SheetHeader>

            <div className="mt-6 space-y-6">
              {/* Decision info */}
              <div className="flex items-center gap-4 text-sm text-gray-500">
                {decision.decidedByUser && (
                  <div className="flex items-center gap-2">
                    <Avatar className="w-6 h-6">
                      <AvatarImage src={decision.decidedByUser.avatarUrl} />
                      <AvatarFallback>
                        {decision.decidedByUser.displayName.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <span>Decided by {decision.decidedByUser.displayName}</span>
                  </div>
                )}
                <span>•</span>
                <span>{formatDate(decision.decidedAt)}</span>
              </div>

              {/* Description */}
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <h4 className="text-sm font-medium text-gray-500 mb-2">What was decided</h4>
                <p>{decision.description}</p>
              </div>

              {/* Context */}
              {decision.context && (
                <div className="prose prose-sm dark:prose-invert max-w-none">
                  <h4 className="text-sm font-medium text-gray-500 mb-2">Context & reasoning</h4>
                  <p className="text-gray-600">{decision.context}</p>
                </div>
              )}

              {/* Source message */}
              {decision.sourceMessage && (
                <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                  <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
                    <MessageSquare className="w-4 h-4" />
                    <span>From conversation in #{decision.channel?.name}</span>
                  </div>
                  <blockquote className="border-l-2 border-gray-300 pl-3 text-sm">
                    <p>{decision.sourceMessage.content}</p>
                    <footer className="text-xs text-gray-400 mt-1">
                      — {decision.sourceMessage.user?.displayName}
                    </footer>
                  </blockquote>
                  <Button variant="link" size="sm" className="p-0 h-auto mt-2">
                    <LinkIcon className="w-3 h-3 mr-1" />
                    View in chat
                  </Button>
                </div>
              )}

              {/* Related messages */}
              {decision.relatedMessages && decision.relatedMessages.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-gray-500 mb-2">
                    Related discussion ({decision.relatedMessages.length} messages)
                  </h4>
                  <div className="space-y-2">
                    {decision.relatedMessages.slice(0, 3).map((msg: any) => (
                      <div 
                        key={msg.id}
                        className="text-sm border-l-2 border-gray-200 pl-3 py-1"
                      >
                        <span className="font-medium">{msg.user?.displayName}: </span>
                        <span className="text-gray-600">{msg.content}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Superseded by */}
              {decision.supersededByDecision && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950 rounded-lg">
                  <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
                    <ArrowRight className="w-4 h-4" />
                    <span className="font-medium">Superseded by:</span>
                  </div>
                  <p className="mt-1 text-sm">{decision.supersededByDecision.title}</p>
                </div>
              )}

              {/* Tags */}
              {decision.tags && decision.tags.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-gray-500 mb-2">Tags</h4>
                  <div className="flex flex-wrap gap-2">
                    {decision.tags.map((tag: string) => (
                      <Badge key={tag} variant="outline">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Activity */}
              {decision.activities && decision.activities.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-gray-500 mb-2">Activity</h4>
                  <div className="space-y-2 text-sm text-gray-500">
                    {decision.activities.map((activity: any) => (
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
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
```

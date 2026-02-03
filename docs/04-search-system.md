# Component Deep-Dive: Search System

## Overview

The search system provides unified full-text search across messages, tasks, notes, decisions, and files. It uses PostgreSQL's built-in full-text search for MVP with optional Meilisearch integration for scale.

---

## 1. Backend Implementation

### 1.1 Search Service

```typescript
// src/services/search-service.ts
import { db } from '../db';
import { sql } from 'kysely';

export type SearchableType = 'message' | 'task' | 'note' | 'decision' | 'file';

export interface SearchQuery {
  query: string;
  projectId?: string;
  channelId?: string;
  types?: SearchableType[];
  userId?: string;
  dateRange?: {
    start?: Date;
    end?: Date;
  };
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  type: SearchableType;
  id: string;
  score: number;
  highlight: string;
  title?: string;
  content?: string;
  createdAt: Date;
  context: {
    projectId?: string;
    projectName?: string;
    channelId?: string;
    channelName?: string;
    userId?: string;
    userName?: string;
    userAvatarUrl?: string;
  };
  metadata?: Record<string, any>;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  query: string;
  took: number; // milliseconds
  facets?: {
    types: { type: SearchableType; count: number }[];
    channels?: { id: string; name: string; count: number }[];
    users?: { id: string; name: string; count: number }[];
  };
}

export class SearchService {
  /**
   * Unified search across all entity types
   */
  async search(
    userId: string,
    query: SearchQuery
  ): Promise<SearchResponse> {
    const startTime = Date.now();
    
    // Validate and sanitize query
    const sanitizedQuery = this.sanitizeQuery(query.query);
    
    if (!sanitizedQuery || sanitizedQuery.length < 2) {
      return {
        results: [],
        total: 0,
        query: query.query,
        took: Date.now() - startTime,
      };
    }

    // Get user's accessible projects
    const accessibleProjects = await this.getAccessibleProjects(userId, query.projectId);
    
    if (accessibleProjects.length === 0) {
      return {
        results: [],
        total: 0,
        query: query.query,
        took: Date.now() - startTime,
      };
    }

    // Determine which types to search
    const typesToSearch = query.types || ['message', 'task', 'note', 'decision', 'file'];
    
    // Execute parallel searches
    const searchPromises: Promise<SearchResult[]>[] = [];
    
    if (typesToSearch.includes('message')) {
      searchPromises.push(this.searchMessages(sanitizedQuery, accessibleProjects, query));
    }
    if (typesToSearch.includes('task')) {
      searchPromises.push(this.searchTasks(sanitizedQuery, accessibleProjects, query));
    }
    if (typesToSearch.includes('note')) {
      searchPromises.push(this.searchNotes(sanitizedQuery, accessibleProjects, query));
    }
    if (typesToSearch.includes('decision')) {
      searchPromises.push(this.searchDecisions(sanitizedQuery, accessibleProjects, query));
    }
    if (typesToSearch.includes('file')) {
      searchPromises.push(this.searchFiles(sanitizedQuery, accessibleProjects, query));
    }

    const searchResults = await Promise.all(searchPromises);
    
    // Merge and sort results by score
    let allResults = searchResults
      .flat()
      .sort((a, b) => b.score - a.score);

    // Calculate total before pagination
    const total = allResults.length;

    // Apply pagination
    const limit = query.limit || 20;
    const offset = query.offset || 0;
    allResults = allResults.slice(offset, offset + limit);

    // Calculate facets
    const facets = this.calculateFacets(searchResults.flat());

    return {
      results: allResults,
      total,
      query: query.query,
      took: Date.now() - startTime,
      facets,
    };
  }

  /**
   * Search messages using PostgreSQL full-text search
   */
  private async searchMessages(
    query: string,
    projectIds: string[],
    options: SearchQuery
  ): Promise<SearchResult[]> {
    const tsQuery = this.toTsQuery(query);
    
    const results = await db
      .selectFrom('messages as m')
      .innerJoin('channels as c', 'c.id', 'm.channelId')
      .innerJoin('projects as p', 'p.id', 'c.projectId')
      .innerJoin('users as u', 'u.id', 'm.userId')
      .select([
        'm.id',
        'm.content',
        'm.createdAt',
        'm.channelId',
        'c.name as channelName',
        'p.id as projectId',
        'p.name as projectName',
        'u.id as oderId',
        'u.displayName as userName',
        'u.avatarUrl as userAvatarUrl',
        sql<number>`ts_rank(m.search_vector, to_tsquery('english', ${tsQuery}))`.as('score'),
        sql<string>`ts_headline('english', m.content, to_tsquery('english', ${tsQuery}), 
          'StartSel=<mark>, StopSel=</mark>, MaxWords=50, MinWords=20')`.as('highlight'),
      ])
      .where('c.projectId', 'in', projectIds)
      .where('m.deletedAt', 'is', null)
      .where(sql`m.search_vector @@ to_tsquery('english', ${tsQuery})`)
      .$if(!!options.channelId, (qb) => qb.where('m.channelId', '=', options.channelId!))
      .$if(!!options.userId, (qb) => qb.where('m.userId', '=', options.userId!))
      .$if(!!options.dateRange?.start, (qb) => 
        qb.where('m.createdAt', '>=', options.dateRange!.start!))
      .$if(!!options.dateRange?.end, (qb) => 
        qb.where('m.createdAt', '<=', options.dateRange!.end!))
      .orderBy('score', 'desc')
      .limit(100) // Get more than needed for merging
      .execute();

    return results.map(r => ({
      type: 'message' as const,
      id: r.id,
      score: r.score,
      highlight: r.highlight,
      content: r.content,
      createdAt: r.createdAt,
      context: {
        projectId: r.projectId,
        projectName: r.projectName,
        channelId: r.channelId,
        channelName: r.channelName,
        userId: r.userId,
        userName: r.userName,
        userAvatarUrl: r.userAvatarUrl,
      },
    }));
  }

  /**
   * Search tasks
   */
  private async searchTasks(
    query: string,
    projectIds: string[],
    options: SearchQuery
  ): Promise<SearchResult[]> {
    const tsQuery = this.toTsQuery(query);
    
    // Build search vector from title and description
    const searchVector = sql`
      setweight(to_tsvector('english', coalesce(t.title, '')), 'A') ||
      setweight(to_tsvector('english', coalesce(t.description, '')), 'B')
    `;
    
    const results = await db
      .selectFrom('tasks as t')
      .innerJoin('projects as p', 'p.id', 't.projectId')
      .leftJoin('users as u', 'u.id', 't.assigneeId')
      .leftJoin('users as creator', 'creator.id', 't.createdBy')
      .select([
        't.id',
        't.title',
        't.description',
        't.status',
        't.priority',
        't.dueDate',
        't.createdAt',
        'p.id as projectId',
        'p.name as projectName',
        'u.id as assigneeId',
        'u.displayName as assigneeName',
        'creator.displayName as creatorName',
        sql<number>`ts_rank(${searchVector}, to_tsquery('english', ${tsQuery}))`.as('score'),
        sql<string>`ts_headline('english', t.title || ' ' || coalesce(t.description, ''), 
          to_tsquery('english', ${tsQuery}), 
          'StartSel=<mark>, StopSel=</mark>, MaxWords=50')`.as('highlight'),
      ])
      .where('t.projectId', 'in', projectIds)
      .where(sql`${searchVector} @@ to_tsquery('english', ${tsQuery})`)
      .$if(!!options.userId, (qb) => qb.where('t.assigneeId', '=', options.userId!))
      .$if(!!options.dateRange?.start, (qb) => 
        qb.where('t.createdAt', '>=', options.dateRange!.start!))
      .$if(!!options.dateRange?.end, (qb) => 
        qb.where('t.createdAt', '<=', options.dateRange!.end!))
      .orderBy('score', 'desc')
      .limit(100)
      .execute();

    return results.map(r => ({
      type: 'task' as const,
      id: r.id,
      score: r.score * 1.2, // Boost tasks slightly
      highlight: r.highlight,
      title: r.title,
      content: r.description,
      createdAt: r.createdAt,
      context: {
        projectId: r.projectId,
        projectName: r.projectName,
        userId: r.assigneeId,
        userName: r.assigneeName,
      },
      metadata: {
        status: r.status,
        priority: r.priority,
        dueDate: r.dueDate,
      },
    }));
  }

  /**
   * Search notes
   */
  private async searchNotes(
    query: string,
    projectIds: string[],
    options: SearchQuery
  ): Promise<SearchResult[]> {
    const tsQuery = this.toTsQuery(query);
    
    const searchVector = sql`
      setweight(to_tsvector('english', coalesce(n.title, '')), 'A') ||
      setweight(to_tsvector('english', coalesce(n.content, '')), 'B')
    `;
    
    const results = await db
      .selectFrom('notes as n')
      .innerJoin('projects as p', 'p.id', 'n.projectId')
      .leftJoin('users as u', 'u.id', 'n.createdBy')
      .select([
        'n.id',
        'n.title',
        'n.content',
        'n.folderPath',
        'n.tags',
        'n.createdAt',
        'p.id as projectId',
        'p.name as projectName',
        'u.id as userId',
        'u.displayName as userName',
        sql<number>`ts_rank(${searchVector}, to_tsquery('english', ${tsQuery}))`.as('score'),
        sql<string>`ts_headline('english', n.title || ' ' || coalesce(n.content, ''), 
          to_tsquery('english', ${tsQuery}), 
          'StartSel=<mark>, StopSel=</mark>, MaxWords=50')`.as('highlight'),
      ])
      .where('n.projectId', 'in', projectIds)
      .where(sql`${searchVector} @@ to_tsquery('english', ${tsQuery})`)
      .orderBy('score', 'desc')
      .limit(100)
      .execute();

    return results.map(r => ({
      type: 'note' as const,
      id: r.id,
      score: r.score,
      highlight: r.highlight,
      title: r.title,
      content: r.content,
      createdAt: r.createdAt,
      context: {
        projectId: r.projectId,
        projectName: r.projectName,
        userId: r.userId,
        userName: r.userName,
      },
      metadata: {
        folderPath: r.folderPath,
        tags: r.tags,
      },
    }));
  }

  /**
   * Search decisions
   */
  private async searchDecisions(
    query: string,
    projectIds: string[],
    options: SearchQuery
  ): Promise<SearchResult[]> {
    const tsQuery = this.toTsQuery(query);
    
    const searchVector = sql`
      setweight(to_tsvector('english', coalesce(d.title, '')), 'A') ||
      setweight(to_tsvector('english', coalesce(d.description, '')), 'B') ||
      setweight(to_tsvector('english', coalesce(d.context, '')), 'C')
    `;
    
    const results = await db
      .selectFrom('decisions as d')
      .innerJoin('projects as p', 'p.id', 'd.projectId')
      .leftJoin('users as u', 'u.id', 'd.decidedBy')
      .leftJoin('channels as c', 'c.id', 'd.channelId')
      .select([
        'd.id',
        'd.title',
        'd.description',
        'd.context',
        'd.category',
        'd.decidedAt',
        'd.createdAt',
        'p.id as projectId',
        'p.name as projectName',
        'c.id as channelId',
        'c.name as channelName',
        'u.id as userId',
        'u.displayName as userName',
        sql<number>`ts_rank(${searchVector}, to_tsquery('english', ${tsQuery}))`.as('score'),
        sql<string>`ts_headline('english', d.title || ' ' || coalesce(d.description, ''), 
          to_tsquery('english', ${tsQuery}), 
          'StartSel=<mark>, StopSel=</mark>, MaxWords=50')`.as('highlight'),
      ])
      .where('d.projectId', 'in', projectIds)
      .where('d.status', '=', 'active')
      .where(sql`${searchVector} @@ to_tsquery('english', ${tsQuery})`)
      .orderBy('score', 'desc')
      .limit(100)
      .execute();

    return results.map(r => ({
      type: 'decision' as const,
      id: r.id,
      score: r.score * 1.3, // Boost decisions more
      highlight: r.highlight,
      title: r.title,
      content: r.description,
      createdAt: r.createdAt,
      context: {
        projectId: r.projectId,
        projectName: r.projectName,
        channelId: r.channelId,
        channelName: r.channelName,
        userId: r.userId,
        userName: r.userName,
      },
      metadata: {
        category: r.category,
        decidedAt: r.decidedAt,
      },
    }));
  }

  /**
   * Search files by name
   */
  private async searchFiles(
    query: string,
    projectIds: string[],
    options: SearchQuery
  ): Promise<SearchResult[]> {
    // For files, we search by name using ILIKE (simpler than FTS)
    const searchPattern = `%${query.toLowerCase()}%`;
    
    const results = await db
      .selectFrom('files as f')
      .innerJoin('projects as p', 'p.id', 'f.projectId')
      .leftJoin('users as u', 'u.id', 'f.uploadedBy')
      .select([
        'f.id',
        'f.originalName',
        'f.mimeType',
        'f.sizeBytes',
        'f.folderPath',
        'f.thumbnailKey',
        'f.createdAt',
        'p.id as projectId',
        'p.name as projectName',
        'u.id as userId',
        'u.displayName as userName',
      ])
      .where('f.projectId', 'in', projectIds)
      .where('f.deletedAt', 'is', null)
      .where('f.status', '=', 'ready')
      .where(sql`lower(f.original_name) like ${searchPattern}`)
      .orderBy('f.createdAt', 'desc')
      .limit(100)
      .execute();

    return results.map(r => ({
      type: 'file' as const,
      id: r.id,
      score: 0.5, // Files get lower base score
      highlight: this.highlightMatch(r.originalName, query),
      title: r.originalName,
      createdAt: r.createdAt,
      context: {
        projectId: r.projectId,
        projectName: r.projectName,
        userId: r.userId,
        userName: r.userName,
      },
      metadata: {
        mimeType: r.mimeType,
        sizeBytes: r.sizeBytes,
        folderPath: r.folderPath,
        thumbnailKey: r.thumbnailKey,
      },
    }));
  }

  /**
   * Quick search for autocomplete (faster, limited results)
   */
  async quickSearch(
    userId: string,
    query: string,
    projectId?: string
  ): Promise<SearchResult[]> {
    if (!query || query.length < 2) {
      return [];
    }

    const results = await this.search(userId, {
      query,
      projectId,
      limit: 10,
    });

    return results.results;
  }

  /**
   * Search within a specific channel
   */
  async searchChannel(
    userId: string,
    channelId: string,
    query: string,
    options: { limit?: number; offset?: number } = {}
  ): Promise<SearchResponse> {
    // Verify channel access
    const channel = await db.channels.findById(channelId);
    if (!channel) {
      throw new NotFoundError('Channel not found');
    }

    const hasAccess = await db.projectMemberships.exists({
      projectId: channel.projectId,
      userId,
    });

    if (!hasAccess) {
      throw new ForbiddenError('No access to channel');
    }

    return this.search(userId, {
      query,
      projectId: channel.projectId,
      channelId,
      types: ['message'],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Helper methods

  private sanitizeQuery(query: string): string {
    // Remove special characters that could break FTS
    return query
      .replace(/[^\w\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private toTsQuery(query: string): string {
    // Convert space-separated words to tsquery format
    // "blue hoodie" -> "blue & hoodie"
    const words = query.split(/\s+/).filter(w => w.length >= 2);
    
    if (words.length === 0) {
      return '';
    }

    // Add prefix matching for partial words
    return words.map(w => `${w}:*`).join(' & ');
  }

  private highlightMatch(text: string, query: string): string {
    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
  }

  private async getAccessibleProjects(userId: string, projectId?: string): Promise<string[]> {
    let query = db
      .selectFrom('project_memberships')
      .select('projectId')
      .where('userId', '=', userId);

    if (projectId) {
      query = query.where('projectId', '=', projectId);
    }

    const memberships = await query.execute();
    return memberships.map(m => m.projectId);
  }

  private calculateFacets(results: SearchResult[]) {
    // Count by type
    const typeCounts = new Map<SearchableType, number>();
    const channelCounts = new Map<string, { id: string; name: string; count: number }>();
    const userCounts = new Map<string, { id: string; name: string; count: number }>();

    for (const result of results) {
      // Type facet
      typeCounts.set(result.type, (typeCounts.get(result.type) || 0) + 1);

      // Channel facet
      if (result.context.channelId && result.context.channelName) {
        const existing = channelCounts.get(result.context.channelId);
        if (existing) {
          existing.count++;
        } else {
          channelCounts.set(result.context.channelId, {
            id: result.context.channelId,
            name: result.context.channelName,
            count: 1,
          });
        }
      }

      // User facet
      if (result.context.userId && result.context.userName) {
        const existing = userCounts.get(result.context.userId);
        if (existing) {
          existing.count++;
        } else {
          userCounts.set(result.context.userId, {
            id: result.context.userId,
            name: result.context.userName,
            count: 1,
          });
        }
      }
    }

    return {
      types: Array.from(typeCounts.entries())
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count),
      channels: Array.from(channelCounts.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
      users: Array.from(userCounts.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
    };
  }
}
```

### 1.2 Search API Routes

```typescript
// src/routes/search.routes.ts
import { Router } from 'express';
import { z } from 'zod';
import { SearchService } from '../services/search-service';
import { requireAuth } from '../middleware/auth';
import { validateQuery } from '../middleware/validation';

const router = Router();
const searchService = new SearchService();

const searchQuerySchema = z.object({
  q: z.string().min(1).max(200),
  projectId: z.string().uuid().optional(),
  channelId: z.string().uuid().optional(),
  types: z.string().optional(), // Comma-separated: message,task,note,decision,file
  userId: z.string().uuid().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  limit: z.coerce.number().min(1).max(100).optional(),
  offset: z.coerce.number().min(0).optional(),
});

// Global search
router.get(
  '/',
  requireAuth,
  validateQuery(searchQuerySchema),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { q, projectId, channelId, types, userId: filterUserId, startDate, endDate, limit, offset } = req.query;

      const results = await searchService.search(userId, {
        query: q as string,
        projectId: projectId as string,
        channelId: channelId as string,
        types: types ? (types as string).split(',') as any[] : undefined,
        userId: filterUserId as string,
        dateRange: startDate || endDate ? {
          start: startDate ? new Date(startDate as string) : undefined,
          end: endDate ? new Date(endDate as string) : undefined,
        } : undefined,
        limit: limit as number,
        offset: offset as number,
      });

      res.json({ data: results });
    } catch (error) {
      next(error);
    }
  }
);

// Quick search (autocomplete)
router.get(
  '/quick',
  requireAuth,
  validateQuery(z.object({
    q: z.string().min(2).max(100),
    projectId: z.string().uuid().optional(),
  })),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { q, projectId } = req.query;

      const results = await searchService.quickSearch(
        userId,
        q as string,
        projectId as string
      );

      res.json({ data: results });
    } catch (error) {
      next(error);
    }
  }
);

// Search within channel
router.get(
  '/channel/:channelId',
  requireAuth,
  validateQuery(z.object({
    q: z.string().min(1).max(200),
    limit: z.coerce.number().min(1).max(100).optional(),
    offset: z.coerce.number().min(0).optional(),
  })),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { channelId } = req.params;
      const { q, limit, offset } = req.query;

      const results = await searchService.searchChannel(
        userId,
        channelId,
        q as string,
        { limit: limit as number, offset: offset as number }
      );

      res.json({ data: results });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
```

---

## 2. Frontend Implementation

### 2.1 Search Hook

```typescript
// src/hooks/use-search.ts
import { useState, useCallback, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDebounce } from './use-debounce';
import { api } from '../lib/api-client';

interface UseSearchOptions {
  projectId?: string;
  types?: string[];
  debounceMs?: number;
  enabled?: boolean;
}

export function useSearch(options: UseSearchOptions = {}) {
  const { projectId, types, debounceMs = 300, enabled = true } = options;
  
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({
    types: types || [],
    userId: undefined as string | undefined,
    dateRange: undefined as { start?: Date; end?: Date } | undefined,
  });
  
  const debouncedQuery = useDebounce(query, debounceMs);
  
  const searchQuery = useQuery({
    queryKey: ['search', debouncedQuery, projectId, filters],
    queryFn: async () => {
      if (!debouncedQuery || debouncedQuery.length < 2) {
        return { results: [], total: 0, query: '', took: 0, facets: undefined };
      }
      
      return api.search.search({
        q: debouncedQuery,
        projectId,
        types: filters.types.length > 0 ? filters.types.join(',') : undefined,
        userId: filters.userId,
        startDate: filters.dateRange?.start?.toISOString(),
        endDate: filters.dateRange?.end?.toISOString(),
      });
    },
    enabled: enabled && debouncedQuery.length >= 2,
    staleTime: 30000, // Cache for 30 seconds
  });

  const clearSearch = useCallback(() => {
    setQuery('');
    setFilters({
      types: types || [],
      userId: undefined,
      dateRange: undefined,
    });
  }, [types]);

  const setTypeFilter = useCallback((newTypes: string[]) => {
    setFilters(prev => ({ ...prev, types: newTypes }));
  }, []);

  const setUserFilter = useCallback((userId: string | undefined) => {
    setFilters(prev => ({ ...prev, userId }));
  }, []);

  const setDateFilter = useCallback((dateRange: { start?: Date; end?: Date } | undefined) => {
    setFilters(prev => ({ ...prev, dateRange }));
  }, []);

  return {
    query,
    setQuery,
    filters,
    setTypeFilter,
    setUserFilter,
    setDateFilter,
    clearSearch,
    results: searchQuery.data?.results ?? [],
    total: searchQuery.data?.total ?? 0,
    facets: searchQuery.data?.facets,
    took: searchQuery.data?.took ?? 0,
    isLoading: searchQuery.isLoading,
    isSearching: searchQuery.isFetching,
  };
}

// Quick search hook for autocomplete
export function useQuickSearch(projectId?: string) {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 200);
  
  const searchQuery = useQuery({
    queryKey: ['quick-search', debouncedQuery, projectId],
    queryFn: () => api.search.quickSearch({ q: debouncedQuery, projectId }),
    enabled: debouncedQuery.length >= 2,
    staleTime: 30000,
  });

  return {
    query,
    setQuery,
    results: searchQuery.data ?? [],
    isLoading: searchQuery.isFetching,
    clearSearch: () => setQuery(''),
  };
}
```

### 2.2 Global Search Component

```tsx
// src/components/search/global-search.tsx
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Search, 
  X, 
  MessageSquare, 
  CheckSquare, 
  FileText, 
  Zap, 
  File,
  Calendar,
  User,
  Filter,
  Loader2,
} from 'lucide-react';
import { Dialog, DialogContent } from '../ui/dialog';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Checkbox } from '../ui/checkbox';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../ui/popover';
import { Calendar as CalendarComponent } from '../ui/calendar';
import { useSearch } from '../../hooks/use-search';
import { cn, formatRelativeTime } from '../../lib/utils';

interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
  projectId?: string;
}

const TYPE_CONFIG = {
  message: { icon: MessageSquare, label: 'Messages', color: 'bg-gray-100 text-gray-700' },
  task: { icon: CheckSquare, label: 'Tasks', color: 'bg-blue-100 text-blue-700' },
  note: { icon: FileText, label: 'Notes', color: 'bg-green-100 text-green-700' },
  decision: { icon: Zap, label: 'Decisions', color: 'bg-amber-100 text-amber-700' },
  file: { icon: File, label: 'Files', color: 'bg-purple-100 text-purple-700' },
};

export function GlobalSearch({ open, onClose, projectId }: GlobalSearchProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [showFilters, setShowFilters] = useState(false);

  const {
    query,
    setQuery,
    filters,
    setTypeFilter,
    setDateFilter,
    results,
    total,
    facets,
    took,
    isLoading,
    isSearching,
    clearSearch,
  } = useSearch({ projectId });

  // Focus input when dialog opens
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  // Keyboard shortcut to open (⌘K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (!open) {
          // Open would be handled by parent
        }
      }
      if (e.key === 'Escape' && open) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const handleResultClick = (result: SearchResult) => {
    const routes = {
      message: `/projects/${projectId}/channels/${result.context.channelId}?message=${result.id}`,
      task: `/projects/${projectId}/tasks/${result.id}`,
      note: `/projects/${projectId}/notes/${result.id}`,
      decision: `/projects/${projectId}/decisions/${result.id}`,
      file: `/projects/${projectId}/assets?file=${result.id}`,
    };

    router.push(routes[result.type]);
    onClose();
  };

  const toggleTypeFilter = (type: string) => {
    if (filters.types.includes(type)) {
      setTypeFilter(filters.types.filter(t => t !== type));
    } else {
      setTypeFilter([...filters.types, type]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl p-0 gap-0 overflow-hidden">
        {/* Search input */}
        <div className="flex items-center border-b px-4">
          <Search className="w-5 h-5 text-gray-400 mr-3" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search messages, tasks, notes, decisions, files..."
            className="flex-1 border-0 focus-visible:ring-0 text-lg py-6"
          />
          {query && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearSearch();
                inputRef.current?.focus();
              }}
            >
              <X className="w-4 h-4" />
            </Button>
          )}
          {isSearching && <Loader2 className="w-5 h-5 animate-spin text-gray-400" />}
        </div>

        {/* Filters bar */}
        <div className="flex items-center gap-2 px-4 py-2 border-b bg-gray-50 dark:bg-gray-900">
          {/* Type filters */}
          <div className="flex items-center gap-1">
            {Object.entries(TYPE_CONFIG).map(([type, config]) => {
              const isActive = filters.types.length === 0 || filters.types.includes(type);
              const count = facets?.types.find(t => t.type === type)?.count || 0;
              
              return (
                <button
                  key={type}
                  onClick={() => toggleTypeFilter(type)}
                  className={cn(
                    'flex items-center gap-1.5 px-2 py-1 rounded text-sm transition-colors',
                    isActive 
                      ? config.color 
                      : 'bg-gray-100 text-gray-400 dark:bg-gray-800'
                  )}
                >
                  <config.icon className="w-3.5 h-3.5" />
                  <span>{config.label}</span>
                  {count > 0 && (
                    <Badge variant="secondary" className="ml-1 h-5 px-1.5">
                      {count}
                    </Badge>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex-1" />

          {/* Date filter */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm">
                <Calendar className="w-4 h-4 mr-2" />
                {filters.dateRange ? 'Date filtered' : 'Any time'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <div className="p-2 space-y-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start"
                  onClick={() => setDateFilter(undefined)}
                >
                  Any time
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start"
                  onClick={() => setDateFilter({
                    start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
                  })}
                >
                  Last 7 days
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start"
                  onClick={() => setDateFilter({
                    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
                  })}
                >
                  Last 30 days
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto">
          {query.length < 2 ? (
            <div className="p-8 text-center text-gray-500">
              <Search className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p>Type at least 2 characters to search</p>
              <p className="text-sm mt-2">
                Press <kbd className="px-1.5 py-0.5 bg-gray-100 rounded text-xs">⌘K</kbd> anytime to search
              </p>
            </div>
          ) : isLoading ? (
            <div className="p-8 text-center">
              <Loader2 className="w-8 h-8 mx-auto animate-spin text-gray-400" />
            </div>
          ) : results.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              <p>No results found for "{query}"</p>
              <p className="text-sm mt-2">Try different keywords or filters</p>
            </div>
          ) : (
            <div className="divide-y">
              {results.map((result) => (
                <SearchResultItem
                  key={`${result.type}-${result.id}`}
                  result={result}
                  onClick={() => handleResultClick(result)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {results.length > 0 && (
          <div className="flex items-center justify-between px-4 py-2 border-t bg-gray-50 dark:bg-gray-900 text-sm text-gray-500">
            <span>{total} results found</span>
            <span>{took}ms</span>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface SearchResultItemProps {
  result: SearchResult;
  onClick: () => void;
}

function SearchResultItem({ result, onClick }: SearchResultItemProps) {
  const config = TYPE_CONFIG[result.type];
  const Icon = config.icon;

  return (
    <button
      onClick={onClick}
      className="w-full flex items-start gap-3 p-4 hover:bg-gray-50 dark:hover:bg-gray-900 text-left transition-colors"
    >
      {/* Type icon */}
      <div className={cn('p-2 rounded', config.color)}>
        <Icon className="w-4 h-4" />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Title */}
        {result.title && (
          <p className="font-medium truncate">{result.title}</p>
        )}

        {/* Highlighted content */}
        <p
          className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2 mt-0.5"
          dangerouslySetInnerHTML={{ __html: result.highlight }}
        />

        {/* Meta */}
        <div className="flex items-center gap-2 mt-2 text-xs text-gray-500">
          {result.context.userName && (
            <span>{result.context.userName}</span>
          )}
          {result.context.channelName && (
            <>
              <span>•</span>
              <span>#{result.context.channelName}</span>
            </>
          )}
          <span>•</span>
          <span>{formatRelativeTime(result.createdAt)}</span>
        </div>

        {/* Type-specific metadata */}
        {result.type === 'task' && result.metadata && (
          <div className="flex items-center gap-2 mt-2">
            <Badge variant={result.metadata.status === 'done' ? 'default' : 'secondary'}>
              {result.metadata.status}
            </Badge>
            {result.metadata.dueDate && (
              <span className="text-xs text-gray-500">
                Due {formatRelativeTime(result.metadata.dueDate)}
              </span>
            )}
          </div>
        )}

        {result.type === 'decision' && result.metadata?.category && (
          <Badge variant="outline" className="mt-2">
            {result.metadata.category}
          </Badge>
        )}
      </div>
    </button>
  );
}
```

### 2.3 Search Trigger Button

```tsx
// src/components/search/search-trigger.tsx
import { useState, useEffect } from 'react';
import { Search } from 'lucide-react';
import { Button } from '../ui/button';
import { GlobalSearch } from './global-search';

interface SearchTriggerProps {
  projectId?: string;
}

export function SearchTrigger({ projectId }: SearchTriggerProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Global keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setIsOpen(true)}
        className="w-64 justify-start text-gray-500"
      >
        <Search className="w-4 h-4 mr-2" />
        <span>Search...</span>
        <kbd className="ml-auto text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded">
          ⌘K
        </kbd>
      </Button>

      <GlobalSearch
        open={isOpen}
        onClose={() => setIsOpen(false)}
        projectId={projectId}
      />
    </>
  );
}
```

### 2.4 In-Channel Search

```tsx
// src/components/search/channel-search.tsx
import { useState } from 'react';
import { Search, X, ChevronUp, ChevronDown } from 'lucide-react';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { useSearch } from '../../hooks/use-search';
import { cn } from '../../lib/utils';

interface ChannelSearchProps {
  channelId: string;
  projectId: string;
  onResultClick: (messageId: string) => void;
  onClose: () => void;
}

export function ChannelSearch({ 
  channelId, 
  projectId, 
  onResultClick, 
  onClose 
}: ChannelSearchProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  
  const { query, setQuery, results, isSearching, total } = useSearch({
    projectId,
    types: ['message'],
  });

  // Filter results to current channel
  const channelResults = results.filter(r => r.context.channelId === channelId);

  const navigateResult = (direction: 'up' | 'down') => {
    if (channelResults.length === 0) return;
    
    if (direction === 'down') {
      const newIndex = (currentIndex + 1) % channelResults.length;
      setCurrentIndex(newIndex);
      onResultClick(channelResults[newIndex].id);
    } else {
      const newIndex = currentIndex === 0 ? channelResults.length - 1 : currentIndex - 1;
      setCurrentIndex(newIndex);
      onResultClick(channelResults[newIndex].id);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && channelResults.length > 0) {
      onResultClick(channelResults[currentIndex].id);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      navigateResult('down');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      navigateResult('up');
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div className="flex items-center gap-2 p-2 bg-white dark:bg-gray-950 border-b">
      <Search className="w-4 h-4 text-gray-400" />
      
      <Input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setCurrentIndex(0);
        }}
        onKeyDown={handleKeyDown}
        placeholder="Search in channel..."
        className="flex-1 h-8 text-sm"
        autoFocus
      />

      {/* Results counter */}
      {query.length >= 2 && (
        <span className="text-sm text-gray-500 whitespace-nowrap">
          {channelResults.length > 0 
            ? `${currentIndex + 1} of ${channelResults.length}`
            : 'No results'
          }
        </span>
      )}

      {/* Navigation buttons */}
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigateResult('up')}
          disabled={channelResults.length === 0}
          className="h-8 w-8 p-0"
        >
          <ChevronUp className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigateResult('down')}
          disabled={channelResults.length === 0}
          className="h-8 w-8 p-0"
        >
          <ChevronDown className="w-4 h-4" />
        </Button>
      </div>

      <Button
        variant="ghost"
        size="sm"
        onClick={onClose}
        className="h-8 w-8 p-0"
      >
        <X className="w-4 h-4" />
      </Button>
    </div>
  );
}
```

---

## 3. Database Indexes for Search Performance

```sql
-- Full-text search indexes
CREATE INDEX idx_messages_search ON messages USING GIN(search_vector);

-- Trigram indexes for fuzzy file name search
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_files_name_trgm ON files USING GIN(lower(original_name) gin_trgm_ops);

-- Composite indexes for filtered searches
CREATE INDEX idx_messages_channel_created ON messages(channel_id, created_at DESC) 
  WHERE deleted_at IS NULL;

CREATE INDEX idx_tasks_project_status ON tasks(project_id, status) 
  WHERE status != 'cancelled';

CREATE INDEX idx_decisions_project_status ON decisions(project_id, status) 
  WHERE status = 'active';

-- Covering indexes for common queries
CREATE INDEX idx_messages_search_covering ON messages(channel_id, created_at DESC, id, content, user_id)
  WHERE deleted_at IS NULL;
```

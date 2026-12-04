'use client';

import { useCallback, useMemo } from 'react';
import type { IssuePriority, IssueType } from '@/lib/config/constants';
import { useAppDispatch, useAppSelector } from '@/store';
import {
  DEFAULT_PROJECT_FILTERS,
  resetProjectFilters,
  setProjectFilters,
  type ProjectFilterState,
} from '@/store/slices/uiSlice';

export interface FilterableIssueItem {
  key: string;
  title: string;
  type: IssueType;
  priority: IssuePriority;
  epicId: string | null;
  assignee: { id: string } | null;
}

/**
 * Connects shared per-project filter state from Redux UI slice and provides
 * memoized setters and an issue-filtering helper across Board and Backlog views.
 */
export function useProjectFilters(projectKey: string) {
  const dispatch = useAppDispatch();
  const filters = useAppSelector(
    (state) => state.ui.projectFilters[projectKey] ?? DEFAULT_PROJECT_FILTERS,
  );

  const updateFilters = useCallback(
    (patch: Partial<ProjectFilterState>) => {
      dispatch(setProjectFilters({ projectKey, patch }));
    },
    [dispatch, projectKey],
  );

  const clearFilters = useCallback(() => {
    dispatch(resetProjectFilters(projectKey));
  }, [dispatch, projectKey]);

  const filterIssues = useCallback(
    <T extends FilterableIssueItem>(issues: readonly T[], showSubtasks = true): T[] => {
      const q = filters.search.trim().toLowerCase();
      return issues.filter((issue) => {
        if (!showSubtasks && issue.type === 'subtask') return false;
        if (filters.typeFilter && issue.type !== filters.typeFilter) return false;
        if (filters.priorityFilter && issue.priority !== filters.priorityFilter) return false;
        if (filters.assigneeFilter === 'unassigned' && issue.assignee !== null) return false;
        if (
          filters.assigneeFilter &&
          filters.assigneeFilter !== 'unassigned' &&
          issue.assignee?.id !== filters.assigneeFilter
        ) {
          return false;
        }
        if (filters.epicFilter && issue.epicId !== filters.epicFilter) return false;
        if (q && !issue.key.toLowerCase().includes(q) && !issue.title.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      });
    },
    [filters],
  );

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        filters.search.trim() ||
          filters.typeFilter ||
          filters.priorityFilter ||
          filters.assigneeFilter ||
          filters.epicFilter,
      ),
    [filters],
  );

  return useMemo(
    () => ({
      filters,
      hasActiveFilters,
      updateFilters,
      clearFilters,
      filterIssues,
    }),
    [filters, hasActiveFilters, updateFilters, clearFilters, filterIssues],
  );
}

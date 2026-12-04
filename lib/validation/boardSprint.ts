import { z } from 'zod';
import { objectIdSchema } from '@/lib/validation/common';

export const boardColumnSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1, 'Column name is required').max(64),
  statusIds: z.array(z.string().trim().min(1).max(64)).min(1, 'Assign at least one status'),
  wipLimit: z.number().int().min(1).max(500).nullable().optional(),
  order: z.number().int().min(0),
});

export const boardPreferencesSchema = z.object({
  groupBy: z.enum(['none', 'assignee', 'priority', 'epic']).default('none'),
  showSubtasks: z.boolean().default(true),
  showStoryPoints: z.boolean().default(true),
});

export const createBoardSchema = z.object({
  name: z.string().trim().min(2, 'Board name must be at least 2 characters').max(100),
  type: z.enum(['kanban', 'scrum']).default('kanban'),
  columns: z.array(boardColumnSchema).min(1).max(15).optional(),
  preferences: boardPreferencesSchema.optional(),
});

export type CreateBoardInput = z.infer<typeof createBoardSchema>;

export const updateBoardSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  type: z.enum(['kanban', 'scrum']).optional(),
  columns: z.array(boardColumnSchema).min(1).max(15).optional(),
  preferences: boardPreferencesSchema.partial().optional(),
});

export type UpdateBoardInput = z.infer<typeof updateBoardSchema>;

export const moveBoardIssueSchema = z.object({
  targetStatusId: z.string().trim().min(1).max(64).optional(),
  targetSprintId: z.union([objectIdSchema, z.null()]).optional(),
  beforeIssueId: objectIdSchema.nullable().optional(),
  afterIssueId: objectIdSchema.nullable().optional(),
  targetRank: z.number().finite().optional(),
});

export type MoveBoardIssueInput = z.infer<typeof moveBoardIssueSchema>;

const baseSprintFieldsSchema = z.object({
  name: z.string().trim().min(2, 'Sprint name must be at least 2 characters').max(120),
  goal: z.string().trim().max(500).optional().default(''),
  startDate: z.union([z.coerce.date(), z.null()]).optional(),
  endDate: z.union([z.coerce.date(), z.null()]).optional(),
  capacityPoints: z.number().min(0).max(10000).nullable().optional(),
});

export const createSprintSchema = baseSprintFieldsSchema.refine(
  (s) => !s.startDate || !s.endDate || s.startDate.getTime() <= s.endDate.getTime(),
  { message: 'Sprint end date must be on or after start date', path: ['endDate'] },
);

export type CreateSprintInput = z.infer<typeof createSprintSchema>;

export const updateSprintSchema = baseSprintFieldsSchema.partial().refine(
  (s) => !s.startDate || !s.endDate || s.startDate.getTime() <= s.endDate.getTime(),
  { message: 'Sprint end date must be on or after start date', path: ['endDate'] },
);

export type UpdateSprintInput = z.infer<typeof updateSprintSchema>;

export const startSprintSchema = z
  .object({
    goal: z.string().trim().max(500).optional(),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    capacityPoints: z.number().min(0).max(10000).nullable().optional(),
  })
  .refine((s) => s.startDate.getTime() <= s.endDate.getTime(), {
    message: 'Sprint end date must be on or after start date',
    path: ['endDate'],
  });

export type StartSprintInput = z.infer<typeof startSprintSchema>;

export const completeSprintSchema = z
  .object({
    incompleteIssuesAction: z.enum(['backlog', 'next_sprint']).default('backlog'),
    targetSprintId: objectIdSchema.nullable().optional(),
  })
  .refine(
    (s) => s.incompleteIssuesAction !== 'next_sprint' || Boolean(s.targetSprintId),
    {
      message: 'Select a target planned sprint for incomplete issues',
      path: ['targetSprintId'],
    },
  );

export type CompleteSprintInput = z.infer<typeof completeSprintSchema>;

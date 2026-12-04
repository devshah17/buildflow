import { z } from 'zod';
import {
  ISSUE_LINK_TYPES,
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  STATUS_CATEGORIES,
} from '@/lib/config/constants';
import { objectIdSchema, paginationQuerySchema } from '@/lib/validation/common';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

const optionalNullableObjectId = z.union([objectIdSchema, z.null()]).optional();
const optionalNullableDate = z.union([z.coerce.date(), z.null()]).optional();

export const createIssueSchema = z.object({
  type: z.enum(ISSUE_TYPES).default('task'),
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(240),
  description: z.string().max(50000).optional().default(''),
  acceptanceCriteria: z.string().max(10000).optional().default(''),
  statusId: z.string().trim().min(1).max(64).optional(),
  priority: z.enum(ISSUE_PRIORITIES).default('medium'),
  assigneeId: optionalNullableObjectId,
  sprintId: optionalNullableObjectId,
  epicId: optionalNullableObjectId,
  parentId: optionalNullableObjectId,
  labelIds: z.array(objectIdSchema).max(20).optional().default([]),
  componentIds: z.array(objectIdSchema).max(20).optional().default([]),
  watcherIds: z.array(objectIdSchema).max(50).optional().default([]),
  storyPoints: z.number().min(0).max(1000).nullable().optional(),
  startDate: optionalNullableDate,
  dueDate: optionalNullableDate,
  estimatedMinutes: z.number().int().min(0).max(1000000).nullable().optional(),
  epicColor: z.string().regex(HEX_COLOR_REGEX, 'Invalid hex color').optional(),
});

export type CreateIssueInput = z.infer<typeof createIssueSchema>;

export const updateIssueSchema = z.object({
  type: z.enum(ISSUE_TYPES).optional(),
  title: z.string().trim().min(2).max(240).optional(),
  description: z.string().max(50000).optional(),
  acceptanceCriteria: z.string().max(10000).optional(),
  statusId: z.string().trim().min(1).max(64).optional(),
  priority: z.enum(ISSUE_PRIORITIES).optional(),
  assigneeId: optionalNullableObjectId,
  sprintId: optionalNullableObjectId,
  epicId: optionalNullableObjectId,
  parentId: optionalNullableObjectId,
  labelIds: z.array(objectIdSchema).max(20).optional(),
  componentIds: z.array(objectIdSchema).max(20).optional(),
  watcherIds: z.array(objectIdSchema).max(50).optional(),
  storyPoints: z.number().min(0).max(1000).nullable().optional(),
  startDate: optionalNullableDate,
  dueDate: optionalNullableDate,
  estimatedMinutes: z.number().int().min(0).max(1000000).nullable().optional(),
  resolution: z.string().trim().max(120).nullable().optional(),
  epicColor: z.string().regex(HEX_COLOR_REGEX, 'Invalid hex color').optional(),
});

export type UpdateIssueInput = z.infer<typeof updateIssueSchema>;

export const listIssuesQuerySchema = paginationQuerySchema.extend({
  type: z.enum(ISSUE_TYPES).optional(),
  statusId: z.string().trim().max(64).optional(),
  statusCategory: z.enum(STATUS_CATEGORIES).optional(),
  priority: z.enum(ISSUE_PRIORITIES).optional(),
  assigneeId: z.union([objectIdSchema, z.literal('unassigned')]).optional(),
  reporterId: objectIdSchema.optional(),
  epicId: objectIdSchema.optional(),
  parentId: objectIdSchema.optional(),
  sprintId: z.union([objectIdSchema, z.literal('backlog')]).optional(),
  labelId: objectIdSchema.optional(),
  componentId: objectIdSchema.optional(),
  watcherId: objectIdSchema.optional(),
});

export type ListIssuesQuery = z.infer<typeof listIssuesQuerySchema>;

export const moveIssueSchema = z.object({
  targetProjectId: z.string().trim().min(1, 'Target project is required').max(64),
  targetStatusId: z.string().trim().min(1).max(64).optional(),
});

export type MoveIssueInput = z.infer<typeof moveIssueSchema>;

export const cloneIssueSchema = z.object({
  title: z.string().trim().min(2).max(240).optional(),
  includeSubtasks: z.boolean().optional().default(false),
  includeLinks: z.boolean().optional().default(false),
});

export type CloneIssueInput = z.infer<typeof cloneIssueSchema>;

export const createCommentSchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(20000),
  parentCommentId: optionalNullableObjectId,
  mentionIds: z.array(objectIdSchema).max(30).optional().default([]),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;

export const updateCommentSchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(20000),
  mentionIds: z.array(objectIdSchema).max(30).optional(),
});

export type UpdateCommentInput = z.infer<typeof updateCommentSchema>;

export const toggleReactionSchema = z.object({
  emoji: z.string().trim().min(1).max(16),
});

export type ToggleReactionInput = z.infer<typeof toggleReactionSchema>;

export const createIssueLinkSchema = z.object({
  targetIssueIdOrKey: z.string().trim().min(1, 'Target issue is required').max(64),
  linkType: z.enum(ISSUE_LINK_TYPES),
});

export type CreateIssueLinkInput = z.infer<typeof createIssueLinkSchema>;

export const createLabelSchema = z.object({
  name: z.string().trim().min(1).max(50),
  color: z.string().regex(HEX_COLOR_REGEX, 'Color must be a 6-digit hex code').default('#4F46E5'),
  description: z.string().trim().max(200).optional(),
});

export type CreateLabelInput = z.infer<typeof createLabelSchema>;

export const updateLabelSchema = createLabelSchema.partial();

export type UpdateLabelInput = z.infer<typeof updateLabelSchema>;

export const createComponentSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).optional(),
  leadId: optionalNullableObjectId,
});

export type CreateComponentInput = z.infer<typeof createComponentSchema>;

export const updateComponentSchema = createComponentSchema.partial();

export type UpdateComponentInput = z.infer<typeof updateComponentSchema>;

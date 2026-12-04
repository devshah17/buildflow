import { z } from 'zod';
import { DEFAULT_DASHBOARD_WIDGETS, ISSUE_TYPES } from '@/lib/config/constants';
import { ALL_PERMISSIONS } from '@/lib/config/permissions';
import { objectIdSchema, paginationQuerySchema } from '@/lib/validation/common';

export const projectKeySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9]{1,9}$/, 'Project key must be 2-10 uppercase letters or numbers starting with a letter');

export const projectStatusSchema = z.enum([
  'planned',
  'active',
  'on_hold',
  'completed',
  'archived',
]);

export const createProjectSchema = z
  .object({
    name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(120),
    key: projectKeySchema,
    description: z.string().trim().max(2000).optional(),
    leadId: objectIdSchema.optional(),
    startDate: z.coerce.date().nullable().optional(),
    endDate: z.coerce.date().nullable().optional(),
    status: z.enum(['planned', 'active', 'on_hold', 'completed']).default('active'),
    category: z.string().trim().min(2).max(64).default('software'),
    avatarColor: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex code')
      .default('#4F46E5'),
    visibility: z.enum(['private', 'workspace']).default('workspace'),
    defaultBoardType: z.enum(['kanban', 'scrum']).default('kanban'),
    defaultIssueType: z.enum(ISSUE_TYPES).default('task'),
  })
  .refine(
    (data) => !data.startDate || !data.endDate || data.startDate.getTime() <= data.endDate.getTime(),
    { message: 'End date must be on or after start date', path: ['endDate'] },
  );

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(2000).optional(),
    leadId: objectIdSchema.optional(),
    startDate: z.coerce.date().nullable().optional(),
    endDate: z.coerce.date().nullable().optional(),
    status: projectStatusSchema.optional(),
    category: z.string().trim().min(2).max(64).optional(),
    avatarColor: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex code')
      .optional(),
    visibility: z.enum(['private', 'workspace']).optional(),
    settings: z
      .object({
        defaultIssueType: z.enum(ISSUE_TYPES).optional(),
        defaultBoardType: z.enum(['kanban', 'scrum']).optional(),
        allowTimeTracking: z.boolean().optional(),
      })
      .optional(),
  })
  .refine(
    (data) => !data.startDate || !data.endDate || data.startDate.getTime() <= data.endDate.getTime(),
    { message: 'End date must be on or after start date', path: ['endDate'] },
  );

export const cloneProjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  key: projectKeySchema,
  includeMembers: z.boolean().default(true),
});

export const listProjectsQuerySchema = paginationQuerySchema.extend({
  status: projectStatusSchema.optional(),
  includeArchived: z.coerce.boolean().default(false),
});

export const addProjectMemberSchema = z.object({
  userId: objectIdSchema,
  roleKey: z.string().trim().min(2).max(64).default('developer'),
  customRoleId: objectIdSchema.nullable().optional(),
});

export const updateProjectMemberSchema = z.object({
  roleKey: z.string().trim().min(2).max(64).optional(),
  customRoleId: objectIdSchema.nullable().optional(),
  permissionOverrides: z
    .object({
      allow: z.array(z.enum(ALL_PERMISSIONS)).default([]),
      deny: z.array(z.enum(ALL_PERMISSIONS)).default([]),
    })
    .optional(),
});

export const dashboardQuerySchema = z.object({
  range: z.enum(['7d', '14d', '30d', '90d', 'custom']).default('30d'),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  projectId: objectIdSchema.optional(),
});

export const updateDashboardPreferencesSchema = z.object({
  widgets: z.array(z.enum(DEFAULT_DASHBOARD_WIDGETS)).min(1),
  defaultDateRange: z.enum(['7d', '14d', '30d', '90d']).default('30d'),
});

import { z } from 'zod';
import { DEFAULT_ROLE_KEYS } from '@/lib/config/constants';
import { ALL_PERMISSIONS } from '@/lib/config/permissions';
import { objectIdSchema, slugSchema } from '@/lib/validation/common';

const permissionSchema = z.enum(ALL_PERMISSIONS);
const defaultRoleKeySchema = z.enum(DEFAULT_ROLE_KEYS);

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: slugSchema.optional(),
  description: z.string().trim().max(500).optional(),
});

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  settings: z
    .object({
      allowGoogleAuth: z.boolean().optional(),
      requireEmailVerification: z.boolean().optional(),
      defaultWorkspaceRole: defaultRoleKeySchema.optional(),
    })
    .optional(),
});

export const createWorkspaceSchema = z.object({
  organizationId: objectIdSchema,
  name: z.string().trim().min(2).max(100),
  slug: slugSchema.optional(),
  description: z.string().trim().max(500).optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  visibility: z.enum(['private', 'organization']).optional(),
});

export const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  settings: z
    .object({
      defaultRoleKey: defaultRoleKeySchema.optional(),
      timezone: z.string().trim().min(1).max(64).optional(),
      visibility: z.enum(['private', 'organization']).optional(),
    })
    .optional(),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  roleKey: z.string().trim().min(2).max(64).default('developer'),
  customRoleId: objectIdSchema.nullable().optional(),
});

export const updateMemberRoleSchema = z.object({
  roleKey: z.string().trim().min(2).max(64).optional(),
  customRoleId: objectIdSchema.nullable().optional(),
  permissionOverrides: z
    .object({
      allow: z.array(permissionSchema).default([]),
      deny: z.array(permissionSchema).default([]),
    })
    .optional(),
});

export const createRoleSchema = z.object({
  name: z.string().trim().min(2).max(80),
  key: slugSchema.optional(),
  description: z.string().trim().max(300).optional(),
  permissions: z.array(permissionSchema).min(1, 'Select at least one permission'),
  rank: z.coerce.number().int().min(1).max(79).default(25),
});

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  permissions: z.array(permissionSchema).min(1).optional(),
  rank: z.coerce.number().int().min(1).max(79).optional(),
});

export const createTeamSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: slugSchema.optional(),
  description: z.string().trim().max(400).optional(),
  leadId: objectIdSchema.nullable().optional(),
  memberIds: z.array(objectIdSchema).default([]),
});

export const updateTeamSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(400).optional(),
  leadId: objectIdSchema.nullable().optional(),
  memberIds: z.array(objectIdSchema).optional(),
});

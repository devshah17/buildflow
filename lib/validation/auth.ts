import { z } from 'zod';
import { slugSchema } from '@/lib/validation/common';

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email address is required').max(254).toLowerCase(),
  password: passwordSchema,
  organizationName: z.string().trim().min(2).max(100).optional(),
  workspaceName: z.string().trim().min(2).max(100).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, 'Invalid verification token'),
});

export const resendVerificationSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Invalid reset token'),
  password: passwordSchema,
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  avatarUrl: z.string().trim().url('Avatar URL must be valid').max(500).or(z.literal('')).optional(),
  jobTitle: z.string().trim().max(100).optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  availability: z.enum(['online', 'busy', 'away', 'offline']).optional(),
  availabilityMessage: z.string().trim().max(140).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
});

export const deactivateAccountSchema = z.object({
  password: z.string().optional(),
  confirmation: z.literal('DEACTIVATE'),
});

export const deleteAccountSchema = z.object({
  password: z.string().optional(),
  confirmation: z.literal('DELETE'),
});

export const optionalSlugSchema = slugSchema.optional();

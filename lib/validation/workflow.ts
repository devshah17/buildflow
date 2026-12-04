import { z } from 'zod';
import { STATUS_CATEGORIES } from '@/lib/config/constants';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const STAGE_ID_REGEX = /^[a-z0-9][a-z0-9_-]*$/;

export const workflowStageSchema = z.object({
  id: z.string().trim().min(1).max(64).regex(STAGE_ID_REGEX, 'Invalid stage ID').optional(),
  name: z.string().trim().min(1, 'Stage name is required').max(64),
  category: z.enum(STATUS_CATEGORIES),
  color: z.string().regex(HEX_COLOR_REGEX, 'Color must be a 6-digit hex code').default('#64748B'),
  order: z.number().int().min(0).optional(),
});

export type WorkflowStageInput = z.infer<typeof workflowStageSchema>;

export const addWorkflowStageSchema = z.object({
  name: z.string().trim().min(1, 'Stage name is required').max(64),
  category: z.enum(STATUS_CATEGORIES).default('in_progress'),
  color: z.string().regex(HEX_COLOR_REGEX, 'Color must be a 6-digit hex code').default('#2563EB'),
  addBoardColumn: z.boolean().optional().default(true),
});

export type AddWorkflowStageInput = z.infer<typeof addWorkflowStageSchema>;

export const updateWorkflowSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    statuses: z.array(workflowStageSchema).min(1, 'At least one stage is required').max(20),
    syncBoards: z.boolean().optional().default(true),
    fallbackStatusId: z.string().trim().min(1).max(64).optional(),
  })
  .superRefine((val, ctx) => {
    const seenNames = new Set<string>();
    const seenIds = new Set<string>();
    val.statuses.forEach((st, idx) => {
      const normalizedName = st.name.trim().toLowerCase();
      if (seenNames.has(normalizedName)) {
        ctx.addIssue({
          code: 'custom',
          message: `Duplicate stage name "${st.name}"`,
          path: ['statuses', idx, 'name'],
        });
      }
      seenNames.add(normalizedName);

      if (st.id) {
        if (seenIds.has(st.id)) {
          ctx.addIssue({
            code: 'custom',
            message: `Duplicate stage id "${st.id}"`,
            path: ['statuses', idx, 'id'],
          });
        }
        seenIds.add(st.id);
      }
    });
  });

export type UpdateWorkflowInput = z.infer<typeof updateWorkflowSchema>;

/**
 * Generates a URL/identifier-safe stage slug ID that avoids collisions with existing IDs.
 */
export function buildUniqueStageId(name: string, existingIds: Set<string>): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'stage';

  if (!existingIds.has(base)) {
    existingIds.add(base);
    return base;
  }

  let suffix = 2;
  while (existingIds.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  const unique = `${base}_${suffix}`;
  existingIds.add(unique);
  return unique;
}

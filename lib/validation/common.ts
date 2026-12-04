import { z } from 'zod';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@/lib/config/constants';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const objectIdSchema = z
  .string()
  .trim()
  .regex(OBJECT_ID_REGEX, 'Invalid ObjectId format');

export const slugSchema = z
  .string()
  .trim()
  .min(2, 'Slug must be at least 2 characters')
  .max(64, 'Slug must be at most 64 characters')
  .regex(SLUG_REGEX, 'Slug must contain lowercase letters, numbers, and hyphens only');

export const sortOrderSchema = z.enum(['asc', 'desc']).default('desc');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  search: z.string().trim().max(200).optional(),
  sortBy: z.string().trim().max(64).optional(),
  sortOrder: sortOrderSchema,
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const dateRangeSchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .refine(
    (range) => !range.from || !range.to || range.from.getTime() <= range.to.getTime(),
    { message: 'Start date must be before or equal to end date', path: ['to'] },
  );

export type DateRange = z.infer<typeof dateRangeSchema>;

/**
 * Converts URLSearchParams into a plain record and parses it with a Zod schema.
 */
export function parseSearchParams<TSchema extends z.ZodTypeAny>(
  searchParams: URLSearchParams,
  schema: TSchema,
): z.infer<TSchema> {
  const raw: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    raw[key] = value;
  });
  return schema.parse(raw);
}

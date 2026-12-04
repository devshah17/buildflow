import type { PaginationMeta } from '@/lib/api/response';

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

/**
 * Computes MongoDB skip offset for 1-based page numbers.
 */
export function getPaginationSkip(page: number, limit: number): number {
  return Math.max(0, (page - 1) * limit);
}

/**
 * Builds standardized pagination metadata from page, limit, and total document count.
 */
export function buildPaginationMeta(page: number, limit: number, total: number): PaginationMeta {
  const safeLimit = Math.max(1, limit);
  const totalPages = total === 0 ? 0 : Math.ceil(total / safeLimit);
  return {
    page,
    limit: safeLimit,
    total,
    totalPages,
  };
}

/**
 * Executes a count + find pair in parallel and wraps the result with pagination metadata.
 */
export async function executePaginatedQuery<T>(options: {
  page: number;
  limit: number;
  fetchItems: (skip: number, limit: number) => Promise<T[]>;
  countTotal: () => Promise<number>;
}): Promise<PaginatedResult<T>> {
  const skip = getPaginationSkip(options.page, options.limit);
  const [items, total] = await Promise.all([
    options.fetchItems(skip, options.limit),
    options.countTotal(),
  ]);

  return {
    items,
    meta: buildPaginationMeta(options.page, options.limit, total),
  };
}

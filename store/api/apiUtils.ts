import type { ApiSuccessResponse } from '@/lib/api/response';

/**
 * Unwraps the standard `{ success: true, data }` envelope returned by BuildFlow API routes.
 */
export function extractApiData<T>(res: ApiSuccessResponse<T>): T {
  return res.data;
}

/**
 * Serializes optional query parameters into a query string (including leading `?`),
 * omitting null, undefined, and empty-string values.
 */
export function buildQueryString(
  params: Record<string, string | number | boolean | null | undefined>,
): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    sp.set(key, String(value));
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

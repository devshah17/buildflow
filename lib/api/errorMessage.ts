import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';
import type { ApiErrorResponse } from '@/lib/api/response';

/**
 * Extracts a safe, user-facing error message from an RTK Query or runtime error.
 */
export function getApiErrorMessage(error: unknown, fallback = 'Request failed'): string {
  if (!error || typeof error !== 'object') {
    return fallback;
  }

  if ('data' in error) {
    const fetchError = error as FetchBaseQueryError;
    const data = fetchError.data as Partial<ApiErrorResponse> | undefined;
    if (data?.error?.message) {
      const detailMessage = data.error.details?.[0]?.message;
      return detailMessage ? `${data.error.message}: ${detailMessage}` : data.error.message;
    }
  }

  if ('message' in error && typeof error.message === 'string' && error.message.trim()) {
    return error.message;
  }

  return fallback;
}

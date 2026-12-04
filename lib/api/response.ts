import { NextResponse, type NextRequest } from 'next/server';
import { ZodError } from 'zod';
import { AppError, type ErrorCode, type ErrorDetail } from '@/lib/api/errors';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorPayload {
  code: ErrorCode;
  message: string;
  details?: ErrorDetail[];
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorPayload;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

/**
 * Returns a 200 OK JSON response with the standardized envelope.
 */
export function ok<T>(data: T, meta?: PaginationMeta): NextResponse<ApiSuccessResponse<T>> {
  const payload: ApiSuccessResponse<T> = meta ? { success: true, data, meta } : { success: true, data };
  return NextResponse.json(payload, { status: 200 });
}

/**
 * Returns a 201 Created JSON response with the standardized envelope.
 */
export function created<T>(data: T): NextResponse<ApiSuccessResponse<T>> {
  return NextResponse.json({ success: true, data }, { status: 201 });
}

/**
 * Returns a structured error JSON response without leaking internal stack traces.
 */
export function fail(
  statusCode: number,
  code: ErrorCode,
  message: string,
  details?: ErrorDetail[],
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        ...(details && details.length > 0 ? { details } : {}),
      },
    },
    { status: statusCode },
  );
}

/**
 * Normalizes thrown errors (ZodError, AppError, or unexpected exceptions) into API responses.
 */
export function handleApiError(error: unknown): NextResponse<ApiErrorResponse> {
  if (error instanceof AppError) {
    return fail(error.statusCode, error.code, error.message, error.details);
  }

  if (error instanceof ZodError) {
    const details: ErrorDetail[] = error.issues.map((issue) => ({
      field: issue.path.join('.') || undefined,
      message: issue.message,
    }));
    return fail(400, 'VALIDATION_ERROR', 'Invalid request payload', details);
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[API Error]', error);
  }

  return fail(500, 'INTERNAL_ERROR', 'An unexpected internal error occurred');
}

export type RouteContext<P extends Record<string, string> = Record<string, string>> = {
  params: Promise<P>;
};

/**
 * Wraps a Next.js App Router API handler with centralized error normalization.
 */
export function apiHandler<P extends Record<string, string> = Record<string, string>>(
  handler: (req: NextRequest, context: RouteContext<P>) => Promise<NextResponse>,
) {
  return async (req: NextRequest, context: RouteContext<P>): Promise<NextResponse> => {
    try {
      return await handler(req, context);
    } catch (error) {
      return handleApiError(error);
    }
  };
}

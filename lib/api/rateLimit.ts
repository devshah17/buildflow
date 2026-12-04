import type { NextRequest } from 'next/server';
import { RateLimitError } from '@/lib/api/errors';

interface RateLimitBucket {
  timestamps: number[];
}

declare global {
  var __buildflowRateLimitStore: Map<string, RateLimitBucket> | undefined;
}

const bucketStore: Map<string, RateLimitBucket> =
  globalThis.__buildflowRateLimitStore ?? new Map<string, RateLimitBucket>();

if (!globalThis.__buildflowRateLimitStore) {
  globalThis.__buildflowRateLimitStore = bucketStore;
}

export interface RateLimitOptions {
  key: string;
  maxRequests: number;
  windowMs: number;
}

/**
 * Extracts best-effort client IP from forwarded headers for rate limiting.
 */
export function getClientIp(req: NextRequest): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

/**
 * Enforces a sliding-window rate limit for a caller key and throws RateLimitError on excess.
 */
export function assertRateLimit({ key, maxRequests, windowMs }: RateLimitOptions): void {
  const now = Date.now();
  const windowStart = now - windowMs;
  const bucket = bucketStore.get(key) ?? { timestamps: [] };
  const activeTimestamps = bucket.timestamps.filter((ts) => ts > windowStart);

  if (activeTimestamps.length >= maxRequests) {
    bucket.timestamps = activeTimestamps;
    bucketStore.set(key, bucket);
    throw new RateLimitError('Too many requests. Please wait a moment and try again.');
  }

  activeTimestamps.push(now);
  bucket.timestamps = activeTimestamps;
  bucketStore.set(key, bucket);
}

/**
 * Clears in-memory rate-limit buckets (used by unit tests).
 */
export function resetRateLimitStore(): void {
  bucketStore.clear();
}

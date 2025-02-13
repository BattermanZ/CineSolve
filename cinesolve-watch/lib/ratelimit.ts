import { logger } from './logger';

// Store for rate limiting data
const store = new Map<string, { count: number; resetAt: number }>();

// Rate limit configuration
const RATE_LIMIT = 60;
const WINDOW_MS = 60000;

export async function limit(key: string): Promise<{
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}> {
  const now = Date.now();
  const info = store.get(key);

  // Cleanup old entries
  if (info && now > info.resetAt) {
    store.delete(key);
  }

  if (!info || now > info.resetAt) {
    // First request or window expired
    const resetAt = now + WINDOW_MS;
    store.set(key, {
      count: 1,
      resetAt
    });

    return {
      success: true,
      limit: RATE_LIMIT,
      remaining: RATE_LIMIT - 1,
      reset: Math.ceil(resetAt / 1000)
    };
  }

  // Increment counter
  info.count++;

  // Check if over limit
  if (info.count > RATE_LIMIT) {
    return {
      success: false,
      limit: RATE_LIMIT,
      remaining: 0,
      reset: Math.ceil(info.resetAt / 1000)
    };
  }

  return {
    success: true,
    limit: RATE_LIMIT,
    remaining: RATE_LIMIT - info.count,
    reset: Math.ceil(info.resetAt / 1000)
  };
} 
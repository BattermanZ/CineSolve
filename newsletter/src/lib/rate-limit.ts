import type { NextApiRequest, NextApiResponse } from 'next';

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

function getClientId(req: NextApiRequest): string {
  const headers = req.headers ?? {};
  const forwarded = headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  const realIp = headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return 'unknown';
}

function shouldEnforceInCurrentEnv(): boolean {
  if (process.env.NODE_ENV !== 'test') return true;
  return process.env.NEWSLETTER_RATE_LIMIT_ENFORCE_TEST === '1';
}

export function consumeRateLimit(
  req: NextApiRequest,
  res: NextApiResponse,
  scope: string,
  options: { windowMs: number; max: number }
): boolean {
  if (!shouldEnforceInCurrentEnv()) return true;

  const now = Date.now();
  const key = `${scope}:${getClientId(req)}`;
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + options.windowMs });
    return true;
  }

  if (existing.count >= options.max) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    res.setHeader('retry-after', String(retryAfterSec));
    res.status(429).json({ error: 'Too many requests' });
    return false;
  }

  existing.count += 1;
  return true;
}

export function resetRateLimitsForTests() {
  buckets.clear();
}

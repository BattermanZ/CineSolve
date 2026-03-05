import type { NextApiRequest, NextApiResponse } from 'next';

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

function shouldTrustProxyHeaders(): boolean {
  return process.env.NEWSLETTER_TRUST_PROXY_HEADERS === '1';
}

function getSingleHeader(value: string | string[] | undefined): string | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function hashFingerprint(value: string): string {
  let hash = 5381;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 33) ^ value.charCodeAt(i);
  }
  return (hash >>> 0).toString(16);
}

function getFallbackFingerprint(req: NextApiRequest): string | null {
  const parts = [
    (getSingleHeader(req.headers?.['user-agent']) || '').trim(),
    (getSingleHeader(req.headers?.['accept-language']) || '').trim(),
    (getSingleHeader(req.headers?.['sec-ch-ua']) || '').trim(),
    (getSingleHeader(req.headers?.['sec-ch-ua-platform']) || '').trim(),
  ];
  if (parts.every((part) => !part)) return null;
  return `fp:${hashFingerprint(parts.join('|'))}`;
}

function getDeterministicNoSignalId(req: NextApiRequest): string {
  const method = (req.method || '').trim().toUpperCase();
  const url = (req.url || '').trim();
  const host = getSingleHeader(req.headers?.host)?.trim().toLowerCase() || '';
  const source = `${method}|${url}|${host}`;
  return `nosignal:${hashFingerprint(source || 'default')}`;
}

function getClientId(req: NextApiRequest): string {
  const headers = req.headers ?? {};
  if (shouldTrustProxyHeaders()) {
    const forwarded = getSingleHeader(headers['x-forwarded-for']);
    if (forwarded && forwarded.trim()) {
      return forwarded.split(',')[0]?.trim() || 'unknown';
    }
    const realIp = getSingleHeader(headers['x-real-ip']);
    if (realIp && realIp.trim()) {
      return realIp.trim();
    }
  }

  const socketIp = req.socket?.remoteAddress?.trim();
  if (socketIp) {
    return socketIp;
  }

  const fingerprint = getFallbackFingerprint(req);
  if (fingerprint) return fingerprint;

  return getDeterministicNoSignalId(req);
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

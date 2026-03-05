import type { NextApiRequest, NextApiResponse } from 'next';
import crypto from 'crypto';

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();
const RATE_LIMIT_CLIENT_COOKIE = 'newsletter_rl_client';
const RATE_LIMIT_CLIENT_TTL_SECONDS = 60 * 60 * 24 * 30;

function shouldTrustProxyHeaders(): boolean {
  return process.env.NEWSLETTER_TRUST_PROXY_HEADERS === '1';
}

function getSingleHeader(value: string | string[] | undefined): string | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {};
  const cookies: Record<string, string> = {};
  for (const rawPart of cookieHeader.split(';')) {
    const part = rawPart.trim();
    if (!part) continue;
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const name = part.slice(0, idx);
    const rawValue = part.slice(idx + 1);
    try {
      cookies[name] = decodeURIComponent(rawValue);
    } catch {
      cookies[name] = rawValue;
    }
  }
  return cookies;
}

function appendSetCookie(res: NextApiResponse, value: string) {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', value);
    return;
  }
  if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, value]);
    return;
  }
  res.setHeader('Set-Cookie', [String(existing), value]);
}

function createClientId(): string {
  try {
    return crypto.randomUUID().replace(/-/g, '');
  } catch {
    return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`.slice(0, 32);
  }
}

function isValidClientId(value: string | undefined): value is string {
  return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
}

function getCookieClientId(req: NextApiRequest): string | null {
  const cookieHeader = getSingleHeader(req.headers?.cookie);
  const cookies = parseCookies(cookieHeader);
  const raw = cookies[RATE_LIMIT_CLIENT_COOKIE];
  if (!isValidClientId(raw)) return null;
  return raw;
}

function setCookieClientId(res: NextApiResponse, clientId: string): void {
  const cookie = [
    `${RATE_LIMIT_CLIENT_COOKIE}=${encodeURIComponent(clientId)}`,
    `Max-Age=${RATE_LIMIT_CLIENT_TTL_SECONDS}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    process.env.NODE_ENV === 'production' ? 'Secure' : null,
  ]
    .filter(Boolean)
    .join('; ');
  appendSetCookie(res, cookie);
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
  return `nosignal:${hashFingerprint(`${method}|${url}` || 'default')}`;
}

function getClientId(req: NextApiRequest, res: NextApiResponse): string {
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

  const existingClientId = getCookieClientId(req);
  if (existingClientId) {
    return `cid:${existingClientId}`;
  }

  const issuedClientId = createClientId();
  setCookieClientId(res, issuedClientId);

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
  const key = `${scope}:${getClientId(req, res)}`;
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

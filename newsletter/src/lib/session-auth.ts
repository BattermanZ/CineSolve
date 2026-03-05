import crypto from 'crypto';
import type { IncomingMessage } from 'node:http';
import type { NextApiRequest, NextApiResponse } from 'next';

const SESSION_COOKIE_NAME = 'newsletter_session';
const SESSION_TTL_SECONDS = 60 * 60 * 12;

type SessionPayload = {
  sub: 'admin';
  iat: number;
  exp: number;
};

function getAdminPasswordHash(): string | null {
  const raw = process.env.NEWSLETTER_ADMIN_PASSWORD_HASH;
  return raw ? raw.trim() : null;
}

function getSessionSecret(): string | null {
  const raw = process.env.NEWSLETTER_SESSION_SECRET;
  return raw ? raw.trim() : null;
}

function shouldUseSecureSessionCookie(): boolean {
  const configured = process.env.NEWSLETTER_SESSION_COOKIE_SECURE;
  if (!configured) {
    return process.env.NODE_ENV === 'production';
  }

  const normalized = configured.trim().toLowerCase();
  if (!normalized) {
    return process.env.NODE_ENV === 'production';
  }

  return normalized === '1' || normalized === 'true';
}

export function isPasswordAuthEnabled(): boolean {
  return Boolean(getAdminPasswordHash());
}

export function isSessionAuthConfigured(): boolean {
  return Boolean(getAdminPasswordHash() && getSessionSecret());
}

export function isSessionAuthMisconfigured(): boolean {
  return isPasswordAuthEnabled() && !getSessionSecret();
}

export function getConfiguredAdminPasswordHash(): string | null {
  return getAdminPasswordHash();
}

function signPayload(payloadBase64: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payloadBase64, 'utf8').digest('base64url');
}

function encodePayload(payload: SessionPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodePayload(payloadBase64: string): SessionPayload | null {
  try {
    const raw = Buffer.from(payloadBase64, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as SessionPayload;
    if (!parsed || parsed.sub !== 'admin') return null;
    if (!Number.isFinite(parsed.iat) || !Number.isFinite(parsed.exp)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const parts = cookieHeader.split(';');
  const cookies: Record<string, string> = {};

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx);
    const value = part.slice(eqIdx + 1);
    try {
      cookies[key] = decodeURIComponent(value);
    } catch {
      cookies[key] = value;
    }
  }

  return cookies;
}

function readSessionToken(req: Pick<IncomingMessage, 'headers'>): string | null {
  const cookieHeader = req.headers.cookie;
  const normalized = Array.isArray(cookieHeader) ? cookieHeader.join('; ') : cookieHeader;
  const cookies = parseCookies(normalized);
  return cookies[SESSION_COOKIE_NAME] ?? null;
}

function appendSetCookieHeader(res: NextApiResponse, value: string) {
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

export function issueSessionCookie(res: NextApiResponse): void {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error('NEWSLETTER_SESSION_SECRET is not set');
  }

  const token = createSessionToken(secret);
  const cookie = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    `Max-Age=${SESSION_TTL_SECONDS}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    shouldUseSecureSessionCookie() ? 'Secure' : null,
  ]
    .filter(Boolean)
    .join('; ');

  appendSetCookieHeader(res, cookie);
}

function createSessionToken(secret: string): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    sub: 'admin',
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };

  const payloadBase64 = encodePayload(payload);
  const signature = signPayload(payloadBase64, secret);
  return `${payloadBase64}.${signature}`;
}

export function createSessionTokenForTests(): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error('NEWSLETTER_SESSION_SECRET is not set');
  }
  return createSessionToken(secret);
}

export function clearSessionCookie(res: NextApiResponse): void {
  const cookie = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    shouldUseSecureSessionCookie() ? 'Secure' : null,
  ]
    .filter(Boolean)
    .join('; ');
  appendSetCookieHeader(res, cookie);
}

export function hasValidSession(req: Pick<IncomingMessage, 'headers'>): boolean {
  const secret = getSessionSecret();
  if (!secret) return false;

  const token = readSessionToken(req);
  if (!token) return false;

  const sep = token.lastIndexOf('.');
  if (sep <= 0) return false;
  const payloadBase64 = token.slice(0, sep);
  const providedSignature = token.slice(sep + 1);
  if (!providedSignature) return false;

  const expectedSignature = signPayload(payloadBase64, secret);
  if (providedSignature.length !== expectedSignature.length) return false;

  const providedBuf = Buffer.from(providedSignature);
  const expectedBuf = Buffer.from(expectedSignature);
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return false;

  const payload = decodePayload(payloadBase64);
  if (!payload) return false;
  const now = Math.floor(Date.now() / 1000);
  return payload.exp > now;
}

export function getLoginRedirectDestination(nextParam: unknown): string {
  if (typeof nextParam !== 'string') return '/';
  if (!nextParam.startsWith('/')) return '/';
  if (nextParam.startsWith('//')) return '/';
  return nextParam;
}

export function requireUserSession(req: NextApiRequest, res: NextApiResponse): boolean {
  if (hasValidSession(req)) return true;
  res.status(401).json({ error: 'Unauthorized' });
  return false;
}

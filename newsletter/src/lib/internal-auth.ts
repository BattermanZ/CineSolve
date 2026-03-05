import type { NextApiRequest, NextApiResponse } from 'next';
import {
  hasValidSession,
  isSessionAuthConfigured,
  isSessionAuthMisconfigured,
} from './session-auth';

function getExpectedToken(): string | null {
  const raw = process.env.NEWSLETTER_INTERNAL_TOKEN;
  return raw ? raw.trim() : null;
}

function hasOriginHeader(req: NextApiRequest): boolean {
  const originHeader = req.headers?.origin;
  return typeof originHeader === 'string' && originHeader.length > 0;
}

function getSingleHeader(
  value: string | string[] | undefined
): string | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function getRequestHost(req: NextApiRequest): string | null {
  const forwardedHost = getSingleHeader(req.headers?.['x-forwarded-host']);
  const host = forwardedHost || getSingleHeader(req.headers?.host);
  if (!host) return null;
  return host.trim().toLowerCase();
}

function getExpectedOrigins(req: NextApiRequest): string[] {
  const host = getRequestHost(req);
  if (!host) return [];

  const protoHeader = getSingleHeader(req.headers?.['x-forwarded-proto']);
  const protos = protoHeader
    ? protoHeader
        .split(',')
        .map((part) => part.trim().toLowerCase())
        .filter(Boolean)
    : ['https', 'http'];

  return [...new Set(protos.map((proto) => `${proto}://${host}`))];
}

export function isSameOriginRequest(req: NextApiRequest): boolean {
  const headers = req.headers ?? {};
  const originHeader = headers.origin;
  if (!originHeader) return true; // non-browser clients/tests

  const origin = originHeader.toLowerCase();
  const expectedOrigins = getExpectedOrigins(req);
  if (!expectedOrigins.length) return false;

  return expectedOrigins.includes(origin);
}

export function isBrowserSameOriginRequest(req: NextApiRequest): boolean {
  const sameOrigin = isSameOriginRequest(req);
  if (!sameOrigin) return false;

  if (hasOriginHeader(req)) return true;

  const fetchSite = getSingleHeader(req.headers?.['sec-fetch-site']);
  if (fetchSite?.toLowerCase() === 'same-origin') {
    return true;
  }

  const referer = getSingleHeader(req.headers?.referer);
  if (!referer) return false;

  const expectedOrigins = getExpectedOrigins(req);
  if (!expectedOrigins.length) return false;

  try {
    return expectedOrigins.includes(new URL(referer).origin.toLowerCase());
  } catch {
    return false;
  }
}

function isSameOriginBrowserRequest(req: NextApiRequest, sameOrigin: boolean): boolean {
  if (!sameOrigin) return false;

  if (hasOriginHeader(req)) return true;

  // Browsers generally send Fetch Metadata headers for fetch/XHR calls.
  // Same-origin browser requests may omit Origin on some methods.
  const fetchSite = getSingleHeader(req.headers?.['sec-fetch-site']);
  if (fetchSite?.toLowerCase() === 'same-origin') {
    return true;
  }

  // Fallback for user agents/proxies that drop fetch metadata but keep Referer.
  const referer = getSingleHeader(req.headers?.referer);
  if (!referer) return false;

  const expectedOrigins = getExpectedOrigins(req);
  if (!expectedOrigins.length) return false;

  try {
    return expectedOrigins.includes(new URL(referer).origin.toLowerCase());
  } catch {
    return false;
  }
}

function getProvidedToken(req: NextApiRequest): string | null {
  const headers = req.headers ?? {};
  const header = headers['x-internal-token'];
  const value = Array.isArray(header) ? header[0] : header;
  if (value) return value;

  const authHeader = headers.authorization;
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1] ?? null;
}

export function requireInternalAccess(req: NextApiRequest, res: NextApiResponse): boolean {
  const sameOrigin = isSameOriginRequest(req);

  // Basic CSRF-style protection for browser requests.
  // This is "free" hardening for a local/internal app and doesn't require client changes.
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method || '') && !sameOrigin) {
    res.status(403).json({ error: 'Forbidden' });
    return false;
  }

  const sessionConfigured = isSessionAuthConfigured();
  if (sessionConfigured && hasValidSession(req)) {
    return true;
  }

  const expected = getExpectedToken();
  const provided = getProvidedToken(req);
  if (expected && provided === expected) {
    return true;
  }

  if (isSessionAuthMisconfigured()) {
    res.status(503).json({ error: 'Server misconfigured: session auth secret is required' });
    return false;
  }

  if (sessionConfigured) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }

  if (!expected) {
    if (process.env.NODE_ENV === 'production') {
      res.status(503).json({ error: 'Server misconfigured: internal token is required' });
      return false;
    }
    return true;
  }

  // Browser requests from the same origin are allowed without exposing the
  // shared internal token to client-side JavaScript.
  if (isSameOriginBrowserRequest(req, sameOrigin)) {
    return true;
  }

  if (!provided || provided !== expected) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }

  return true;
}

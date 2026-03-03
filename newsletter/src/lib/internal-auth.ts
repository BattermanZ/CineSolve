import type { NextApiRequest, NextApiResponse } from 'next';

function getExpectedToken(): string | null {
  const raw = process.env.NEWSLETTER_INTERNAL_TOKEN;
  return raw ? raw.trim() : null;
}

function hasOriginHeader(req: NextApiRequest): boolean {
  const originHeader = req.headers?.origin;
  return typeof originHeader === 'string' && originHeader.length > 0;
}

function isSameOrigin(req: NextApiRequest): boolean {
  const headers = req.headers ?? {};
  const originHeader = headers.origin;
  if (!originHeader) return true; // non-browser clients/tests

  const host = headers.host;
  if (!host) return false;

  const protoHeader = headers['x-forwarded-proto'];
  const proto = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader;
  const scheme = proto || 'http';

  const expected = `${scheme}://${host}`.toLowerCase();
  return originHeader.toLowerCase() === expected;
}

function getProvidedToken(req: NextApiRequest): string | null {
  const header = req.headers['x-internal-token'];
  const value = Array.isArray(header) ? header[0] : header;
  if (value) return value;

  const authHeader = req.headers.authorization;
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1] ?? null;
}

export function requireInternalAccess(req: NextApiRequest, res: NextApiResponse): boolean {
  const sameOrigin = isSameOrigin(req);

  // Basic CSRF-style protection for browser requests.
  // This is "free" hardening for a local/internal app and doesn't require client changes.
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method || '') && !sameOrigin) {
    res.status(403).json({ error: 'Forbidden' });
    return false;
  }

  const expected = getExpectedToken();
  if (!expected) {
    if (process.env.NODE_ENV === 'production') {
      res.status(503).json({ error: 'Server misconfigured: internal token is required' });
      return false;
    }
    return true;
  }

  const provided = getProvidedToken(req);
  if (provided && provided === expected) {
    return true;
  }

  // Browser requests from the same origin are allowed without exposing the
  // shared internal token to client-side JavaScript.
  if (hasOriginHeader(req) && sameOrigin) {
    return true;
  }

  if (!provided || provided !== expected) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }

  return true;
}

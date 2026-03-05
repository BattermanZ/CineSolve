import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { limit } from './lib/ratelimit';
import { logger } from './lib/logger';

const MAX_BODY_SIZE = 1024 * 1024; // 1MB limit
const RATE_LIMIT_CLIENT_COOKIE = 'cinesolve_rl_client';
const RATE_LIMIT_CLIENT_TTL_SECONDS = 60 * 60 * 24 * 30;

function shouldTrustProxyHeaders(): boolean {
  return process.env.CINESOLVE_TRUST_PROXY_HEADERS === '1';
}

function shouldFailOpenOnRateLimitError(): boolean {
  return process.env.CINESOLVE_RATE_LIMIT_FAIL_OPEN === '1';
}

function getOrCreateRequestId(request: NextRequest): string {
  const existing = request.headers.get('x-request-id');
  if (existing) return existing;
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}

function getClientIp(request: NextRequest): string {
  if (!shouldTrustProxyHeaders()) {
    return '';
  }

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return realIp;
  }

  return '';
}

function hashFingerprint(value: string): string {
  let hash = 5381;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 33) ^ value.charCodeAt(i);
  }
  return (hash >>> 0).toString(16);
}

function getFallbackClientFingerprint(request: NextRequest): string {
  const ua = request.headers.get('user-agent') || '';
  const lang = request.headers.get('accept-language') || '';
  const secChUa = request.headers.get('sec-ch-ua') || '';
  const secChPlatform = request.headers.get('sec-ch-ua-platform') || '';
  const fingerprintSource = `${ua}|${lang}|${secChUa}|${secChPlatform}`.trim();

  if (!fingerprintSource) {
    return 'unknown';
  }

  return `fp:${hashFingerprint(fingerprintSource)}`;
}

function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {};
  return cookieHeader
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((acc, part) => {
      const [name, ...rest] = part.split('=');
      if (!name || rest.length === 0) return acc;
      const rawValue = rest.join('=');
      try {
        acc[name] = decodeURIComponent(rawValue);
      } catch {
        acc[name] = rawValue;
      }
      return acc;
    }, {} as Record<string, string>);
}

function getCookie(request: NextRequest, name: string): string | null {
  const cookies = parseCookieHeader(request.headers.get('cookie'));
  return cookies[name] ?? null;
}

function isValidRateLimitClientId(value: string | null): boolean {
  return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
}

function createRateLimitClientId(): string {
  try {
    return crypto.randomUUID().replace(/-/g, '');
  } catch {
    return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`.slice(0, 32);
  }
}

function setRateLimitClientCookie(headers: Headers, clientId: string, secure: boolean) {
  const parts = [
    `${RATE_LIMIT_CLIENT_COOKIE}=${encodeURIComponent(clientId)}`,
    `Max-Age=${RATE_LIMIT_CLIENT_TTL_SECONDS}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (secure) parts.push('Secure');
  headers.set('Set-Cookie', parts.join('; '));
}

type RateLimitClient = {
  key: string;
  issuedClientId: string | null;
};

function getRateLimitClient(request: NextRequest): RateLimitClient {
  const ip = getClientIp(request);
  if (ip) {
    return { key: ip, issuedClientId: null };
  }

  const existingClientId = getCookie(request, RATE_LIMIT_CLIENT_COOKIE);
  if (isValidRateLimitClientId(existingClientId)) {
    return { key: `cid:${existingClientId}`, issuedClientId: null };
  }

  const issuedClientId = createRateLimitClientId();
  const fingerprint = getFallbackClientFingerprint(request);
  if (fingerprint !== 'unknown') {
    return { key: fingerprint, issuedClientId };
  }

  return { key: `cid:${issuedClientId}`, issuedClientId };
}

function isProtectedApiPath(pathname: string): boolean {
  if (!pathname.startsWith('/api')) return false;
  if (pathname === '/api/cleanup') return true;
  if (pathname === '/api/setup') return true;
  if (pathname.startsWith('/api/newsletters')) return true;
  return false;
}

function normalizeRateLimitPath(pathname: string): string {
  if (pathname.startsWith('/api/newsletters/')) {
    return '/api/newsletters/[id]';
  }
  return pathname;
}

export async function proxy(request: NextRequest) {
  const isDevelopment = process.env.NODE_ENV === 'development';
  const requestId = getOrCreateRequestId(request);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-request-id', requestId);

  // Check request size for POST/PUT/PATCH requests
  if (['POST', 'PUT', 'PATCH'].includes(request.method)) {
    const contentLength = parseInt(request.headers.get('content-length') || '0', 10);
    if (contentLength > MAX_BODY_SIZE) {
      logger.warn('Request entity too large', {
        requestId,
        path: request.nextUrl.pathname,
        ip: getClientIp(request),
        contentLength,
        maxSize: MAX_BODY_SIZE
      });
      const response = new NextResponse('Request entity too large', {
        status: 413,
        headers: { 'x-request-id': requestId },
      });
      const client = getRateLimitClient(request);
      if (client.issuedClientId) {
        setRateLimitClientCookie(response.headers, client.issuedClientId, !isDevelopment);
      }
      return response;
    }
  }

  // Apply rate limiting to API routes
  let rateLimitClient: RateLimitClient | null = null;
  if (request.nextUrl.pathname.startsWith('/api')) {
    try {
      rateLimitClient = getRateLimitClient(request);
      const clientKey = rateLimitClient.key;
      const rateLimitPath = normalizeRateLimitPath(request.nextUrl.pathname);
      const { success, limit: rateLimit, reset, remaining } = await limit(`${clientKey}:${rateLimitPath}`);
      
      if (!success) {
        logger.warn('Rate limit exceeded', {
          requestId,
          clientKey,
          path: request.nextUrl.pathname,
          rateLimitPath,
          limit: rateLimit,
          reset
        });
        const response = new NextResponse('Too Many Requests', {
          status: 429,
          headers: {
            'Retry-After': reset.toString(),
            'X-RateLimit-Limit': rateLimit.toString(),
            'X-RateLimit-Remaining': remaining.toString(),
            'X-RateLimit-Reset': reset.toString(),
            'x-request-id': requestId,
          },
        });
        if (rateLimitClient.issuedClientId) {
          setRateLimitClientCookie(response.headers, rateLimitClient.issuedClientId, !isDevelopment);
        }
        return response;
      }
    } catch (error) {
      logger.error('Rate limiting error', {
        requestId,
        clientKey: rateLimitClient?.key || getRateLimitClient(request).key,
        path: request.nextUrl.pathname,
        error: error instanceof Error ? error.message : String(error),
        failOpen: shouldFailOpenOnRateLimitError(),
      });

      if (!shouldFailOpenOnRateLimitError()) {
        const response = new NextResponse('Service unavailable', {
          status: 503,
          headers: { 'x-request-id': requestId },
        });
        if (rateLimitClient?.issuedClientId) {
          setRateLimitClientCookie(response.headers, rateLimitClient.issuedClientId, !isDevelopment);
        }
        return response;
      }
    }
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  const headers = response.headers;
  const pathname = request.nextUrl.pathname;
  const allowOrigin = isProtectedApiPath(pathname) ? request.nextUrl.origin : '*';

  // Add CORS headers
  headers.set('Access-Control-Allow-Origin', allowOrigin);
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  headers.set(
    'Access-Control-Allow-Headers',
    isProtectedApiPath(pathname)
      ? 'Content-Type, Authorization, x-api-key'
      : 'Content-Type, Authorization'
  );
  
  if (request.method === 'OPTIONS') {
    headers.set('x-request-id', requestId);
    return new NextResponse(null, { 
      status: 204,
      headers: headers
    });
  }

  // Basic security headers that are safe for both development and production
  headers.set('X-XSS-Protection', '1; mode=block');
  headers.set('X-Content-Type-Options', 'nosniff');
  
  if (!isDevelopment) {
    // Production-only headers
    headers.set('X-Frame-Options', 'DENY');
    
    headers.set(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "script-src-attr 'none'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' data: https://fonts.gstatic.com",
        "img-src 'self' data: blob: https:",
        "connect-src 'self'",
        "frame-ancestors 'none'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "media-src 'self' https:",
        "worker-src 'self' blob:",
        "manifest-src 'self'",
        "upgrade-insecure-requests"
      ].join('; ')
    );
    
    headers.set(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains; preload'
    );
    
    headers.set(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), interest-cohort=(), payment=(), usb=(), bluetooth=(), serial=()'
    );

    // Log suspicious requests that might indicate security probing
    const suspiciousPatterns = [
      /\.(php|asp|aspx|jsp|cgi)$/i,
      /wp-admin|wp-login|wp-content/i,
      /\.env$/i,
      /\.git/i,
      /etc\/passwd/i
    ];

    if (suspiciousPatterns.some(pattern => pattern.test(pathname))) {
      const logClientKey = getClientIp(request) || getFallbackClientFingerprint(request);
      logger.warn('Suspicious request detected', {
        requestId,
        path: pathname,
        clientKey: logClientKey || 'unknown',
        userAgent: request.headers.get('user-agent')
      });
    }
  } else {
    // Development-only CSP that allows everything
    headers.set(
      'Content-Security-Policy',
      "default-src * 'unsafe-inline' 'unsafe-eval' data: blob:;"
    );
  }
  
  // Referrer policy
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Add security headers for API responses
  if (pathname.startsWith('/api')) {
    headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    headers.set('Pragma', 'no-cache');
    headers.set('Expires', '0');
  }

  // Add cache headers for static assets
  if (pathname.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg)$/)) {
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  }

  headers.set('x-request-id', requestId);
  if (rateLimitClient?.issuedClientId) {
    setRateLimitClientCookie(headers, rateLimitClient.issuedClientId, !isDevelopment);
  }
  return response;
}

// Only run middleware on specific paths
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}; 

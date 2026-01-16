import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { limit } from './lib/ratelimit';

const MAX_BODY_SIZE = 1024 * 1024; // 1MB limit

// Simple Edge-compatible logging
function logEvent(severity: 'info' | 'warn' | 'error', message: string, data?: any) {
  const logData = {
    timestamp: new Date().toISOString(),
    severity,
    message,
    ...data
  };
  console.log(JSON.stringify(logData));
}

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return realIp;
  }

  return 'unknown';
}

function isProtectedApiPath(pathname: string): boolean {
  if (!pathname.startsWith('/api')) return false;
  if (pathname === '/api/cleanup') return true;
  if (pathname === '/api/setup') return true;
  if (pathname.startsWith('/api/newsletters')) return true;
  return false;
}

function getListmonkOrigin(): string | null {
  const apiUrl = process.env.LISTMONK_API_URL;
  if (!apiUrl) return null;
  try {
    const parsed = new URL(apiUrl);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  // Check request size for POST/PUT/PATCH requests
  if (['POST', 'PUT', 'PATCH'].includes(request.method)) {
    const contentLength = parseInt(request.headers.get('content-length') || '0', 10);
    if (contentLength > MAX_BODY_SIZE) {
      logEvent('warn', 'Request entity too large', {
        path: request.nextUrl.pathname,
        ip: getClientIp(request),
        contentLength,
        maxSize: MAX_BODY_SIZE
      });
      return new NextResponse('Request entity too large', { status: 413 });
    }
  }

  // Apply rate limiting to API routes
  if (request.nextUrl.pathname.startsWith('/api')) {
    try {
      const ip = getClientIp(request);
      const { success, limit: rateLimit, reset, remaining } = await limit(`${ip}:${request.nextUrl.pathname}`);
      
      if (!success) {
        logEvent('warn', 'Rate limit exceeded', {
          ip,
          path: request.nextUrl.pathname,
          limit: rateLimit,
          reset
        });
        return new NextResponse('Too Many Requests', {
          status: 429,
          headers: {
            'Retry-After': reset.toString(),
            'X-RateLimit-Limit': rateLimit.toString(),
            'X-RateLimit-Remaining': remaining.toString(),
            'X-RateLimit-Reset': reset.toString(),
          },
        });
      }
    } catch (error) {
      logEvent('error', 'Rate limiting error', { error: error instanceof Error ? error.message : String(error) });
      // Continue without rate limiting if there's an error
    }
  }

  const response = NextResponse.next();
  const headers = response.headers;
  const isDevelopment = process.env.NODE_ENV === 'development';
  const pathname = request.nextUrl.pathname;

  // Add CORS headers
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  headers.set(
    'Access-Control-Allow-Headers',
    isProtectedApiPath(pathname)
      ? 'Content-Type, Authorization, x-api-key'
      : 'Content-Type, Authorization'
  );
  
  if (request.method === 'OPTIONS') {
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
    const listmonkOrigin = getListmonkOrigin();
    
    headers.set(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' data: https://fonts.gstatic.com",
        "img-src 'self' data: blob: https://* http://*",
        "connect-src 'self' https://* http://*",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        `form-action 'self'${listmonkOrigin ? ` ${listmonkOrigin}` : ''}`,
        "media-src 'self' https://* http://*",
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
      logEvent('warn', 'Suspicious request detected', {
        path: pathname,
        ip: getClientIp(request),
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

  return response;
}

// Only run middleware on specific paths
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}; 

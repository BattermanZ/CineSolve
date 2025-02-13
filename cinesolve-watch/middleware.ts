import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { rateLimiter } from './lib/ratelimit';
import { logger } from './lib/logger';

export async function middleware(request: NextRequest) {
  // Apply rate limiting to API routes
  if (request.nextUrl.pathname.startsWith('/api')) {
    try {
      const ip = request.ip ?? request.headers.get('x-forwarded-for') ?? 'unknown';
      const { success, limit, reset, remaining } = await rateLimiter.limit(`${ip}:${request.nextUrl.pathname}`);
      
      if (!success) {
        logger.warn('Rate limit exceeded', { ip, path: request.nextUrl.pathname });
        return new NextResponse('Too Many Requests', {
          status: 429,
          headers: {
            'Retry-After': reset.toString(),
            'X-RateLimit-Limit': limit.toString(),
            'X-RateLimit-Remaining': remaining.toString(),
            'X-RateLimit-Reset': reset.toString(),
          },
        });
      }
    } catch (error) {
      logger.error('Rate limiting error:', { error });
      // Continue without rate limiting if there's an error
    }
  }

  const response = NextResponse.next();
  const headers = response.headers;
  const isDevelopment = process.env.NODE_ENV === 'development';

  // Add CORS headers
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key');
  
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
    
    headers.set(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.cloudflare.com",
        "font-src 'self' data: https://fonts.gstatic.com https://*.cloudflare.com",
        "img-src 'self' data: blob: https://* http://*",
        "connect-src 'self' https://* http://*",
        "frame-src 'self' https://challenges.cloudflare.com",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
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
  if (request.nextUrl.pathname.startsWith('/api')) {
    headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    headers.set('Pragma', 'no-cache');
    headers.set('Expires', '0');
  }

  return response;
}

// Only run middleware on specific paths
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}; 
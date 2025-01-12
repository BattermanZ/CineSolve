import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logger } from '@/lib/logger';

let startupComplete = false;

export async function middleware(request: NextRequest) {
  // Only run startup once
  if (!startupComplete && !request.nextUrl.pathname.startsWith('/_next')) {
    try {
      const response = await fetch(`${request.nextUrl.origin}/api/setup`);
      if (!response.ok) {
        const error = await response.text();
        logger.error('Failed to setup API key', { error });
      } else {
        const result = await response.json();
        logger.info('API key setup completed', result);
      }
    } catch (error) {
      logger.error('Failed to complete startup tasks', {
        error: error instanceof Error ? error.message : error
      });
    } finally {
      startupComplete = true;
    }
  }

  return NextResponse.next();
}

// Only run middleware on API routes
export const config = {
  matcher: '/api/:path*',
} 
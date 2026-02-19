import { NextRequest, NextResponse } from 'next/server';
import { cleanupExpiredCache } from '@/lib/cache';
import { logger } from '@/lib/logger';
import { validateApiKey } from '@/lib/auth';
import { withRouteContext } from '@/lib/route-context';

// This route should be called by a CRON job
export async function POST(request: NextRequest) {
  return withRouteContext(request, async () => {
    // Validate API key
    const authError = await validateApiKey(request);
    if (authError) return authError;

    try {
      await cleanupExpiredCache();
      return NextResponse.json({ success: true });
    } catch (error) {
      logger.error('Failed to cleanup cache:', { error });
      return NextResponse.json({ error: 'Failed to cleanup cache' }, { status: 500 });
    }
  });
} 

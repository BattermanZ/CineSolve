import { NextResponse } from 'next/server';
import { cleanupExpiredCache } from '@/lib/cache';
import { logger } from '@/lib/logger';

// This route should be called by a CRON job
export async function POST(request: Request) {
  try {
    // Check for authorization (you can add API key check here if needed)
    await cleanupExpiredCache();
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error('Failed to cleanup cache:', { error });
    return NextResponse.json(
      { error: 'Failed to cleanup cache' },
      { status: 500 }
    );
  }
} 
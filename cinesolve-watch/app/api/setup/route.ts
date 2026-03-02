import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';
import { validateApiKey } from '@/lib/auth';
import { withRouteContext } from '@/lib/route-context';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  return withRouteContext(request, async () => {
    // Validate API key (this endpoint mutates DB state)
    const authError = await validateApiKey(request, { allowBootstrapEnvKey: true });
    if (authError) return authError;

    try {
      const NEWSLETTER_API_KEY = process.env.NEWSLETTER_API_KEY;
      if (!NEWSLETTER_API_KEY) {
        logger.error('NEWSLETTER_API_KEY is not set');
        return NextResponse.json({ error: 'API key not configured' }, { status: 500 });
      }

      // Check if the API key already exists
      const existingKey = await prisma.apiKey.findUnique({
        where: { key: NEWSLETTER_API_KEY },
      });

      if (existingKey) {
        // Update lastUsedAt if the key exists but is inactive
        if (!existingKey.isActive) {
          await prisma.apiKey.update({
            where: { id: existingKey.id },
            data: { isActive: true, lastUsedAt: new Date() },
          });
          logger.info('Reactivated existing API key');
        }
        return NextResponse.json({ status: 'active', message: 'API key is ready' });
      }

      // Create new API key if it doesn't exist
      await prisma.apiKey.create({
        data: {
          key: NEWSLETTER_API_KEY,
          name: 'newsletter-app',
          isActive: true,
        },
      });
      logger.info('Created new API key');

      return NextResponse.json({ status: 'created', message: 'API key created successfully' });
    } catch (error) {
      logger.error('Failed to setup API key', {
        error: error instanceof Error ? error.message : error,
      });
      return NextResponse.json({ error: 'Failed to setup API key' }, { status: 500 });
    }
  });
} 

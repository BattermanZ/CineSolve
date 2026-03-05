import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';
import { validateApiKey } from '@/lib/auth';
import { withRouteContext } from '@/lib/route-context';
import { hashApiKey } from '@/lib/api-key';
import crypto from 'crypto';

export const runtime = 'nodejs';

function validateSetupToken(request: NextRequest): NextResponse | null {
  const expected = process.env.SETUP_TOKEN;
  if (!expected) {
    logger.error('SETUP_TOKEN is not configured');
    return NextResponse.json({ error: 'Setup token not configured' }, { status: 500 });
  }

  const provided = request.headers.get('x-setup-token');
  if (!provided) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (provided.length !== expected.length) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const isValid = crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
  if (!isValid) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return null;
}

export async function GET(request: NextRequest) {
  return withRouteContext(request, async () => {
    const setupTokenError = validateSetupToken(request);
    if (setupTokenError) return setupTokenError;

    // Validate API key (this endpoint mutates DB state)
    const authError = await validateApiKey(request, { allowBootstrapEnvKey: true });
    if (authError) return authError;

    try {
      const NEWSLETTER_API_KEY = process.env.NEWSLETTER_API_KEY;
      if (!NEWSLETTER_API_KEY) {
        logger.error('NEWSLETTER_API_KEY is not set');
        return NextResponse.json({ error: 'API key not configured' }, { status: 500 });
      }

      const keyHash = hashApiKey(NEWSLETTER_API_KEY);
      const existingKey = await prisma.apiKey.findFirst({
        where: {
          name: 'newsletter-app',
          OR: [{ keyHash }, { key: NEWSLETTER_API_KEY }],
        },
      });

      if (existingKey) {
        await prisma.apiKey.update({
          where: { id: existingKey.id },
          data: {
            isActive: true,
            lastUsedAt: new Date(),
            keyHash,
            keyPrefix: null,
            key: null,
          },
        });
        await prisma.apiKey.updateMany({
          where: {
            name: 'newsletter-app',
            isActive: true,
            NOT: { id: existingKey.id },
          },
          data: { isActive: false },
        });
        logger.info('Ensured existing API key in hash-only storage');
        return NextResponse.json({ status: 'active', message: 'API key is ready' });
      }

      const createdKey = await prisma.apiKey.create({
        data: {
          key: null,
          keyHash,
          keyPrefix: null,
          name: 'newsletter-app',
          isActive: true,
        },
      });
      await prisma.apiKey.updateMany({
        where: {
          name: 'newsletter-app',
          isActive: true,
          NOT: { id: createdKey.id },
        },
        data: { isActive: false },
      });
      logger.info('Created new API key in hash-only storage');

      return NextResponse.json({ status: 'created', message: 'API key created successfully' });
    } catch (error) {
      logger.error('Failed to setup API key', {
        error: error instanceof Error ? error.message : error,
      });
      return NextResponse.json({ error: 'Failed to setup API key' }, { status: 500 });
    }
  });
} 

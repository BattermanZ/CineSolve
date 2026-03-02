import { NextRequest, NextResponse } from 'next/server';
import { logger } from './logger';
import crypto from 'crypto';
import { prisma } from './db';

// API key validation with timing-safe comparison
function safeCompare(a: string, b: string) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return crypto.timingSafeEqual(bufA, bufB);
}

type ValidateApiKeyOptions = {
  allowBootstrapEnvKey?: boolean;
};

export async function validateApiKey(
  req: NextRequest,
  options: ValidateApiKeyOptions = {}
): Promise<NextResponse | null> {
  try {
    const apiKey = req.headers.get('x-api-key');

    if (!apiKey) {
      logger.error('API key missing', { hasApiKey: !!apiKey });
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const keyRecord = await prisma.apiKey.findFirst({
      where: {
        key: apiKey,
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    if (keyRecord) {
      await prisma.apiKey.update({
        where: { id: keyRecord.id },
        data: { lastUsedAt: new Date() },
      });
      return null;
    }

    if (options.allowBootstrapEnvKey) {
      const storedKey = process.env.NEWSLETTER_API_KEY;
      if (!storedKey) {
        logger.error('Bootstrap API key missing from environment');
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      const isValidBootstrapKey =
        apiKey.length === storedKey.length && safeCompare(apiKey, storedKey);
      if (isValidBootstrapKey) {
        return null;
      }
    }

    logger.error('Invalid API key');
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  } catch (error) {
    logger.error('API key validation error:', { error });
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

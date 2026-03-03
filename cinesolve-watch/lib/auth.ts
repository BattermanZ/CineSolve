import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { prisma } from './db';
import { logger } from './logger';
import { hashApiKey } from './api-key';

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
      logger.error('API key missing', { hasApiKey: false });
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const keyHash = hashApiKey(apiKey);
    const keyRecord = await prisma.apiKey.findFirst({
      where: {
        isActive: true,
        OR: [{ keyHash }, { key: apiKey }],
      },
      select: {
        id: true,
        keyHash: true,
        key: true,
      },
    });

    if (keyRecord) {
      const updateData: {
        lastUsedAt: Date;
        keyHash?: string;
        key?: null;
      } = {
        lastUsedAt: new Date(),
      };

      // Legacy plaintext rows are upgraded to hash-only storage on successful auth.
      if (keyRecord.keyHash !== keyHash || keyRecord.key !== null) {
        updateData.keyHash = keyHash;
        updateData.key = null;
      }

      await prisma.apiKey.update({
        where: { id: keyRecord.id },
        data: updateData,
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

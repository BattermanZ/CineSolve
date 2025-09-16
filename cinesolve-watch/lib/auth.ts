import { NextRequest, NextResponse } from 'next/server';
import { logger } from './logger';
import crypto from 'crypto';

// API key validation with timing-safe comparison
function safeCompare(a: string, b: string) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return crypto.timingSafeEqual(bufA, bufB);
}

export function validateApiKey(req: NextRequest): NextResponse | null {
  try {
    const apiKey = req.headers.get('x-api-key');
    const storedKey = process.env.NEWSLETTER_API_KEY;

    if (!apiKey || !storedKey) {
      logger.error('API key missing', { hasApiKey: !!apiKey, hasStoredKey: !!storedKey });
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Use timing-safe comparison to prevent timing attacks
    const isValid = apiKey.length === storedKey.length && safeCompare(apiKey, storedKey);
    
    if (!isValid) {
      logger.error('Invalid API key');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    return null;
  } catch (error) {
    logger.error('API key validation error:', { error });
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

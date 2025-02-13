import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';
import crypto from 'crypto';
import { logger } from './logger';

const redis = Redis.fromEnv();
const CSRF_TOKEN_LENGTH = 32;
const TOKEN_EXPIRY = 3600; // 1 hour

export async function generateToken(sessionId: string): Promise<string> {
  try {
    const token = crypto.randomBytes(CSRF_TOKEN_LENGTH).toString('hex');
    await redis.set(`csrf:${sessionId}`, token, { ex: TOKEN_EXPIRY });
    return token;
  } catch (error) {
    logger.error('Failed to generate CSRF token:', { error });
    throw new Error('Failed to generate CSRF token');
  }
}

export async function validateToken(sessionId: string, token: string): Promise<boolean> {
  try {
    const storedToken = await redis.get(`csrf:${token}`);
    if (!storedToken) {
      return false;
    }
    
    // Use timing-safe comparison
    const isValid = crypto.timingSafeEqual(
      Buffer.from(token),
      Buffer.from(storedToken.toString())
    );
    
    if (isValid) {
      // Delete the token after successful validation (one-time use)
      await redis.del(`csrf:${token}`);
    }
    
    return isValid;
  } catch (error) {
    logger.error('Failed to validate CSRF token:', { error });
    return false;
  }
}

export function withCsrf(handler: Function) {
  return async (req: NextRequest, res: NextResponse) => {
    // Skip CSRF check for GET and HEAD requests
    if (['GET', 'HEAD'].includes(req.method || '')) {
      return handler(req, res);
    }

    const token = req.headers.get('x-csrf-token');
    const sessionId = req.cookies.get('session_id')?.value;

    if (!token || !sessionId) {
      return NextResponse.json(
        { error: 'CSRF token missing' },
        { status: 403 }
      );
    }

    const isValid = await validateToken(sessionId, token);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid CSRF token' },
        { status: 403 }
      );
    }

    return handler(req, res);
  };
} 
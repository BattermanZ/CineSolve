import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { logger } from './logger';

const CSRF_TOKEN_LENGTH = 32;
const TOKEN_EXPIRY = 3600 * 1000; // 1 hour in milliseconds

interface StoredToken {
  value: string;
  expiresAt: number;
}

const tokenStore = new Map<string, StoredToken>();

export async function generateToken(sessionId: string): Promise<string> {
  try {
    const token = crypto.randomBytes(CSRF_TOKEN_LENGTH).toString('hex');
    tokenStore.set(sessionId, {
      value: token,
      expiresAt: Date.now() + TOKEN_EXPIRY
    });
    return token;
  } catch (error) {
    logger.error('Failed to generate CSRF token:', { error });
    throw new Error('Failed to generate CSRF token');
  }
}

export async function validateToken(sessionId: string, token: string): Promise<boolean> {
  try {
    const storedToken = tokenStore.get(sessionId);
    if (!storedToken) {
      return false;
    }

    if (Date.now() > storedToken.expiresAt) {
      tokenStore.delete(sessionId);
      return false;
    }

    if (token.length !== storedToken.value.length) {
      return false;
    }

    const isValid = crypto.timingSafeEqual(Buffer.from(token), Buffer.from(storedToken.value));

    if (isValid) {
      tokenStore.delete(sessionId);
    }

    return isValid;
  } catch (error) {
    logger.error('Failed to validate CSRF token:', { error });
    return false;
  }
}

type CsrfHandler = (req: NextRequest, res: NextResponse) => Promise<NextResponse> | NextResponse;

function isMutatingMethod(method: string | null): boolean {
  return !['GET', 'HEAD', 'OPTIONS'].includes(method ?? '');
}

export function withCsrf(handler: CsrfHandler) {
  return async (req: NextRequest, res: NextResponse) => {
    if (!isMutatingMethod(req.method)) {
      return handler(req, res);
    }

    const sessionId = req.cookies.get('session_id')?.value;
    // CSRF is only required for stateful cookie-authenticated mutating requests.
    if (!sessionId) {
      return handler(req, res);
    }

    const token = req.headers.get('x-csrf-token');

    if (!token) {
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

import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';

const isDevelopment = process.env.NODE_ENV === 'development';
const TURNSTILE_SECRET_KEY = process.env.TURNSTILE_SECRET_KEY;

// Log environment setup
logger.info('Subscribe API environment:', {
  isDevelopment,
  hasTurnstileKey: !!TURNSTILE_SECRET_KEY,
  keyLength: TURNSTILE_SECRET_KEY?.length
});

async function validateTurnstileToken(token: string, ip: string): Promise<{ success: boolean; errors?: string[] }> {
  // Skip validation in development
  if (isDevelopment) {
    logger.info('Skipping Turnstile validation in development mode');
    return { success: true };
  }

  try {
    if (!TURNSTILE_SECRET_KEY) {
      logger.error('Turnstile secret key is not configured');
      return { 
        success: false, 
        errors: ['configuration-error']
      };
    }

    logger.info('Validating Turnstile token', { 
      hasToken: !!token,
      tokenLength: token?.length,
      ip,
      hasSecretKey: !!TURNSTILE_SECRET_KEY
    });

    const formData = new URLSearchParams();
    formData.append('secret', TURNSTILE_SECRET_KEY);
    formData.append('response', token);
    formData.append('remoteip', ip);

    const response = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString(),
      }
    );

    const data = await response.json();
    logger.info('Turnstile validation response:', { 
      success: data.success,
      errors: data['error-codes']
    });

    if (!data.success) {
      logger.error('Turnstile validation failed:', {
        errors: data['error-codes']
      });
      return { 
        success: false, 
        errors: data['error-codes']
      };
    }

    return { success: true };
  } catch (error) {
    logger.error('Error validating Turnstile token:', { 
      error: error instanceof Error ? error.message : String(error)
    });
    return { 
      success: false, 
      errors: ['validation-failed']
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const email = formData.get('email');
    const name = formData.get('name');
    const token = formData.get('cf-turnstile-response');
    const ip = request.ip || request.headers.get('x-forwarded-for') || 'unknown';

    logger.info('Processing subscription request:', {
      hasEmail: !!email,
      hasName: !!name,
      hasTurnstileToken: !!token,
      tokenLength: token ? token.toString().length : 0,
      ip
    });

    // In development, only check for email
    if (isDevelopment) {
      if (!email) {
        return NextResponse.json(
          { error: 'Missing email address' },
          { status: 400 }
        );
      }
    } else {
      // In production, check both email and token
      if (!email || !token) {
        logger.error('Missing required fields:', {
          hasEmail: !!email,
          hasToken: !!token
        });
        return NextResponse.json(
          { error: 'Missing required fields' },
          { status: 400 }
        );
      }

      const validation = await validateTurnstileToken(token.toString(), ip);
      if (!validation.success) {
        logger.error('Turnstile validation failed:', {
          errors: validation.errors
        });
        return NextResponse.json(
          { 
            error: 'Invalid CAPTCHA',
            details: validation.errors 
          },
          { status: 400 }
        );
      }
    }

    const listmonkResponse = await fetch('https://listmonk.battercloud.cc/subscription/form', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        email: email.toString(),
        name: name?.toString() || '',
        l: '2bcff54d-b7cf-4431-bdbf-0a5d7e0fb8ad',
      }),
    });

    if (!listmonkResponse.ok) {
      const errorText = await listmonkResponse.text();
      logger.error('Listmonk subscription failed:', { 
        status: listmonkResponse.status,
        error: errorText
      });
      throw new Error('Failed to subscribe to newsletter');
    }

    logger.info('Newsletter subscription successful:', { email });
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error('Newsletter subscription failed:', { 
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    });
    return NextResponse.json(
      { error: 'Failed to process subscription' },
      { status: 500 }
    );
  }
} 
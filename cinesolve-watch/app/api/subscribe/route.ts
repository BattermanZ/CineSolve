import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import getConfig from 'next/config';

const { serverRuntimeConfig } = getConfig();
const isDevelopment = process.env.NODE_ENV === 'development';

async function validateTurnstileToken(token: string, ip: string): Promise<{ success: boolean; errors?: string[] }> {
  // Skip validation in development
  if (isDevelopment) {
    logger.info('Skipping Turnstile validation in development mode');
    return { success: true };
  }

  try {
    const formData = new URLSearchParams();
    formData.append('secret', serverRuntimeConfig.turnstileSecretKey);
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
      errors: data['error-codes'],
      hasSecret: !!serverRuntimeConfig.turnstileSecretKey
    });

    if (!data.success) {
      return { 
        success: false, 
        errors: data['error-codes']
      };
    }

    return { success: true };
  } catch (error) {
    logger.error('Error validating Turnstile token:', { error });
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
      ip,
      environment: process.env.NODE_ENV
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
        return NextResponse.json(
          { error: 'Missing required fields' },
          { status: 400 }
        );
      }

      const validation = await validateTurnstileToken(token.toString(), ip);
      if (!validation.success) {
        logger.error('Turnstile validation failed:', validation.errors);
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
    logger.error('Newsletter subscription failed:', { error });
    return NextResponse.json(
      { error: 'Failed to process subscription' },
      { status: 500 }
    );
  }
} 
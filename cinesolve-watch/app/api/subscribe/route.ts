import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import getConfig from 'next/config';

const { serverRuntimeConfig } = getConfig();

async function validateTurnstileToken(token: string): Promise<{ success: boolean; errors?: string[] }> {
  try {
    const response = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          secret: serverRuntimeConfig.turnstileSecretKey,
          response: token,
        }),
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
    // Get the form data
    const formData = await request.formData();
    const email = formData.get('email');
    const name = formData.get('name');
    const turnstileResponse = formData.get('cf-turnstile-response');

    logger.info('Processing subscription request:', {
      hasEmail: !!email,
      hasName: !!name,
      hasTurnstileResponse: !!turnstileResponse
    });

    // Validate required fields
    if (!email || !turnstileResponse) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate Turnstile token
    const validation = await validateTurnstileToken(turnstileResponse.toString());
    if (!validation.success) {
      return NextResponse.json(
        { 
          error: 'Invalid CAPTCHA',
          details: validation.errors 
        },
        { status: 400 }
      );
    }

    // Forward to Listmonk
    const listmonkResponse = await fetch('https://listmonk.battercloud.cc/subscription/form', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        email: email.toString(),
        name: name?.toString() || '',
        l: '2bcff54d-b7cf-4431-bdbf-0a5d7e0fb8ad', // Newsletter list ID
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
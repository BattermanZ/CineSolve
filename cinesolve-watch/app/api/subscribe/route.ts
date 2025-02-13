import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import getConfig from 'next/config';

const { serverRuntimeConfig } = getConfig();

async function validateTurnstileToken(token: string): Promise<boolean> {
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
    if (!data.success) {
      logger.error('Turnstile validation failed:', { errors: data['error-codes'] });
      return false;
    }

    return true;
  } catch (error) {
    logger.error('Error validating Turnstile token:', { error });
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    // Get the form data
    const formData = await request.formData();
    const email = formData.get('email');
    const name = formData.get('name');
    const turnstileResponse = formData.get('cf-turnstile-response');

    // Validate required fields
    if (!email || !turnstileResponse) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate Turnstile token
    const isValid = await validateTurnstileToken(turnstileResponse.toString());
    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid CAPTCHA' },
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
      throw new Error('Failed to subscribe to newsletter');
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error('Newsletter subscription failed:', { error });
    return NextResponse.json(
      { error: 'Failed to process subscription' },
      { status: 500 }
    );
  }
} 
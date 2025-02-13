import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const email = formData.get('email');
    const name = formData.get('name');
    const ip = request.ip || request.headers.get('x-forwarded-for') || 'unknown';

    logger.info('Processing subscription request:', {
      hasEmail: !!email,
      hasName: !!name,
      ip
    });

    if (!email) {
      logger.error('Missing email address');
      return NextResponse.json(
        { error: 'Missing email address' },
        { status: 400 }
      );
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
      const errorData = await listmonkResponse.json();
      logger.error('Listmonk subscription failed:', { error: errorData });
      return NextResponse.json(
        { error: 'Failed to subscribe to newsletter' },
        { status: 500 }
      );
    }

    logger.info('Subscription successful:', { email });
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error('Subscription error:', { error });
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 
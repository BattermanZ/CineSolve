import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { withRouteContext } from '@/lib/route-context';

function getListmonkFormUrl(): string | null {
  const apiUrl = process.env.LISTMONK_API_URL;
  if (!apiUrl) return null;

  try {
    const parsed = new URL(apiUrl);
    let pathname = parsed.pathname || '/';
    pathname = pathname.replace(/\/$/, '');
    if (pathname.endsWith('/api')) {
      pathname = pathname.slice(0, -'/api'.length) || '/';
    }
    parsed.pathname = `${pathname.replace(/\/$/, '')}/subscription/form`;
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

function getEmailDomain(email: string): string | null {
  const at = email.lastIndexOf('@');
  if (at === -1) return null;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return domain || null;
}

export async function POST(request: NextRequest) {
  return withRouteContext(request, async () => {
    try {
      const formData = await request.formData();
      const email = formData.get('email');
      const name = formData.get('name');

      logger.info('Processing subscription request:', {
        hasEmail: !!email,
        hasName: !!name,
      });

      if (!email) {
        logger.error('Missing email address');
        return NextResponse.json({ error: 'Missing email address' }, { status: 400 });
      }

      const formUrl = getListmonkFormUrl();
      if (!formUrl) {
        logger.error('LISTMONK_API_URL is not set or invalid');
        return NextResponse.json({ error: 'Subscription is not configured' }, { status: 500 });
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);
      const listmonkResponse = await fetch(formUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          email: email.toString(),
          name: name?.toString() || '',
          l: '2bcff54d-b7cf-4431-bdbf-0a5d7e0fb8ad',
        }),
        signal: controller.signal,
      }).finally(() => {
        clearTimeout(timeout);
      });

      if (!listmonkResponse.ok) {
        let errorBody: unknown = null;
        try {
          errorBody = await listmonkResponse.json();
        } catch {
          try {
            const text = await listmonkResponse.text();
            errorBody = text.slice(0, 2_000);
          } catch {
            errorBody = null;
          }
        }

        logger.error('Listmonk subscription failed:', {
          status: listmonkResponse.status,
          statusText: listmonkResponse.statusText,
          error: errorBody,
        });
        return NextResponse.json({ error: 'Failed to subscribe to newsletter' }, { status: 500 });
      }

      logger.info('Subscription successful', { emailDomain: getEmailDomain(email.toString()) });
      return NextResponse.json({ success: true });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        logger.error('Subscription request timed out');
        return NextResponse.json({ error: 'Subscription service timed out' }, { status: 504 });
      }
      logger.error('Subscription error:', { error });
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
  });
} 

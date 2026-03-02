import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('@/lib/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

vi.mock('@/lib/route-context', () => ({
  withRouteContext: vi.fn(async (_request: NextRequest, handler: () => Promise<Response>) => handler()),
}));

import { POST } from '../subscribe/route';

function makeFormRequest(path: string, fields: Record<string, string>) {
  const body = new URLSearchParams(fields);
  return new NextRequest(`http://localhost:2356${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
    },
    body,
  });
}

describe('POST /api/subscribe', () => {
  beforeEach(() => {
    process.env.LISTMONK_API_URL = 'http://listmonk:9000/api';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.LISTMONK_API_URL;
  });

  it('returns 400 when email is missing', async () => {
    const request = makeFormRequest('/api/subscribe', { name: 'Neo' });

    const response = await POST(request);
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: 'Missing email address' });
  });

  it('returns 500 when LISTMONK_API_URL is missing', async () => {
    delete process.env.LISTMONK_API_URL;
    const request = makeFormRequest('/api/subscribe', { email: 'neo@zion.io' });

    const response = await POST(request);
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'Subscription is not configured' });
  });

  it('posts to listmonk form endpoint and returns success', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }))
    );

    const request = makeFormRequest('/api/subscribe', {
      email: 'neo@zion.io',
      name: 'Neo',
    });

    const response = await POST(request);

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(
      'http://listmonk:9000/subscription/form',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      })
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true });
  });

  it('returns 500 when upstream responds with non-ok', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ message: 'rejected' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        })
      )
    );

    const request = makeFormRequest('/api/subscribe', { email: 'neo@zion.io' });
    const response = await POST(request);

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'Failed to subscribe to newsletter' });
  });

  it('returns 504 on AbortError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        const err = new Error('timed out');
        err.name = 'AbortError';
        throw err;
      })
    );

    const request = makeFormRequest('/api/subscribe', { email: 'neo@zion.io' });
    const response = await POST(request);

    expect(response.status).toBe(504);
    await expect(response.json()).resolves.toEqual({ error: 'Subscription service timed out' });
  });

  it('returns 500 on unexpected errors', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network down'); }));

    const request = makeFormRequest('/api/subscribe', { email: 'neo@zion.io' });
    const response = await POST(request);

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'Internal server error' });
  });
});

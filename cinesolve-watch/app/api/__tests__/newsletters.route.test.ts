import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('server-only', () => ({}));

const validateApiKeyMock = vi.hoisted(() => vi.fn());
const prismaMock = vi.hoisted(() => ({
  newsletter: {
    create: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
}));

vi.mock('@/lib/auth', () => ({
  validateApiKey: validateApiKeyMock,
}));

vi.mock('@/lib/db', () => ({
  prisma: prismaMock,
}));

vi.mock('@/lib/logger', () => ({
  setRequestIdProvider: vi.fn(),
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

import { GET, POST } from '../newsletters/route';

function jsonReq(url: string, method: 'GET' | 'POST', body?: unknown) {
  return new NextRequest(url, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
}

describe('api/newsletters route', () => {
  beforeEach(() => {
    validateApiKeyMock.mockReset();
    prismaMock.newsletter.create.mockReset();
    prismaMock.newsletter.findMany.mockReset();
    prismaMock.newsletter.count.mockReset();
    validateApiKeyMock.mockReturnValue(null);
    delete process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL;
    delete process.env.CINESOLVE_WATCH_URL;
  });

  it('POST returns auth response when api key is invalid', async () => {
    validateApiKeyMock.mockReturnValueOnce(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    );

    const response = await POST(
      jsonReq('http://localhost:2356/api/newsletters', 'POST', {
        title: 'CineSolve - T',
        html: '<div><p>Hello <a href="https://example.com">world</a></p><img src="https://example.com/poster.jpg" alt="Poster" /></div>',
        sentAt: '2026-03-02T10:00:00.000Z',
      })
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
    expect(prismaMock.newsletter.create).not.toHaveBeenCalled();
  });

  it('POST returns 400 for invalid body', async () => {
    const response = await POST(
      jsonReq('http://localhost:2356/api/newsletters', 'POST', {
        title: '',
        html: '<div></div>',
        sentAt: 'not-a-date',
      })
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ error: 'Invalid request body' });
  });

  it('POST returns 400 for unsafe html content', async () => {
    const response = await POST(
      jsonReq('http://localhost:2356/api/newsletters', 'POST', {
        title: 'CineSolve - Unsafe',
        html: '<div><script>alert(1)</script></div>',
        sentAt: '2026-03-02T10:00:00.000Z',
      })
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ error: 'Invalid request body' });
    expect(prismaMock.newsletter.create).not.toHaveBeenCalled();
  });

  it('POST creates newsletter and returns canonicalUrl', async () => {
    process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL = 'https://watch.example/';
    const validPayload = {
      title: 'CineSolve - T',
      html: '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F6EFE9;"><tr><td align="center"><a href="https://example.com/read">Read online</a></td></tr></table>',
      sentAt: '2026-03-02T10:00:00.000Z',
    };

    prismaMock.newsletter.create.mockResolvedValueOnce({
      id: 'n1',
      title: 'CineSolve - T',
      html: '<p>x</p>',
      sentAt: new Date('2026-03-02T10:00:00.000Z'),
      createdAt: new Date('2026-03-02T10:01:00.000Z'),
    });

    const response = await POST(
      jsonReq('http://localhost:2356/api/newsletters', 'POST', {
        ...validPayload,
      })
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBeTruthy();
    const json = await response.json();
    expect(json).toMatchObject({
      id: 'n1',
      canonicalUrl: 'https://watch.example/newsletters/n1',
    });
  });

  it('GET returns paginated newsletters', async () => {
    prismaMock.newsletter.findMany.mockResolvedValueOnce([
      {
        id: 'n3',
        title: 'CineSolve - Latest',
        sentAt: new Date('2026-03-01T10:00:00.000Z'),
        createdAt: new Date('2026-03-01T10:01:00.000Z'),
      },
    ]);
    prismaMock.newsletter.count.mockResolvedValueOnce(7);

    const response = await GET(jsonReq('http://localhost:2356/api/newsletters?page=2&limit=3', 'GET'));

    expect(prismaMock.newsletter.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 3, take: 3 })
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBeTruthy();
    const json = await response.json();
    expect(json.pagination).toEqual({ total: 7, pages: 3, current: 2, limit: 3 });
  });

  it('GET returns 400 for invalid pagination params', async () => {
    const response = await GET(jsonReq('http://localhost:2356/api/newsletters?page=0&limit=1000', 'GET'));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: 'Invalid pagination parameters',
    });
    expect(prismaMock.newsletter.findMany).not.toHaveBeenCalled();
  });

  it('GET returns 400 for malformed pagination params', async () => {
    const response = await GET(
      jsonReq('http://localhost:2356/api/newsletters?page=1abc&limit=10foo', 'GET')
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: 'Invalid pagination parameters',
    });
    expect(prismaMock.newsletter.findMany).not.toHaveBeenCalled();
  });

  it('GET returns 500 when prisma fails', async () => {
    prismaMock.newsletter.findMany.mockRejectedValueOnce(new Error('db down'));

    const response = await GET(jsonReq('http://localhost:2356/api/newsletters', 'GET'));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'Failed to fetch newsletters' });
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const prismaMock = vi.hoisted(() => ({
  apiKey: {
    findFirst: vi.fn(),
  },
  newsletter: {
    count: vi.fn(),
  },
}));

vi.mock('@/lib/db', () => ({
  prisma: prismaMock,
}));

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

import { GET } from '../health/route';

describe('GET /api/health', () => {
  beforeEach(() => {
    prismaMock.apiKey.findFirst.mockReset();
    prismaMock.newsletter.count.mockReset();
    delete process.env.NEWSLETTER_API_KEY;
  });

  it('returns 500 when NEWSLETTER_API_KEY is missing', async () => {
    const response = await GET(new NextRequest('http://localhost:2356/api/health', { method: 'GET' }));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      status: 'error',
      message: 'API key not configured',
    });
  });

  it('returns 500 when active newsletter key is missing in db', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findFirst.mockResolvedValueOnce(null);

    const response = await GET(new NextRequest('http://localhost:2356/api/health', { method: 'GET' }));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      status: 'error',
      message: 'Newsletter API key not properly configured',
    });
  });

  it('returns healthy status when dependencies are available', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findFirst.mockResolvedValueOnce({ id: 'k1', isActive: true });
    prismaMock.newsletter.count.mockResolvedValueOnce(42);

    const response = await GET(new NextRequest('http://localhost:2356/api/health', { method: 'GET' }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      status: 'healthy',
      database: 'connected',
      apiKey: 'configured',
      newsletterCount: 42,
    });
  });

  it('returns 500 when prisma throws', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findFirst.mockRejectedValueOnce(new Error('db down'));

    const response = await GET(new NextRequest('http://localhost:2356/api/health', { method: 'GET' }));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      status: 'error',
      message: 'Health check failed',
    });
  });
});

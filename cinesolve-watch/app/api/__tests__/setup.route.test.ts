import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const validateApiKeyMock = vi.hoisted(() => vi.fn());
const prismaMock = vi.hoisted(() => ({
  apiKey: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('@/lib/auth', () => ({
  validateApiKey: validateApiKeyMock,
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

async function loadRoute() {
  vi.resetModules();
  return import('../setup/route');
}

describe('GET /api/setup', () => {
  beforeEach(() => {
    validateApiKeyMock.mockReset();
    prismaMock.apiKey.findUnique.mockReset();
    prismaMock.apiKey.create.mockReset();
    prismaMock.apiKey.update.mockReset();
    validateApiKeyMock.mockReturnValue(null);
    delete process.env.NEWSLETTER_API_KEY;
  });

  it('returns auth response when unauthorized', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    validateApiKeyMock.mockReturnValueOnce(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    );
    const { GET } = await loadRoute();

    const response = await GET(new NextRequest('http://localhost:2356/api/setup', { method: 'GET' }));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
  });

  it('returns 500 when NEWSLETTER_API_KEY is missing', async () => {
    const { GET } = await loadRoute();

    const response = await GET(new NextRequest('http://localhost:2356/api/setup', { method: 'GET' }));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'API key not configured' });
  });

  it('reactivates existing inactive key', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findUnique.mockResolvedValueOnce({ id: 'k1', isActive: false });
    prismaMock.apiKey.update.mockResolvedValueOnce({ id: 'k1', isActive: true });
    const { GET } = await loadRoute();

    const response = await GET(new NextRequest('http://localhost:2356/api/setup', { method: 'GET' }));

    expect(prismaMock.apiKey.update).toHaveBeenCalledWith({
      where: { id: 'k1' },
      data: expect.objectContaining({ isActive: true }),
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: 'active', message: 'API key is ready' });
  });

  it('creates new key when missing', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findUnique.mockResolvedValueOnce(null);
    prismaMock.apiKey.create.mockResolvedValueOnce({ id: 'k2' });
    const { GET } = await loadRoute();

    const response = await GET(new NextRequest('http://localhost:2356/api/setup', { method: 'GET' }));

    expect(prismaMock.apiKey.create).toHaveBeenCalledWith({
      data: { key: 'secret', name: 'newsletter-app', isActive: true },
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      status: 'created',
      message: 'API key created successfully',
    });
  });
});

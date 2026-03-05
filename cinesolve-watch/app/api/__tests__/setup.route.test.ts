import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('server-only', () => ({}));

const validateApiKeyMock = vi.hoisted(() => vi.fn());
const prismaMock = vi.hoisted(() => ({
  apiKey: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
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

async function loadRoute() {
  vi.resetModules();
  return import('../setup/route');
}

describe('GET /api/setup', () => {
  function setupRequest() {
    return new NextRequest('http://localhost:2356/api/setup', {
      method: 'GET',
      headers: { 'x-setup-token': 'setup-secret' },
    });
  }

  beforeEach(() => {
    validateApiKeyMock.mockReset();
    prismaMock.apiKey.findFirst.mockReset();
    prismaMock.apiKey.create.mockReset();
    prismaMock.apiKey.update.mockReset();
    prismaMock.apiKey.updateMany.mockReset();
    validateApiKeyMock.mockReturnValue(null);
    delete process.env.NEWSLETTER_API_KEY;
    process.env.SETUP_TOKEN = 'setup-secret';
    process.env.CINESOLVE_API_KEY_PEPPER = 'test-pepper';
  });

  it('returns 401 when setup token is missing', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    const { GET } = await loadRoute();

    const response = await GET(new NextRequest('http://localhost:2356/api/setup', { method: 'GET' }));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
    expect(validateApiKeyMock).not.toHaveBeenCalled();
  });

  it('returns 500 when setup token env is missing', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    delete process.env.SETUP_TOKEN;
    const { GET } = await loadRoute();

    const response = await GET(setupRequest());

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'Setup token not configured' });
    expect(validateApiKeyMock).not.toHaveBeenCalled();
  });

  it('returns auth response when unauthorized', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    validateApiKeyMock.mockReturnValueOnce(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    );
    const { GET } = await loadRoute();

    const response = await GET(setupRequest());

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
  });

  it('returns 500 when NEWSLETTER_API_KEY is missing', async () => {
    const { GET } = await loadRoute();

    const response = await GET(setupRequest());

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'API key not configured' });
  });

  it('upgrades existing inactive key to active hash-only storage', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findFirst.mockResolvedValueOnce({ id: 'k1', isActive: false, key: 'secret' });
    prismaMock.apiKey.update.mockResolvedValueOnce({ id: 'k1', isActive: true });
    const { GET } = await loadRoute();

    const response = await GET(setupRequest());

    expect(prismaMock.apiKey.update).toHaveBeenCalledWith({
      where: { id: 'k1' },
      data: expect.objectContaining({
        isActive: true,
        lastUsedAt: expect.any(Date),
        keyHash: expect.any(String),
        keyPrefix: null,
        key: null,
      }),
    });
    expect(prismaMock.apiKey.updateMany).toHaveBeenCalledWith({
      where: {
        name: 'newsletter-app',
        isActive: true,
        NOT: { id: 'k1' },
      },
      data: { isActive: false },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBeTruthy();
    await expect(response.json()).resolves.toEqual({ status: 'active', message: 'API key is ready' });
  });

  it('creates new hashed key when missing', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findFirst.mockResolvedValueOnce(null);
    prismaMock.apiKey.create.mockResolvedValueOnce({ id: 'k2' });
    const { GET } = await loadRoute();

    const response = await GET(setupRequest());

    expect(prismaMock.apiKey.create).toHaveBeenCalledWith({
      data: {
        key: null,
        keyHash: expect.any(String),
        keyPrefix: null,
        name: 'newsletter-app',
        isActive: true,
      },
    });
    expect(prismaMock.apiKey.updateMany).toHaveBeenCalledWith({
      where: {
        name: 'newsletter-app',
        isActive: true,
        NOT: { id: 'k2' },
      },
      data: { isActive: false },
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      status: 'created',
      message: 'API key created successfully',
    });
  });
});

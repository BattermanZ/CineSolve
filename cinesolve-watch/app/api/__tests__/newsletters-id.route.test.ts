import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('server-only', () => ({}));

const validateApiKeyMock = vi.hoisted(() => vi.fn());
const prismaMock = vi.hoisted(() => ({
  newsletter: {
    findUnique: vi.fn(),
    delete: vi.fn(),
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

import { GET, DELETE } from '../newsletters/[id]/route';

function req(method: 'GET' | 'DELETE') {
  return new NextRequest('http://localhost:2356/api/newsletters/n1', { method });
}

describe('api/newsletters/[id] route', () => {
  beforeEach(() => {
    validateApiKeyMock.mockReset();
    prismaMock.newsletter.findUnique.mockReset();
    prismaMock.newsletter.delete.mockReset();
    validateApiKeyMock.mockReturnValue(null);
  });

  it('GET returns 404 when newsletter does not exist', async () => {
    prismaMock.newsletter.findUnique.mockResolvedValueOnce(null);

    const response = await GET(req('GET'), { params: Promise.resolve({ id: 'n404' }) });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'Newsletter not found' });
  });

  it('GET returns newsletter when present', async () => {
    prismaMock.newsletter.findUnique.mockResolvedValueOnce({ id: 'n1', title: 'T' });

    const response = await GET(req('GET'), { params: Promise.resolve({ id: 'n1' }) });

    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBeTruthy();
    await expect(response.json()).resolves.toEqual({ id: 'n1', title: 'T' });
  });

  it('DELETE returns auth error when key is invalid', async () => {
    validateApiKeyMock.mockReturnValueOnce(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    );

    const response = await DELETE(req('DELETE'), { params: Promise.resolve({ id: 'n1' }) });

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
    expect(prismaMock.newsletter.delete).not.toHaveBeenCalled();
  });

  it('DELETE returns 400 when id is empty', async () => {
    const response = await DELETE(req('DELETE'), { params: Promise.resolve({ id: '' }) });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: 'Newsletter ID is required' });
  });

  it('DELETE returns 404 when newsletter does not exist', async () => {
    prismaMock.newsletter.findUnique.mockResolvedValueOnce(null);

    const response = await DELETE(req('DELETE'), { params: Promise.resolve({ id: 'missing' }) });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'Newsletter not found' });
  });

  it('DELETE removes newsletter and returns success', async () => {
    prismaMock.newsletter.findUnique.mockResolvedValueOnce({ id: 'n1' });
    prismaMock.newsletter.delete.mockResolvedValueOnce({ id: 'n1' });

    const response = await DELETE(req('DELETE'), { params: Promise.resolve({ id: 'n1' }) });

    expect(prismaMock.newsletter.delete).toHaveBeenCalledWith({ where: { id: 'n1' } });
    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBeTruthy();
    await expect(response.json()).resolves.toEqual({ success: true });
  });

  it('DELETE returns 500 when delete throws', async () => {
    prismaMock.newsletter.findUnique.mockResolvedValueOnce({ id: 'n1' });
    prismaMock.newsletter.delete.mockRejectedValueOnce(new Error('db explode'));

    const response = await DELETE(req('DELETE'), { params: Promise.resolve({ id: 'n1' }) });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'Failed to delete newsletter: db explode' });
  });
});

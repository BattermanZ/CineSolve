import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('server-only', () => ({}));

const validateApiKeyMock = vi.hoisted(() => vi.fn());
const cleanupExpiredCacheMock = vi.hoisted(() => vi.fn());

vi.mock('@/lib/auth', () => ({
  validateApiKey: validateApiKeyMock,
}));

vi.mock('@/lib/cache', () => ({
  cleanupExpiredCache: cleanupExpiredCacheMock,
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

import { POST } from '../cleanup/route';

describe('POST /api/cleanup', () => {
  beforeEach(() => {
    validateApiKeyMock.mockReset();
    cleanupExpiredCacheMock.mockReset();
    validateApiKeyMock.mockReturnValue(null);
  });

  it('returns auth response when unauthorized', async () => {
    validateApiKeyMock.mockReturnValueOnce(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    );

    const response = await POST(new NextRequest('http://localhost:2356/api/cleanup', { method: 'POST' }));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
  });

  it('runs cache cleanup and returns success', async () => {
    cleanupExpiredCacheMock.mockResolvedValueOnce(undefined);

    const response = await POST(new NextRequest('http://localhost:2356/api/cleanup', { method: 'POST' }));

    expect(cleanupExpiredCacheMock).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBeTruthy();
    await expect(response.json()).resolves.toEqual({ success: true });
  });

  it('returns 500 when cleanup throws', async () => {
    cleanupExpiredCacheMock.mockRejectedValueOnce(new Error('cleanup boom'));

    const response = await POST(new NextRequest('http://localhost:2356/api/cleanup', { method: 'POST' }));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'Failed to cleanup cache' });
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('server-only', () => ({}));

const loggerMock = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
}));

vi.mock('../logger', () => ({
  logger: loggerMock,
  setRequestIdProvider: vi.fn(),
}));

import { withRouteContext } from '../route-context';

describe('route-context', () => {
  beforeEach(() => {
    loggerMock.info.mockReset();
    loggerMock.error.mockReset();
  });

  it('adds x-request-id and logs completion metadata', async () => {
    const request = new NextRequest('http://localhost:2356/api/draft', {
      method: 'GET',
      headers: { 'x-request-id': 'req-ctx-1' },
    });

    const response = await withRouteContext(request, async () =>
      NextResponse.json({ ok: true }, { status: 201 })
    );

    expect(response.status).toBe(201);
    expect(response.headers.get('x-request-id')).toBe('req-ctx-1');
    expect(loggerMock.info).toHaveBeenCalledWith(
      'API request completed',
      expect.objectContaining({
        method: 'GET',
        path: '/api/draft',
        status: 201,
        durationMs: expect.any(Number),
      })
    );
  });

  it('logs and rethrows handler errors', async () => {
    const request = new NextRequest('http://localhost:2356/api/draft', {
      method: 'DELETE',
      headers: { 'x-request-id': 'req-ctx-2' },
    });

    await expect(
      withRouteContext(request, async () => {
        throw new Error('boom');
      })
    ).rejects.toThrow('boom');

    expect(loggerMock.error).toHaveBeenCalledWith(
      'API request failed',
      expect.objectContaining({
        method: 'DELETE',
        path: '/api/draft',
        durationMs: expect.any(Number),
      })
    );
  });

  it('generates request id when header is absent', async () => {
    const uuidSpy = vi.spyOn(globalThis.crypto, 'randomUUID').mockReturnValueOnce('generated-req-id');
    const request = new NextRequest('http://localhost:2356/api/health', {
      method: 'GET',
    });

    const response = await withRouteContext(request, async () => NextResponse.json({ ok: true }));

    expect(uuidSpy).toHaveBeenCalledTimes(1);
    expect(response.headers.get('x-request-id')).toBe('generated-req-id');
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('server-only', () => ({}));

const validateApiKeyMock = vi.hoisted(() => vi.fn());
const prismaMock = vi.hoisted(() => ({
  draftNewsletter: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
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

vi.mock('@prisma/client', () => {
  class PrismaClientKnownRequestError extends Error {
    code: string;

    constructor(message: string, meta: { code: string }) {
      super(message);
      this.code = meta.code;
    }
  }

  return {
    Prisma: {
      PrismaClientKnownRequestError,
    },
  };
});

import { GET, PUT, DELETE } from '../draft/route';
import { Prisma } from '@prisma/client';

function jsonReq(url: string, method: 'GET' | 'PUT' | 'DELETE', body?: unknown) {
  return new NextRequest(url, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
}

describe('api/draft route', () => {
  beforeEach(() => {
    validateApiKeyMock.mockReset();
    prismaMock.draftNewsletter.findUnique.mockReset();
    prismaMock.draftNewsletter.upsert.mockReset();
    prismaMock.draftNewsletter.delete.mockReset();
    validateApiKeyMock.mockReturnValue(null);
  });

  it('GET returns auth response when unauthorized', async () => {
    validateApiKeyMock.mockReturnValueOnce(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    );

    const response = await GET(jsonReq('http://localhost:2356/api/draft', 'GET'));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
  });

  it('GET returns 404 when draft is missing', async () => {
    prismaMock.draftNewsletter.findUnique.mockResolvedValueOnce(null);

    const response = await GET(jsonReq('http://localhost:2356/api/draft', 'GET'));

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'Draft not found' });
  });

  it('GET tolerates malformed movies JSON', async () => {
    prismaMock.draftNewsletter.findUnique.mockResolvedValueOnce({
      id: 'current',
      subject: 'S',
      introduction: 'I',
      movies: '{broken',
      createdAt: new Date('2026-03-02T10:00:00.000Z'),
      updatedAt: new Date('2026-03-02T10:00:00.000Z'),
    });

    const response = await GET(jsonReq('http://localhost:2356/api/draft', 'GET'));

    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBeTruthy();
    const json = await response.json();
    expect(json.movies).toEqual([]);
  });

  it('PUT returns 400 for invalid body', async () => {
    const response = await PUT(
      jsonReq('http://localhost:2356/api/draft', 'PUT', {
        subject: '',
        introduction: 'I',
        movies: 'not-array',
      })
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ error: 'Invalid request body' });
  });

  it('PUT upserts draft and returns parsed movies', async () => {
    prismaMock.draftNewsletter.upsert.mockResolvedValueOnce({
      id: 'current',
      subject: 'Subject',
      introduction: 'Intro',
      movies: '[{"imdbId":"tt1234567"}]',
      createdAt: new Date('2026-03-02T10:00:00.000Z'),
      updatedAt: new Date('2026-03-02T10:01:00.000Z'),
    });

    const response = await PUT(
      jsonReq('http://localhost:2356/api/draft', 'PUT', {
        subject: 'Subject',
        introduction: 'Intro',
        movies: [{ imdbId: 'tt1234567' }],
      })
    );

    expect(prismaMock.draftNewsletter.upsert).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBeTruthy();
    const json = await response.json();
    expect(json.movies).toEqual([{ imdbId: 'tt1234567' }]);
  });

  it('DELETE returns success when prisma reports P2025', async () => {
    const p2025 = new Prisma.PrismaClientKnownRequestError('not found', { code: 'P2025', clientVersion: 'test' });
    prismaMock.draftNewsletter.delete.mockRejectedValueOnce(p2025);

    const response = await DELETE(jsonReq('http://localhost:2356/api/draft', 'DELETE'));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true });
  });

  it('DELETE returns 500 on unknown delete errors', async () => {
    prismaMock.draftNewsletter.delete.mockRejectedValueOnce(new Error('db fail'));

    const response = await DELETE(jsonReq('http://localhost:2356/api/draft', 'DELETE'));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'Failed to delete draft' });
  });
});

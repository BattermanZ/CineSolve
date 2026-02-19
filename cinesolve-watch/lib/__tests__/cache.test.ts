import { describe, expect, it, vi } from 'vitest';

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

const prismaMock = vi.hoisted(() => ({
  streamingCache: {
    findUnique: vi.fn(),
    delete: vi.fn(),
    upsert: vi.fn(),
    deleteMany: vi.fn(),
  },
}));

vi.mock('../db', () => ({ prisma: prismaMock }));

import { cacheStreamingInfo, getCachedStreamingInfo } from '../cache';

describe('cache', () => {
  it('returns null when no cache entry', async () => {
    prismaMock.streamingCache.findUnique.mockResolvedValueOnce(null);
    const res = await getCachedStreamingInfo('tt1234567');
    expect(res).toBeNull();
  });

  it('deletes and returns null when expired', async () => {
    prismaMock.streamingCache.findUnique.mockResolvedValueOnce({
      id: 'id1',
      imdbId: 'tt1234567',
      data: JSON.stringify({ ok: true }),
      expiresAt: new Date(Date.now() - 1000),
    });
    prismaMock.streamingCache.delete.mockResolvedValueOnce({});

    const res = await getCachedStreamingInfo('tt1234567');
    expect(res).toBeNull();
    expect(prismaMock.streamingCache.delete).toHaveBeenCalledWith({ where: { id: 'id1' } });
  });

  it('returns parsed data when not expired', async () => {
    prismaMock.streamingCache.findUnique.mockResolvedValueOnce({
      id: 'id2',
      imdbId: 'tt1234567',
      data: JSON.stringify({ ok: true }),
      expiresAt: new Date(Date.now() + 60_000),
    });

    const res = await getCachedStreamingInfo<{ ok: boolean }>('tt1234567');
    expect(res).toEqual({ ok: true });
  });

  it('upserts cache with expiry and fetchedAt', async () => {
    prismaMock.streamingCache.upsert.mockResolvedValueOnce({});
    const before = Date.now();
    await cacheStreamingInfo('tt1234567', { hello: 'world' });

    expect(prismaMock.streamingCache.upsert).toHaveBeenCalledTimes(1);
    const args = prismaMock.streamingCache.upsert.mock.calls[0]?.[0];
    expect(args.where).toEqual({ imdbId: 'tt1234567' });
    expect(args.update.data).toBe(JSON.stringify({ hello: 'world' }));
    expect(new Date(args.update.expiresAt).getTime()).toBeGreaterThan(before);
    // Default TTL is 30 days; allow a small clock skew window.
    const approx30DaysMs = 30 * 24 * 60 * 60 * 1000;
    expect(new Date(args.update.expiresAt).getTime()).toBeGreaterThanOrEqual(before + approx30DaysMs - 5 * 60 * 1000);
    expect(new Date(args.update.expiresAt).getTime()).toBeLessThanOrEqual(before + approx30DaysMs + 5 * 60 * 1000);
    expect(args.update.fetchedAt).toBeInstanceOf(Date);
    expect(args.create.imdbId).toBe('tt1234567');
  });
});

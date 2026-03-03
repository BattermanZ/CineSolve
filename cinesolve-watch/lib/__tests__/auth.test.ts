import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextResponse } from 'next/server';

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
  setRequestIdProvider: vi.fn(),
}));

const prismaMock = vi.hoisted(() => ({
  apiKey: {
    findFirst: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('../db', () => ({ prisma: prismaMock }));

import { validateApiKey } from '../auth';

let originalApiKey: string | undefined;
let originalPepper: string | undefined;

beforeEach(() => {
  originalApiKey = process.env.NEWSLETTER_API_KEY;
  originalPepper = process.env.CINESOLVE_API_KEY_PEPPER;
  process.env.CINESOLVE_API_KEY_PEPPER = 'test-pepper';
  prismaMock.apiKey.findFirst.mockReset();
  prismaMock.apiKey.update.mockReset();
  prismaMock.apiKey.findFirst.mockResolvedValue(null);
});

afterEach(() => {
  if (typeof originalApiKey === 'undefined') {
    delete process.env.NEWSLETTER_API_KEY;
  } else {
    process.env.NEWSLETTER_API_KEY = originalApiKey;
  }
  if (typeof originalPepper === 'undefined') {
    delete process.env.CINESOLVE_API_KEY_PEPPER;
  } else {
    process.env.CINESOLVE_API_KEY_PEPPER = originalPepper;
  }
});

function createReq(apiKey?: string) {
  const headers = new Headers();
  if (apiKey !== undefined) {
    headers.set('x-api-key', apiKey);
  }
  return { headers } as any;
}

describe('validateApiKey', () => {
  it('returns 401 when missing header', async () => {
    const res = await validateApiKey(createReq());
    expect(res).toBeInstanceOf(NextResponse);
    expect(res?.status).toBe(401);
  });

  it('returns null and updates lastUsedAt for active db key', async () => {
    prismaMock.apiKey.findFirst.mockResolvedValueOnce({ id: 'k1', keyHash: null, key: null });

    const res = await validateApiKey(createReq('db-secret'));

    expect(res).toBeNull();
    expect(prismaMock.apiKey.findFirst).toHaveBeenCalledWith({
      where: {
        isActive: true,
        OR: [{ keyHash: expect.any(String) }, { key: 'db-secret' }],
      },
      select: {
        id: true,
        keyHash: true,
        key: true,
      },
    });
    expect(prismaMock.apiKey.update).toHaveBeenCalledWith({
      where: { id: 'k1' },
      data: {
        lastUsedAt: expect.any(Date),
        keyHash: expect.any(String),
        key: null,
      },
    });
  });

  it('migrates legacy plaintext db key to hash-only format', async () => {
    prismaMock.apiKey.findFirst.mockResolvedValueOnce({
      id: 'legacy-key',
      keyHash: null,
      key: 'db-secret',
    });

    const res = await validateApiKey(createReq('db-secret'));

    expect(res).toBeNull();
    expect(prismaMock.apiKey.update).toHaveBeenCalledWith({
      where: { id: 'legacy-key' },
      data: {
        lastUsedAt: expect.any(Date),
        keyHash: expect.any(String),
        key: null,
      },
    });
  });

  it('returns 401 when db key is missing and bootstrap mode is off', async () => {
    process.env.NEWSLETTER_API_KEY = 'env-secret';

    const res = await validateApiKey(createReq('env-secret'));

    expect(res).toBeInstanceOf(NextResponse);
    expect(res?.status).toBe(401);
  });

  it('returns null when bootstrap env key matches and option is enabled', async () => {
    process.env.NEWSLETTER_API_KEY = 'env-secret';

    const res = await validateApiKey(createReq('env-secret'), { allowBootstrapEnvKey: true });

    expect(res).toBeNull();
  });

  it('returns 401 when bootstrap env key mismatches', async () => {
    process.env.NEWSLETTER_API_KEY = 'env-secret';

    const res = await validateApiKey(createReq('wrong'), { allowBootstrapEnvKey: true });

    expect(res).toBeInstanceOf(NextResponse);
    expect(res?.status).toBe(401);
  });

  it('returns 401 when bootstrap is enabled but env key is missing', async () => {
    delete process.env.NEWSLETTER_API_KEY;

    const res = await validateApiKey(createReq('anything'), { allowBootstrapEnvKey: true });

    expect(res).toBeInstanceOf(NextResponse);
    expect(res?.status).toBe(401);
  });

  it('returns 500 when db lookup throws', async () => {
    prismaMock.apiKey.findFirst.mockRejectedValueOnce(new Error('db fail'));

    const res = await validateApiKey(createReq('db-secret'));

    expect(res).toBeInstanceOf(NextResponse);
    expect(res?.status).toBe(500);
  });
});

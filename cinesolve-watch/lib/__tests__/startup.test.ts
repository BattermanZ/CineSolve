import { beforeEach, describe, expect, it, vi } from 'vitest';

const prismaMock = vi.hoisted(() => ({
  apiKey: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('../db', () => ({ prisma: prismaMock }));

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
  setRequestIdProvider: vi.fn(),
}));

import { ensureApiKey } from '../startup';

describe('ensureApiKey', () => {
  beforeEach(() => {
    prismaMock.apiKey.findFirst.mockReset();
    prismaMock.apiKey.create.mockReset();
    prismaMock.apiKey.update.mockReset();
    delete process.env.NEWSLETTER_API_KEY;
  });

  it('throws when NEWSLETTER_API_KEY is missing', async () => {
    await expect(ensureApiKey()).rejects.toThrow('NEWSLETTER_API_KEY environment variable is not set');
  });

  it('creates key when missing in database', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findFirst.mockResolvedValueOnce(null);
    prismaMock.apiKey.create.mockResolvedValueOnce({ id: 'k1' });

    await ensureApiKey();

    expect(prismaMock.apiKey.create).toHaveBeenCalledWith({
      data: {
        key: null,
        keyHash: expect.any(String),
        keyPrefix: 'secret',
        name: 'newsletter-app',
        isActive: true,
      },
    });
  });

  it('upgrades existing key record to hash-only storage', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findFirst.mockResolvedValueOnce({ id: 'k2', isActive: false, key: 'secret' });
    prismaMock.apiKey.update.mockResolvedValueOnce({ id: 'k2', isActive: true });

    await ensureApiKey();

    expect(prismaMock.apiKey.update).toHaveBeenCalledWith({
      where: { id: 'k2' },
      data: {
        isActive: true,
        keyHash: expect.any(String),
        keyPrefix: 'secret',
        key: null,
      },
    });
  });

  it('rethrows database errors', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findFirst.mockRejectedValueOnce(new Error('db fail'));

    await expect(ensureApiKey()).rejects.toThrow('db fail');
  });
});

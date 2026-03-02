import { beforeEach, describe, expect, it, vi } from 'vitest';

const prismaMock = vi.hoisted(() => ({
  apiKey: {
    findUnique: vi.fn(),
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
    prismaMock.apiKey.findUnique.mockReset();
    prismaMock.apiKey.create.mockReset();
    prismaMock.apiKey.update.mockReset();
    delete process.env.NEWSLETTER_API_KEY;
  });

  it('throws when NEWSLETTER_API_KEY is missing', async () => {
    await expect(ensureApiKey()).rejects.toThrow('NEWSLETTER_API_KEY environment variable is not set');
  });

  it('creates key when missing in database', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findUnique.mockResolvedValueOnce(null);
    prismaMock.apiKey.create.mockResolvedValueOnce({ id: 'k1' });

    await ensureApiKey();

    expect(prismaMock.apiKey.create).toHaveBeenCalledWith({
      data: { key: 'secret', name: 'newsletter-app', isActive: true },
    });
  });

  it('activates key when existing key is inactive', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findUnique.mockResolvedValueOnce({ id: 'k2', isActive: false });
    prismaMock.apiKey.update.mockResolvedValueOnce({ id: 'k2', isActive: true });

    await ensureApiKey();

    expect(prismaMock.apiKey.update).toHaveBeenCalledWith({
      where: { id: 'k2' },
      data: { isActive: true },
    });
  });

  it('does nothing when existing key is already active', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findUnique.mockResolvedValueOnce({ id: 'k3', isActive: true });

    await ensureApiKey();

    expect(prismaMock.apiKey.create).not.toHaveBeenCalled();
    expect(prismaMock.apiKey.update).not.toHaveBeenCalled();
  });

  it('rethrows database errors', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    prismaMock.apiKey.findUnique.mockRejectedValueOnce(new Error('db fail'));

    await expect(ensureApiKey()).rejects.toThrow('db fail');
  });
});

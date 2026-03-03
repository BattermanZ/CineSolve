import { beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '@/pages/api/fetch-content';
import { createMockReq, createMockRes } from '@/__tests__/helpers/next';

const getDatabasePropertiesMock = vi.fn(async () => ({
  movies: [{ id: 'm1' }],
  categories: { cinema: [], movies: [], tvShows: [] },
}));

vi.mock('@/lib/notion', () => {
  return {
    getDatabaseProperties: (...args: unknown[]) => getDatabasePropertiesMock(...args),
  };
});

describe('POST /api/fetch-content', () => {
  beforeEach(() => {
    delete process.env.NEWSLETTER_INTERNAL_TOKEN;
    getDatabasePropertiesMock.mockReset();
    getDatabasePropertiesMock.mockResolvedValue({
      movies: [{ id: 'm1' }],
      categories: { cinema: [], movies: [], tvShows: [] },
    });
  });

  it('returns 405 for non-POST', async () => {
    const req = createMockReq({ method: 'GET' });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.headers['cache-control']).toBe('no-store, max-age=0');
    expect(r.statusCode).toBe(405);
    expect(r.jsonBody).toEqual({ error: 'Method not allowed' });
  });

  it('returns 401 when internal token is required and missing', async () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret';
    const req = createMockReq({ method: 'POST', headers: {}, body: {} });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.headers['cache-control']).toBe('no-store, max-age=0');
    expect(r.statusCode).toBe(401);
    expect(r.jsonBody).toEqual({ error: 'Unauthorized' });
    expect(getDatabasePropertiesMock).not.toHaveBeenCalled();
  });

  it('returns 403 for cross-origin mutating request', async () => {
    const req = createMockReq({
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'localhost:2355', 'x-forwarded-proto': 'https' },
      body: {},
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(403);
    expect(r.jsonBody).toEqual({ error: 'Forbidden' });
    expect(getDatabasePropertiesMock).not.toHaveBeenCalled();
  });

  it('fetches all movies when fromDate missing', async () => {
    const req = createMockReq({ method: 'POST', body: {} });
    const r = createMockRes();

    await handler(req, r.res);

    expect(getDatabasePropertiesMock).toHaveBeenCalledTimes(1);
    expect(getDatabasePropertiesMock).toHaveBeenCalledWith();
    expect(r.statusCode).toBe(200);
    expect(r.jsonBody).toMatchObject({ movies: [{ id: 'm1' }] });
  });

  it('passes fromDate/toDate to Notion when provided', async () => {
    const req = createMockReq({ method: 'POST', body: { fromDate: '2026-01-01', toDate: '2026-01-15' } });
    const r = createMockRes();

    await handler(req, r.res);

    expect(getDatabasePropertiesMock).toHaveBeenCalledTimes(1);
    expect(getDatabasePropertiesMock).toHaveBeenCalledWith('2026-01-01', '2026-01-15');
    expect(r.statusCode).toBe(200);
  });

  it('returns 500 when Notion query fails', async () => {
    getDatabasePropertiesMock.mockRejectedValueOnce(new Error('notion timeout'));
    const req = createMockReq({ method: 'POST', body: { fromDate: '2026-01-01' } });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(500);
    expect(r.jsonBody).toEqual({ error: 'Failed to fetch content' });
  });

  it('returns 400 for invalid fromDate format', async () => {
    const req = createMockReq({ method: 'POST', body: { fromDate: '01-01-2026' } });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(400);
    expect(r.jsonBody).toEqual({ error: 'fromDate must be in YYYY-MM-DD format' });
    expect(getDatabasePropertiesMock).not.toHaveBeenCalled();
  });

  it('returns 400 when toDate is before fromDate', async () => {
    const req = createMockReq({
      method: 'POST',
      body: { fromDate: '2026-01-10', toDate: '2026-01-01' },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(400);
    expect(r.jsonBody).toEqual({ error: 'toDate must be on or after fromDate' });
    expect(getDatabasePropertiesMock).not.toHaveBeenCalled();
  });
});

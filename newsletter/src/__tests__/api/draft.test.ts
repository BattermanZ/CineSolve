import { beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '@/pages/api/draft';
import { createMockReq, createMockRes } from '@/__tests__/helpers/next';
import { resetRateLimitsForTests } from '@/lib/rate-limit';

describe('GET/PUT/DELETE /api/draft', () => {
  beforeEach(() => {
    delete process.env.CINESOLVE_WATCH_URL;
    delete process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL;
    delete process.env.NEWSLETTER_API_KEY;
    delete process.env.NEWSLETTER_INTERNAL_TOKEN;
    delete process.env.NEWSLETTER_RATE_LIMIT_ENFORCE_TEST;
    resetRateLimitsForTests();
    vi.restoreAllMocks();
  });

  it('returns 405 for unsupported methods', async () => {
    const req = createMockReq({ method: 'POST' });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(405);
    expect(r.jsonBody).toEqual({ error: 'Method not allowed' });
  });

  it('returns 401 when internal token is required and missing', async () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret';
    const fetchMock = vi.fn();
    // @ts-expect-error - vitest global override
    global.fetch = fetchMock;

    const req = createMockReq({ method: 'GET', headers: {} });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(401);
    expect(r.jsonBody).toEqual({ error: 'Unauthorized' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 403 for cross-origin mutating request', async () => {
    process.env.CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';
    const fetchMock = vi.fn();
    // @ts-expect-error - vitest global override
    global.fetch = fetchMock;

    const req = createMockReq({
      method: 'PUT',
      headers: { origin: 'https://evil.example', host: 'localhost:2355', 'x-forwarded-proto': 'https' },
      body: { subject: 'Subject', introduction: 'Intro', movies: [] },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(403);
    expect(r.jsonBody).toEqual({ error: 'Forbidden' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('proxies GET to watch api/draft', async () => {
    process.env.CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';

    const fetchMock = vi.fn(async () => {
      return new Response(JSON.stringify({ id: 'current', subject: 'S', introduction: '', movies: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    // @ts-expect-error - vitest global override
    global.fetch = fetchMock;

    const req = createMockReq({ method: 'GET', headers: {} });
    const r = createMockRes();

    await handler(req, r.res);

    expect(fetchMock).toHaveBeenCalledWith('http://watch:2356/api/draft', {
      method: 'GET',
      headers: { 'x-api-key': 'secret' },
      body: undefined,
    });
    expect(r.statusCode).toBe(200);
    expect(r.jsonBody).toMatchObject({ id: 'current', subject: 'S' });
  });

  it('proxies PUT to watch api/draft with body', async () => {
    process.env.CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';

    const fetchMock = vi.fn(async () => {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    // @ts-expect-error - vitest global override
    global.fetch = fetchMock;

    const req = createMockReq({
      method: 'PUT',
      headers: {},
      body: { subject: 'Subject', introduction: 'Intro', movies: [] },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(fetchMock).toHaveBeenCalledWith('http://watch:2356/api/draft', {
      method: 'PUT',
      headers: { 'x-api-key': 'secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject: 'Subject', introduction: 'Intro', movies: [] }),
    });
    expect(r.statusCode).toBe(200);
    expect(r.jsonBody).toEqual({ ok: true });
  });

  it('passes through upstream json error status/body', async () => {
    process.env.CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';

    const fetchMock = vi.fn(async () => {
      return new Response(JSON.stringify({ error: 'Bad draft payload' }), {
        status: 422,
        headers: { 'content-type': 'application/json' },
      });
    });
    // @ts-expect-error - vitest global override
    global.fetch = fetchMock;

    const req = createMockReq({ method: 'GET', headers: {} });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(422);
    expect(r.jsonBody).toEqual({ error: 'Bad draft payload' });
  });

  it('returns 500 when env config is missing', async () => {
    const fetchMock = vi.fn();
    // @ts-expect-error - vitest global override
    global.fetch = fetchMock;

    const req = createMockReq({ method: 'GET', headers: {} });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(500);
    expect(r.jsonBody).toEqual({ error: 'Failed to handle draft request' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 500 when upstream fetch throws', async () => {
    process.env.CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';
    const fetchMock = vi.fn(async () => {
      throw new Error('network down');
    });
    // @ts-expect-error - vitest global override
    global.fetch = fetchMock;

    const req = createMockReq({ method: 'GET', headers: {} });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(500);
    expect(r.jsonBody).toEqual({ error: 'Failed to handle draft request' });
  });

  it('rate-limits repeated write requests with 429', async () => {
    process.env.NEWSLETTER_RATE_LIMIT_ENFORCE_TEST = '1';
    process.env.CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';

    const fetchMock = vi.fn(async () => {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    // @ts-expect-error - vitest global override
    global.fetch = fetchMock;

    for (let i = 0; i < 20; i += 1) {
      const req = createMockReq({ method: 'PUT', body: { subject: 'S', introduction: 'I', movies: [] } });
      const r = createMockRes();
      await handler(req, r.res);
      expect(r.statusCode).toBe(200);
    }

    const blockedReq = createMockReq({ method: 'PUT', body: { subject: 'S', introduction: 'I', movies: [] } });
    const blockedRes = createMockRes();
    await handler(blockedReq, blockedRes.res);

    expect(blockedRes.statusCode).toBe(429);
    expect(blockedRes.jsonBody).toEqual({ error: 'Too many requests' });
  });
});

import { describe, expect, it, vi } from 'vitest';
import handler from '@/pages/api/draft';
import { createMockReq, createMockRes } from '@/__tests__/helpers/next';

describe('GET/PUT/DELETE /api/draft', () => {
  it('returns 405 for unsupported methods', async () => {
    const req = createMockReq({ method: 'POST' });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(405);
    expect(r.jsonBody).toEqual({ error: 'Method not allowed' });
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

  it('passes through upstream error status', async () => {
    process.env.CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';

    const fetchMock = vi.fn(async () => {
      return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain' } });
    });
    // @ts-expect-error - vitest global override
    global.fetch = fetchMock;

    const req = createMockReq({ method: 'GET', headers: {} });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(404);
    expect(r.jsonBody).toEqual({ error: 'Not found' });
  });
});


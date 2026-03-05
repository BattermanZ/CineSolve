import { beforeEach, describe, expect, it } from 'vitest';
import type { NextApiRequest, NextApiResponse } from 'next';
import { consumeRateLimit, resetRateLimitsForTests } from '../rate-limit';

function createReq(headers: Record<string, string>, remoteAddress?: string): NextApiRequest {
  return {
    headers,
    socket: remoteAddress ? ({ remoteAddress } as NextApiRequest['socket']) : ({} as NextApiRequest['socket']),
  } as NextApiRequest;
}

function createRes() {
  const store: Record<string, string | string[]> = {};
  const res = {
    statusCode: 200,
    body: null as unknown,
    setHeader(name: string, value: string | string[]) {
      store[name.toLowerCase()] = value;
    },
    getHeader(name: string) {
      return store[name.toLowerCase()];
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  } as unknown as NextApiResponse;

  return { res, headers: store };
}

describe('newsletter rate-limit client identity', () => {
  beforeEach(() => {
    resetRateLimitsForTests();
    process.env.NODE_ENV = 'test';
    process.env.NEWSLETTER_RATE_LIMIT_ENFORCE_TEST = '1';
    delete process.env.NEWSLETTER_TRUST_PROXY_HEADERS;
  });

  it('does not allow host header rotation to evade no-signal throttling', () => {
    const reqA = createReq({ host: 'a.local' });
    const reqB = createReq({ host: 'b.local' });
    const first = createRes();
    const second = createRes();

    expect(consumeRateLimit(reqA, first.res, 'scope', { windowMs: 60_000, max: 1 })).toBe(true);
    const setCookie = first.headers['set-cookie'];
    const cookieValue = Array.isArray(setCookie) ? setCookie[0] : setCookie;
    const reqBWithCookie = createReq({ host: 'b.local', cookie: String(cookieValue || '') });
    expect(consumeRateLimit(reqBWithCookie, second.res, 'scope', { windowMs: 60_000, max: 1 })).toBe(false);
    expect(second.res.statusCode).toBe(429);
  });

  it('ignores untrusted x-forwarded-for and keys by socket address', () => {
    const reqA = createReq({ 'x-forwarded-for': '198.51.100.5' }, '10.0.0.15');
    const reqB = createReq({ 'x-forwarded-for': '203.0.113.99' }, '10.0.0.15');
    const first = createRes();
    const second = createRes();
    const third = createRes();

    expect(consumeRateLimit(reqA, first.res, 'scope', { windowMs: 60_000, max: 2 })).toBe(true);
    expect(consumeRateLimit(reqB, second.res, 'scope', { windowMs: 60_000, max: 2 })).toBe(true);
    expect(consumeRateLimit(reqA, third.res, 'scope', { windowMs: 60_000, max: 2 })).toBe(false);
    expect(third.res.statusCode).toBe(429);
  });

  it('uses trusted proxy headers only when explicitly enabled', () => {
    process.env.NEWSLETTER_TRUST_PROXY_HEADERS = '1';
    const reqA = createReq({ 'x-forwarded-for': '198.51.100.5' }, '10.0.0.15');
    const reqB = createReq({ 'x-forwarded-for': '203.0.113.99' }, '10.0.0.15');
    const first = createRes();
    const second = createRes();

    expect(consumeRateLimit(reqA, first.res, 'scope', { windowMs: 60_000, max: 1 })).toBe(true);
    expect(consumeRateLimit(reqB, second.res, 'scope', { windowMs: 60_000, max: 1 })).toBe(true);
  });

  it('falls back to fingerprint instead of shared unknown when socket address is absent', () => {
    const req = createReq({ 'user-agent': 'vitest-rate-limit-client', 'accept-language': 'en-US' });
    const first = createRes();
    const second = createRes();

    expect(consumeRateLimit(req, first.res, 'scope', { windowMs: 60_000, max: 1 })).toBe(true);
    expect(consumeRateLimit(req, second.res, 'scope', { windowMs: 60_000, max: 1 })).toBe(false);
    expect(second.res.statusCode).toBe(429);
  });

  it('uses cookie-issued identity when no socket and no fingerprint headers exist', () => {
    const req = createReq({});
    const first = createRes();
    const second = createRes();

    expect(consumeRateLimit(req, first.res, 'scope', { windowMs: 60_000, max: 1 })).toBe(true);
    const setCookie = first.headers['set-cookie'];
    const cookieValue = Array.isArray(setCookie) ? setCookie[0] : setCookie;
    const reqWithCookie = createReq({ cookie: String(cookieValue || '') });
    expect(consumeRateLimit(reqWithCookie, second.res, 'scope', { windowMs: 60_000, max: 1 })).toBe(false);
    expect(second.res.statusCode).toBe(429);
  });
});

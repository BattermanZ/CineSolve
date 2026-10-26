import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const limitMock = vi.hoisted(() => vi.fn());
const loggerMock = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
}));

vi.mock('./lib/ratelimit', () => ({
  limit: limitMock,
}));

vi.mock('./lib/logger', () => ({
  logger: loggerMock,
}));

import { proxy } from './proxy';

function req(url: string, init?: ConstructorParameters<typeof NextRequest>[1]) {
  return new NextRequest(url, init);
}

describe('proxy middleware', () => {
  beforeEach(() => {
    limitMock.mockReset();
    loggerMock.warn.mockReset();
    loggerMock.error.mockReset();
    limitMock.mockResolvedValue({ success: true, limit: 60, remaining: 59, reset: 9999999999 });
    (process.env as Record<string, string | undefined>).NODE_ENV = 'test';
    delete process.env.CINESOLVE_TRUST_PROXY_HEADERS;
    delete process.env.CINESOLVE_RATE_LIMIT_FAIL_OPEN;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 413 for request bodies larger than 1MB', async () => {
    const response = await proxy(
      req('http://localhost:2356/api/newsletters', {
        method: 'POST',
        headers: { 'content-length': String(1024 * 1024 + 1) },
      })
    );

    expect(response.status).toBe(413);
    expect(response.headers.get('x-request-id')).toBeTruthy();
    expect(limitMock).not.toHaveBeenCalled();
  });

  it('returns 429 when rate limiter blocks request', async () => {
    limitMock.mockResolvedValueOnce({ success: false, limit: 60, remaining: 0, reset: 1234567890 });

    const response = await proxy(req('http://localhost:2356/api/newsletters', { method: 'GET' }));

    expect(response.status).toBe(429);
    expect(response.headers.get('X-RateLimit-Limit')).toBe('60');
    expect(response.headers.get('X-RateLimit-Remaining')).toBe('0');
    expect(response.headers.get('X-RateLimit-Reset')).toBe('1234567890');
  });

  it('returns 204 for OPTIONS preflight with CORS headers', async () => {
    const response = await proxy(req('http://localhost:2356/api/health', { method: 'OPTIONS' }));

    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(response.headers.get('Access-Control-Allow-Methods')).toContain('OPTIONS');
    expect(response.headers.get('x-request-id')).toBeTruthy();
  });

  it('uses request URL origin as allow-origin for protected API paths', async () => {
    const response = await proxy(
      req('http://localhost:2356/api/newsletters', {
        method: 'GET',
        headers: { origin: 'https://control.example' },
      })
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:2356');
    expect(response.headers.get('Access-Control-Allow-Headers')).toContain('x-api-key');
  });

  it('normalizes /api/newsletters/:id for rate limit key', async () => {
    process.env.CINESOLVE_TRUST_PROXY_HEADERS = '1';
    await proxy(
      req('http://localhost:2356/api/newsletters/n123', {
        method: 'DELETE',
        headers: { 'x-forwarded-for': '203.0.113.10' },
      })
    );

    expect(limitMock).toHaveBeenCalledWith('203.0.113.10:/api/newsletters/[id]');
  });

  it('uses fingerprint client key when proxy headers are not trusted', async () => {
    await proxy(
      req('http://localhost:2356/api/newsletters/n123', {
        method: 'DELETE',
        headers: {
          'x-forwarded-for': '203.0.113.10',
          'user-agent': 'vitest-client',
          'accept-language': 'en-US',
        },
      })
    );

    expect(limitMock).toHaveBeenCalledWith(expect.stringMatching(/^fp:[0-9a-f]+:\/api\/newsletters\/\[id\]$/));
  });

  it('never falls back to shared unknown rate-limit key', async () => {
    const response = await proxy(
      req('http://localhost:2356/api/newsletters/n123', {
        method: 'DELETE',
        headers: { 'x-request-id': 'fixed-request-id' },
      })
    );

    expect(limitMock).toHaveBeenCalledWith(
      expect.stringMatching(/^(fp:[0-9a-f]+|cid:[0-9a-f]{32}):\/api\/newsletters\/\[id\]$/)
    );
    expect(limitMock).not.toHaveBeenCalledWith('unknown:/api/newsletters/[id]');
    expect(response.headers.get('Set-Cookie')).toMatch(/^cinesolve_rl_client=[a-f0-9]{32};/);
  });

  it('returns 503 when rate limiter throws and fail-open is disabled', async () => {
    limitMock.mockRejectedValueOnce(new Error('limiter down'));

    const response = await proxy(req('http://localhost:2356/api/newsletters', { method: 'GET' }));

    expect(response.status).toBe(503);
    expect(response.headers.get('x-request-id')).toBeTruthy();
  });

  it('continues when rate limiter throws and fail-open is enabled', async () => {
    process.env.CINESOLVE_RATE_LIMIT_FAIL_OPEN = '1';
    limitMock.mockRejectedValueOnce(new Error('limiter down'));

    const response = await proxy(req('http://localhost:2356/api/newsletters', { method: 'GET' }));

    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBeTruthy();
  });

  it('does not fail when cookie contains invalid percent-encoding', async () => {
    const response = await proxy(
      req('http://localhost:2356/api/newsletters', {
        method: 'GET',
        headers: { cookie: 'cinesolve_rl_client=%E0%A4%A' },
      })
    );

    expect(response.status).toBe(200);
    expect(limitMock).toHaveBeenCalled();
  });

  it('sets strict headers in production and logs suspicious probes', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';

    const response = await proxy(
      req('http://localhost:2356/.env', {
        method: 'GET',
        headers: { 'user-agent': 'scanner' },
      })
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('X-Frame-Options')).toBe('DENY');
    expect(response.headers.get('Strict-Transport-Security')).toContain('max-age=31536000');
    expect(response.headers.get('Content-Security-Policy')).toContain("default-src 'self'");
    expect(response.headers.get('Content-Security-Policy')).toContain("script-src-attr 'none'");
    expect(response.headers.get('Content-Security-Policy')).toContain("object-src 'none'");
    expect(loggerMock.warn).toHaveBeenCalledWith(
      'Suspicious request detected',
      expect.objectContaining({ path: '/.env' })
    );
  });

  it('applies no-store cache headers on api responses', async () => {
    const response = await proxy(req('http://localhost:2356/api/draft', { method: 'GET' }));

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe(
      'no-store, no-cache, must-revalidate, proxy-revalidate'
    );
    expect(response.headers.get('Pragma')).toBe('no-cache');
  });

  it('applies immutable caching on static assets', async () => {
    const response = await proxy(req('http://localhost:2356/logo.svg', { method: 'GET' }));

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
  });
});

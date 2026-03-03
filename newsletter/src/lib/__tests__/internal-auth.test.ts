import { beforeEach, describe, expect, it } from 'vitest';
import { requireInternalAccess } from '@/lib/internal-auth';
import { createMockReq, createMockRes } from '@/__tests__/helpers/next';

describe('requireInternalAccess', () => {
  beforeEach(() => {
    delete process.env.NEWSLETTER_INTERNAL_TOKEN;
    delete process.env.NODE_ENV;
  });

  it('blocks mutating requests with mismatched origin', () => {
    const req = createMockReq({
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'localhost:2355', 'x-forwarded-proto': 'https' },
    });
    const r = createMockRes();

    const allowed = requireInternalAccess(req, r.res);

    expect(allowed).toBe(false);
    expect(r.statusCode).toBe(403);
    expect(r.jsonBody).toEqual({ error: 'Forbidden' });
  });

  it('allows mutating requests for same-origin', () => {
    const req = createMockReq({
      method: 'DELETE',
      headers: { origin: 'https://localhost:2355', host: 'localhost:2355', 'x-forwarded-proto': 'https' },
    });
    const r = createMockRes();

    const allowed = requireInternalAccess(req, r.res);

    expect(allowed).toBe(true);
    expect(r.statusCode).toBe(200);
  });

  it('requires token when configured', () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret-token';
    const req = createMockReq({ method: 'GET', headers: {} });
    const r = createMockRes();

    const allowed = requireInternalAccess(req, r.res);

    expect(allowed).toBe(false);
    expect(r.statusCode).toBe(401);
    expect(r.jsonBody).toEqual({ error: 'Unauthorized' });
  });

  it('allows same-origin browser request without token when configured', () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret-token';
    const req = createMockReq({
      method: 'POST',
      headers: {
        origin: 'https://localhost:2355',
        host: 'localhost:2355',
        'x-forwarded-proto': 'https',
      },
    });
    const r = createMockRes();

    const allowed = requireInternalAccess(req, r.res);

    expect(allowed).toBe(true);
    expect(r.statusCode).toBe(200);
  });

  it('allows same-origin browser request when x-forwarded-proto is absent', () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret-token';
    const req = createMockReq({
      method: 'POST',
      headers: {
        origin: 'https://localhost:2355',
        host: 'localhost:2355',
      },
    });
    const r = createMockRes();

    const allowed = requireInternalAccess(req, r.res);

    expect(allowed).toBe(true);
    expect(r.statusCode).toBe(200);
  });

  it('allows same-origin browser GET without origin when fetch metadata is present', () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret-token';
    const req = createMockReq({
      method: 'GET',
      headers: {
        host: 'localhost:2355',
        'x-forwarded-proto': 'https',
        'sec-fetch-site': 'same-origin',
      },
    });
    const r = createMockRes();

    const allowed = requireInternalAccess(req, r.res);

    expect(allowed).toBe(true);
    expect(r.statusCode).toBe(200);
  });

  it('allows same-origin browser GET when x-forwarded-host is provided', () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret-token';
    const req = createMockReq({
      method: 'GET',
      headers: {
        'x-forwarded-host': 'localhost:2355',
        referer: 'https://localhost:2355/',
      },
    });
    const r = createMockRes();

    const allowed = requireInternalAccess(req, r.res);

    expect(allowed).toBe(true);
    expect(r.statusCode).toBe(200);
  });

  it('allows same-origin browser GET without origin when referer matches host', () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret-token';
    const req = createMockReq({
      method: 'GET',
      headers: {
        host: 'localhost:2355',
        'x-forwarded-proto': 'https',
        referer: 'https://localhost:2355/',
      },
    });
    const r = createMockRes();

    const allowed = requireInternalAccess(req, r.res);

    expect(allowed).toBe(true);
    expect(r.statusCode).toBe(200);
  });

  it('accepts x-internal-token header', () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret-token';
    const req = createMockReq({ method: 'GET', headers: { 'x-internal-token': 'secret-token' } });
    const r = createMockRes();

    const allowed = requireInternalAccess(req, r.res);

    expect(allowed).toBe(true);
    expect(r.statusCode).toBe(200);
  });

  it('accepts bearer token', () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret-token';
    const req = createMockReq({ method: 'GET', headers: { authorization: 'Bearer secret-token' } });
    const r = createMockRes();

    const allowed = requireInternalAccess(req, r.res);

    expect(allowed).toBe(true);
    expect(r.statusCode).toBe(200);
  });

  it('denies access in production when internal token is missing', () => {
    process.env.NODE_ENV = 'production';
    const req = createMockReq({ method: 'GET', headers: {} });
    const r = createMockRes();

    const allowed = requireInternalAccess(req, r.res);

    expect(allowed).toBe(false);
    expect(r.statusCode).toBe(503);
    expect(r.jsonBody).toEqual({ error: 'Server misconfigured: internal token is required' });
  });
});

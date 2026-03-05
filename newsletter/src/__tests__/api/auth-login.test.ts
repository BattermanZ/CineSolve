import { beforeEach, describe, expect, it } from 'vitest';
import loginHandler from '@/pages/api/auth/login';
import logoutHandler from '@/pages/api/auth/logout';
import { createMockReq, createMockRes } from '@/__tests__/helpers/next';
import { hashPassword } from '@/lib/password-hash';
import { resetRateLimitsForTests } from '@/lib/rate-limit';

function getSessionSetCookieHeader(value: string | string[] | undefined): string {
  if (!value) return '';
  if (Array.isArray(value)) {
    return value.find((entry) => entry.includes('newsletter_session=')) ?? '';
  }
  return value;
}

describe('POST /api/auth/login', () => {
  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    process.env.NEWSLETTER_RATE_LIMIT_ENFORCE_TEST = '1';
    delete process.env.NEWSLETTER_ADMIN_PASSWORD_HASH;
    delete process.env.NEWSLETTER_SESSION_SECRET;
    delete process.env.NEWSLETTER_SESSION_COOKIE_SECURE;
    resetRateLimitsForTests();
  });

  it('returns 405 for non-POST requests', async () => {
    const req = createMockReq({ method: 'GET' });
    const r = createMockRes();

    await loginHandler(req, r.res);

    expect(r.statusCode).toBe(405);
    expect(r.jsonBody).toEqual({ error: 'Method not allowed' });
  });

  it('returns 503 when auth config is missing', async () => {
    const req = createMockReq({
      method: 'POST',
      headers: { origin: 'https://localhost:2355', host: 'localhost:2355', 'x-forwarded-proto': 'https' },
      body: { password: 'x' },
    });
    const r = createMockRes();

    await loginHandler(req, r.res);

    expect(r.statusCode).toBe(503);
  });

  it('returns 401 for wrong password', async () => {
    process.env.NEWSLETTER_SESSION_SECRET = 'test-session-secret';
    process.env.NEWSLETTER_ADMIN_PASSWORD_HASH = await hashPassword('right-password');
    const req = createMockReq({
      method: 'POST',
      headers: { origin: 'https://localhost:2355', host: 'localhost:2355', 'x-forwarded-proto': 'https' },
      body: { password: 'wrong-password' },
    });
    const r = createMockRes();

    await loginHandler(req, r.res);

    expect(r.statusCode).toBe(401);
    expect(r.jsonBody).toEqual({ error: 'Invalid credentials' });
  });

  it('sets session cookie for valid login', async () => {
    process.env.NEWSLETTER_SESSION_SECRET = 'test-session-secret';
    process.env.NEWSLETTER_ADMIN_PASSWORD_HASH = await hashPassword('right-password');
    const req = createMockReq({
      method: 'POST',
      headers: { origin: 'https://localhost:2355', host: 'localhost:2355', 'x-forwarded-proto': 'https' },
      body: { password: 'right-password' },
    });
    const r = createMockRes();

    await loginHandler(req, r.res);

    expect(r.statusCode).toBe(200);
    const setCookie = r.headers['set-cookie'];
    expect(setCookie).toBeTruthy();
    expect(String(setCookie)).toContain('newsletter_session=');
  });

  it('sets Secure cookie in production by default', async () => {
    process.env.NODE_ENV = 'production';
    process.env.NEWSLETTER_SESSION_SECRET = 'test-session-secret';
    process.env.NEWSLETTER_ADMIN_PASSWORD_HASH = await hashPassword('right-password');
    const req = createMockReq({
      method: 'POST',
      headers: { origin: 'https://localhost:2355', host: 'localhost:2355', 'x-forwarded-proto': 'https' },
      body: { password: 'right-password' },
    });
    const r = createMockRes();

    await loginHandler(req, r.res);

    expect(r.statusCode).toBe(200);
    expect(getSessionSetCookieHeader(r.headers['set-cookie'])).toContain('Secure');
  });

  it('allows disabling Secure cookie in production via env toggle', async () => {
    process.env.NODE_ENV = 'production';
    process.env.NEWSLETTER_SESSION_COOKIE_SECURE = '0';
    process.env.NEWSLETTER_SESSION_SECRET = 'test-session-secret';
    process.env.NEWSLETTER_ADMIN_PASSWORD_HASH = await hashPassword('right-password');
    const req = createMockReq({
      method: 'POST',
      headers: { origin: 'https://localhost:2355', host: 'localhost:2355', 'x-forwarded-proto': 'https' },
      body: { password: 'right-password' },
    });
    const r = createMockRes();

    await loginHandler(req, r.res);

    expect(r.statusCode).toBe(200);
    expect(getSessionSetCookieHeader(r.headers['set-cookie'])).not.toContain('Secure');
  });

  it('returns 403 when origin/fetch metadata are both absent', async () => {
    process.env.NEWSLETTER_SESSION_SECRET = 'test-session-secret';
    process.env.NEWSLETTER_ADMIN_PASSWORD_HASH = await hashPassword('right-password');
    const req = createMockReq({
      method: 'POST',
      headers: { host: 'localhost:2355' },
      body: { password: 'right-password' },
    });
    const r = createMockRes();

    await loginHandler(req, r.res);

    expect(r.statusCode).toBe(403);
    expect(r.jsonBody).toEqual({ error: 'Forbidden' });
  });
});

describe('POST /api/auth/logout', () => {
  it('clears session cookie', async () => {
    const req = createMockReq({
      method: 'POST',
      headers: { origin: 'https://localhost:2355', host: 'localhost:2355', 'x-forwarded-proto': 'https' },
    });
    const r = createMockRes();

    await logoutHandler(req, r.res);

    expect(r.statusCode).toBe(200);
    expect(String(r.headers['set-cookie'])).toContain('newsletter_session=');
    expect(String(r.headers['set-cookie'])).toContain('Max-Age=0');
  });
});

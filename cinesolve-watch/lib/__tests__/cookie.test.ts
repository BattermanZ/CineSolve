import { describe, expect, it } from 'vitest';

import {
  deleteCookie,
  parseCookies,
  setCookie,
  setPersistentCookie,
  setSessionCookie,
  validateCookie,
} from '../cookie';

describe('cookie helpers', () => {
  it('setCookie applies defaults and encodes value', () => {
    const cookie = setCookie('session_id', 'abc 123');

    expect(cookie).toContain('session_id=abc%20123');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/');
  });

  it('setCookie applies explicit options', () => {
    const expires = new Date('2026-03-02T12:00:00.000Z');
    const cookie = setCookie('k', 'v', {
      maxAge: 60,
      expires,
      secure: true,
      sameSite: 'Strict',
      domain: 'example.com',
      path: '/api',
    });

    expect(cookie).toContain('Max-Age=60');
    expect(cookie).toContain(`Expires=${expires.toUTCString()}`);
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Domain=example.com');
    expect(cookie).toContain('Path=/api');
  });

  it('parseCookies decodes and parses key/value pairs', () => {
    const parsed = parseCookies('a=1; b=hello%20world; c=test');
    expect(parsed).toEqual({ a: '1', b: 'hello world', c: 'test' });
  });

  it('deleteCookie expires cookie immediately', () => {
    const cookie = deleteCookie('session_id');
    expect(cookie).toContain('session_id=');
    expect(cookie).not.toContain('Max-Age=');
    expect(cookie).toContain('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  });

  it('validateCookie accepts safe values and rejects invalid name/value', () => {
    expect(validateCookie('session_id', 'abc123')).toBe(true);
    expect(validateCookie('', 'abc123')).toBe(false);
    expect(validateCookie('bad;name', 'abc123')).toBe(false);
    expect(validateCookie('session_id', 'bad value')).toBe(false);
    expect(validateCookie('session_id', 'bad;value')).toBe(false);
  });

  it('setSessionCookie omits max-age and expires', () => {
    const cookie = setSessionCookie('session_id', 'abc');
    expect(cookie).not.toContain('Max-Age=');
    expect(cookie).not.toContain('Expires=');
  });

  it('setPersistentCookie sets max-age', () => {
    const cookie = setPersistentCookie('theme', 'dark', 3600);
    expect(cookie).toContain('Max-Age=3600');
  });
});

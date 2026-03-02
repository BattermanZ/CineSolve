import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const loggerMock = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
}));

vi.mock('../logger', () => ({
  logger: loggerMock,
  setRequestIdProvider: vi.fn(),
}));

import { generateToken, validateToken, withCsrf } from '../csrf';

describe('csrf', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-02T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    loggerMock.error.mockReset();
  });

  it('generates a 64-char hex token', async () => {
    const token = await generateToken('session-a');
    expect(token).toMatch(/^[a-f0-9]{64}$/);
  });

  it('validates token once and then invalidates it', async () => {
    const token = await generateToken('session-b');

    await expect(validateToken('session-b', token)).resolves.toBe(true);
    await expect(validateToken('session-b', token)).resolves.toBe(false);
  });

  it('returns false for unknown session or wrong token', async () => {
    await expect(validateToken('missing', 'token')).resolves.toBe(false);

    const token = await generateToken('session-c');
    await expect(validateToken('session-c', `${token}00`)).resolves.toBe(false);
  });

  it('returns false when token is expired', async () => {
    const token = await generateToken('session-d');
    vi.advanceTimersByTime(3600 * 1000 + 1);

    await expect(validateToken('session-d', token)).resolves.toBe(false);
  });

  it('withCsrf allows safe methods without token', async () => {
    const handler = vi.fn(async () => NextResponse.json({ ok: true }));
    const wrapped = withCsrf(handler);

    const response = await wrapped(new NextRequest('http://localhost:2356/api/test', { method: 'GET' }), new NextResponse());

    expect(handler).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
  });

  it('withCsrf allows mutating requests without a session cookie', async () => {
    const handler = vi.fn(async () => NextResponse.json({ ok: true }));
    const wrapped = withCsrf(handler);

    const response = await wrapped(new NextRequest('http://localhost:2356/api/test', { method: 'POST' }), new NextResponse());

    expect(handler).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
  });

  it('withCsrf blocks stateful mutating requests when csrf header is missing', async () => {
    const handler = vi.fn(async () => NextResponse.json({ ok: true }));
    const wrapped = withCsrf(handler);

    const response = await wrapped(
      new NextRequest('http://localhost:2356/api/test', {
        method: 'POST',
        headers: { cookie: 'session_id=session-e' },
      }),
      new NextResponse()
    );

    expect(handler).not.toHaveBeenCalled();
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: 'CSRF token missing' });
  });

  it('withCsrf blocks mutating requests for invalid token', async () => {
    const handler = vi.fn(async () => NextResponse.json({ ok: true }));
    const wrapped = withCsrf(handler);

    await generateToken('session-e');

    const request = new NextRequest('http://localhost:2356/api/test', {
      method: 'POST',
      headers: {
        'x-csrf-token': 'invalid-token',
        cookie: 'session_id=session-e',
      },
    });

    const response = await wrapped(request, new NextResponse());

    expect(handler).not.toHaveBeenCalled();
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: 'Invalid CSRF token' });
  });

  it('withCsrf allows mutating requests for valid token', async () => {
    const handler = vi.fn(async () => NextResponse.json({ ok: true }));
    const wrapped = withCsrf(handler);

    const token = await generateToken('session-f');
    const request = new NextRequest('http://localhost:2356/api/test', {
      method: 'POST',
      headers: {
        'x-csrf-token': token,
        cookie: 'session_id=session-f',
      },
    });

    const response = await wrapped(request, new NextResponse());

    expect(handler).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
  });
});

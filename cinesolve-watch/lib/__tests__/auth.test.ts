import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextResponse } from 'next/server';

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { validateApiKey } from '../auth';

let originalApiKey: string | undefined;

beforeEach(() => {
  originalApiKey = process.env.NEWSLETTER_API_KEY;
});

afterEach(() => {
  if (typeof originalApiKey === 'undefined') {
    delete process.env.NEWSLETTER_API_KEY;
  } else {
    process.env.NEWSLETTER_API_KEY = originalApiKey;
  }
});

function createReq(apiKey?: string) {
  const headers = new Headers();
  if (apiKey !== undefined) {
    headers.set('x-api-key', apiKey);
  }
  return { headers } as any;
}

describe('validateApiKey', () => {
  it('returns 401 when missing header', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret123';
    const res = validateApiKey(createReq());
    expect(res).toBeInstanceOf(NextResponse);
    expect(res?.status).toBe(401);
  });

  it('returns 401 when stored key missing', async () => {
    delete process.env.NEWSLETTER_API_KEY;
    const res = validateApiKey(createReq('abc'));
    expect(res).toBeInstanceOf(NextResponse);
    expect(res?.status).toBe(401);
  });

  it('returns 401 when key mismatches', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret123';
    const res = validateApiKey(createReq('wrong'));
    expect(res).toBeInstanceOf(NextResponse);
    expect(res?.status).toBe(401);
  });

  it('returns null when key matches', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret123';
    const res = validateApiKey(createReq('secret123'));
    expect(res).toBeNull();
  });

  it('handles timingSafeEqual length mismatch safely', async () => {
    process.env.NEWSLETTER_API_KEY = 'a-very-long-secret';
    const res = validateApiKey(createReq('short'));
    expect(res).toBeInstanceOf(NextResponse);
    expect(res?.status).toBe(401);
  });
});

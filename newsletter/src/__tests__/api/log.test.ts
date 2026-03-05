import { beforeEach, describe, expect, it, vi } from 'vitest';
import path from 'node:path';
import { createMockReq, createMockRes } from '@/__tests__/helpers/next';

const existsSyncMock = vi.fn(() => true);
const mkdirSyncMock = vi.fn();
const writeFileSyncMock = vi.fn();
const appendFileMock = vi.fn(async () => undefined);

vi.mock('fs', () => {
  return {
    default: {
      existsSync: (...args: unknown[]) => existsSyncMock(...args),
      mkdirSync: (...args: unknown[]) => mkdirSyncMock(...args),
      writeFileSync: (...args: unknown[]) => writeFileSyncMock(...args),
      promises: {
        appendFile: (...args: unknown[]) => appendFileMock(...args),
      },
    },
    existsSync: (...args: unknown[]) => existsSyncMock(...args),
    mkdirSync: (...args: unknown[]) => mkdirSyncMock(...args),
    writeFileSync: (...args: unknown[]) => writeFileSyncMock(...args),
    promises: {
      appendFile: (...args: unknown[]) => appendFileMock(...args),
    },
  };
});

async function loadHandler() {
  const mod = await import('@/pages/api/log');
  return mod.default;
}

describe('POST /api/log', () => {
  beforeEach(async () => {
    delete process.env.NEWSLETTER_INTERNAL_TOKEN;
    delete process.env.NEWSLETTER_RATE_LIMIT_ENFORCE_TEST;
    vi.resetModules();
    const { resetRateLimitsForTests } = await import('@/lib/rate-limit');
    resetRateLimitsForTests();
    existsSyncMock.mockReset();
    mkdirSyncMock.mockReset();
    writeFileSyncMock.mockReset();
    appendFileMock.mockReset();
    existsSyncMock.mockReturnValue(true);
    appendFileMock.mockResolvedValue(undefined);
  });

  it('returns 405 for non-POST', async () => {
    const handler = await loadHandler();
    const req = createMockReq({ method: 'GET' });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(405);
    expect(r.jsonBody).toEqual({ message: 'Method not allowed' });
  });

  it('returns 401 when internal token is required and missing', async () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret';
    const handler = await loadHandler();
    const req = createMockReq({ method: 'POST', headers: {}, body: { level: 'info', message: 'x' } });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(401);
    expect(r.jsonBody).toEqual({ error: 'Unauthorized' });
    expect(appendFileMock).not.toHaveBeenCalled();
  });

  it('returns 403 for cross-origin mutating request', async () => {
    const handler = await loadHandler();
    const req = createMockReq({
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'localhost:2355', 'x-forwarded-proto': 'https' },
      body: { level: 'info', message: 'x' },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(403);
    expect(r.jsonBody).toEqual({ error: 'Forbidden' });
    expect(appendFileMock).not.toHaveBeenCalled();
  });

  it('returns 400 for missing fields', async () => {
    const handler = await loadHandler();
    const req = createMockReq({ method: 'POST', body: { level: 'info' } });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(400);
    expect(r.jsonBody).toEqual({ message: 'Missing required fields' });
  });

  it('returns 400 for invalid payload types', async () => {
    const handler = await loadHandler();
    const req = createMockReq({ method: 'POST', body: { level: 'info', message: 42 } });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(400);
    expect(r.jsonBody).toEqual({ message: 'Invalid payload' });
  });

  it('returns 400 for invalid log level', async () => {
    const handler = await loadHandler();
    const req = createMockReq({ method: 'POST', body: { level: 'debug', message: 'msg' } });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(400);
    expect(r.jsonBody).toEqual({ message: 'Invalid log level' });
  });

  it('creates log entry on success', async () => {
    const handler = await loadHandler();
    const req = createMockReq({ method: 'POST', body: { level: 'warn', message: 'hello world' } });
    const r = createMockRes();

    await handler(req, r.res);

    expect(appendFileMock).toHaveBeenCalledTimes(1);
    expect(String(appendFileMock.mock.calls[0][0])).toContain(path.join('logs', 'cinesolve.log'));
    const entry = appendFileMock.mock.calls[0][1] as string;
    expect(entry).toContain(' WARN CLIENT hello world');
    expect(r.statusCode).toBe(200);
    expect(r.jsonBody).toEqual({ message: 'Log entry created' });
  });

  it('truncates oversized messages', async () => {
    const handler = await loadHandler();
    const msg = 'x'.repeat(10_005);
    const req = createMockReq({ method: 'POST', body: { level: 'info', message: msg } });
    const r = createMockRes();

    await handler(req, r.res);

    const entry = appendFileMock.mock.calls[0][1] as string;
    expect(entry).toContain(`${'x'.repeat(10_000)}…`);
    expect(entry).not.toContain('x'.repeat(10_001));
    expect(r.statusCode).toBe(200);
  });

  it('sanitizes newline and control characters in message', async () => {
    const handler = await loadHandler();
    const req = createMockReq({ method: 'POST', body: { level: 'info', message: 'line1\nline2\tok\u0007' } });
    const r = createMockRes();

    await handler(req, r.res);

    const entry = appendFileMock.mock.calls[0][1] as string;
    expect(entry).toContain(' INFO CLIENT line1 line2 ok');
    expect(entry).not.toContain('\nline2');
    expect(entry).not.toContain('\u0007');
    expect(r.statusCode).toBe(200);
  });

  it('rate-limits repeated log writes with 429', async () => {
    process.env.NEWSLETTER_RATE_LIMIT_ENFORCE_TEST = '1';
    const handler = await loadHandler();

    for (let i = 0; i < 30; i += 1) {
      const req = createMockReq({
        method: 'POST',
        headers: { 'user-agent': 'vitest-log-client' },
        body: { level: 'info', message: `m${i}` },
      });
      const r = createMockRes();
      await handler(req, r.res);
      expect(r.statusCode).toBe(200);
    }

    const blockedReq = createMockReq({
      method: 'POST',
      headers: { 'user-agent': 'vitest-log-client' },
      body: { level: 'info', message: 'blocked' },
    });
    const blockedRes = createMockRes();
    await handler(blockedReq, blockedRes.res);

    expect(blockedRes.statusCode).toBe(429);
    expect(blockedRes.jsonBody).toEqual({ error: 'Too many requests' });
  });

  it('returns 500 when append fails', async () => {
    appendFileMock.mockRejectedValueOnce(new Error('disk full'));
    const handler = await loadHandler();
    const req = createMockReq({ method: 'POST', body: { level: 'error', message: 'boom' } });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(500);
    expect(r.jsonBody).toEqual({ message: 'Failed to write log entry' });
  });

  it('creates log directory and file on cold start', async () => {
    existsSyncMock.mockReturnValueOnce(false).mockReturnValueOnce(false);

    await loadHandler();

    expect(mkdirSyncMock).toHaveBeenCalledTimes(1);
    expect(writeFileSyncMock).toHaveBeenCalledTimes(1);
  });
});

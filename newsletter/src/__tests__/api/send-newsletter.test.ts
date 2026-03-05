import { beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '@/pages/api/send-newsletter';
import { createMockReq, createMockRes } from '@/__tests__/helpers/next';
import { logger } from '@/lib/logger';
import { prependOnlineBanner } from '@/lib/template';
import { resetRateLimitsForTests } from '@/lib/rate-limit';

vi.mock('@/lib/template', () => {
  return {
    generateHtml: vi.fn(() => '<html><body><div>CONTENT</div></body></html>'),
    prependOnlineBanner: vi.fn((html: string) => html),
  };
});

const archiveNewsletterMock = vi.fn(async () => ({ id: 'nid', canonicalUrl: 'https://watch/newsletters/nid' }));
const deleteNewsletterMock = vi.fn(async () => undefined);

vi.mock('@/lib/archive', () => {
  return {
    archiveNewsletter: (...args: unknown[]) => archiveNewsletterMock(...args),
    deleteNewsletter: (...args: unknown[]) => deleteNewsletterMock(...args),
  };
});

const sendNewsletterMock = vi.fn(async () => 'campaign-123');

vi.mock('@/lib/listmonk', () => {
  return {
    sendNewsletter: (...args: unknown[]) => sendNewsletterMock(...args),
  };
});

describe('POST /api/send-newsletter', () => {
  beforeEach(() => {
    delete process.env.CINESOLVE_WATCH_URL;
    delete process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL;
    delete process.env.NEWSLETTER_API_KEY;
    delete process.env.NEWSLETTER_INTERNAL_TOKEN;
    delete process.env.NEWSLETTER_RATE_LIMIT_ENFORCE_TEST;
    resetRateLimitsForTests();
    vi.restoreAllMocks();
    archiveNewsletterMock.mockReset();
    deleteNewsletterMock.mockReset();
    sendNewsletterMock.mockReset();
    archiveNewsletterMock.mockResolvedValue({ id: 'nid', canonicalUrl: 'https://watch/newsletters/nid' });
    deleteNewsletterMock.mockResolvedValue(undefined);
    sendNewsletterMock.mockResolvedValue('campaign-123');
    vi.mocked(prependOnlineBanner).mockReset();
    vi.mocked(prependOnlineBanner).mockImplementation((html: string) => html);
  });

  it('returns 405 for non-POST', async () => {
    const req = createMockReq({ method: 'GET' });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(405);
    expect(r.jsonBody).toEqual({ error: 'Method not allowed' });
  });

  it('returns 401 when internal token is required and missing', async () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret';
    const req = createMockReq({
      method: 'POST',
      headers: {},
      body: { introduction: 'Hi', movies: [], subject: 'CineSolve - Subject' },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(401);
    expect(r.jsonBody).toEqual({ error: 'Unauthorized' });
    expect(archiveNewsletterMock).not.toHaveBeenCalled();
    expect(sendNewsletterMock).not.toHaveBeenCalled();
  });

  it('returns 403 for cross-origin mutating request', async () => {
    const req = createMockReq({
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'localhost:2355', 'x-forwarded-proto': 'https' },
      body: { introduction: 'Hi', movies: [], subject: 'CineSolve - Subject' },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(403);
    expect(r.jsonBody).toEqual({ error: 'Forbidden' });
    expect(archiveNewsletterMock).not.toHaveBeenCalled();
  });

  it('preview-only returns html and does not archive/send', async () => {
    const req = createMockReq({
      method: 'POST',
      headers: { 'preview-only': 'true' },
      body: { introduction: 'Hi', movies: [], subject: 'CineSolve - Subject' },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(200);
    expect(r.jsonBody).toEqual({ html: '<html><body><div>CONTENT</div></body></html>', subject: 'CineSolve - Subject' });
    expect(vi.mocked(prependOnlineBanner)).toHaveBeenCalledTimes(1);
    expect(archiveNewsletterMock).not.toHaveBeenCalled();
    expect(sendNewsletterMock).not.toHaveBeenCalled();
    expect(deleteNewsletterMock).not.toHaveBeenCalled();
  });

  it('preview-only header is case-insensitive (Preview-Only)', async () => {
    const req = {
      method: 'POST',
      headers: { 'Preview-Only': 'true' },
      body: { introduction: 'Hi', movies: [], subject: 'CineSolve - Subject' },
    } as any;
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(200);
    expect(r.jsonBody).toEqual({ html: '<html><body><div>CONTENT</div></body></html>', subject: 'CineSolve - Subject' });
    expect(archiveNewsletterMock).not.toHaveBeenCalled();
    expect(sendNewsletterMock).not.toHaveBeenCalled();
  });

  it('returns 400 if movies is missing/invalid', async () => {
    const req = createMockReq({
      method: 'POST',
      headers: {},
      body: { introduction: 'Hi', subject: 'CineSolve - Subject' },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(400);
    expect(r.jsonBody).toEqual({ error: 'Movies array is required' });
  });

  it('returns 400 if subject is missing', async () => {
    const req = createMockReq({
      method: 'POST',
      headers: {},
      body: { introduction: 'Hi', movies: [] },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(400);
    expect(r.jsonBody).toEqual({ error: 'Subject is required' });
  });

  it('send path archives then sends, deletes draft, and returns canonicalUrl/campaignId', async () => {
    process.env.CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';
    const fetchMock = vi.fn(async () => new Response('', { status: 204 }));
    // @ts-expect-error - vitest global override
    global.fetch = fetchMock;

    archiveNewsletterMock.mockResolvedValueOnce({ id: 'nid2', canonicalUrl: 'https://watch/newsletters/nid2' });
    sendNewsletterMock.mockResolvedValueOnce('campaign-999');

    const req = createMockReq({
      method: 'POST',
      headers: {},
      body: { introduction: 'Hi', movies: [], subject: 'CineSolve - Subject' },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(archiveNewsletterMock).toHaveBeenCalledTimes(1);
    expect(sendNewsletterMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('http://watch:2356/api/draft', {
      method: 'DELETE',
      headers: { 'x-api-key': 'secret' },
    });
    expect(vi.mocked(prependOnlineBanner)).toHaveBeenCalledWith(
      '<html><body><div>CONTENT</div></body></html>',
      'https://watch/newsletters/nid2'
    );
    expect(r.statusCode).toBe(200);
    expect(r.jsonBody).toMatchObject({
      success: true,
      canonicalUrl: 'https://watch/newsletters/nid2',
      campaignId: 'campaign-999',
    });
  });

  it('tolerates 404 while deleting draft after successful send', async () => {
    process.env.CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';
    const fetchMock = vi.fn(async () => new Response('Not found', { status: 404, statusText: 'Not Found' }));
    // @ts-expect-error - vitest global override
    global.fetch = fetchMock;

    const req = createMockReq({
      method: 'POST',
      headers: {},
      body: { introduction: 'Hi', movies: [], subject: 'CineSolve - Subject' },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(r.statusCode).toBe(200);
    expect(r.jsonBody).toMatchObject({ success: true, campaignId: 'campaign-123' });
  });

  it('logs warning when draft deletion fails but still returns 200', async () => {
    process.env.CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';
    const fetchMock = vi.fn(async () => new Response('bad gateway', { status: 502, statusText: 'Bad Gateway' }));
    // @ts-expect-error - vitest global override
    global.fetch = fetchMock;

    const req = createMockReq({
      method: 'POST',
      headers: {},
      body: { introduction: 'Hi', movies: [], subject: 'CineSolve - Subject' },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(vi.mocked(logger.warn)).toHaveBeenCalledWith(
      'Failed to delete draft after send',
      expect.objectContaining({ error: expect.any(Error) })
    );
    expect(r.statusCode).toBe(200);
  });

  it('rolls back archive if sending fails', async () => {
    archiveNewsletterMock.mockResolvedValueOnce({ id: 'nid3', canonicalUrl: 'https://watch/newsletters/nid3' });
    sendNewsletterMock.mockRejectedValueOnce(new Error('Listmonk failed'));

    const req = createMockReq({
      method: 'POST',
      headers: {},
      body: { introduction: 'Hi', movies: [], subject: 'CineSolve - Subject' },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(archiveNewsletterMock).toHaveBeenCalledTimes(1);
    expect(sendNewsletterMock).toHaveBeenCalledTimes(1);
    expect(deleteNewsletterMock).toHaveBeenCalledWith('nid3');
    expect(r.statusCode).toBe(500);
    expect(r.jsonBody).toEqual({ error: 'Failed to process newsletter' });
  });

  it('still returns 500 if rollback deletion fails', async () => {
    deleteNewsletterMock.mockRejectedValueOnce(new Error('rollback failed'));
    archiveNewsletterMock.mockResolvedValueOnce({ id: 'nid4', canonicalUrl: 'https://watch/newsletters/nid4' });
    sendNewsletterMock.mockRejectedValueOnce(new Error('Listmonk failed'));

    const req = createMockReq({
      method: 'POST',
      headers: {},
      body: { introduction: 'Hi', movies: [], subject: 'CineSolve - Subject' },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(deleteNewsletterMock).toHaveBeenCalledWith('nid4');
    expect(r.statusCode).toBe(500);
    expect(r.jsonBody).toEqual({ error: 'Failed to process newsletter' });
  });

  it('rate-limits repeated send requests with 429', async () => {
    process.env.NEWSLETTER_RATE_LIMIT_ENFORCE_TEST = '1';
    process.env.CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';
    const fetchMock = vi.fn(async () => new Response('', { status: 204 }));
    // @ts-expect-error - vitest global override
    global.fetch = fetchMock;

    for (let i = 0; i < 6; i += 1) {
      const req = createMockReq({
        method: 'POST',
        headers: { 'user-agent': 'vitest-send-client' },
        body: { introduction: 'Hi', movies: [], subject: 'CineSolve - Subject' },
      });
      const r = createMockRes();
      await handler(req, r.res);
      expect(r.statusCode).toBe(200);
    }

    const blockedReq = createMockReq({
      method: 'POST',
      headers: { 'user-agent': 'vitest-send-client' },
      body: { introduction: 'Hi', movies: [], subject: 'CineSolve - Subject' },
    });
    const blockedRes = createMockRes();
    await handler(blockedReq, blockedRes.res);

    expect(blockedRes.statusCode).toBe(429);
    expect(blockedRes.jsonBody).toEqual({ error: 'Too many requests' });
  });
});

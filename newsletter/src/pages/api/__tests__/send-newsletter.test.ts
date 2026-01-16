import { describe, expect, it, vi } from 'vitest';
import handler from '@/pages/api/send-newsletter';
import { createMockReq, createMockRes } from '@/__tests__/helpers/next';
import { prependOnlineBanner } from '@/lib/template';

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
  it('returns 405 for non-POST', async () => {
    const req = createMockReq({ method: 'GET' });
    const { res, statusCode, jsonBody } = (() => {
      const r = createMockRes();
      return { res: r.res, statusCode: () => r.statusCode, jsonBody: () => r.jsonBody };
    })();

    await handler(req, res);
    expect(statusCode()).toBe(405);
    expect(jsonBody()).toEqual({ error: 'Method not allowed' });
  });

  it('preview-only returns html and does not archive/send', async () => {
    archiveNewsletterMock.mockClear();
    sendNewsletterMock.mockClear();
    deleteNewsletterMock.mockClear();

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
    archiveNewsletterMock.mockClear();
    sendNewsletterMock.mockClear();
    deleteNewsletterMock.mockClear();
    vi.mocked(prependOnlineBanner).mockClear();

    const req = createMockReq({
      method: 'POST',
      headers: { 'Preview-Only': 'true' },
      body: { introduction: 'Hi', movies: [], subject: 'CineSolve - Subject' },
    });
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

  it('send path archives then sends, returns canonicalUrl and campaignId', async () => {
    vi.mocked(prependOnlineBanner).mockClear();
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

  it('rolls back archive if sending fails', async () => {
    deleteNewsletterMock.mockResolvedValueOnce(undefined);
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
});

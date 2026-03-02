import { beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '@/pages/api/preview';
import { createMockReq, createMockRes } from '@/__tests__/helpers/next';

const generateNewsletterDataMock = vi.fn(async () => ({ movies: [{ id: 'm1' }] }));
const generateHtmlMock = vi.fn(() => '<html><body>preview</body></html>');

vi.mock('@/lib/notion', () => {
  return {
    generateNewsletterData: (...args: unknown[]) => generateNewsletterDataMock(...args),
  };
});

vi.mock('@/lib/template', () => {
  return {
    generateHtml: (...args: unknown[]) => generateHtmlMock(...args),
  };
});

describe('GET /api/preview', () => {
  beforeEach(() => {
    delete process.env.NEWSLETTER_INTERNAL_TOKEN;
    generateNewsletterDataMock.mockReset();
    generateHtmlMock.mockReset();
    generateNewsletterDataMock.mockResolvedValue({ movies: [{ id: 'm1' }] });
    generateHtmlMock.mockReturnValue('<html><body>preview</body></html>');
  });

  it('returns 405 for non-GET', async () => {
    const req = createMockReq({ method: 'POST' });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(405);
    expect(r.jsonBody).toEqual({ error: 'Method not allowed' });
  });

  it('returns 401 when internal token is required and missing', async () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret';
    const req = createMockReq({ method: 'GET', headers: {} });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(401);
    expect(r.jsonBody).toEqual({ error: 'Unauthorized' });
    expect(generateNewsletterDataMock).not.toHaveBeenCalled();
  });

  it('returns html preview on success', async () => {
    const req = createMockReq({ method: 'GET' });
    const r = createMockRes();

    await handler(req, r.res);

    expect(generateNewsletterDataMock).toHaveBeenCalledTimes(1);
    expect(generateHtmlMock).toHaveBeenCalledWith('', [{ id: 'm1' }]);
    expect(r.headers['content-type']).toBe('text/html');
    expect(r.statusCode).toBe(200);
    expect(r.sentBody).toBe('<html><body>preview</body></html>');
  });

  it('returns 500 when preview generation fails', async () => {
    generateNewsletterDataMock.mockRejectedValueOnce(new Error('notion failed'));
    const req = createMockReq({ method: 'GET' });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(500);
    expect(r.jsonBody).toEqual({ error: 'Failed to generate preview' });
  });
});

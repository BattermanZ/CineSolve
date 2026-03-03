import { beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '@/pages/api/newsletters/[id]';
import { createMockReq, createMockRes } from '@/__tests__/helpers/next';

const deleteNewsletterMock = vi.fn(async () => undefined);

vi.mock('@/lib/archive', () => {
  return {
    deleteNewsletter: (...args: unknown[]) => deleteNewsletterMock(...args),
  };
});

describe('DELETE /api/newsletters/[id]', () => {
  beforeEach(() => {
    delete process.env.NEWSLETTER_INTERNAL_TOKEN;
    deleteNewsletterMock.mockReset();
    deleteNewsletterMock.mockResolvedValue(undefined);
  });

  it('returns 405 for non-DELETE', async () => {
    const req = createMockReq({ method: 'GET' });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(405);
    expect(r.jsonBody).toEqual({ error: 'Method not allowed' });
  });

  it('returns 401 when internal token is required and missing', async () => {
    process.env.NEWSLETTER_INTERNAL_TOKEN = 'secret';
    const req = createMockReq({ method: 'DELETE', query: { id: 'n1' }, headers: {} });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(401);
    expect(r.jsonBody).toEqual({ error: 'Unauthorized' });
    expect(deleteNewsletterMock).not.toHaveBeenCalled();
  });

  it('returns 403 for cross-origin mutating request', async () => {
    const req = createMockReq({
      method: 'DELETE',
      query: { id: 'n1' },
      headers: { origin: 'https://evil.example', host: 'localhost:2355', 'x-forwarded-proto': 'https' },
    });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(403);
    expect(r.jsonBody).toEqual({ error: 'Forbidden' });
    expect(deleteNewsletterMock).not.toHaveBeenCalled();
  });

  it('returns 400 when id is missing', async () => {
    const req = createMockReq({ method: 'DELETE', query: {} });
    const r = createMockRes();

    await handler(req, r.res);

    expect(r.statusCode).toBe(400);
    expect(r.jsonBody).toEqual({ error: 'Newsletter ID is required' });
    expect(deleteNewsletterMock).not.toHaveBeenCalled();
  });

  it('returns 500 when delete fails', async () => {
    deleteNewsletterMock.mockRejectedValueOnce(new Error('watch delete failed'));
    const req = createMockReq({ method: 'DELETE', query: { id: 'n2' } });
    const r = createMockRes();

    await handler(req, r.res);

    expect(deleteNewsletterMock).toHaveBeenCalledWith('n2');
    expect(r.statusCode).toBe(500);
    expect(r.jsonBody).toEqual({ error: 'watch delete failed' });
  });

  it('returns 200 on success', async () => {
    const req = createMockReq({ method: 'DELETE', query: { id: 'n3' } });
    const r = createMockRes();

    await handler(req, r.res);

    expect(deleteNewsletterMock).toHaveBeenCalledWith('n3');
    expect(r.statusCode).toBe(200);
    expect(r.jsonBody).toEqual({ success: true });
  });
});

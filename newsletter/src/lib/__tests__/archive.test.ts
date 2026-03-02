import { beforeEach, describe, expect, it, vi } from 'vitest';

async function loadArchiveModule() {
  const mod = await import('@/lib/archive');
  return mod;
}

describe('archive lib', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
    delete process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL;
    delete process.env.NEWSLETTER_API_KEY;
  });

  it('fetchNewsletters throws when watch url is missing', async () => {
    process.env.NEWSLETTER_API_KEY = 'secret';
    const { fetchNewsletters } = await loadArchiveModule();

    await expect(fetchNewsletters()).rejects.toThrow('CINESOLVE_WATCH_URL is not set');
  });

  it('fetchNewsletters throws when newsletters array is missing', async () => {
    process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    // @ts-expect-error test override
    global.fetch = fetchMock;

    const { fetchNewsletters } = await loadArchiveModule();

    await expect(fetchNewsletters(2)).rejects.toThrow('Invalid response format: missing newsletters array');
    expect(fetchMock).toHaveBeenCalledWith('http://watch:2356/api/newsletters?page=2', {
      headers: { 'x-api-key': 'secret' },
    });
  });

  it('fetchNewsletters returns defaults for missing pagination fields', async () => {
    process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';
    const payload = { newsletters: [{ id: 'n1', title: 'T', html: '', sentAt: '', createdAt: '' }] };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(payload), { status: 200 }));
    // @ts-expect-error test override
    global.fetch = fetchMock;

    const { fetchNewsletters } = await loadArchiveModule();
    const result = await fetchNewsletters(3);

    expect(result.newsletters).toHaveLength(1);
    expect(result.pagination).toEqual({
      total: 1,
      pages: 1,
      current: 3,
      limit: 10,
    });
  });

  it('archiveNewsletter throws when upstream is non-ok', async () => {
    process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';
    const fetchMock = vi.fn(async () => new Response('watch failed', { status: 500 }));
    // @ts-expect-error test override
    global.fetch = fetchMock;

    const { archiveNewsletter } = await loadArchiveModule();
    await expect(archiveNewsletter('<html/>', 'Subject')).rejects.toThrow(
      'Failed to archive newsletter: watch failed'
    );
  });

  it('deleteNewsletter parses text error and throws message', async () => {
    process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';
    const fetchMock = vi.fn(async () => new Response('plain error body', { status: 500, statusText: 'Internal' }));
    // @ts-expect-error test override
    global.fetch = fetchMock;

    const { deleteNewsletter } = await loadArchiveModule();
    await expect(deleteNewsletter('nid')).rejects.toThrow('plain error body');
  });

  it('deleteNewsletter throws when success flag is missing', async () => {
    process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL = 'http://watch:2356';
    process.env.NEWSLETTER_API_KEY = 'secret';
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({}), { status: 200 }));
    // @ts-expect-error test override
    global.fetch = fetchMock;

    const { deleteNewsletter } = await loadArchiveModule();
    await expect(deleteNewsletter('nid')).rejects.toThrow(
      'Failed to delete newsletter: Operation did not complete successfully'
    );
  });
});

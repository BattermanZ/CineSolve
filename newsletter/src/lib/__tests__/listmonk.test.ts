import { beforeEach, describe, expect, it, vi } from 'vitest';

async function loadListmonkModule() {
  const mod = await import('@/lib/listmonk');
  return mod;
}

describe('listmonk lib', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
    delete process.env.LISTMONK_API_URL;
    delete process.env.LISTMONK_API_USER;
    delete process.env.LISTMONK_API_KEY;
    delete process.env.LISTMONK_LIST_ID;
    delete process.env.LISTMONK_FROM_EMAIL;
  });

  it('throws when config is missing', async () => {
    const { sendNewsletter } = await loadListmonkModule();
    await expect(sendNewsletter('Subject', '<html/>')).rejects.toThrow('Listmonk configuration missing');
  });

  it('throws when create campaign fails', async () => {
    process.env.LISTMONK_API_URL = 'http://listmonk';
    process.env.LISTMONK_API_USER = 'user';
    process.env.LISTMONK_API_KEY = 'pass';
    process.env.LISTMONK_LIST_ID = '7';
    process.env.LISTMONK_FROM_EMAIL = 'noreply@example.com';
    const fetchMock = vi.fn(async () => new Response('create failed', { status: 400, statusText: 'Bad Request' }));
    // @ts-expect-error test override
    global.fetch = fetchMock;

    const { sendNewsletter } = await loadListmonkModule();
    await expect(sendNewsletter('Subject', '<html/>')).rejects.toThrow('Failed to create campaign: create failed');
  });

  it('throws when start campaign fails', async () => {
    process.env.LISTMONK_API_URL = 'http://listmonk';
    process.env.LISTMONK_API_USER = 'user';
    process.env.LISTMONK_API_KEY = 'pass';
    process.env.LISTMONK_LIST_ID = '7';
    process.env.LISTMONK_FROM_EMAIL = 'noreply@example.com';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: { id: 99 } }), { status: 200 }))
      .mockResolvedValueOnce(new Response('start failed', { status: 500, statusText: 'Internal Server Error' }));
    // @ts-expect-error test override
    global.fetch = fetchMock;

    const { sendNewsletter } = await loadListmonkModule();
    await expect(sendNewsletter('Subject', '<html/>')).rejects.toThrow('Failed to start campaign: start failed');
  });

  it('surfaces network error during create', async () => {
    process.env.LISTMONK_API_URL = 'http://listmonk';
    process.env.LISTMONK_API_USER = 'user';
    process.env.LISTMONK_API_KEY = 'pass';
    process.env.LISTMONK_LIST_ID = '7';
    process.env.LISTMONK_FROM_EMAIL = 'noreply@example.com';
    const fetchMock = vi.fn(async () => {
      throw new Error('socket hang up');
    });
    // @ts-expect-error test override
    global.fetch = fetchMock;

    const { sendNewsletter } = await loadListmonkModule();
    await expect(sendNewsletter('Subject', '<html/>')).rejects.toThrow('Network error: socket hang up');
  });

  it('creates then starts campaign and returns started campaign data', async () => {
    process.env.LISTMONK_API_URL = 'http://listmonk';
    process.env.LISTMONK_API_USER = 'user';
    process.env.LISTMONK_API_KEY = 'pass';
    process.env.LISTMONK_LIST_ID = '7';
    process.env.LISTMONK_FROM_EMAIL = 'noreply@example.com';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: { id: 99 } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: { id: 99, status: 'running' } }), { status: 200 }));
    // @ts-expect-error test override
    global.fetch = fetchMock;

    const { sendNewsletter } = await loadListmonkModule();
    const result = await sendNewsletter('Subject', '<html/>');

    expect(result).toEqual({ id: 99, status: 'running' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe('http://listmonk/campaigns');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toMatch(/^Basic\s+/);
    expect(fetchMock.mock.calls[1][0]).toBe('http://listmonk/campaigns/99/status');
  });
});

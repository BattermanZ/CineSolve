import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const setRequestIdProviderMock = vi.hoisted(() => vi.fn());

vi.mock('../logger', () => ({
  setRequestIdProvider: setRequestIdProviderMock,
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

async function loadModule() {
  vi.resetModules();
  return import('../request-context');
}

describe('request-context', () => {
  beforeEach(() => {
    setRequestIdProviderMock.mockReset();
  });

  it('uses x-request-id header when present', async () => {
    const { getOrCreateRequestId } = await loadModule();
    const req = new Request('http://localhost:2356/api/x', {
      headers: { 'x-request-id': 'req-123' },
    });

    expect(getOrCreateRequestId(req)).toBe('req-123');
  });

  it('uses crypto.randomUUID when header is absent', async () => {
    const { getOrCreateRequestId } = await loadModule();
    const req = new Request('http://localhost:2356/api/x');
    const uuidSpy = vi.spyOn(globalThis.crypto, 'randomUUID').mockReturnValueOnce('uuid-abc');

    expect(getOrCreateRequestId(req)).toBe('uuid-abc');
    expect(uuidSpy).toHaveBeenCalledTimes(1);
  });

  it('falls back when randomUUID throws', async () => {
    const { getOrCreateRequestId } = await loadModule();
    const req = new Request('http://localhost:2356/api/x');
    vi.spyOn(globalThis.crypto, 'randomUUID').mockImplementationOnce(() => {
      throw new Error('no entropy');
    });

    expect(getOrCreateRequestId(req)).toMatch(/^\d+-[a-f0-9]+$/);
  });

  it('wires provider and exposes id inside withRequestContext', async () => {
    const { withRequestContext } = await loadModule();
    expect(setRequestIdProviderMock).toHaveBeenCalledTimes(1);

    const provider = setRequestIdProviderMock.mock.calls[0]?.[0] as () => string | undefined;
    expect(provider()).toBeUndefined();

    await withRequestContext('ctx-1', async () => {
      expect(provider()).toBe('ctx-1');
      return Promise.resolve();
    });
  });
});

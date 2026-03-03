import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
  setRequestIdProvider: vi.fn(),
}));

async function loadModule() {
  vi.resetModules();
  return import('../rate-limit');
}

describe('rate-limit', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-02T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('checkRateLimit resolves true for normal traffic', async () => {
    const { checkRateLimit } = await loadModule();
    await expect(checkRateLimit()).resolves.toBe(true);
  });

  it('checkRateLimit waits when request limit is exceeded', async () => {
    const { checkRateLimit } = await loadModule();

    for (let i = 0; i < 30; i += 1) {
      await checkRateLimit();
    }

    let done = false;
    const pending = checkRateLimit().then(() => {
      done = true;
    });

    await vi.advanceTimersByTimeAsync(59_999);
    expect(done).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(done).toBe(true);
  });

  it('checkRateLimit resets window after time passes', async () => {
    const { checkRateLimit } = await loadModule();
    const timeoutSpy = vi.spyOn(global, 'setTimeout');

    await checkRateLimit();
    vi.advanceTimersByTime(60_001);

    for (let i = 0; i < 30; i += 1) {
      await checkRateLimit();
    }

    expect(timeoutSpy).not.toHaveBeenCalled();
  });

  it('handleApiError maps 429 to friendly message', async () => {
    const { handleApiError } = await loadModule();

    expect(() =>
      handleApiError({ response: { status: 429, data: { message: 'too many' }, headers: {} } })
    ).toThrow('Rate limit exceeded. Please try again in a few minutes.');
  });

  it('handleApiError maps 401 to auth failure', async () => {
    const { handleApiError } = await loadModule();

    expect(() => handleApiError({ response: { status: 401, data: { message: 'bad key' } } })).toThrow(
      'API authentication failed. Please check your API key.'
    );
  });

  it('handleApiError maps 403 to permission failure', async () => {
    const { handleApiError } = await loadModule();

    expect(() => handleApiError({ response: { status: 403, data: { message: 'forbidden' } } })).toThrow(
      'Access forbidden. Please check your API permissions.'
    );
  });

  it('handleApiError maps 404 to movie-not-found message', async () => {
    const { handleApiError } = await loadModule();

    expect(() => handleApiError({ response: { status: 404, data: { message: 'missing' } } })).toThrow(
      'Movie not found. Please check the IMDB ID and try again.'
    );
  });

  it('handleApiError maps unknown status to generic failure', async () => {
    const { handleApiError } = await loadModule();

    expect(() => handleApiError({ response: { status: 500, data: { message: 'oops' } } })).toThrow(
      'Failed to fetch streaming information. Please try again later.'
    );
  });

  it('handleApiError falls back to generic failure for non-api errors', async () => {
    const { handleApiError } = await loadModule();

    expect(() => handleApiError(new Error('network down'))).toThrow(
      'Failed to fetch streaming information. Please try again later.'
    );
  });
});

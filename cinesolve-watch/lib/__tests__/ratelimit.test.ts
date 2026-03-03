import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

async function loadModule() {
  vi.resetModules();
  return import('../ratelimit');
}

describe('ratelimit middleware helper', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-02T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns success for first request with remaining decremented', async () => {
    const { limit } = await loadModule();
    const result = await limit('ip:/api/health');

    expect(result).toEqual(
      expect.objectContaining({
        success: true,
        limit: 60,
        remaining: 59,
      })
    );
  });

  it('blocks request after limit is exceeded', async () => {
    const { limit } = await loadModule();

    for (let i = 0; i < 60; i += 1) {
      await limit('ip:/api/newsletters');
    }

    const blocked = await limit('ip:/api/newsletters');
    expect(blocked).toEqual(
      expect.objectContaining({
        success: false,
        limit: 60,
        remaining: 0,
      })
    );
  });

  it('resets bucket after window expires', async () => {
    const { limit } = await loadModule();

    for (let i = 0; i < 61; i += 1) {
      await limit('ip:/api/cleanup');
    }

    vi.advanceTimersByTime(60_001);

    const reset = await limit('ip:/api/cleanup');
    expect(reset).toEqual(
      expect.objectContaining({
        success: true,
        remaining: 59,
      })
    );
  });
});

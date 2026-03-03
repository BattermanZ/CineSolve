import { beforeEach, describe, expect, it, vi } from 'vitest';

const ensureApiKeyMock = vi.hoisted(() => vi.fn());
const loggerMock = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
}));

vi.mock('../startup', () => ({
  ensureApiKey: ensureApiKeyMock,
}));

vi.mock('../logger', () => ({
  logger: loggerMock,
  setRequestIdProvider: vi.fn(),
}));

async function loadBootstrap() {
  vi.resetModules();
  return import('../startup-bootstrap');
}

describe('bootstrapApiKeyOnStartup', () => {
  beforeEach(() => {
    ensureApiKeyMock.mockReset();
    loggerMock.info.mockReset();
    loggerMock.error.mockReset();
    delete process.env.NEXT_RUNTIME;
  });

  it('runs ensureApiKey once on node runtime', async () => {
    ensureApiKeyMock.mockResolvedValue(undefined);
    const { bootstrapApiKeyOnStartup } = await loadBootstrap();

    await bootstrapApiKeyOnStartup();
    await bootstrapApiKeyOnStartup();

    expect(ensureApiKeyMock).toHaveBeenCalledTimes(1);
    expect(loggerMock.info).toHaveBeenCalledWith('Startup API key bootstrap complete');
  });

  it('skips bootstrap on edge runtime', async () => {
    process.env.NEXT_RUNTIME = 'edge';
    const { bootstrapApiKeyOnStartup } = await loadBootstrap();

    await bootstrapApiKeyOnStartup();

    expect(ensureApiKeyMock).not.toHaveBeenCalled();
  });

  it('logs bootstrap failures and does not throw', async () => {
    ensureApiKeyMock.mockRejectedValueOnce(new Error('missing config'));
    const { bootstrapApiKeyOnStartup } = await loadBootstrap();

    await expect(bootstrapApiKeyOnStartup()).resolves.toBeUndefined();
    expect(loggerMock.error).toHaveBeenCalledWith(
      'Startup API key bootstrap failed',
      expect.objectContaining({ error: expect.any(Error) })
    );
  });
});


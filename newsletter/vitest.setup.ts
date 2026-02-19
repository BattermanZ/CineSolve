import { vi } from 'vitest';

vi.mock('@/lib/logger', () => ({
  setRequestIdProvider: vi.fn(),
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

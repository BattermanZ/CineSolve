import { describe, expect, it } from 'vitest';

import { vi } from 'vitest';

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { validateImdbId } from '../validation';

describe('validateImdbId', () => {
  it('accepts valid imdb ids', () => {
    expect(validateImdbId('tt1234567')).toBe(true);
    expect(validateImdbId('tt12345678')).toBe(true);
  });

  it('rejects invalid imdb ids', () => {
    expect(validateImdbId('')).toBe(false);
    expect(validateImdbId('tt123')).toBe(false);
    expect(validateImdbId('1234567')).toBe(false);
    expect(validateImdbId('tt123456789')).toBe(false);
    expect(validateImdbId('ttabcdefg')).toBe(false);
  });
});

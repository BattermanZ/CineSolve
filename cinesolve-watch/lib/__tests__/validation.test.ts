import { describe, expect, it, vi } from 'vitest';
import { DOMParser as XmlDomParser } from '@xmldom/xmldom';

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { apiKeySchema, newsletterSchema, validateImdbId } from '../validation';

if (!(globalThis as any).DOMParser) {
  (globalThis as any).DOMParser = XmlDomParser;
}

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

describe('newsletterSchema', () => {
  it('accepts valid newsletter payload and allowed HTML', () => {
    const result = newsletterSchema.parse({
      title: 'CineSolve - Weekly Picks',
      html: '<div><p>Hello <a href="https://example.com">world</a></p><img src="https://example.com/poster.jpg" alt="Poster" /></div>',
      sentAt: '2026-03-02T10:00:00.000Z',
    });

    expect(result.title).toBe('CineSolve - Weekly Picks');
  });

  it('rejects invalid datetime format', () => {
    const parsed = newsletterSchema.safeParse({
      title: 'CineSolve',
      html: '<div><p>Hello</p></div>',
      sentAt: '2026-03-02',
    });

    expect(parsed.success).toBe(false);
  });

  it('rejects disallowed HTML tags', () => {
    expect(() =>
      newsletterSchema.parse({
        title: 'CineSolve',
        html: '<div><script>alert(1)</script></div>',
        sentAt: '2026-03-02T10:00:00.000Z',
      })
    ).toThrow('Invalid HTML content');
  });

  it('rejects disallowed attributes', () => {
    expect(() =>
      newsletterSchema.parse({
        title: 'CineSolve',
        html: '<div><a href="https://example.com" onclick="evil()">x</a></div>',
        sentAt: '2026-03-02T10:00:00.000Z',
      })
    ).toThrow('Invalid HTML content');
  });

  it('rejects disallowed URL protocols', () => {
    expect(() =>
      newsletterSchema.parse({
        title: 'CineSolve',
        html: '<div><a href="javascript:alert(1)">x</a></div>',
        sentAt: '2026-03-02T10:00:00.000Z',
      })
    ).toThrow('Invalid HTML content');
  });
});

describe('apiKeySchema', () => {
  it('accepts valid API key payload', () => {
    const parsed = apiKeySchema.safeParse({
      key: 'x'.repeat(32),
      name: 'newsletter-app',
    });

    expect(parsed.success).toBe(true);
  });

  it('rejects API keys shorter than 32 chars', () => {
    const parsed = apiKeySchema.safeParse({
      key: 'short-key',
      name: 'newsletter-app',
    });

    expect(parsed.success).toBe(false);
  });

  it('rejects missing name', () => {
    const parsed = apiKeySchema.safeParse({
      key: 'x'.repeat(32),
      name: '',
    });

    expect(parsed.success).toBe(false);
  });
});

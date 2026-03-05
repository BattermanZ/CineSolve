import { describe, expect, it, vi } from 'vitest';
import { DOMParser as XmlDomParser } from '@xmldom/xmldom';

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { apiKeySchema, newsletterSchema, validateImdbId, validateNewsletterHtml } from '../validation';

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

  it('accepts newsletter-style table layout html', () => {
    const parsed = newsletterSchema.safeParse({
      title: 'CineSolve - Table Layout',
      html: '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F6EFE9;"><tr><td align="center"><a href="https://example.com/read">Read online</a></td></tr></table>',
      sentAt: '2026-03-02T10:00:00.000Z',
    });

    expect(parsed.success).toBe(true);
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
    const parsed = newsletterSchema.safeParse({
      title: 'CineSolve',
      html: '<div><script>alert(1)</script></div>',
      sentAt: '2026-03-02T10:00:00.000Z',
    });

    expect(parsed.success).toBe(false);
  });

  it('rejects disallowed attributes', () => {
    const parsed = newsletterSchema.safeParse({
      title: 'CineSolve',
      html: '<div><a href="https://example.com" onclick="evil()">x</a></div>',
      sentAt: '2026-03-02T10:00:00.000Z',
    });

    expect(parsed.success).toBe(false);
  });

  it('rejects disallowed URL protocols', () => {
    const parsed = newsletterSchema.safeParse({
      title: 'CineSolve',
      html: '<div><a href="javascript:alert(1)">x</a></div>',
      sentAt: '2026-03-02T10:00:00.000Z',
    });

    expect(parsed.success).toBe(false);
  });

  it('rejects inline event handler attributes', () => {
    const parsed = newsletterSchema.safeParse({
      title: 'CineSolve',
      html: '<div><img src="https://example.com/x.png" onerror="alert(1)" /></div>',
      sentAt: '2026-03-02T10:00:00.000Z',
    });

    expect(parsed.success).toBe(false);
  });

  it('rejects svg payloads with xlink:href javascript vectors', () => {
    const parsed = newsletterSchema.safeParse({
      title: 'CineSolve',
      html: '<svg><a xlink:href="javascript:alert(1)">x</a></svg>',
      sentAt: '2026-03-02T10:00:00.000Z',
    });

    expect(parsed.success).toBe(false);
  });

  it('rejects srcdoc attributes', () => {
    const parsed = newsletterSchema.safeParse({
      title: 'CineSolve',
      html: '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
      sentAt: '2026-03-02T10:00:00.000Z',
    });

    expect(parsed.success).toBe(false);
  });

  it('accepts generated newsletter head markup with meta/link/style', () => {
    const parsed = newsletterSchema.safeParse({
      title: 'CineSolve - Head Markup',
      html: `
        <!doctype html>
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            <link href="https://fonts.googleapis.com/css2?family=Italiana&amp;display=swap" rel="stylesheet" />
            <style>@media only screen and (max-width: 480px) { .content { padding: 16px !important; } }</style>
          </head>
          <body><div class="content">ok</div></body>
        </html>
      `,
      sentAt: '2026-03-02T10:00:00.000Z',
    });

    expect(parsed.success).toBe(true);
  });

  it('rejects meta refresh', () => {
    const parsed = newsletterSchema.safeParse({
      title: 'CineSolve',
      html: '<meta http-equiv="refresh" content="0;url=https://evil.example" />',
      sentAt: '2026-03-02T10:00:00.000Z',
    });

    expect(parsed.success).toBe(false);
  });
});

describe('validateNewsletterHtml', () => {
  it('accepts safe relative URLs', () => {
    expect(validateNewsletterHtml('<div><a href="/newsletters/123">Read</a></div>')).toBe(true);
  });

  it('rejects unsafe URL attributes beyond href/src', () => {
    expect(validateNewsletterHtml('<div><a xlink:href="javascript:alert(1)">x</a></div>')).toBe(false);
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

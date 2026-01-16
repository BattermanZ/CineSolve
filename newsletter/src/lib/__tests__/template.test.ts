import { describe, expect, it } from 'vitest';
import { generateHtml, prependOnlineBanner } from '@/lib/template';
import type { NotionMovie } from '@/types/notion';

function movie(id: string): NotionMovie {
  return {
    id,
    url: null,
    title: id,
    director: null,
    engName: null,
    synopsis: null,
    cast: null,
    aurelReview: null,
    nadineInsight: null,
    imdbId: null,
    trailer: null,
    imageUrl: null,
    type: 'Movie',
    year: null,
    createdTime: '',
    lastEdited: '',
    watchDate: null,
    watchedInCinema: false,
    nadineRating: null,
    aurelRating: null,
    top: null,
    hiddenGem: null,
    genre: [],
    season: null,
  };
}

describe('prependOnlineBanner', () => {
  it('returns input if no <body> tag', () => {
    expect(prependOnlineBanner('<html>No body</html>', 'https://example')).toBe('<html>No body</html>');
  });

  it('inserts banner after <body> exactly once', () => {
    const input = '<html><body><div>Hi</div></body></html>';
    const once = prependOnlineBanner(input, 'https://example/newsletters/1');
    const twice = prependOnlineBanner(once, 'https://example/newsletters/1');

    expect(once).toContain('data-online-banner="true"');
    expect(twice.match(/data-online-banner="true"/g)?.length).toBe(1);
    expect(once).toContain('https://example/newsletters/1');
  });
});

describe('generateHtml introduction rendering', () => {
  it('does not wrap HTML introduction in extra paragraphs', () => {
    const htmlIntro = '<p>test</p><p>test</p><p>test</p>';
    const html = generateHtml(htmlIntro, [movie('m1')]);
    expect(html).not.toMatch(/<p[^>]*>\s*<p/i);
    expect(html.match(/<p/gi)?.length).toBeGreaterThanOrEqual(3);
  });

  it('normalizes HTML introduction to avoid paragraph spacing', () => {
    const htmlIntro = '<p>one</p><p>two</p><p>three</p>';
    const html = generateHtml(htmlIntro, [movie('m1')]);
    expect(html).toContain('margin: 0; font-size: 16px');
  });

  it('drops empty paragraphs in HTML introduction', () => {
    const htmlIntro = '<p>one</p><p><br></p><p>two</p><p>&nbsp;</p><p>three</p>';
    const html = generateHtml(htmlIntro, [movie('m1')]);
    expect(html).toContain('>one<');
    expect(html).toContain('>two<');
    expect(html).toContain('>three<');
    expect(html).not.toMatch(/<p\b[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>/i);
  });

  it('escapes plain text paragraphs and preserves line splits', () => {
    const intro = 'hello\n\n<unsafe>\nworld';
    const html = generateHtml(intro, [movie('m1')]);
    expect(html).toContain('&lt;unsafe&gt;');
    expect(html).not.toContain('<unsafe>');
  });
});

import { describe, expect, it } from 'vitest';
import { prependOnlineBanner } from '@/lib/template';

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


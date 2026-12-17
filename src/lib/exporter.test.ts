import { describe, expect, it } from 'vitest';
import { buildStandaloneHtml } from './exporter';

describe('exporter', () => {
  it('builds standalone HTML with escaped title, theme attribute, and CSS', () => {
    const html = buildStandaloneHtml({
      title: 'My <Doc> & "Guide"',
      bodyHtml: '<article class="md-prose"><h1>Hello</h1></article>',
      resolvedTheme: 'sepia',
      stylesCss: '.md-prose { font-size: 16px; }',
    });

    expect(html).toContain('<html lang="ko" data-theme="sepia">');
    expect(html).toContain('<title>My &lt;Doc&gt; &amp; &quot;Guide&quot;</title>');
    expect(html).toContain('.md-prose { font-size: 16px; }');
    expect(html).toContain('<h1>Hello</h1>');
  });
});

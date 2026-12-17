import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  compileMarkdown,
  compileMarkdownToHast,
  renderMarkdownToReact,
} from './pipeline';

describe('markdown pipeline', () => {
  it('renders GFM tables and task lists', () => {
    const md = [
      '| Name | Done |',
      '| --- | --- |',
      '| M1 | yes |',
      '',
      '- [x] Completed',
      '- [ ] Pending',
    ].join('\n');

    const html = renderToStaticMarkup(<>{renderMarkdownToReact(md)}</>);
    expect(html).toContain('<table');
    expect(html).toContain('<th>Name</th>');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('checked=""');
  });

  it('adds data-source-line attributes and syntax highlighting classes', () => {
    const md = [
      '# Title',
      '',
      'Paragraph text',
      '',
      '```ts',
      'const count: number = 42;',
      '```',
    ].join('\n');

    const hast = compileMarkdownToHast(md);
    const html = renderToStaticMarkup(<>{renderMarkdownToReact(md)}</>);
    expect(hast).toBeTruthy();
    expect(html).toContain('data-source-line="1"');
    expect(html).toContain('data-source-line="3"');
    expect(html).toContain('hljs-keyword');
    expect(html).toContain('md-code-block');
  });

  it('extracts YAML frontmatter and TOC headings with Korean & duplicate slugs', () => {
    const md = [
      '---',
      'title: 테스트 문서',
      'tags: [a, b]',
      '---',
      '',
      '# 소개',
      '## 세부 항목',
      '## 세부 항목',
    ].join('\n');

    const result = compileMarkdown(md);
    expect(result.frontmatter?.data?.title).toBe('테스트 문서');
    expect(result.frontmatter?.data?.tags).toEqual(['a', 'b']);
    expect(result.toc).toHaveLength(3);
    expect(result.toc[0]).toMatchObject({ text: '소개', depth: 1, line: 6 });
    expect(result.toc[1].id).not.toBe(result.toc[2].id);
  });

  it('renders GitHub callouts and KaTeX math formulas', () => {
    const md = [
      '> [!TIP] 유용한 팁',
      '> 본문 내용입니다.',
      '',
      '인라인 수식 $E = mc^2$',
      '',
      '$$',
      'a^2 + b^2 = c^2',
      '$$',
    ].join('\n');

    const html = renderToStaticMarkup(<>{renderMarkdownToReact(md)}</>);
    expect(html).toContain('data-callout="tip"');
    expect(html).toContain('유용한 팁');
    expect(html).toContain('class="katex"');
    expect(html).toContain('katex-display');
  });

  it('enables interactive checkbox rendering when onToggleCheckbox callback is passed', () => {
    const md = '- [ ] Toggle me';
    const onToggleCheckbox = vi.fn();
    const html = renderToStaticMarkup(
      <>{renderMarkdownToReact(md, { onToggleCheckbox })}</>,
    );
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('cursor-pointer');
    expect(html).not.toContain('disabled=""');
  });

  it('disables checkbox toggling when onToggleCheckbox is omitted (read-only)', () => {
    const md = '- [ ] Locked item';
    const html = renderToStaticMarkup(<>{renderMarkdownToReact(md)}</>);
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('disabled=""');
  });

  it('replaces the targeted top-level block when editingRange and renderInlineEditor are provided', () => {
    const md = ['# Title', '', 'Target paragraph', '', 'Footer'].join('\n');
    const html = renderToStaticMarkup(
      <>
        {renderMarkdownToReact(md, {
          canEditBlocks: true,
          editingRange: { startLine: 3, endLine: 3 },
          renderInlineEditor: (range) => (
            <div data-testid="inline-slot">
              Editing {range.startLine}-{range.endLine}
            </div>
          ),
        })}
      </>,
    );
    expect(html).toContain('<h1');
    expect(html).toContain('Title');
    expect(html).toContain('data-testid="inline-slot"');
    expect(html).toContain('Editing 3-3');
    expect(html).not.toContain('Target paragraph');
    expect(html).toContain('Footer');
  });

  it('sanitizes dangerous script tags and event handlers', () => {
    const md =
      'Hello <script>alert(1)</script><img src="x" onerror="alert(2)" />';
    const html = renderToStaticMarkup(<>{renderMarkdownToReact(md)}</>);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('onerror');
  });
});

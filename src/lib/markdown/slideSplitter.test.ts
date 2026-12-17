import { describe, expect, it } from 'vitest';
import { splitMarkdownSlides } from './slideSplitter';

describe('slideSplitter', () => {
  it('strips YAML frontmatter and splits slides on standalone ---', () => {
    const md = [
      '---',
      'title: Deck',
      '---',
      '',
      '# Slide 1',
      'Intro',
      '',
      '---',
      '',
      '# Slide 2',
      'Details',
    ].join('\n');

    const slides = splitMarkdownSlides(md);
    expect(slides).toHaveLength(2);
    expect(slides[0]).toContain('# Slide 1');
    expect(slides[0]).not.toContain('title: Deck');
    expect(slides[1]).toContain('# Slide 2');
  });

  it('ignores --- inside fenced code blocks', () => {
    const md = [
      '# Slide 1',
      '```yaml',
      '---',
      'key: value',
      '---',
      '```',
      '',
      '---',
      '',
      '# Slide 2',
    ].join('\n');

    const slides = splitMarkdownSlides(md);
    expect(slides).toHaveLength(2);
    expect(slides[0]).toContain('key: value');
    expect(slides[1]).toBe('# Slide 2');
  });
});

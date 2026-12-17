import { describe, expect, it } from 'vitest';
import {
  applySearchHighlights,
  clearSearchHighlights,
} from './viewerSearch';

describe('viewerSearch', () => {
  it('highlights matches case-insensitively, skips svg, and restores DOM cleanly', () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<p>Hello <strong>World</strong> and hello again.</p><svg><text>hello</text></svg>';

    const res = applySearchHighlights(container, 'hello', 1);
    expect(res.total).toBe(2);
    expect(res.activeEl?.textContent?.toLowerCase()).toBe('hello');
    expect(res.activeEl?.classList.contains('md-search-hit-active')).toBe(true);
    expect(container.querySelectorAll('mark[data-md-search-hit]').length).toBe(2);

    clearSearchHighlights(container);
    expect(container.querySelectorAll('mark[data-md-search-hit]').length).toBe(0);
    expect(container.querySelector('p')?.textContent).toBe(
      'Hello World and hello again.',
    );
  });
});

const HIT_ATTR = 'data-md-search-hit';

/**
 * Removes all search highlight `<mark>` wrappers and merges adjacent text nodes.
 */
export function clearSearchHighlights(container: HTMLElement): void {
  const marks = container.querySelectorAll(`mark[${HIT_ATTR}]`);
  marks.forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    while (mark.firstChild) {
      parent.insertBefore(mark.firstChild, mark);
    }
    parent.removeChild(mark);
    parent.normalize();
  });
}

function shouldSkipTextNode(node: Text): boolean {
  const parent = node.parentElement;
  if (!parent) return true;
  if (parent.closest('script, style, svg, .katex-mathml')) return true;
  return false;
}

/**
 * Highlights all case-insensitive occurrences of `query` inside `container`
 * and activates the hit at `activeIndex`.
 */
export function applySearchHighlights(
  container: HTMLElement,
  query: string,
  activeIndex: number,
): { total: number; activeEl: HTMLElement | null } {
  clearSearchHighlights(container);

  const needle = query.trim();
  if (!needle) {
    return { total: 0, activeEl: null };
  }

  const lowerNeedle = needle.toLowerCase();
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];

  let current = walker.nextNode();
  while (current) {
    const textNode = current as Text;
    if (!shouldSkipTextNode(textNode) && textNode.nodeValue) {
      textNodes.push(textNode);
    }
    current = walker.nextNode();
  }

  const createdMarks: HTMLElement[] = [];

  for (const textNode of textNodes) {
    const text = textNode.nodeValue ?? '';
    const lowerText = text.toLowerCase();
    if (!lowerText.includes(lowerNeedle)) continue;

    const fragment = document.createDocumentFragment();
    let cursor = 0;

    while (cursor < text.length) {
      const idx = lowerText.indexOf(lowerNeedle, cursor);
      if (idx === -1) {
        fragment.appendChild(document.createTextNode(text.slice(cursor)));
        break;
      }

      if (idx > cursor) {
        fragment.appendChild(document.createTextNode(text.slice(cursor, idx)));
      }

      const mark = document.createElement('mark');
      mark.setAttribute(HIT_ATTR, 'true');
      mark.className = 'md-search-hit';
      mark.textContent = text.slice(idx, idx + needle.length);
      fragment.appendChild(mark);
      createdMarks.push(mark);

      cursor = idx + needle.length;
    }

    textNode.parentNode?.replaceChild(fragment, textNode);
  }

  if (createdMarks.length === 0) {
    return { total: 0, activeEl: null };
  }

  const safeIdx =
    ((activeIndex % createdMarks.length) + createdMarks.length) %
    createdMarks.length;
  const activeEl = createdMarks[safeIdx];
  activeEl.classList.add('md-search-hit-active');

  return { total: createdMarks.length, activeEl };
}

export interface ScrollAnchor {
  line: number;
  offsetTop: number;
}

/**
 * Collects top-level block anchors from a preview container using `data-source-line`.
 */
export function collectPreviewAnchors(container: HTMLElement): ScrollAnchor[] {
  const elements = container.querySelectorAll<HTMLElement>('[data-source-line]');
  const containerRect = container.getBoundingClientRect();
  const byLine = new Map<number, number>();

  elements.forEach((el) => {
    const rawLine = el.getAttribute('data-source-line');
    if (!rawLine) return;
    const line = Number.parseInt(rawLine, 10);
    if (!Number.isFinite(line) || line < 1) return;

    const offsetTop = el.getBoundingClientRect().top - containerRect.top + container.scrollTop;
    if (!byLine.has(line)) {
      byLine.set(line, Math.max(0, offsetTop));
    }
  });

  return Array.from(byLine.entries())
    .map(([line, offsetTop]) => ({ line, offsetTop }))
    .sort((a, b) => a.line - b.line);
}

/**
 * Computes preview scrollTop from the editor's top visible line via piecewise linear interpolation.
 */
export function computePreviewScrollTop(
  editorTopLine: number,
  anchors: ScrollAnchor[],
  maxScrollTop: number,
): number {
  const clampedMax = Math.max(0, maxScrollTop);
  if (anchors.length === 0 || editorTopLine <= 1) return 0;

  if (editorTopLine <= anchors[0].line) {
    if (anchors[0].line === 1) return Math.min(clampedMax, anchors[0].offsetTop);
    const ratio = (editorTopLine - 1) / (anchors[0].line - 1);
    return clamp(ratio * anchors[0].offsetTop, 0, clampedMax);
  }

  const last = anchors[anchors.length - 1];
  if (editorTopLine >= last.line) {
    return clamp(last.offsetTop, 0, clampedMax);
  }

  for (let i = 0; i < anchors.length - 1; i++) {
    const curr = anchors[i];
    const next = anchors[i + 1];
    if (editorTopLine >= curr.line && editorTopLine <= next.line) {
      const span = next.line - curr.line;
      if (span <= 0) return clamp(curr.offsetTop, 0, clampedMax);
      const ratio = (editorTopLine - curr.line) / span;
      return clamp(curr.offsetTop + ratio * (next.offsetTop - curr.offsetTop), 0, clampedMax);
    }
  }

  return 0;
}

/**
 * Computes the editor's target line number from the preview scrollTop via inverse interpolation.
 */
export function computeEditorTopLine(
  previewScrollTop: number,
  anchors: ScrollAnchor[],
  totalLines: number,
): number {
  const safeTotal = Math.max(1, totalLines);
  if (anchors.length === 0 || previewScrollTop <= 0) return 1;

  if (previewScrollTop <= anchors[0].offsetTop) {
    if (anchors[0].offsetTop <= 0) return anchors[0].line;
    const ratio = previewScrollTop / anchors[0].offsetTop;
    return clamp(Math.round(1 + ratio * (anchors[0].line - 1)), 1, safeTotal);
  }

  const last = anchors[anchors.length - 1];
  if (previewScrollTop >= last.offsetTop) {
    return clamp(last.line, 1, safeTotal);
  }

  for (let i = 0; i < anchors.length - 1; i++) {
    const curr = anchors[i];
    const next = anchors[i + 1];
    if (previewScrollTop >= curr.offsetTop && previewScrollTop <= next.offsetTop) {
      const span = next.offsetTop - curr.offsetTop;
      if (span <= 0) return clamp(curr.line, 1, safeTotal);
      const ratio = (previewScrollTop - curr.offsetTop) / span;
      return clamp(
        Math.round(curr.line + ratio * (next.line - curr.line)),
        1,
        safeTotal,
      );
    }
  }

  return 1;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

import { describe, expect, it } from 'vitest';
import {
  computeEditorTopLine,
  computePreviewScrollTop,
  type ScrollAnchor,
} from './scrollSync';

const ANCHORS: ScrollAnchor[] = [
  { line: 1, offsetTop: 0 },
  { line: 11, offsetTop: 200 },
  { line: 31, offsetTop: 600 },
];

describe('scrollSync', () => {
  it('handles boundaries and empty anchors safely', () => {
    expect(computePreviewScrollTop(5, [], 1000)).toBe(0);
    expect(computePreviewScrollTop(1, ANCHORS, 1000)).toBe(0);
    expect(computePreviewScrollTop(100, ANCHORS, 450)).toBe(450);

    expect(computeEditorTopLine(100, [], 50)).toBe(1);
    expect(computeEditorTopLine(0, ANCHORS, 50)).toBe(1);
    expect(computeEditorTopLine(900, ANCHORS, 50)).toBe(31);
  });

  it('interpolates linearly between surrounding anchors', () => {
    expect(computePreviewScrollTop(6, ANCHORS, 1000)).toBe(100);
    expect(computePreviewScrollTop(21, ANCHORS, 1000)).toBe(400);

    expect(computeEditorTopLine(100, ANCHORS, 50)).toBe(6);
    expect(computeEditorTopLine(400, ANCHORS, 50)).toBe(21);
  });
});

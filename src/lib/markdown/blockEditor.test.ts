import { describe, expect, it } from 'vitest';
import {
  adjustRangeAfterDocChange,
  appendNewBlock,
  estimateCursorOffset,
  extractLines,
  replaceLines,
} from './blockEditor';

describe('blockEditor line range helpers', () => {
  it('extracts a 1-based inclusive line range preserving CRLF or LF', () => {
    const lfDoc = ['# Title', '', 'First line', 'Second line', '', 'Tail'].join(
      '\n',
    );
    expect(extractLines(lfDoc, { startLine: 3, endLine: 4 })).toBe(
      'First line\nSecond line',
    );

    const crlfDoc = ['# Title', '', 'Line A', 'Line B'].join('\r\n');
    expect(extractLines(crlfDoc, { startLine: 3, endLine: 4 })).toBe(
      'Line A\r\nLine B',
    );
  });

  it('replaces a middle block while keeping surrounding lines and EOL intact', () => {
    const doc = ['# Title', '', 'Old paragraph', '', 'Footer'].join('\r\n');
    const next = replaceLines(
      doc,
      { startLine: 3, endLine: 3 },
      'Updated line 1\nUpdated line 2',
    );
    expect(next).toBe(
      ['# Title', '', 'Updated line 1', 'Updated line 2', '', 'Footer'].join(
        '\r\n',
      ),
    );
  });

  it('removes the block and collapses duplicate separator blank lines when replacement is empty', () => {
    const doc = ['# Title', '', 'Delete me', '', 'Keep me'].join('\n');
    const next = replaceLines(doc, { startLine: 3, endLine: 3 }, '   ');
    expect(next).toBe(['# Title', '', 'Keep me'].join('\n'));
  });

  it('appends a new block separated by a blank line or initializes an empty doc', () => {
    expect(appendNewBlock('', '## New Section')).toBe('## New Section');
    expect(appendNewBlock('# Title\n\n', 'Paragraph\nnext')).toBe(
      '# Title\n\nParagraph\nnext',
    );
    expect(appendNewBlock('# Title\r\nBody', 'Next')).toBe(
      '# Title\r\nBody\r\n\r\nNext',
    );
  });

  it('adjusts downstream block ranges accurately when an upstream block changes line count', () => {
    const prevDoc = ['# Title', '', 'Old line', '', 'Tail line'].join('\n');
    const nextDoc = replaceLines(
      prevDoc,
      { startLine: 3, endLine: 3 },
      'Line A\nLine B\nLine C',
    );
    expect(
      adjustRangeAfterDocChange(
        { startLine: 5, endLine: 5 },
        { startLine: 3, endLine: 3 },
        prevDoc,
        nextDoc,
      ),
    ).toEqual({ startLine: 7, endLine: 7 });

    // Ranges above the edit stay unchanged
    expect(
      adjustRangeAfterDocChange(
        { startLine: 1, endLine: 1 },
        { startLine: 3, endLine: 3 },
        prevDoc,
        nextDoc,
      ),
    ).toEqual({ startLine: 1, endLine: 1 });
  });

  it('estimates cursor offset from clicked DOM text inside raw markdown', () => {
    const raw = '> [!NOTE]\n> 좌측 사이드바에서 문서를 열 수 있습니다.';
    const offset = estimateCursorOffset(raw, '사이드바에서 문서를', 5);
    expect(offset).toBe(raw.indexOf('사이드바에서 문서를') + 5);
    expect(estimateCursorOffset(raw, 'nonexistent fragment', 2)).toBe(
      raw.length,
    );
  });
});

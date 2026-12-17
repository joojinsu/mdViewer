export interface SourceLineRange {
  startLine: number;
  endLine: number;
}

function detectEol(text: string): '\r\n' | '\n' {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

function splitLines(text: string): string[] {
  if (text.length === 0) return [''];
  return text.split(/\r?\n/);
}

/**
 * Extracts raw Markdown text for a 1-based inclusive line range.
 */
export function extractLines(docText: string, range: SourceLineRange): string {
  const eol = detectEol(docText);
  const lines = splitLines(docText);
  const startIdx = Math.max(0, range.startLine - 1);
  const endIdx = Math.min(lines.length - 1, range.endLine - 1);
  if (startIdx > endIdx || startIdx >= lines.length) {
    return '';
  }
  return lines.slice(startIdx, endIdx + 1).join(eol);
}

/**
 * Replaces a 1-based inclusive line range with `replacement` while preserving document EOL.
 * If `replacement` is empty (or whitespace-only), removes the block and trims a redundant blank separator line.
 */
export function replaceLines(
  docText: string,
  range: SourceLineRange,
  replacement: string,
): string {
  const eol = detectEol(docText);
  const lines = splitLines(docText);
  const startIdx = Math.max(0, range.startLine - 1);
  const endIdx = Math.min(lines.length - 1, range.endLine - 1);

  if (startIdx > lines.length) {
    return docText;
  }

  const normalizedReplacement = replacement.replace(/\r?\n/g, eol);

  if (normalizedReplacement.trim().length === 0) {
    const before = lines.slice(0, startIdx);
    const after = lines.slice(endIdx + 1);
    if (
      before.length > 0 &&
      before[before.length - 1] === '' &&
      after.length > 0 &&
      after[0] === ''
    ) {
      after.shift();
    } else if (before.length === 0 && after.length > 0 && after[0] === '') {
      after.shift();
    } else if (
      after.length === 0 &&
      before.length > 0 &&
      before[before.length - 1] === ''
    ) {
      before.pop();
    }
    return [...before, ...after].join(eol);
  }

  const replacementLines = normalizedReplacement.split(eol);
  const nextLines = [
    ...lines.slice(0, startIdx),
    ...replacementLines,
    ...lines.slice(endIdx + 1),
  ];
  return nextLines.join(eol);
}

/**
 * Appends a new Markdown block at the end of `docText`, separated by a blank line when needed.
 */
export function appendNewBlock(docText: string, blockText: string): string {
  const eol = detectEol(docText);
  const normalizedBlock = blockText.replace(/\r?\n/g, eol);
  if (normalizedBlock.trim().length === 0) {
    return docText;
  }
  if (docText.trim().length === 0) {
    return normalizedBlock;
  }
  const trimmedEnd = docText.replace(/(?:\r?\n)+$/, '');
  return `${trimmedEnd}${eol}${eol}${normalizedBlock}`;
}

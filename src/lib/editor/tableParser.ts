export type ColumnAlign = 'left' | 'center' | 'right';

export interface MarkdownTableData {
  headers: string[];
  alignments: ColumnAlign[];
  rows: string[][];
}

export interface DetectedTable {
  startLine: number;
  endLine: number;
  from: number;
  to: number;
  data: MarkdownTableData;
}

const SEPARATOR_CELL_RE = /^:?-{1,}:?$/;

function splitPipeRow(line: string): string[] | null {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return null;

  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '\\' && i + 1 < trimmed.length && trimmed[i + 1] === '|') {
      current += '|';
      i += 1;
    } else if (ch === '|') {
      cells.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current);

  if (trimmed.startsWith('|')) cells.shift();
  if (trimmed.endsWith('|')) cells.pop();

  if (cells.length === 0) return null;
  return cells.map((c) => c.trim());
}

function parseAlignment(cell: string): ColumnAlign | null {
  const trimmed = cell.trim();
  if (!SEPARATOR_CELL_RE.test(trimmed)) return null;
  const startsColon = trimmed.startsWith(':');
  const endsColon = trimmed.endsWith(':');
  if (startsColon && endsColon) return 'center';
  if (endsColon) return 'right';
  return 'left';
}

export function createEmptyTable(cols = 3, rows = 2): MarkdownTableData {
  const safeCols = Math.max(1, cols);
  const safeRows = Math.max(1, rows);
  return {
    headers: Array.from({ length: safeCols }, (_, i) => `Column ${i + 1}`),
    alignments: Array.from({ length: safeCols }, () => 'left'),
    rows: Array.from({ length: safeRows }, () =>
      Array.from({ length: safeCols }, () => ''),
    ),
  };
}

/**
 * Parses a GFM pipe table text into structured headers, alignments, and rows.
 */
export function parseMarkdownTable(text: string): MarkdownTableData | null {
  const lines = text
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) return null;

  const headers = splitPipeRow(lines[0]);
  const sepCells = splitPipeRow(lines[1]);
  if (!headers || !sepCells || sepCells.length !== headers.length) {
    return null;
  }

  const alignments: ColumnAlign[] = [];
  for (const sep of sepCells) {
    const align = parseAlignment(sep);
    if (!align) return null;
    alignments.push(align);
  }

  const rows: string[][] = [];
  for (let i = 2; i < lines.length; i++) {
    const parsed = splitPipeRow(lines[i]);
    if (!parsed) return null;
    const normalized = Array.from(
      { length: headers.length },
      (_, idx) => parsed[idx] ?? '',
    );
    rows.push(normalized);
  }

  if (rows.length === 0) {
    rows.push(Array.from({ length: headers.length }, () => ''));
  }

  return { headers, alignments, rows };
}

/**
 * Finds a valid GFM table surrounding the given 1-based `lineNumber`.
 */
export function findTableAtLine(
  docText: string,
  lineNumber: number,
): DetectedTable | null {
  const lines = docText.split('\n');
  if (lineNumber < 1 || lineNumber > lines.length) return null;

  const targetIdx = lineNumber - 1;
  if (!lines[targetIdx].includes('|')) return null;

  let startIdx = targetIdx;
  while (startIdx > 0 && lines[startIdx - 1].includes('|')) {
    startIdx -= 1;
  }

  let endIdx = targetIdx;
  while (endIdx < lines.length - 1 && lines[endIdx + 1].includes('|')) {
    endIdx += 1;
  }

  const candidate = lines.slice(startIdx, endIdx + 1).join('\n');
  const data = parseMarkdownTable(candidate);
  if (!data) return null;

  let from = 0;
  for (let i = 0; i < startIdx; i++) {
    from += lines[i].length + 1;
  }
  const to = from + candidate.length;

  return {
    startLine: startIdx + 1,
    endLine: endIdx + 1,
    from,
    to,
    data,
  };
}

function escapeCell(value: string): string {
  return value.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim();
}

function formatSeparatorCell(align: ColumnAlign, width: number): string {
  const safeWidth = Math.max(3, width);
  if (align === 'center') {
    return `:${'-'.repeat(Math.max(1, safeWidth - 2))}:`;
  }
  if (align === 'right') {
    return `${'-'.repeat(Math.max(2, safeWidth - 1))}:`;
  }
  return '-'.repeat(safeWidth);
}

/**
 * Serializes structured table data into a clean, column-padded GFM Markdown table.
 */
export function serializeMarkdownTable(table: MarkdownTableData): string {
  const colCount = Math.max(1, table.headers.length);
  const headers = Array.from({ length: colCount }, (_, i) =>
    escapeCell(table.headers[i] ?? ''),
  );
  const alignments: ColumnAlign[] = Array.from(
    { length: colCount },
    (_, i) => table.alignments[i] ?? 'left',
  );
  const rows = table.rows.map((row) =>
    Array.from({ length: colCount }, (_, i) => escapeCell(row[i] ?? '')),
  );

  const widths = Array.from({ length: colCount }, (_, colIdx) => {
    const cellWidths = [
      headers[colIdx].length,
      ...rows.map((r) => r[colIdx].length),
      3,
    ];
    return Math.max(...cellWidths);
  });

  const formatRow = (cells: string[]) =>
    `| ${cells.map((c, idx) => c.padEnd(widths[idx], ' ')).join(' | ')} |`;

  const headerLine = formatRow(headers);
  const sepLine = `| ${alignments
    .map((align, idx) => formatSeparatorCell(align, widths[idx]))
    .join(' | ')} |`;
  const rowLines = rows.map(formatRow);

  return [headerLine, sepLine, ...rowLines].join('\n');
}

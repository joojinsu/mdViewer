import { describe, expect, it } from 'vitest';
import {
  findTableAtLine,
  parseMarkdownTable,
  serializeMarkdownTable,
} from './tableParser';

describe('tableParser', () => {
  it('parses GFM pipe tables with alignments and escaped pipes', () => {
    const raw = [
      '| Name | Role | Score |',
      '| :--- | :---: | ---: |',
      '| Alice \\| Dev | Admin | 100 |',
      '| Bob | User | 85 |',
    ].join('\n');

    const parsed = parseMarkdownTable(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.headers).toEqual(['Name', 'Role', 'Score']);
    expect(parsed?.alignments).toEqual(['left', 'center', 'right']);
    expect(parsed?.rows).toEqual([
      ['Alice | Dev', 'Admin', '100'],
      ['Bob', 'User', '85'],
    ]);
  });

  it('finds exact table range surrounding a cursor line and serializes cleanly', () => {
    const doc = [
      '# Doc',
      '',
      '| A | B |',
      '| --- | ---: |',
      '| 1 | 2 |',
      '',
      'After paragraph',
    ].join('\n');

    expect(findTableAtLine(doc, 1)).toBeNull();
    const detected = findTableAtLine(doc, 4);
    expect(detected).not.toBeNull();
    expect(detected?.startLine).toBe(3);
    expect(detected?.endLine).toBe(5);
    expect(doc.slice(detected!.from, detected!.to)).toContain('| 1 | 2 |');

    const serialized = serializeMarkdownTable({
      headers: ['Col A', 'Col | B'],
      alignments: ['center', 'right'],
      rows: [['hi', '99']],
    });
    expect(serialized).toContain('Col \\| B');
    expect(serialized).toContain(':---:');
    expect(serialized).toContain('-------:');
  });
});

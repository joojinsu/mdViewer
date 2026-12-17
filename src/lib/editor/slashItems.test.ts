import { describe, expect, it } from 'vitest';
import { filterSlashItems, SLASH_ITEMS } from './slashItems';

describe('slashItems', () => {
  it('returns all items when query is empty', () => {
    expect(filterSlashItems('')).toHaveLength(SLASH_ITEMS.length);
  });

  it('filters by both Korean and English keywords', () => {
    const tableHits = filterSlashItems('표');
    expect(tableHits.some((item) => item.id === 'table')).toBe(true);

    const mermaidHits = filterSlashItems('sequence');
    expect(mermaidHits.some((item) => item.id === 'mermaid-seq')).toBe(true);

    const mathHits = filterSlashItems('수식');
    expect(mathHits.some((item) => item.id === 'math')).toBe(true);
  });
});

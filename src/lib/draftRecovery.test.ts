import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearDraftSnapshots,
  DRAFT_STORAGE_KEY,
  loadDraftSnapshots,
  saveDraftSnapshots,
} from './draftRecovery';
import type { DocumentTab } from '../stores/useTabsStore';

function makeTab(overrides: Partial<DocumentTab>): DocumentTab {
  return {
    id: 'tab-1',
    title: 'Note.md',
    filePath: null,
    content: '# Hello',
    savedContent: '',
    eol: 'LF',
    isDirty: true,
    cursorLine: 1,
    cursorCol: 1,
    ...overrides,
  };
}

describe('draftRecovery', () => {
  beforeEach(() => {
    clearDraftSnapshots();
  });

  it('persists only dirty tabs and restores them cleanly', () => {
    saveDraftSnapshots([
      makeTab({ id: 'clean', title: 'Clean.md', isDirty: false }),
      makeTab({
        id: 'dirty',
        title: 'Dirty.md',
        content: 'Unsaved body',
        eol: 'CRLF',
        isDirty: true,
      }),
    ]);

    const bundle = loadDraftSnapshots();
    expect(bundle).not.toBeNull();
    expect(bundle?.drafts).toHaveLength(1);
    expect(bundle?.drafts[0]).toMatchObject({
      title: 'Dirty.md',
      content: 'Unsaved body',
      eol: 'CRLF',
    });

    clearDraftSnapshots();
    expect(loadDraftSnapshots()).toBeNull();
  });

  it('returns null safely when stored JSON is malformed', () => {
    localStorage.setItem(DRAFT_STORAGE_KEY, '{not-valid-json');
    expect(loadDraftSnapshots()).toBeNull();
  });
});

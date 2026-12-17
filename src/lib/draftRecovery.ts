import type { EolType } from './tauriApi';
import type { DocumentTab } from '../stores/useTabsStore';

export const DRAFT_STORAGE_KEY = 'mdviewer-drafts-v1';

export interface DraftSnapshot {
  title: string;
  filePath: string | null;
  content: string;
  eol: EolType;
}

export interface DraftBundle {
  savedAt: number;
  drafts: DraftSnapshot[];
}

export function saveDraftSnapshots(tabs: DocumentTab[]): void {
  if (typeof localStorage === 'undefined') return;

  const dirty = tabs.filter((tab) => tab.isDirty);
  if (dirty.length === 0) {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    return;
  }

  const bundle: DraftBundle = {
    savedAt: Date.now(),
    drafts: dirty.map((tab) => ({
      title: tab.title,
      filePath: tab.filePath,
      content: tab.content,
      eol: tab.eol,
    })),
  };

  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadDraftSnapshots(): DraftBundle | null {
  if (typeof localStorage === 'undefined') return null;

  const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<DraftBundle>;
    if (!Array.isArray(parsed.drafts) || parsed.drafts.length === 0) {
      return null;
    }

    const validDrafts = parsed.drafts.filter(
      (d): d is DraftSnapshot =>
        Boolean(d) &&
        typeof d.title === 'string' &&
        typeof d.content === 'string' &&
        (d.eol === 'LF' || d.eol === 'CRLF'),
    );

    if (validDrafts.length === 0) return null;

    return {
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      drafts: validDrafts,
    };
  } catch {
    return null;
  }
}

export function clearDraftSnapshots(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(DRAFT_STORAGE_KEY);
}

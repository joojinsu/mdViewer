import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Language } from '../i18n';

export type ThemeSetting = 'light' | 'dark' | 'sepia' | 'system';
export type ViewMode = 'view' | 'split' | 'source';
export type SidebarTab = 'files' | 'outline' | 'search';
export type ViewerFontFamily = 'sans' | 'serif' | 'mono';
export type ViewerMaxWidth = 'narrow' | 'medium' | 'wide' | 'full';

interface SettingsState {
  language: Language;
  theme: ThemeSetting;
  viewMode: ViewMode;
  isEditable: boolean;
  splitRatio: number;
  syncScroll: boolean;
  lineNumbers: boolean;
  wordWrap: boolean;
  sidebarOpen: boolean;
  sidebarTab: SidebarTab;
  focusMode: boolean;
  viewerFontFamily: ViewerFontFamily;
  viewerFontSize: number;
  viewerLineHeight: number;
  viewerMaxWidth: ViewerMaxWidth;
  showFrontmatter: boolean;
  editorFontSize: number;
  autoSave: boolean;
  autoSaveDelayMs: number;
  assetFolderName: string;
  showHiddenFiles: boolean;
  recentFiles: string[];
  recentFolders: string[];
  setLanguage: (language: Language) => void;
  setTheme: (theme: ThemeSetting) => void;
  setViewMode: (viewMode: ViewMode) => void;
  cycleViewMode: () => void;
  setEditable: (editable: boolean) => void;
  toggleEditable: () => void;
  setSplitRatio: (ratio: number) => void;
  setSyncScroll: (enabled: boolean) => void;
  setLineNumbers: (enabled: boolean) => void;
  setWordWrap: (enabled: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setSidebarTab: (tab: SidebarTab) => void;
  setFocusMode: (focus: boolean) => void;
  toggleFocusMode: () => void;
  setViewerFontFamily: (family: ViewerFontFamily) => void;
  setViewerFontSize: (size: number) => void;
  setViewerLineHeight: (lh: number) => void;
  setViewerMaxWidth: (width: ViewerMaxWidth) => void;
  setShowFrontmatter: (show: boolean) => void;
  setEditorFontSize: (size: number) => void;
  setAutoSave: (enabled: boolean) => void;
  setAutoSaveDelayMs: (ms: number) => void;
  setAssetFolderName: (folderName: string) => void;
  setShowHiddenFiles: (show: boolean) => void;
  addRecentFile: (path: string) => void;
  addRecentFolder: (path: string) => void;
}

const MODE_ORDER: ViewMode[] = ['view', 'split', 'source'];

function pushRecent(list: string[], entry: string, limit = 10): string[] {
  const filtered = list.filter((item) => item !== entry);
  return [entry, ...filtered].slice(0, limit);
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      language: 'ko',
      theme: 'system',
      viewMode: 'view',
      isEditable: false,
      splitRatio: 0.5,
      syncScroll: true,
      lineNumbers: true,
      wordWrap: true,
      sidebarOpen: true,
      sidebarTab: 'outline',
      focusMode: false,
      viewerFontFamily: 'sans',
      viewerFontSize: 16,
      viewerLineHeight: 1.75,
      viewerMaxWidth: 'medium',
      showFrontmatter: true,
      editorFontSize: 14.5,
      autoSave: false,
      autoSaveDelayMs: 1200,
      assetFolderName: 'assets',
      showHiddenFiles: false,
      recentFiles: [],
      recentFolders: [],

      setLanguage: (language) => set({ language }),
      setTheme: (theme) => set({ theme }),
      setViewMode: (viewMode) => set({ viewMode }),
      cycleViewMode: () => {
        const current = get().viewMode;
        const nextIndex = (MODE_ORDER.indexOf(current) + 1) % MODE_ORDER.length;
        set({ viewMode: MODE_ORDER[nextIndex] });
      },
      setEditable: (isEditable) => set({ isEditable }),
      toggleEditable: () => set({ isEditable: !get().isEditable }),
      setSplitRatio: (ratio) =>
        set({ splitRatio: Math.min(0.8, Math.max(0.2, ratio)) }),
      setSyncScroll: (syncScroll) => set({ syncScroll }),
      setLineNumbers: (lineNumbers) => set({ lineNumbers }),
      setWordWrap: (wordWrap) => set({ wordWrap }),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      toggleSidebar: () => set({ sidebarOpen: !get().sidebarOpen }),
      setSidebarTab: (sidebarTab) => set({ sidebarTab }),
      setFocusMode: (focusMode) => set({ focusMode }),
      toggleFocusMode: () => set({ focusMode: !get().focusMode }),
      setViewerFontFamily: (viewerFontFamily) => set({ viewerFontFamily }),
      setViewerFontSize: (viewerFontSize) =>
        set({ viewerFontSize: Math.min(24, Math.max(12, viewerFontSize)) }),
      setViewerLineHeight: (viewerLineHeight) =>
        set({ viewerLineHeight: Math.min(2.2, Math.max(1.3, viewerLineHeight)) }),
      setViewerMaxWidth: (viewerMaxWidth) => set({ viewerMaxWidth }),
      setShowFrontmatter: (showFrontmatter) => set({ showFrontmatter }),
      setEditorFontSize: (editorFontSize) =>
        set({ editorFontSize: Math.min(24, Math.max(11, editorFontSize)) }),
      setAutoSave: (autoSave) => set({ autoSave }),
      setAutoSaveDelayMs: (autoSaveDelayMs) =>
        set({ autoSaveDelayMs: Math.max(400, autoSaveDelayMs) }),
      setAssetFolderName: (assetFolderName) =>
        set({ assetFolderName: assetFolderName.trim() || 'assets' }),
      setShowHiddenFiles: (showHiddenFiles) => set({ showHiddenFiles }),
      addRecentFile: (path) =>
        set({ recentFiles: pushRecent(get().recentFiles, path) }),
      addRecentFolder: (path) =>
        set({ recentFolders: pushRecent(get().recentFolders, path) }),
    }),
    {
      name: 'mdviewer-settings-v1',
      version: 2,
      migrate: (persistedState, version) => {
        const state = (persistedState ?? {}) as Partial<SettingsState>;
        if (version < 2) {
          return {
            ...state,
            viewMode: 'view',
            isEditable: false,
          };
        }
        return state;
      },
    },
  ),
);

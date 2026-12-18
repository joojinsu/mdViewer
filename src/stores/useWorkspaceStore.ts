import { create } from 'zustand';
import {
  getBaseName,
  getParentDir,
  isPathInsideDir,
  isSamePath,
  joinPath,
} from '../lib/pathUtils';
import {
  createEntry,
  deleteEntry,
  isTauriRuntime,
  listWorkspaceTree,
  openFolderDialog,
  renameEntry,
  searchWorkspace,
  type FileNode,
  type SearchMatch,
} from '../lib/tauriApi';
import { useSettingsStore } from './useSettingsStore';

interface WorkspaceState {
  rootPath: string | null;
  rootName: string | null;
  tree: FileNode[];
  loading: boolean;
  expandedDirs: Record<string, boolean>;
  searchQuery: string;
  searchCaseSensitive: boolean;
  searchResults: SearchMatch[];
  searching: boolean;
  error: string | null;
  openFolder: () => Promise<boolean>;
  openFolderPath: (path: string) => Promise<void>;
  syncWorkspaceForFile: (filePath: string) => Promise<void>;
  refreshTree: () => Promise<void>;
  toggleDir: (path: string) => void;
  createFile: (parentDir: string, fileName: string) => Promise<string>;
  createFolder: (parentDir: string, folderName: string) => Promise<string>;
  renameNode: (oldPath: string, newName: string) => Promise<string>;
  deleteNode: (path: string) => Promise<void>;
  setSearchQuery: (query: string) => void;
  setSearchCaseSensitive: (caseSensitive: boolean) => void;
  runSearch: (queryOverride?: string, caseOverride?: boolean) => Promise<void>;
}

function hasFileInTree(nodes: FileNode[], targetPath: string): boolean {
  for (const node of nodes) {
    if (!node.isDir && isSamePath(node.path, targetPath)) {
      return true;
    }
    if (node.children && hasFileInTree(node.children, targetPath)) {
      return true;
    }
  }
  return false;
}

function collectAncestorDirPaths(
  nodes: FileNode[],
  targetFilePath: string,
  out: string[] = [],
): string[] {
  for (const node of nodes) {
    if (!node.isDir) continue;
    if (isPathInsideDir(targetFilePath, node.path)) {
      out.push(node.path);
      if (node.children) {
        collectAncestorDirPaths(node.children, targetFilePath, out);
      }
    }
  }
  return out;
}

let treeRequestSeq = 0;

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  rootPath: null,
  rootName: null,
  tree: [],
  loading: false,
  expandedDirs: {},
  searchQuery: '',
  searchCaseSensitive: false,
  searchResults: [],
  searching: false,
  error: null,

  openFolder: async () => {
    if (!isTauriRuntime()) {
      return false;
    }
    const folder = await openFolderDialog();
    if (!folder) return false;
    await get().openFolderPath(folder);
    return true;
  },

  openFolderPath: async (path: string) => {
    const reqId = ++treeRequestSeq;
    const isSameRoot = Boolean(get().rootPath && isSamePath(get().rootPath!, path));
    set((state) => ({
      rootPath: path,
      rootName: getBaseName(path),
      loading: true,
      error: null,
      searchResults: [],
      expandedDirs: isSameRoot ? state.expandedDirs : {},
    }));
    try {
      const showHidden = useSettingsStore.getState().showHiddenFiles;
      const tree = await listWorkspaceTree(path, showHidden);
      if (reqId !== treeRequestSeq) return;
      useSettingsStore.getState().addRecentFolder(path);
      set({ tree, loading: false });
    } catch (err) {
      if (reqId !== treeRequestSeq) return;
      set({ loading: false, error: String(err) });
    }
  },

  syncWorkspaceForFile: async (filePath: string) => {
    if (!isTauriRuntime() || !filePath) return;
    const parentDir = getParentDir(filePath);
    if (!parentDir) return;

    const { rootPath, tree } = get();
    if (rootPath && isPathInsideDir(filePath, rootPath)) {
      if (!hasFileInTree(tree, filePath)) {
        await get().refreshTree();
      }
      const latestTree = get().tree;
      const ancestorPaths = collectAncestorDirPaths(latestTree, filePath);
      if (ancestorPaths.length > 0) {
        set((state) => {
          const nextExpanded = { ...state.expandedDirs };
          for (const dirPath of ancestorPaths) {
            nextExpanded[dirPath] = true;
          }
          return { expandedDirs: nextExpanded };
        });
      }
      return;
    }

    await get().openFolderPath(parentDir);
  },

  refreshTree: async () => {
    const { rootPath } = get();
    if (!rootPath || !isTauriRuntime()) return;
    const reqId = ++treeRequestSeq;
    set({ loading: true, error: null });
    try {
      const showHidden = useSettingsStore.getState().showHiddenFiles;
      const tree = await listWorkspaceTree(rootPath, showHidden);
      if (reqId !== treeRequestSeq) return;
      set({ tree, loading: false });
    } catch (err) {
      if (reqId !== treeRequestSeq) return;
      set({ loading: false, error: String(err) });
    }
  },

  toggleDir: (path) => {
    set((state) => ({
      expandedDirs: {
        ...state.expandedDirs,
        [path]: !state.expandedDirs[path],
      },
    }));
  },

  createFile: async (parentDir, fileName) => {
    const trimmed = fileName.trim();
    const finalName = trimmed.includes('.') ? trimmed : `${trimmed}.md`;
    const fullPath = joinPath(parentDir, finalName);
    await createEntry(fullPath, false);
    set((state) => ({
      expandedDirs: { ...state.expandedDirs, [parentDir]: true },
    }));
    await get().refreshTree();
    return fullPath;
  },

  createFolder: async (parentDir, folderName) => {
    const fullPath = joinPath(parentDir, folderName.trim());
    await createEntry(fullPath, true);
    set((state) => ({
      expandedDirs: {
        ...state.expandedDirs,
        [parentDir]: true,
        [fullPath]: true,
      },
    }));
    await get().refreshTree();
    return fullPath;
  },

  renameNode: async (oldPath, newName) => {
    const parent = getParentDir(oldPath);
    const newPath = joinPath(parent, newName.trim());
    await renameEntry(oldPath, newPath);
    await get().refreshTree();
    return newPath;
  },

  deleteNode: async (path) => {
    await deleteEntry(path);
    await get().refreshTree();
  },

  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setSearchCaseSensitive: (searchCaseSensitive) => set({ searchCaseSensitive }),

  runSearch: async (queryOverride, caseOverride) => {
    const { rootPath, searchQuery, searchCaseSensitive } = get();
    const query = queryOverride ?? searchQuery;
    const caseSensitive = caseOverride ?? searchCaseSensitive;

    if (!rootPath || !query.trim() || !isTauriRuntime()) {
      set({ searchResults: [], searching: false });
      return;
    }

    set({ searching: true });
    try {
      const results = await searchWorkspace(rootPath, query, caseSensitive);
      set({ searchResults: results, searching: false });
    } catch (err) {
      set({ searching: false, error: String(err) });
    }
  },
}));

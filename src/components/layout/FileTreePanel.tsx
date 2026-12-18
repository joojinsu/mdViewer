import { useEffect, useRef } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import { getBaseName, isSamePath } from '../../lib/pathUtils';
import { isTauriRuntime, type FileNode } from '../../lib/tauriApi';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useWorkspaceStore } from '../../stores/useWorkspaceStore';

interface FileTreePanelProps {
  activeFilePath: string | null;
  onOpenFile: (path: string) => void;
  onRenamedPath: (oldPath: string, newPath: string, newName: string) => void;
  onDeletedPath: (path: string) => void;
}

export function FileTreePanel({
  activeFilePath,
  onOpenFile,
  onRenamedPath,
  onDeletedPath,
}: FileTreePanelProps) {
  const { t } = useI18n();
  const recentFolders = useSettingsStore((s) => s.recentFolders);
  const {
    rootPath,
    rootName,
    tree,
    loading,
    expandedDirs,
    openFolder,
    openFolderPath,
    refreshTree,
    toggleDir,
    createFile,
    createFolder,
    renameNode,
    deleteNode,
  } = useWorkspaceStore();

  const treeContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!activeFilePath) return;
    const activeEl = treeContainerRef.current?.querySelector<HTMLElement>(
      '[data-active-file="true"]',
    );
    activeEl?.scrollIntoView?.({ block: 'nearest' });
  }, [activeFilePath, expandedDirs, tree]);

  const handleOpenFolder = async () => {
    if (!isTauriRuntime()) {
      window.alert(t('sidebar.browserFolderUnsupported'));
      return;
    }
    await openFolder();
  };

  const handleCreateFile = async (parentDir: string) => {
    const name = window.prompt(t('sidebar.promptNewFile'), 'note.md');
    if (!name?.trim()) return;
    try {
      const created = await createFile(parentDir, name);
      onOpenFile(created);
    } catch (err) {
      window.alert(String(err));
    }
  };

  const handleCreateFolder = async (parentDir: string) => {
    const name = window.prompt(t('sidebar.promptNewFolder'), 'notes');
    if (!name?.trim()) return;
    try {
      await createFolder(parentDir, name);
    } catch (err) {
      window.alert(String(err));
    }
  };

  const handleRename = async (node: FileNode) => {
    const next = window.prompt(t('sidebar.promptRename'), node.name);
    if (!next?.trim() || next.trim() === node.name) return;
    try {
      const newPath = await renameNode(node.path, next);
      if (!node.isDir) {
        onRenamedPath(node.path, newPath, next.trim());
      }
    } catch (err) {
      window.alert(String(err));
    }
  };

  const handleDelete = async (node: FileNode) => {
    if (!window.confirm(t('sidebar.confirmDelete', { name: node.name }))) {
      return;
    }
    try {
      await deleteNode(node.path);
      if (!node.isDir) {
        onDeletedPath(node.path);
      }
    } catch (err) {
      window.alert(String(err));
    }
  };

  if (!rootPath) {
    return (
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-3">
        <div
          className="rounded-lg border border-dashed p-3 text-center"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <p
            className="mb-3 text-xs leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            {t('sidebar.openFolderDesc')}
          </p>
          <button
            type="button"
            onClick={() => void handleOpenFolder()}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>{t('sidebar.openFolderCta')}</span>
          </button>
        </div>

        {recentFolders.length > 0 && (
          <div>
            <div
              className="mb-1.5 px-1 text-[11px] font-semibold"
              style={{ color: 'var(--text-muted)' }}
            >
              {t('sidebar.recentFolders')}
            </div>
            <ul className="space-y-1">
              {recentFolders.map((folder) => (
                <li key={folder}>
                  <button
                    type="button"
                    onClick={() => void openFolderPath(folder)}
                    title={folder}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-[var(--bg-hover)]"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Folder className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{getBaseName(folder)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  const renderNode = (node: FileNode, depth: number) => {
    const isExpanded = Boolean(expandedDirs[node.path]);
    const isActive =
      !node.isDir && Boolean(activeFilePath && isSamePath(activeFilePath, node.path));

    return (
      <div key={node.path}>
        <div
          data-active-file={isActive ? 'true' : undefined}
          onClick={() =>
            node.isDir ? toggleDir(node.path) : onOpenFile(node.path)
          }
          className="group flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-xs transition-colors hover:bg-[var(--bg-hover)]"
          style={{
            paddingLeft: `${6 + depth * 14}px`,
            backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
            color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
            fontWeight: isActive ? 600 : 400,
          }}
          title={node.path}
        >
          {node.isDir ? (
            <>
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
              )}
              <Folder className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            </>
          ) : (
            <>
              <span className="w-3.5 shrink-0" />
              <FileText className="h-3.5 w-3.5 shrink-0 opacity-80" />
            </>
          )}

          <span className="min-w-0 flex-1 truncate">{node.name}</span>

          <div
            className="hidden shrink-0 items-center gap-0.5 group-hover:flex"
            onClick={(e) => e.stopPropagation()}
          >
            {node.isDir && (
              <button
                type="button"
                onClick={() => void handleCreateFile(node.path)}
                title={t('sidebar.newFile')}
                className="rounded p-0.5 hover:bg-[var(--bg-app)]"
              >
                <FilePlus2 className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleRename(node)}
              title={t('sidebar.rename')}
              className="rounded p-0.5 hover:bg-[var(--bg-app)]"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => void handleDelete(node)}
              title={t('sidebar.delete')}
              className="rounded p-0.5 text-rose-500 hover:bg-[var(--bg-app)]"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>

        {node.isDir &&
          isExpanded &&
          node.children?.map((child) => renderNode(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Workspace Header */}
      <div
        className="flex h-8 shrink-0 items-center justify-between border-b px-2.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span
          className="truncate text-xs font-semibold"
          style={{ color: 'var(--text-primary)' }}
          title={rootPath}
        >
          {rootName}
        </span>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => void handleCreateFile(rootPath)}
            title={t('sidebar.newFile')}
            className="rounded p-1 hover:bg-[var(--bg-hover)]"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void handleCreateFolder(rootPath)}
            title={t('sidebar.newFolder')}
            className="rounded p-1 hover:bg-[var(--bg-hover)]"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void refreshTree()}
            title={t('sidebar.refresh')}
            className="rounded p-1 hover:bg-[var(--bg-hover)]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            />
          </button>
          <button
            type="button"
            onClick={() => void handleOpenFolder()}
            title={t('topbar.openFolder')}
            className="rounded p-1 hover:bg-[var(--bg-hover)]"
          >
            <FolderOpen className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Tree list */}
      <div ref={treeContainerRef} className="flex-1 overflow-y-auto p-1.5">
        {tree.length === 0 ? (
          <div
            className="px-2 py-4 text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            {t('sidebar.emptyFolder')}
          </div>
        ) : (
          tree.map((node) => renderNode(node, 0))
        )}
      </div>
    </div>
  );
}

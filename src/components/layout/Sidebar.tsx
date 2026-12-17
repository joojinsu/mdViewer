import { FolderTree, ListTree, Search } from 'lucide-react';
import { useI18n } from '../../i18n';
import type { TocItem } from '../../lib/markdown/pipeline';
import {
  useSettingsStore,
  type SidebarTab,
} from '../../stores/useSettingsStore';
import { FileTreePanel } from './FileTreePanel';
import { OutlinePanel } from './OutlinePanel';
import { WorkspaceSearchPanel } from './WorkspaceSearchPanel';

interface SidebarProps {
  activeFilePath: string | null;
  tocItems: TocItem[];
  activeHeadingId: string | null;
  onSelectTocItem: (item: TocItem) => void;
  onOpenFile: (path: string) => void;
  onRenamedPath: (oldPath: string, newPath: string, newName: string) => void;
  onDeletedPath: (path: string) => void;
  onSelectSearchMatch: (filePath: string, line: number) => void;
}

export function Sidebar({
  activeFilePath,
  tocItems,
  activeHeadingId,
  onSelectTocItem,
  onOpenFile,
  onRenamedPath,
  onDeletedPath,
  onSelectSearchMatch,
}: SidebarProps) {
  const { t } = useI18n();
  const { sidebarTab, setSidebarTab } = useSettingsStore();

  const tabs: { id: SidebarTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'files',
      label: t('sidebar.tabFiles'),
      icon: <FolderTree className="h-3.5 w-3.5" />,
    },
    {
      id: 'outline',
      label: t('sidebar.tabOutline'),
      icon: <ListTree className="h-3.5 w-3.5" />,
    },
    {
      id: 'search',
      label: t('sidebar.tabSearch'),
      icon: <Search className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <aside
      className="no-print flex h-full w-64 shrink-0 flex-col border-r select-none"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Tab switcher */}
      <div
        className="grid h-9 shrink-0 grid-cols-3 border-b"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {tabs.map((tab) => {
          const active = sidebarTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSidebarTab(tab.id)}
              className="flex items-center justify-center gap-1.5 border-b-2 text-xs font-medium transition-colors hover:bg-[var(--bg-hover)]"
              style={{
                borderBottomColor: active ? 'var(--accent)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {sidebarTab === 'files' && (
        <FileTreePanel
          activeFilePath={activeFilePath}
          onOpenFile={onOpenFile}
          onRenamedPath={onRenamedPath}
          onDeletedPath={onDeletedPath}
        />
      )}

      {sidebarTab === 'outline' && (
        <OutlinePanel
          items={tocItems}
          activeId={activeHeadingId}
          onSelect={onSelectTocItem}
        />
      )}

      {sidebarTab === 'search' && (
        <WorkspaceSearchPanel onSelectMatch={onSelectSearchMatch} />
      )}
    </aside>
  );
}

import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Columns2,
  Download,
  Eye,
  FileCode2,
  FilePlus2,
  FolderInput,
  FolderOpen,
  Hash,
  Link2,
  Link2Off,
  Lock,
  Maximize2,
  Monitor,
  Moon,
  PanelLeft,
  Pencil,
  Presentation,
  Save,
  Search,
  Settings,
  Sun,
  WrapText,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  useSettingsStore,
  type ThemeSetting,
  type ViewMode,
} from '../../stores/useSettingsStore';
import type { DocumentTab } from '../../stores/useTabsStore';

interface TopBarProps {
  tabs: DocumentTab[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: () => void;
  onOpenFile: () => void;
  onOpenFolder: () => void;
  onSave: () => void;
  onOpenViewSearch?: () => void;
  onStartSlides: () => void;
  onExportHtml: () => void;
  onExportPdf: () => void;
  onOpenSettings: () => void;
}

const THEME_CYCLE: ThemeSetting[] = ['light', 'dark', 'sepia', 'system'];

export function TopBar({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onOpenFile,
  onOpenFolder,
  onSave,
  onOpenViewSearch,
  onStartSlides,
  onExportHtml,
  onExportPdf,
  onOpenSettings,
}: TopBarProps) {
  const { t } = useI18n();
  const {
    theme,
    setTheme,
    viewMode,
    setViewMode,
    isEditable,
    toggleEditable,
    syncScroll,
    setSyncScroll,
    lineNumbers,
    setLineNumbers,
    wordWrap,
    setWordWrap,
    sidebarOpen,
    toggleSidebar,
    toggleFocusMode,
  } = useSettingsStore();

  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (!exportWrapRef.current?.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [exportMenuOpen]);

  const activeTab = tabs.find((tab) => tab.id === activeTabId);

  const cycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(theme);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    setTheme(next);
  };

  const renderThemeIcon = () => {
    switch (theme) {
      case 'light':
        return <Sun className="h-4 w-4" />;
      case 'dark':
        return <Moon className="h-4 w-4" />;
      case 'sepia':
        return <BookOpen className="h-4 w-4" />;
      case 'system':
        return <Monitor className="h-4 w-4" />;
    }
  };

  const themeLabelMap: Record<ThemeSetting, string> = {
    light: t('topbar.themeLight'),
    dark: t('topbar.themeDark'),
    sepia: t('topbar.themeSepia'),
    system: t('topbar.themeSystem'),
  };

  const modes: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
    { id: 'view', label: t('topbar.modeView'), icon: <Eye className="h-3.5 w-3.5" /> },
    {
      id: 'split',
      label: t('topbar.modeSplit'),
      icon: <Columns2 className="h-3.5 w-3.5" />,
    },
    {
      id: 'source',
      label: t('topbar.modeSource'),
      icon: <FileCode2 className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <header
      className="no-print flex h-11 shrink-0 items-center justify-between gap-2 border-b px-2.5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Left: Sidebar & File actions */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={toggleSidebar}
          title={`${t('topbar.toggleSidebar')} (Ctrl/Cmd+\\)`}
          className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)]"
          style={{
            color: sidebarOpen ? 'var(--accent)' : 'var(--text-secondary)',
            backgroundColor: sidebarOpen ? 'var(--accent-soft)' : 'transparent',
          }}
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onNewTab}
          title={`${t('topbar.newFile')} (Ctrl/Cmd+N)`}
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--text-primary)' }}
        >
          <FilePlus2 className="h-4 w-4" />
          <span className="hidden sm:inline">{t('topbar.newFile')}</span>
        </button>

        <button
          type="button"
          onClick={onOpenFile}
          title={`${t('topbar.openFile')} (Ctrl/Cmd+O)`}
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--text-primary)' }}
        >
          <FolderOpen className="h-4 w-4" />
          <span className="hidden sm:inline">{t('topbar.openFile')}</span>
        </button>

        <button
          type="button"
          onClick={onOpenFolder}
          title={`${t('topbar.openFolder')} (Ctrl/Cmd+Shift+O)`}
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--text-primary)' }}
        >
          <FolderInput className="h-4 w-4" />
          <span className="hidden md:inline">{t('topbar.openFolder')}</span>
        </button>

        <button
          type="button"
          onClick={onSave}
          title={`${t('topbar.save')} (Ctrl/Cmd+S)`}
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors hover:bg-[var(--bg-hover)]"
          style={{
            color: activeTab?.isDirty ? 'var(--accent)' : 'var(--text-primary)',
          }}
        >
          <Save className="h-4 w-4" />
          <span className="hidden sm:inline">{t('topbar.save')}</span>
        </button>
      </div>

      {/* Center: Tabs strip */}
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className="group flex max-w-[190px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors"
              style={{
                backgroundColor: isActive
                  ? 'var(--bg-active-tab)'
                  : 'transparent',
                borderColor: isActive
                  ? 'var(--border-subtle)'
                  : 'transparent',
                color: isActive
                  ? 'var(--text-primary)'
                  : 'var(--text-secondary)',
              }}
              title={tab.filePath ?? tab.title}
            >
              <span className="truncate font-medium">{tab.title}</span>
              {tab.isDirty && (
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                  aria-label="Unsaved changes"
                />
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
                title={t('topbar.closeTab')}
                className="ml-0.5 rounded p-0.5 opacity-60 transition-opacity hover:bg-[var(--bg-hover)] hover:opacity-100"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Right: Mode switcher, slides, focus, export, theme & settings */}
      <div className="flex shrink-0 items-center gap-1">
        {viewMode === 'view' && onOpenViewSearch && (
          <button
            type="button"
            onClick={onOpenViewSearch}
            title={`${t('topbar.findInView')} (Ctrl/Cmd+F)`}
            className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Search className="h-4 w-4" />
          </button>
        )}

        {viewMode !== 'view' && (
          <div className="hidden items-center gap-0.5 lg:flex">
            <button
              type="button"
              onClick={() => setLineNumbers(!lineNumbers)}
              title={t('topbar.lineNumbers')}
              className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)]"
              style={{
                color: lineNumbers ? 'var(--accent)' : 'var(--text-muted)',
                backgroundColor: lineNumbers ? 'var(--accent-soft)' : 'transparent',
              }}
            >
              <Hash className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setWordWrap(!wordWrap)}
              title={t('topbar.wordWrap')}
              className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)]"
              style={{
                color: wordWrap ? 'var(--accent)' : 'var(--text-muted)',
                backgroundColor: wordWrap ? 'var(--accent-soft)' : 'transparent',
              }}
            >
              <WrapText className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {viewMode === 'split' && (
          <button
            type="button"
            onClick={() => setSyncScroll(!syncScroll)}
            title={
              syncScroll ? t('topbar.syncScrollOn') : t('topbar.syncScrollOff')
            }
            className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)]"
            style={{
              color: syncScroll ? 'var(--accent)' : 'var(--text-muted)',
              backgroundColor: syncScroll ? 'var(--accent-soft)' : 'transparent',
            }}
          >
            {syncScroll ? (
              <Link2 className="h-4 w-4" />
            ) : (
              <Link2Off className="h-4 w-4" />
            )}
          </button>
        )}

        {/* Read-Only / Edit Mode lock toggle */}
        <button
          type="button"
          onClick={toggleEditable}
          title={t('topbar.toggleEditable')}
          data-testid="toggle-editable-btn"
          className="flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors"
          style={{
            backgroundColor: isEditable ? 'var(--accent-soft)' : 'var(--bg-app)',
            borderColor: isEditable ? 'var(--accent)' : 'var(--border-subtle)',
            color: isEditable ? 'var(--accent)' : 'var(--text-secondary)',
          }}
        >
          {isEditable ? (
            <Pencil className="h-3.5 w-3.5" />
          ) : (
            <Lock className="h-3.5 w-3.5" />
          )}
          <span className="hidden lg:inline">
            {isEditable ? t('topbar.editMode') : t('topbar.readOnly')}
          </span>
        </button>

        {/* 3-mode segmented control */}
        <div
          className="flex items-center rounded-lg border p-0.5"
          style={{
            backgroundColor: 'var(--bg-app)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {modes.map((m) => {
            const active = viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {m.icon}
                <span className="hidden xl:inline">{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Slide Presentation */}
        <button
          type="button"
          onClick={onStartSlides}
          title={`${t('topbar.slides')} (F5)`}
          className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Presentation className="h-4 w-4" />
        </button>

        {/* Focus Mode */}
        <button
          type="button"
          onClick={toggleFocusMode}
          title={`${t('topbar.focusMode')} (F11 / Ctrl+Shift+F)`}
          className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Maximize2 className="h-4 w-4" />
        </button>

        {/* Export Dropdown */}
        <div ref={exportWrapRef} className="relative">
          <button
            type="button"
            onClick={() => setExportMenuOpen((prev) => !prev)}
            title={t('topbar.export')}
            className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)]"
            style={{
              color: exportMenuOpen ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            <Download className="h-4 w-4" />
          </button>

          {exportMenuOpen && (
            <div
              className="absolute top-9 right-0 z-40 w-48 rounded-lg border p-1 shadow-lg"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  onExportHtml();
                }}
                className="w-full rounded-md px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-[var(--bg-hover)]"
                style={{ color: 'var(--text-primary)' }}
              >
                {t('topbar.exportHtml')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  onExportPdf();
                }}
                className="w-full rounded-md px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-[var(--bg-hover)]"
                style={{ color: 'var(--text-primary)' }}
              >
                {t('topbar.exportPdf')}
              </button>
            </div>
          )}
        </div>

        {/* Theme cycle */}
        <button
          type="button"
          onClick={cycleTheme}
          title={`${t('topbar.theme')}: ${themeLabelMap[theme]}`}
          className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--text-secondary)' }}
        >
          {renderThemeIcon()}
        </button>

        {/* Settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          title={`${t('topbar.settings')} (Ctrl/Cmd+,)`}
          className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { Minimize2 } from 'lucide-react';
import {
  CodeMirrorEditor,
  type CodeMirrorEditorHandle,
} from './components/editor/CodeMirrorEditor';
import { Sidebar } from './components/layout/Sidebar';
import { SplitPane } from './components/layout/SplitPane';
import { StatusBar } from './components/layout/StatusBar';
import { TopBar } from './components/layout/TopBar';
import { ConflictBanner } from './components/modals/ConflictBanner';
import { DraftRecoveryBanner } from './components/modals/DraftRecoveryBanner';
import { SettingsModal } from './components/modals/SettingsModal';
import {
  MarkdownPreview,
  type MarkdownPreviewHandle,
} from './components/viewer/MarkdownPreview';
import type { ResolvedTheme } from './components/viewer/MermaidBlock';
import { SlidePresenter } from './components/viewer/SlidePresenter';
import { useI18n } from './i18n';
import {
  clearDraftSnapshots,
  loadDraftSnapshots,
  saveDraftSnapshots,
  type DraftSnapshot,
} from './lib/draftRecovery';
import { exportPreviewToHtml } from './lib/exporter';
import { toggleTaskCheckboxAtLine } from './lib/markdown/checkboxToggle';
import type { TocItem } from './lib/markdown/pipeline';
import {
  getLaunchArgs,
  isTauriRuntime,
  onExternalFileChanged,
  onSingleInstanceArgs,
  unwatchFile,
  watchFile,
} from './lib/tauriApi';
import { useSettingsStore } from './stores/useSettingsStore';
import { useTabsStore } from './stores/useTabsStore';
import { useWorkspaceStore } from './stores/useWorkspaceStore';

export function App() {
  const { t } = useI18n();
  const {
    theme,
    viewMode,
    setViewMode,
    cycleViewMode,
    isEditable,
    setEditable,
    toggleEditable,
    splitRatio,
    setSplitRatio,
    syncScroll,
    lineNumbers,
    wordWrap,
    sidebarOpen,
    setSidebarOpen,
    toggleSidebar,
    setSidebarTab,
    focusMode,
    setFocusMode,
    toggleFocusMode,
    editorFontSize,
    autoSave,
    autoSaveDelayMs,
    assetFolderName,
  } = useSettingsStore();

  const {
    tabs,
    activeTabId,
    newTab,
    openFromDialog,
    openFromPath,
    updateContent,
    saveTab,
    saveTabAs,
    closeTab,
    reopenLastClosedTab,
    updateTabPath,
    closeTabByPath,
    markExternalChanged,
    dismissExternalChange,
    reloadTabFromDisk,
    restoreDrafts,
    openDroppedBrowserFile,
    setActiveTab,
    setCursor,
    toggleEol,
  } = useTabsStore();

  const { openFolder, openFolderPath, syncWorkspaceForFile } = useWorkspaceStore();

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];

  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('light');
  const [toc, setToc] = useState<TocItem[]>([]);
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);
  const [viewerSearchOpen, setViewerSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [slidesOpen, setSlidesOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [pendingDrafts, setPendingDrafts] = useState<DraftSnapshot[] | null>(
    null,
  );
  const draftCheckDoneRef = useRef(false);

  const editorRef = useRef<CodeMirrorEditorHandle | null>(null);
  const previewRef = useRef<MarkdownPreviewHandle | null>(null);
  const activeScrollerRef = useRef<'editor' | 'preview' | null>(null);
  const lockTimerRef = useRef<number | null>(null);
  const watchedPathsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const lockScroller = useCallback((who: 'editor' | 'preview') => {
    activeScrollerRef.current = who;
    if (lockTimerRef.current !== null) {
      window.clearTimeout(lockTimerRef.current);
    }
    lockTimerRef.current = window.setTimeout(() => {
      activeScrollerRef.current = null;
      lockTimerRef.current = null;
    }, 100);
  }, []);

  const handleEditorScrollLine = useCallback(
    (line: number) => {
      if (!syncScroll || viewMode !== 'split') return;
      if (activeScrollerRef.current === 'preview') return;
      lockScroller('editor');
      previewRef.current?.scrollToLine(line);
    },
    [lockScroller, syncScroll, viewMode],
  );

  const handlePreviewScrollLine = useCallback(
    (line: number) => {
      if (!syncScroll || viewMode !== 'split') return;
      if (activeScrollerRef.current === 'editor') return;
      lockScroller('preview');
      editorRef.current?.scrollToLine(line);
    },
    [lockScroller, syncScroll, viewMode],
  );

  const handleToggleCheckbox = useCallback(
    (line: number) => {
      const nextContent = toggleTaskCheckboxAtLine(activeTab.content, line);
      if (nextContent !== activeTab.content) {
        updateContent(activeTab.id, nextContent);
      }
    },
    [activeTab.content, activeTab.id, updateContent],
  );

  const handleUpdateActiveContent = useCallback(
    (next: string) => {
      updateContent(activeTab.id, next);
    },
    [activeTab.id, updateContent],
  );

  const handleCloseViewerSearch = useCallback(() => {
    setViewerSearchOpen(false);
  }, []);

  const handleSelectTocItem = useCallback(
    (item: TocItem) => {
      setActiveHeadingId(item.id);
      if (viewMode !== 'source') {
        previewRef.current?.scrollToHeading(item.id);
      }
      if (viewMode !== 'view') {
        editorRef.current?.scrollToLine(item.line);
      }
    },
    [viewMode],
  );

  const handleOpenSearchMatch = useCallback(
    async (filePath: string, line: number) => {
      try {
        await openFromPath(filePath);
        if (line > 0) {
          window.setTimeout(() => {
            if (viewMode !== 'source') {
              previewRef.current?.scrollToLine(line);
            }
            if (viewMode !== 'view') {
              editorRef.current?.scrollToLine(line);
            }
          }, 80);
        }
      } catch (err) {
        window.alert(t('dialog.openError', { message: String(err) }));
      }
    },
    [openFromPath, t, viewMode],
  );

  const handleEnsureSavedPath = useCallback(async () => {
    const saved = await saveTabAs(activeTab.id);
    if (!saved) return null;
    const latest = useTabsStore
      .getState()
      .tabs.find((tab) => tab.id === activeTab.id);
    return latest?.filePath ?? null;
  }, [activeTab.id, saveTabAs]);

  // Close view-mode DOM search bar when leaving view mode
  useEffect(() => {
    if (viewMode !== 'view') {
      setViewerSearchOpen(false);
    }
  }, [viewMode]);

  // Resolve and apply Light / Dark / Sepia / System theme
  useEffect(() => {
    const applyResolved = () => {
      const nextResolved: ResolvedTheme =
        theme === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : theme;
      document.documentElement.dataset.theme = nextResolved;
      setResolvedTheme(nextResolved);
    };

    applyResolved();

    if (theme === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      media.addEventListener('change', applyResolved);
      return () => media.removeEventListener('change', applyResolved);
    }
  }, [theme]);

  const handleOpenExternalPaths = useCallback(
    async (paths: string[]) => {
      for (const argPath of paths) {
        try {
          const openedPath = await openFromPath(argPath);
          if (openedPath) {
            await syncWorkspaceForFile(openedPath);
            setSidebarOpen(true);
            setSidebarTab('files');
          }
        } catch {
          try {
            await openFolderPath(argPath);
            setSidebarOpen(true);
            setSidebarTab('files');
          } catch {
            // Ignore unsupported items
          }
        }
      }
    },
    [
      openFolderPath,
      openFromPath,
      setSidebarOpen,
      setSidebarTab,
      syncWorkspaceForFile,
    ],
  );

  // Open initial file or folder passed via CLI arguments when launched from Tauri
  useEffect(() => {
    void (async () => {
      try {
        const args = await getLaunchArgs();
        if (args.length > 0) {
          await handleOpenExternalPaths(args);
        }
      } catch {
        // Ignore launch arg errors on non-Tauri
      }
    })();
  }, [handleOpenExternalPaths]);

  // Listen for files opened via a second instance (double-click while already running)
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | null = null;
    void (async () => {
      unlisten = await onSingleInstanceArgs((paths) => {
        void handleOpenExternalPaths(paths);
      });
    })();

    return () => {
      unlisten?.();
    };
  }, [handleOpenExternalPaths]);

  // Keep file tree synchronized when switching between open tabs
  useEffect(() => {
    if (!isTauriRuntime() || !activeTab.filePath) return;
    void syncWorkspaceForFile(activeTab.filePath);
  }, [activeTab.filePath, syncWorkspaceForFile]);

  // Sync file watcher subscriptions for open tabs
  useEffect(() => {
    if (!isTauriRuntime()) return;
    const nextPaths = new Set(
      tabs.map((tab) => tab.filePath).filter((p): p is string => Boolean(p)),
    );

    nextPaths.forEach((p) => {
      if (!watchedPathsRef.current.has(p)) {
        void watchFile(p);
      }
    });

    watchedPathsRef.current.forEach((p) => {
      if (!nextPaths.has(p)) {
        void unwatchFile(p);
      }
    });

    watchedPathsRef.current = nextPaths;
  }, [tabs]);

  // Listen for external disk modifications
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    void (async () => {
      unlisten = await onExternalFileChanged((changedPath) => {
        const currentTabs = useTabsStore.getState().tabs;
        const matched = currentTabs.find(
          (tab) => tab.filePath === changedPath,
        );
        if (!matched) return;

        if (!matched.isDirty) {
          void reloadTabFromDisk(matched.id).then(() => {
            showToast(t('conflict.autoReloaded', { title: matched.title }));
          });
        } else {
          markExternalChanged(changedPath);
        }
      });
    })();

    return () => {
      unlisten?.();
    };
  }, [markExternalChanged, reloadTabFromDisk, showToast, t]);

  // Check for unrecovered drafts on mount
  useEffect(() => {
    const bundle = loadDraftSnapshots();
    if (bundle && bundle.drafts.length > 0) {
      setPendingDrafts(bundle.drafts);
    }
    draftCheckDoneRef.current = true;
  }, []);

  // Debounced draft snapshot persistence (after startup recovery prompt is resolved)
  useEffect(() => {
    if (!draftCheckDoneRef.current || pendingDrafts !== null) return;
    const timer = window.setTimeout(() => {
      saveDraftSnapshots(tabs);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [pendingDrafts, tabs]);

  // Warn before closing window when unsaved changes exist
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const hasDirty = useTabsStore.getState().tabs.some((tab) => tab.isDirty);
      if (hasDirty) {
        saveDraftSnapshots(useTabsStore.getState().tabs);
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // Native Tauri window drag-and-drop for .md files and folders
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | null = null;
    void (async () => {
      try {
        unlisten = await getCurrentWebview().onDragDropEvent((event) => {
          if (event.payload.type !== 'drop') return;
          void handleOpenExternalPaths(event.payload.paths);
        });
      } catch {
        // Ignore if webview drag-drop is unavailable
      }
    })();

    return () => {
      unlisten?.();
    };
  }, [handleOpenExternalPaths]);

  // Keep file tree synchronized when switching between open tabs
  useEffect(() => {
    if (!isTauriRuntime() || !activeTab.filePath) return;
    void syncWorkspaceForFile(activeTab.filePath);
  }, [activeTab.filePath, syncWorkspaceForFile]);

  // Debounced auto-save when enabled in settings
  useEffect(() => {
    if (!autoSave || !activeTab.isDirty || !activeTab.filePath) return;
    const timer = window.setTimeout(() => {
      void saveTab(activeTab.id);
    }, autoSaveDelayMs);
    return () => window.clearTimeout(timer);
  }, [
    activeTab.content,
    activeTab.filePath,
    activeTab.id,
    activeTab.isDirty,
    autoSave,
    autoSaveDelayMs,
    saveTab,
  ]);

  const handleOpenFile = useCallback(async () => {
    try {
      const openedPath = await openFromDialog();
      if (openedPath && isTauriRuntime()) {
        await syncWorkspaceForFile(openedPath);
        setSidebarOpen(true);
        setSidebarTab('files');
      }
    } catch (err) {
      window.alert(t('dialog.openError', { message: String(err) }));
    }
  }, [
    openFromDialog,
    setSidebarOpen,
    setSidebarTab,
    syncWorkspaceForFile,
    t,
  ]);

  const handleOpenFolder = useCallback(async () => {
    if (!isTauriRuntime()) {
      window.alert(t('sidebar.browserFolderUnsupported'));
      return;
    }
    const opened = await openFolder();
    if (opened) {
      setSidebarOpen(true);
      setSidebarTab('files');
    }
  }, [openFolder, setSidebarOpen, setSidebarTab, t]);

  const handleSave = useCallback(async () => {
    try {
      await saveTab(activeTab.id);
    } catch (err) {
      window.alert(t('dialog.saveError', { message: String(err) }));
    }
  }, [activeTab.id, saveTab, t]);

  const handleSaveAs = useCallback(async () => {
    try {
      await saveTabAs(activeTab.id);
    } catch (err) {
      window.alert(t('dialog.saveError', { message: String(err) }));
    }
  }, [activeTab.id, saveTabAs, t]);

  const handleCloseTab = useCallback(
    (id: string) => {
      closeTab(id, (tab) =>
        window.confirm(t('dialog.unsavedClose', { title: tab.title })),
      );
    },
    [closeTab, t],
  );

  const handleExportHtml = useCallback(async () => {
    try {
      if (viewMode === 'source') {
        setViewMode('split');
        await new Promise((r) => window.setTimeout(r, 150));
      }
      const el = previewRef.current?.getPreviewElement();
      if (!el) return;
      const saved = await exportPreviewToHtml({
        title: activeTab.title,
        previewContainer: el,
        docPath: activeTab.filePath,
        resolvedTheme,
        inlineImages: true,
      });
      if (saved) {
        showToast(t('export.htmlSaved'));
      }
    } catch (err) {
      window.alert(t('export.htmlFailed', { message: String(err) }));
    }
  }, [
    activeTab.filePath,
    activeTab.title,
    resolvedTheme,
    setViewMode,
    showToast,
    t,
    viewMode,
  ]);

  const handleExportPdf = useCallback(() => {
    if (viewMode === 'source') {
      setViewMode('view');
      window.setTimeout(() => window.print(), 180);
    } else {
      window.print();
    }
  }, [setViewMode, viewMode]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        toggleFocusMode();
        return;
      }

      if (e.key === 'F5') {
        e.preventDefault();
        setSlidesOpen(true);
        return;
      }

      if (e.key === 'Escape' && focusMode && !settingsOpen && !slidesOpen) {
        e.preventDefault();
        setFocusMode(false);
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;

      const key = e.key.toLowerCase();
      if (key === 'o' && e.shiftKey) {
        e.preventDefault();
        void handleOpenFolder();
      } else if (key === 'o' && !e.shiftKey) {
        e.preventDefault();
        void handleOpenFile();
      } else if (key === 'n' && !e.shiftKey) {
        e.preventDefault();
        newTab(t('topbar.untitled'));
        setEditable(true);
      } else if (key === 's' && e.shiftKey) {
        e.preventDefault();
        void handleSaveAs();
      } else if (key === 's' && !e.shiftKey) {
        e.preventDefault();
        void handleSave();
      } else if (key === 'w' && !e.shiftKey) {
        e.preventDefault();
        handleCloseTab(activeTab.id);
      } else if (key === 't' && e.shiftKey) {
        e.preventDefault();
        reopenLastClosedTab();
      } else if (key === 'g' && e.shiftKey) {
        e.preventDefault();
        setSidebarOpen(true);
        setSidebarTab('search');
      } else if (key === 'f' && e.shiftKey) {
        e.preventDefault();
        toggleFocusMode();
      } else if (key === 'p' && e.shiftKey) {
        e.preventDefault();
        setSlidesOpen(true);
      } else if (key === ',') {
        e.preventDefault();
        setSettingsOpen(true);
      } else if (key === '1') {
        e.preventDefault();
        setViewMode('view');
      } else if (key === '2') {
        e.preventDefault();
        setViewMode('split');
      } else if (key === '3') {
        e.preventDefault();
        setViewMode('source');
      } else if (key === 'e' && !e.shiftKey) {
        e.preventDefault();
        cycleViewMode();
      } else if (key === 'l' && !e.shiftKey) {
        e.preventDefault();
        toggleEditable();
      } else if (key === '\\' && !e.shiftKey) {
        e.preventDefault();
        toggleSidebar();
      } else if (key === 'f' && !e.shiftKey && viewMode === 'view') {
        e.preventDefault();
        setViewerSearchOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab.id,
    cycleViewMode,
    focusMode,
    handleCloseTab,
    handleOpenFile,
    handleOpenFolder,
    handleSave,
    handleSaveAs,
    newTab,
    reopenLastClosedTab,
    setEditable,
    setFocusMode,
    setSidebarOpen,
    setSidebarTab,
    setViewMode,
    settingsOpen,
    slidesOpen,
    t,
    toggleEditable,
    toggleFocusMode,
    toggleSidebar,
    viewMode,
  ]);

  const editorNode = (
    <CodeMirrorEditor
      ref={editorRef}
      value={activeTab.content}
      docPath={activeTab.filePath}
      assetFolderName={assetFolderName}
      fontSize={editorFontSize}
      showLineNumbers={lineNumbers}
      wordWrap={wordWrap}
      readOnly={!isEditable}
      onEnableEdit={() => setEditable(true)}
      onChange={(next) => updateContent(activeTab.id, next)}
      onCursorChange={(line, col) => setCursor(activeTab.id, line, col)}
      onScrollTopLine={handleEditorScrollLine}
      onEnsureSavedPath={handleEnsureSavedPath}
    />
  );

  const previewNode = (
    <MarkdownPreview
      ref={previewRef}
      content={activeTab.content}
      docPath={activeTab.filePath}
      resolvedTheme={resolvedTheme}
      isEditable={isEditable}
      isViewMode={viewMode === 'view'}
      onUpdateContent={handleUpdateActiveContent}
      onScrollLine={handlePreviewScrollLine}
      onToggleCheckbox={handleToggleCheckbox}
      onTocChange={setToc}
      onActiveHeadingChange={setActiveHeadingId}
      searchOpen={viewerSearchOpen}
      onCloseSearch={handleCloseViewerSearch}
    />
  );

  const handleBrowserDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (isTauriRuntime()) return;
    const files = Array.from(e.dataTransfer?.files ?? []).filter((f) =>
      /\.(md|markdown|mdown|mkd|mdx|txt)$/i.test(f.name),
    );
    if (files.length === 0) return;
    e.preventDefault();
    for (const file of files) {
      void file.text().then((raw) => openDroppedBrowserFile(file.name, raw));
    }
  };

  return (
    <div
      className="relative flex h-screen w-screen flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
      onDragOver={(e) => {
        if (!isTauriRuntime() && e.dataTransfer?.types.includes('Files')) {
          e.preventDefault();
        }
      }}
      onDrop={handleBrowserDrop}
    >
      {!focusMode && (
        <TopBar
          tabs={tabs}
          activeTabId={activeTab.id}
          onSelectTab={setActiveTab}
          onCloseTab={handleCloseTab}
          onNewTab={() => {
            newTab(t('topbar.untitled'));
            setEditable(true);
          }}
          onOpenFile={() => void handleOpenFile()}
          onOpenFolder={() => void handleOpenFolder()}
          onSave={() => void handleSave()}
          onOpenViewSearch={() => setViewerSearchOpen(true)}
          onStartSlides={() => setSlidesOpen(true)}
          onExportHtml={() => void handleExportHtml()}
          onExportPdf={handleExportPdf}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {focusMode && (
        <button
          type="button"
          onClick={() => setFocusMode(false)}
          title={t('topbar.exitFocusMode')}
          className="no-print fixed top-3 right-4 z-30 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs opacity-35 shadow-sm transition-opacity hover:opacity-100"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-secondary)',
          }}
        >
          <Minimize2 className="h-3.5 w-3.5" />
          <span>{t('topbar.exitFocusMode')}</span>
        </button>
      )}

      {pendingDrafts && pendingDrafts.length > 0 && (
        <DraftRecoveryBanner
          count={pendingDrafts.length}
          onRestore={() => {
            restoreDrafts(pendingDrafts);
            clearDraftSnapshots();
            setPendingDrafts(null);
          }}
          onDiscard={() => {
            clearDraftSnapshots();
            setPendingDrafts(null);
          }}
        />
      )}

      {activeTab.externalChanged && (
        <ConflictBanner
          onReload={() => void reloadTabFromDisk(activeTab.id)}
          onKeepMine={() => dismissExternalChange(activeTab.id)}
          onSaveAs={() => void handleSaveAs()}
        />
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!focusMode && sidebarOpen && (
          <Sidebar
            activeFilePath={activeTab.filePath}
            tocItems={toc}
            activeHeadingId={activeHeadingId}
            onSelectTocItem={handleSelectTocItem}
            onOpenFile={(path) => {
              void openFromPath(path).catch((err) =>
                window.alert(t('dialog.openError', { message: String(err) })),
              );
            }}
            onRenamedPath={updateTabPath}
            onDeletedPath={closeTabByPath}
            onSelectSearchMatch={(filePath, line) =>
              void handleOpenSearchMatch(filePath, line)
            }
          />
        )}

        <main className="min-w-0 flex-1 overflow-hidden">
          {viewMode === 'view' && previewNode}
          {viewMode === 'source' && editorNode}
          {viewMode === 'split' && (
            <SplitPane
              ratio={splitRatio}
              onRatioChange={setSplitRatio}
              left={editorNode}
              right={previewNode}
            />
          )}
        </main>
      </div>

      {!focusMode && (
        <StatusBar
          tab={activeTab}
          onToggleEol={() => toggleEol(activeTab.id)}
        />
      )}

      {toastMessage && (
        <div
          className="no-print fixed right-4 bottom-10 z-40 rounded-lg border px-3 py-2 text-xs shadow-lg"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          {toastMessage}
        </div>
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      {slidesOpen && (
        <SlidePresenter
          content={activeTab.content}
          docPath={activeTab.filePath}
          resolvedTheme={resolvedTheme}
          onClose={() => setSlidesOpen(false)}
        />
      )}
    </div>
  );
}

export default App;

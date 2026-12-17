import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  useSettingsStore,
  type ThemeSetting,
  type ViewerFontFamily,
  type ViewerMaxWidth,
} from '../../stores/useSettingsStore';
import { useWorkspaceStore } from '../../stores/useWorkspaceStore';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { t } = useI18n();
  const {
    language,
    setLanguage,
    theme,
    setTheme,
    showFrontmatter,
    setShowFrontmatter,
    viewerMaxWidth,
    setViewerMaxWidth,
    viewerFontFamily,
    setViewerFontFamily,
    viewerFontSize,
    setViewerFontSize,
    viewerLineHeight,
    setViewerLineHeight,
    editorFontSize,
    setEditorFontSize,
    autoSave,
    setAutoSave,
    autoSaveDelayMs,
    setAutoSaveDelayMs,
    assetFolderName,
    setAssetFolderName,
    showHiddenFiles,
    setShowHiddenFiles,
  } = useSettingsStore();

  const refreshTree = useWorkspaceStore((s) => s.refreshTree);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h2 className="text-sm font-semibold">{t('settings.title')}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 transition-colors hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5 text-xs">
          {/* General */}
          <section className="space-y-3">
            <h3
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              {t('settings.sectionGeneral')}
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span style={{ color: 'var(--text-secondary)' }}>
                  {t('settings.language')}
                </span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'ko' | 'en')}
                  className="rounded-md border px-2.5 py-1.5 outline-none"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <option value="ko">한국어 (KO)</option>
                  <option value="en">English (EN)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span style={{ color: 'var(--text-secondary)' }}>
                  {t('settings.theme')}
                </span>
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as ThemeSetting)}
                  className="rounded-md border px-2.5 py-1.5 outline-none"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <option value="system">{t('topbar.themeSystem')}</option>
                  <option value="light">{t('topbar.themeLight')}</option>
                  <option value="dark">{t('topbar.themeDark')}</option>
                  <option value="sepia">{t('topbar.themeSepia')}</option>
                </select>
              </label>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-md border px-3 py-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <span>{t('settings.showFrontmatter')}</span>
              <input
                type="checkbox"
                checked={showFrontmatter}
                onChange={(e) => setShowFrontmatter(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>
          </section>

          {/* Reader Typography */}
          <section className="space-y-3">
            <h3
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              {t('settings.sectionViewer')}
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span style={{ color: 'var(--text-secondary)' }}>
                  {t('settings.readerWidth')}
                </span>
                <select
                  value={viewerMaxWidth}
                  onChange={(e) =>
                    setViewerMaxWidth(e.target.value as ViewerMaxWidth)
                  }
                  className="rounded-md border px-2.5 py-1.5 outline-none"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <option value="narrow">{t('settings.widthNarrow')}</option>
                  <option value="medium">{t('settings.widthMedium')}</option>
                  <option value="wide">{t('settings.widthWide')}</option>
                  <option value="full">{t('settings.widthFull')}</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span style={{ color: 'var(--text-secondary)' }}>
                  {t('settings.fontFamily')}
                </span>
                <select
                  value={viewerFontFamily}
                  onChange={(e) =>
                    setViewerFontFamily(e.target.value as ViewerFontFamily)
                  }
                  className="rounded-md border px-2.5 py-1.5 outline-none"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <option value="sans">{t('settings.fontSans')}</option>
                  <option value="serif">{t('settings.fontSerif')}</option>
                  <option value="mono">{t('settings.fontMono')}</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="flex justify-between" style={{ color: 'var(--text-secondary)' }}>
                  <span>{t('settings.viewerFontSize')}</span>
                  <strong className="tabular-nums">{viewerFontSize}px</strong>
                </span>
                <input
                  type="range"
                  min={13}
                  max={22}
                  step={1}
                  value={viewerFontSize}
                  onChange={(e) => setViewerFontSize(Number(e.target.value))}
                  className="accent-[var(--accent)]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="flex justify-between" style={{ color: 'var(--text-secondary)' }}>
                  <span>{t('settings.lineHeight')}</span>
                  <strong className="tabular-nums">{viewerLineHeight.toFixed(2)}</strong>
                </span>
                <input
                  type="range"
                  min={1.4}
                  max={2.1}
                  step={0.05}
                  value={viewerLineHeight}
                  onChange={(e) => setViewerLineHeight(Number(e.target.value))}
                  className="accent-[var(--accent)]"
                />
              </label>
            </div>
          </section>

          {/* Editor, AutoSave, Assets */}
          <section className="space-y-3">
            <h3
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              {t('settings.sectionEditor')}
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="flex justify-between" style={{ color: 'var(--text-secondary)' }}>
                  <span>{t('settings.editorFontSize')}</span>
                  <strong className="tabular-nums">{editorFontSize}px</strong>
                </span>
                <input
                  type="range"
                  min={12}
                  max={22}
                  step={0.5}
                  value={editorFontSize}
                  onChange={(e) => setEditorFontSize(Number(e.target.value))}
                  className="accent-[var(--accent)]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span style={{ color: 'var(--text-secondary)' }}>
                  {t('settings.assetFolder')}
                </span>
                <input
                  type="text"
                  value={assetFolderName}
                  onChange={(e) => setAssetFolderName(e.target.value)}
                  className="rounded-md border px-2.5 py-1.5 outline-none"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-strong)',
                  }}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center justify-between rounded-md border px-3 py-2" style={{ borderColor: 'var(--border-subtle)' }}>
                <span>{t('settings.autoSave')}</span>
                <input
                  type="checkbox"
                  checked={autoSave}
                  onChange={(e) => setAutoSave(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span style={{ color: 'var(--text-secondary)' }}>
                  {t('settings.autoSaveDelay')}
                </span>
                <input
                  type="number"
                  min={400}
                  max={10000}
                  step={200}
                  disabled={!autoSave}
                  value={autoSaveDelayMs}
                  onChange={(e) =>
                    setAutoSaveDelayMs(Number(e.target.value) || 1200)
                  }
                  className="rounded-md border px-2.5 py-1.5 outline-none disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-strong)',
                  }}
                />
              </label>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-md border px-3 py-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <span>{t('settings.showHidden')}</span>
              <input
                type="checkbox"
                checked={showHiddenFiles}
                onChange={(e) => {
                  setShowHiddenFiles(e.target.checked);
                  void refreshTree();
                }}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>
          </section>
        </div>

        <div
          className="flex justify-end border-t px-5 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-4 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {t('settings.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

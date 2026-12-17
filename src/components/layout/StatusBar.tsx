import { useMemo } from 'react';
import { Lock, Pencil } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useSettingsStore } from '../../stores/useSettingsStore';
import type { DocumentTab } from '../../stores/useTabsStore';

interface StatusBarProps {
  tab: DocumentTab;
  onToggleEol: () => void;
}

export function StatusBar({ tab, onToggleEol }: StatusBarProps) {
  const { t, language, setLanguage } = useI18n();
  const viewMode = useSettingsStore((s) => s.viewMode);
  const isEditable = useSettingsStore((s) => s.isEditable);
  const toggleEditable = useSettingsStore((s) => s.toggleEditable);

  const stats = useMemo(() => {
    const trimmed = tab.content.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = tab.content.length;
    const minutes = Math.max(1, Math.ceil(words / 220));
    return { words, chars, minutes };
  }, [tab.content]);

  const modeLabelMap = {
    view: t('topbar.modeView'),
    split: t('topbar.modeSplit'),
    source: t('topbar.modeSource'),
  };

  return (
    <footer
      className="no-print flex h-7 shrink-0 items-center justify-between border-t px-3 text-[11px]"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-muted)',
      }}
    >
      <div className="flex items-center gap-3">
        <span>{t('statusbar.words', { count: stats.words })}</span>
        <span>{t('statusbar.chars', { count: stats.chars })}</span>
        <span className="hidden sm:inline">
          {t('statusbar.readingTime', { minutes: stats.minutes })}
        </span>
      </div>

      <div className="flex items-center gap-3">
        {viewMode !== 'view' && (
          <span>
            {t('statusbar.cursor', {
              line: tab.cursorLine,
              col: tab.cursorCol,
            })}
          </span>
        )}
        <span className="hidden sm:inline">UTF-8</span>
        <button
          type="button"
          onClick={onToggleEol}
          title={t('statusbar.eolToggle', { eol: tab.eol })}
          className="rounded px-1.5 py-0.5 font-mono transition-colors hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--text-secondary)' }}
        >
          {tab.eol}
        </button>
        <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
          {modeLabelMap[viewMode]}
        </span>
        <button
          type="button"
          onClick={toggleEditable}
          title={t('topbar.toggleEditable')}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium transition-colors hover:bg-[var(--bg-hover)]"
          style={{
            color: isEditable ? 'var(--accent)' : 'var(--text-secondary)',
            backgroundColor: isEditable ? 'var(--accent-soft)' : 'transparent',
          }}
        >
          {isEditable ? (
            <Pencil className="h-3 w-3" />
          ) : (
            <Lock className="h-3 w-3" />
          )}
          <span>{isEditable ? t('topbar.editMode') : t('topbar.readOnly')}</span>
        </button>
        <button
          type="button"
          onClick={() => setLanguage(language === 'ko' ? 'en' : 'ko')}
          title={t('statusbar.language')}
          className="rounded px-1.5 py-0.5 font-semibold uppercase transition-colors hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--accent)' }}
        >
          {language}
        </button>
      </div>
    </footer>
  );
}

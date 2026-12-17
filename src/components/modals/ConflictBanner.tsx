import { AlertTriangle, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { useI18n } from '../../i18n';

interface ConflictBannerProps {
  onReload: () => void;
  onKeepMine: () => void;
  onSaveAs: () => void;
}

export function ConflictBanner({
  onReload,
  onKeepMine,
  onSaveAs,
}: ConflictBannerProps) {
  const { t } = useI18n();

  return (
    <div
      className="no-print flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs"
      style={{
        backgroundColor: 'var(--callout-warning-bg)',
        borderColor: 'var(--callout-warning)',
        color: 'var(--text-primary)',
      }}
      role="alert"
    >
      <div className="flex items-center gap-2 font-medium">
        <AlertTriangle
          className="h-4 w-4 shrink-0"
          style={{ color: 'var(--callout-warning)' }}
        />
        <span>{t('conflict.message')}</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onReload}
          className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-medium transition-colors hover:bg-[var(--bg-hover)]"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{t('conflict.reload')}</span>
        </button>

        <button
          type="button"
          onClick={onKeepMine}
          className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-medium transition-colors hover:bg-[var(--bg-hover)]"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{t('conflict.keepMine')}</span>
        </button>

        <button
          type="button"
          onClick={onSaveAs}
          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Save className="h-3.5 w-3.5" />
          <span>{t('conflict.saveAs')}</span>
        </button>
      </div>
    </div>
  );
}

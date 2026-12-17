import { History, RotateCcw, X } from 'lucide-react';
import { useI18n } from '../../i18n';

interface DraftRecoveryBannerProps {
  count: number;
  onRestore: () => void;
  onDiscard: () => void;
}

export function DraftRecoveryBanner({
  count,
  onRestore,
  onDiscard,
}: DraftRecoveryBannerProps) {
  const { t } = useI18n();

  return (
    <div
      className="no-print flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs"
      style={{
        backgroundColor: 'var(--callout-note-bg)',
        borderColor: 'var(--callout-note)',
        color: 'var(--text-primary)',
      }}
      role="status"
    >
      <div className="flex items-center gap-2 font-medium">
        <History
          className="h-4 w-4 shrink-0"
          style={{ color: 'var(--callout-note)' }}
        />
        <span>{t('draft.message', { count })}</span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onRestore}
          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{t('draft.restore')}</span>
        </button>

        <button
          type="button"
          onClick={onDiscard}
          className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-medium transition-colors hover:bg-[var(--bg-hover)]"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <X className="h-3.5 w-3.5" />
          <span>{t('draft.discard')}</span>
        </button>
      </div>
    </div>
  );
}

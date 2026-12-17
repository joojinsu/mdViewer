import { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useI18n } from '../../i18n';

interface ViewerSearchBarProps {
  query: string;
  activeIndex: number;
  totalMatches: number;
  onQueryChange: (nextQuery: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export function ViewerSearchBar({
  query,
  activeIndex,
  totalMatches,
  onQueryChange,
  onPrev,
  onNext,
  onClose,
}: ViewerSearchBarProps) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) onPrev();
      else onNext();
    }
  };

  return (
    <div
      className="md-viewer-search-bar no-print sticky top-3 z-20 ml-auto flex w-fit items-center gap-1.5 rounded-lg border px-2.5 py-1.5 shadow-lg"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t('viewer.searchPlaceholder')}
        className="w-44 bg-transparent text-xs outline-none sm:w-56"
        style={{ color: 'var(--text-primary)' }}
      />

      <span
        className="min-w-[46px] text-center text-[11px] tabular-nums"
        style={{ color: 'var(--text-muted)' }}
      >
        {query.trim()
          ? totalMatches > 0
            ? `${activeIndex + 1}/${totalMatches}`
            : t('viewer.noMatches')
          : ''}
      </span>

      <button
        type="button"
        onClick={onPrev}
        disabled={totalMatches === 0}
        title={t('viewer.prevMatch')}
        className="rounded p-1 transition-colors hover:bg-[var(--bg-hover)] disabled:opacity-40"
      >
        <ChevronUp className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onNext}
        disabled={totalMatches === 0}
        title={t('viewer.nextMatch')}
        className="rounded p-1 transition-colors hover:bg-[var(--bg-hover)] disabled:opacity-40"
      >
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onClose}
        title={t('lightbox.close')}
        className="rounded p-1 transition-colors hover:bg-[var(--bg-hover)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

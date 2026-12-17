import { useI18n } from '../../i18n';
import type { TocItem } from '../../lib/markdown/pipeline';

interface OutlinePanelProps {
  items: TocItem[];
  activeId: string | null;
  onSelect: (item: TocItem) => void;
}

export function OutlinePanel({
  items,
  activeId,
  onSelect,
}: OutlinePanelProps) {
  const { t } = useI18n();

  return (
    <nav className="flex-1 overflow-y-auto px-2 py-2">
      {items.length === 0 ? (
        <div
          className="px-2 py-4 text-xs"
          style={{ color: 'var(--text-muted)' }}
        >
          {t('sidebar.noHeadings')}
        </div>
      ) : (
        <ul className="space-y-0.5">
          {items.map((item) => {
            const isActive = item.id === activeId;
            const indent = Math.max(0, item.depth - 1) * 12;
            return (
              <li key={`${item.id}-${item.line}`}>
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className="w-full truncate rounded-md px-2 py-1 text-left text-xs transition-colors hover:bg-[var(--bg-hover)]"
                  style={{
                    paddingLeft: `${8 + indent}px`,
                    backgroundColor: isActive
                      ? 'var(--accent-soft)'
                      : 'transparent',
                    color: isActive
                      ? 'var(--accent)'
                      : 'var(--text-secondary)',
                    fontWeight: isActive || item.depth === 1 ? 600 : 400,
                  }}
                  title={item.text}
                >
                  {item.text}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </nav>
  );
}

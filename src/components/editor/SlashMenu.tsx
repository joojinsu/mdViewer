import { useEffect, useRef } from 'react';
import { useI18n } from '../../i18n';
import type { SlashCommandItem } from '../../lib/editor/slashItems';

interface SlashMenuProps {
  items: SlashCommandItem[];
  activeIndex: number;
  position: { left: number; top: number };
  onSelect: (item: SlashCommandItem) => void;
  onHoverIndex: (index: number) => void;
}

export function SlashMenu({
  items,
  activeIndex,
  position,
  onSelect,
  onHoverIndex,
}: SlashMenuProps) {
  const { t, language } = useI18n();
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const maxLeft =
    typeof window !== 'undefined' ? Math.max(12, window.innerWidth - 292) : 600;
  const maxTop =
    typeof window !== 'undefined' ? Math.max(12, window.innerHeight - 310) : 400;

  const clampedLeft = Math.min(Math.max(12, position.left), maxLeft);
  const clampedTop = Math.min(Math.max(12, position.top), maxTop);

  return (
    <div
      className="fixed z-40 flex w-72 flex-col overflow-hidden rounded-lg border shadow-xl"
      style={{
        left: clampedLeft,
        top: clampedTop,
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-strong)',
      }}
      role="listbox"
    >
      <div
        className="border-b px-3 py-1.5 text-[11px] font-semibold"
        style={{
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        {t('slash.header')}
      </div>

      <div className="max-h-64 overflow-y-auto p-1">
        {items.length === 0 ? (
          <div
            className="px-3 py-4 text-center text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            {t('slash.empty')}
          </div>
        ) : (
          items.map((item, idx) => {
            const active = idx === activeIndex;
            const label = language === 'en' ? item.labelEn : item.labelKo;
            const desc = language === 'en' ? item.descEn : item.descKo;
            return (
              <button
                key={item.id}
                ref={active ? activeItemRef : undefined}
                type="button"
                role="option"
                aria-selected={active}
                onMouseEnter={() => onHoverIndex(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(item);
                }}
                className="flex w-full flex-col rounded-md px-2.5 py-1.5 text-left transition-colors"
                style={{
                  backgroundColor: active
                    ? 'var(--accent-soft)'
                    : 'transparent',
                }}
              >
                <span
                  className="text-xs font-semibold"
                  style={{
                    color: active ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  {label}
                </span>
                <span
                  className="truncate text-[11px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {desc}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div
        className="border-t px-3 py-1 text-[10.5px]"
        style={{
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        {t('slash.hint')}
      </div>
    </div>
  );
}

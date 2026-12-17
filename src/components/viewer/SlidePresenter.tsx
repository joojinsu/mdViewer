import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import { compileMarkdown } from '../../lib/markdown/pipeline';
import { splitMarkdownSlides } from '../../lib/markdown/slideSplitter';
import type { ResolvedTheme } from './MermaidBlock';

interface SlidePresenterProps {
  content: string;
  docPath?: string | null;
  resolvedTheme: ResolvedTheme;
  onClose: () => void;
}

export function SlidePresenter({
  content,
  docPath,
  resolvedTheme,
  onClose,
}: SlidePresenterProps) {
  const { t } = useI18n();
  const slides = useMemo(() => splitMarkdownSlides(content), [content]);
  const [index, setIndex] = useState(0);
  const [overview, setOverview] = useState(false);

  const safeIndex = Math.min(index, Math.max(0, slides.length - 1));

  const renderedSlides = useMemo(
    () =>
      slides.map(
        (slideMd) =>
          compileMarkdown(slideMd, {
            docPath,
            resolvedTheme,
          }).content,
      ),
    [docPath, resolvedTheme, slides],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (overview) setOverview(false);
        else onClose();
      } else if (e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setOverview((prev) => !prev);
      } else if (
        e.key === 'ArrowRight' ||
        e.key === ' ' ||
        e.key === 'PageDown'
      ) {
        e.preventDefault();
        if (!overview) {
          setIndex((i) => Math.min(slides.length - 1, i + 1));
        }
      } else if (
        e.key === 'ArrowLeft' ||
        e.key === 'Backspace' ||
        e.key === 'PageUp'
      ) {
        e.preventDefault();
        if (!overview) {
          setIndex((i) => Math.max(0, i - 1));
        }
      } else if (e.key === 'Home') {
        e.preventDefault();
        setIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setIndex(slides.length - 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, overview, slides.length]);

  const progressPct = ((safeIndex + 1) / slides.length) * 100;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex flex-col"
      style={{
        backgroundColor: 'var(--bg-app)',
        color: 'var(--text-primary)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t('slides.title')}
    >
      {/* Top progress bar */}
      <div
        className="h-1 w-full shrink-0"
        style={{ backgroundColor: 'var(--border-subtle)' }}
      >
        <div
          className="h-full transition-all duration-200"
          style={{
            width: `${progressPct}%`,
            backgroundColor: 'var(--accent)',
          }}
        />
      </div>

      {/* Main slide canvas or grid overview */}
      {overview ? (
        <div className="flex-1 overflow-y-auto p-6 md:p-10">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {renderedSlides.map((node, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setIndex(idx);
                  setOverview(false);
                }}
                className="group relative flex h-56 flex-col overflow-hidden rounded-xl border p-4 text-left shadow-sm transition-transform hover:-translate-y-0.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor:
                    idx === safeIndex
                      ? 'var(--accent)'
                      : 'var(--border-strong)',
                }}
              >
                <span
                  className="mb-2 inline-flex w-fit rounded px-1.5 py-0.5 text-[10px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  {idx + 1} / {slides.length}
                </span>
                <div className="md-prose pointer-events-none origin-top-left scale-[0.55] overflow-hidden">
                  {node}
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center overflow-y-auto px-8 py-10 md:px-20">
          <article className="md-prose w-full max-w-4xl text-[18px]">
            {renderedSlides[safeIndex]}
          </article>
        </div>
      )}

      {/* Bottom control bar */}
      <div
        className="flex h-12 shrink-0 items-center justify-between border-t px-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="text-xs font-medium tabular-nums"
          style={{ color: 'var(--text-secondary)' }}
        >
          {safeIndex + 1} / {slides.length}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safeIndex === 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            title={t('slides.prev')}
            className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setOverview((prev) => !prev)}
            title={t('slides.overview')}
            className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)]"
            style={{
              color: overview ? 'var(--accent)' : 'var(--text-secondary)',
              backgroundColor: overview ? 'var(--accent-soft)' : 'transparent',
            }}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={safeIndex >= slides.length - 1}
            onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
            title={t('slides.next')}
            className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)] disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          title={t('slides.exit')}
          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--text-secondary)' }}
        >
          <X className="h-3.5 w-3.5" />
          <span>{t('slides.exit')}</span>
        </button>
      </div>
    </div>
  );
}

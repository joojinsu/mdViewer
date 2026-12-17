import { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';
import { Maximize2, AlertCircle, Pencil } from 'lucide-react';
import { useI18n } from '../../i18n';

export type ResolvedTheme = 'light' | 'dark' | 'sepia';

interface MermaidBlockProps {
  code: string;
  theme: ResolvedTheme;
  sourceLine?: number;
  sourceEnd?: number;
  onEditBlock?: () => void;
  onOpenLightbox?: (svg: string, code: string) => void;
}

function getMermaidTheme(theme: ResolvedTheme): 'default' | 'dark' | 'base' {
  if (theme === 'dark') return 'dark';
  if (theme === 'sepia') return 'base';
  return 'default';
}

export function MermaidBlock({
  code,
  theme,
  sourceLine,
  sourceEnd,
  onEditBlock,
  onOpenLightbox,
}: MermaidBlockProps) {
  const { t } = useI18n();
  const rawId = useId().replace(/:/g, '_');
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: getMermaidTheme(theme),
          themeVariables:
            theme === 'sepia'
              ? {
                  background: '#f7f1e3',
                  primaryColor: '#efe6d2',
                  primaryTextColor: '#3b2f23',
                  lineColor: '#7e6d5a',
                }
              : undefined,
        });

        const renderId = `mermaid_${rawId}_${Date.now()}`;
        const result = await mermaid.render(renderId, code.trim());
        if (!cancelled) {
          setSvg(result.svg);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setSvg(null);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [code, rawId, theme]);

  if (error) {
    return (
      <div
        className="md-mermaid-error group relative"
        data-source-line={sourceLine}
        data-source-end={sourceEnd}
      >
        <div className="md-mermaid-error-header">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{t('viewer.mermaidError')}</span>
          {onEditBlock && (
            <button
              type="button"
              data-edit-block-btn="true"
              onClick={(e) => {
                e.stopPropagation();
                onEditBlock();
              }}
              title={t('viewer.editBlock')}
              className="ml-auto inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs hover:bg-black/5 dark:hover:bg-white/10"
            >
              <Pencil className="h-3 w-3" />
              <span>{t('viewer.editBlock')}</span>
            </button>
          )}
        </div>
        <div className="md-mermaid-error-msg">{error}</div>
        <pre className="md-mermaid-fallback-code">
          <code>{code}</code>
        </pre>
      </div>
    );
  }

  return (
    <div
      className="md-mermaid-card group relative"
      data-source-line={sourceLine}
      data-source-end={sourceEnd}
    >
      {(onEditBlock || (svg && onOpenLightbox)) && (
        <div className="md-mermaid-expand-btn flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          {onEditBlock && (
            <button
              type="button"
              data-edit-block-btn="true"
              onClick={(e) => {
                e.stopPropagation();
                onEditBlock();
              }}
              title={t('viewer.editBlock')}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-black/5 dark:hover:bg-white/10"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{t('viewer.editBlock')}</span>
            </button>
          )}
          {svg && onOpenLightbox && (
            <button
              type="button"
              onClick={() => onOpenLightbox(svg, code)}
              title={t('viewer.expandDiagram')}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-black/5 dark:hover:bg-white/10"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>{t('viewer.expand')}</span>
            </button>
          )}
        </div>
      )}
      {svg ? (
        <div
          className="md-mermaid-svg cursor-zoom-in overflow-x-auto"
          onClick={() => onOpenLightbox?.(svg, code)}
          // Mermaid SVG is generated with securityLevel: 'strict'
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="py-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
          Rendering diagram...
        </div>
      )}
    </div>
  );
}

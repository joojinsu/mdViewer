import { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';
import { Maximize2, AlertCircle } from 'lucide-react';
import { useI18n } from '../../i18n';

export type ResolvedTheme = 'light' | 'dark' | 'sepia';

interface MermaidBlockProps {
  code: string;
  theme: ResolvedTheme;
  sourceLine?: number;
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
      <div className="md-mermaid-error" data-source-line={sourceLine}>
        <div className="md-mermaid-error-header">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{t('viewer.mermaidError')}</span>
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
    >
      {svg && onOpenLightbox && (
        <button
          type="button"
          onClick={() => onOpenLightbox(svg, code)}
          title={t('viewer.expandDiagram')}
          className="md-mermaid-expand-btn opacity-0 transition-opacity group-hover:opacity-100"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span>{t('viewer.expand')}</span>
        </button>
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

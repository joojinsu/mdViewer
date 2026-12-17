import { useState, type ReactNode } from 'react';
import { Check, Copy, Pencil } from 'lucide-react';
import { useI18n } from '../../i18n';

interface CodeBlockProps {
  language?: string;
  rawCode: string;
  sourceLine?: number;
  sourceEnd?: number;
  onEditBlock?: () => void;
  children?: ReactNode;
}

export function CodeBlock({
  language,
  rawCode,
  sourceLine,
  sourceEnd,
  onEditBlock,
  children,
}: CodeBlockProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard write errors in restricted contexts
    }
  };

  return (
    <div
      className="md-code-block"
      data-source-line={sourceLine}
      data-source-end={sourceEnd}
    >
      <div className="md-code-header">
        <span className="md-code-lang">{language || 'text'}</span>
        <div className="flex items-center gap-1.5">
          {onEditBlock && (
            <button
              type="button"
              data-edit-block-btn="true"
              onClick={(e) => {
                e.stopPropagation();
                onEditBlock();
              }}
              className="md-code-copy-btn"
              title={t('viewer.editBlock')}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{t('viewer.editBlock')}</span>
            </button>
          )}
          <button
            type="button"
            data-no-block-edit="true"
            onClick={(e) => {
              e.stopPropagation();
              void handleCopy();
            }}
            className="md-code-copy-btn"
            title={t('viewer.copyCode')}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>{t('viewer.copied')}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>{t('viewer.copy')}</span>
              </>
            )}
          </button>
        </div>
      </div>
      <pre className="md-code-pre">{children}</pre>
    </div>
  );
}

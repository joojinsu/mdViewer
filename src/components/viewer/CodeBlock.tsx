import { useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { useI18n } from '../../i18n';

interface CodeBlockProps {
  language?: string;
  rawCode: string;
  sourceLine?: number;
  children?: ReactNode;
}

export function CodeBlock({
  language,
  rawCode,
  sourceLine,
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
    <div className="md-code-block" data-source-line={sourceLine}>
      <div className="md-code-header">
        <span className="md-code-lang">{language || 'text'}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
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
      <pre className="md-code-pre">{children}</pre>
    </div>
  );
}

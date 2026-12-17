import { useState } from 'react';
import { ChevronDown, ChevronRight, FileText, AlertTriangle } from 'lucide-react';
import { useI18n } from '../../i18n';
import type { FrontmatterInfo } from '../../lib/markdown/pipeline';

interface FrontmatterCardProps {
  frontmatter: FrontmatterInfo;
}

function renderMetadataValue(val: unknown) {
  if (Array.isArray(val)) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {val.map((item, idx) => (
          <span key={idx} className="md-fm-tag">
            {String(item)}
          </span>
        ))}
      </div>
    );
  }
  if (val instanceof Date) {
    return <span>{val.toISOString().slice(0, 10)}</span>;
  }
  if (typeof val === 'object' && val !== null) {
    return <code className="text-xs">{JSON.stringify(val)}</code>;
  }
  if (val === null || val === undefined) {
    return <span style={{ color: 'var(--text-muted)' }}>—</span>;
  }
  return <span>{String(val)}</span>;
}

export function FrontmatterCard({ frontmatter }: FrontmatterCardProps) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(true);

  const entries = frontmatter.data ? Object.entries(frontmatter.data) : [];

  return (
    <section className="md-frontmatter-card mb-6">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="md-frontmatter-header"
      >
        <div className="flex items-center gap-2">
          {expanded ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
          <FileText className="h-3.5 w-3.5" />
          <span>{t('viewer.frontmatter')}</span>
          {entries.length > 0 && (
            <span className="md-fm-count">{entries.length}</span>
          )}
        </div>
        {frontmatter.parseError && (
          <span className="flex items-center gap-1 text-xs text-amber-500">
            <AlertTriangle className="h-3.5 w-3.5" />
            {t('viewer.frontmatterError')}
          </span>
        )}
      </button>

      {expanded && (
        <div className="md-frontmatter-body">
          {frontmatter.parseError ? (
            <pre className="text-xs whitespace-pre-wrap" style={{ color: 'var(--text-secondary)' }}>
              {frontmatter.raw}
            </pre>
          ) : entries.length > 0 ? (
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-[140px_1fr]">
              {entries.map(([key, value]) => (
                <div key={key} className="contents">
                  <dt className="md-fm-key">{key}</dt>
                  <dd className="md-fm-val">{renderMetadataValue(value)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {frontmatter.raw || '—'}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

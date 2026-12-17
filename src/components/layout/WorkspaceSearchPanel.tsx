import { useEffect } from 'react';
import { CaseSensitive, FileText, Search } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useWorkspaceStore } from '../../stores/useWorkspaceStore';

interface WorkspaceSearchPanelProps {
  onSelectMatch: (filePath: string, line: number) => void;
}

export function WorkspaceSearchPanel({
  onSelectMatch,
}: WorkspaceSearchPanelProps) {
  const { t } = useI18n();
  const {
    rootPath,
    searchQuery,
    searchCaseSensitive,
    searchResults,
    searching,
    setSearchQuery,
    setSearchCaseSensitive,
    runSearch,
  } = useWorkspaceStore();

  useEffect(() => {
    if (!rootPath) return;
    const timer = window.setTimeout(() => {
      void runSearch();
    }, 240);
    return () => window.clearTimeout(timer);
  }, [rootPath, runSearch, searchCaseSensitive, searchQuery]);

  if (!rootPath) {
    return (
      <div
        className="flex-1 p-3 text-xs leading-relaxed"
        style={{ color: 'var(--text-muted)' }}
      >
        {t('sidebar.searchNoFolder')}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className="border-b p-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="flex items-center gap-1 rounded-md border px-2 py-1"
          style={{
            backgroundColor: 'var(--bg-app)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <Search
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('sidebar.searchPlaceholder')}
            className="min-w-0 flex-1 bg-transparent text-xs outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          <button
            type="button"
            onClick={() => setSearchCaseSensitive(!searchCaseSensitive)}
            title={t('sidebar.caseSensitive')}
            className="rounded p-0.5 transition-colors hover:bg-[var(--bg-hover)]"
            style={{
              color: searchCaseSensitive
                ? 'var(--accent)'
                : 'var(--text-muted)',
              backgroundColor: searchCaseSensitive
                ? 'var(--accent-soft)'
                : 'transparent',
            }}
          >
            <CaseSensitive className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1.5">
        {searching ? (
          <div
            className="px-2 py-4 text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            Searching...
          </div>
        ) : searchQuery.trim() && searchResults.length === 0 ? (
          <div
            className="px-2 py-4 text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            {t('sidebar.searchEmpty')}
          </div>
        ) : (
          <ul className="space-y-1">
            {searchResults.map((hit, idx) => (
              <li key={`${hit.filePath}-${hit.line}-${idx}`}>
                <button
                  type="button"
                  onClick={() => onSelectMatch(hit.filePath, hit.line)}
                  className="flex w-full flex-col gap-0.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-[var(--bg-hover)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="flex min-w-0 items-center gap-1 text-xs font-medium"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <FileText className="h-3 w-3 shrink-0 opacity-70" />
                      <span className="truncate">{hit.fileName}</span>
                    </span>
                    <span
                      className="shrink-0 rounded px-1 font-mono text-[10px]"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent)',
                      }}
                    >
                      {hit.line === 0
                        ? t('sidebar.filenameMatch')
                        : `L${hit.line}`}
                    </span>
                  </div>
                  {hit.line > 0 && (
                    <span
                      className="truncate text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {hit.preview}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

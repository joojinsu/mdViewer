import { useEffect, useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  serializeMarkdownTable,
  type ColumnAlign,
  type MarkdownTableData,
} from '../../lib/editor/tableParser';

interface TableEditorModalProps {
  initialData: MarkdownTableData;
  mode: 'create' | 'edit';
  onApply: (markdown: string) => void;
  onClose: () => void;
}

const ALIGN_CYCLE: ColumnAlign[] = ['left', 'center', 'right'];

export function TableEditorModal({
  initialData,
  mode,
  onApply,
  onClose,
}: TableEditorModalProps) {
  const { t } = useI18n();
  const [table, setTable] = useState<MarkdownTableData>(() => ({
    headers: [...initialData.headers],
    alignments: [...initialData.alignments],
    rows: initialData.rows.map((r) => [...r]),
  }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const markdownPreview = useMemo(() => serializeMarkdownTable(table), [table]);

  const updateHeader = (colIdx: number, val: string) => {
    setTable((prev) => {
      const headers = [...prev.headers];
      headers[colIdx] = val;
      return { ...prev, headers };
    });
  };

  const cycleAlignment = (colIdx: number) => {
    setTable((prev) => {
      const alignments = [...prev.alignments];
      const curr = alignments[colIdx] ?? 'left';
      alignments[colIdx] =
        ALIGN_CYCLE[(ALIGN_CYCLE.indexOf(curr) + 1) % ALIGN_CYCLE.length];
      return { ...prev, alignments };
    });
  };

  const updateCell = (rowIdx: number, colIdx: number, val: string) => {
    setTable((prev) => {
      const rows = prev.rows.map((r, i) =>
        i === rowIdx ? r.map((c, j) => (j === colIdx ? val : c)) : r,
      );
      return { ...prev, rows };
    });
  };

  const addColumn = () => {
    setTable((prev) => ({
      headers: [...prev.headers, `Column ${prev.headers.length + 1}`],
      alignments: [...prev.alignments, 'left'],
      rows: prev.rows.map((r) => [...r, '']),
    }));
  };

  const removeColumn = (colIdx: number) => {
    if (table.headers.length <= 1) return;
    setTable((prev) => ({
      headers: prev.headers.filter((_, i) => i !== colIdx),
      alignments: prev.alignments.filter((_, i) => i !== colIdx),
      rows: prev.rows.map((r) => r.filter((_, i) => i !== colIdx)),
    }));
  };

  const addRow = () => {
    setTable((prev) => ({
      ...prev,
      rows: [...prev.rows, Array.from({ length: prev.headers.length }, () => '')],
    }));
  };

  const removeRow = (rowIdx: number) => {
    if (table.rows.length <= 1) return;
    setTable((prev) => ({
      ...prev,
      rows: prev.rows.filter((_, i) => i !== rowIdx),
    }));
  };

  const renderAlignIcon = (align: ColumnAlign) => {
    if (align === 'center') return <AlignCenter className="h-3.5 w-3.5" />;
    if (align === 'right') return <AlignRight className="h-3.5 w-3.5" />;
    return <AlignLeft className="h-3.5 w-3.5" />;
  };

  const alignTitle = (align: ColumnAlign) => {
    if (align === 'center') return t('tableModal.alignCenter');
    if (align === 'right') return t('tableModal.alignRight');
    return t('tableModal.alignLeft');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-4 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h2 className="text-sm font-semibold">
            {mode === 'edit'
              ? t('tableModal.titleEdit')
              : t('tableModal.titleCreate')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 transition-colors hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-[var(--bg-hover)]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t('tableModal.addRow')}</span>
            </button>
            <button
              type="button"
              onClick={addColumn}
              className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-[var(--bg-hover)]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t('tableModal.addCol')}</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-surface)' }}>
                  {table.headers.map((header, colIdx) => (
                    <th
                      key={colIdx}
                      className="min-w-[130px] border-r border-b p-1.5 last:border-r-0"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={header}
                          onChange={(e) => updateHeader(colIdx, e.target.value)}
                          placeholder={t('tableModal.headerPlaceholder')}
                          className="min-w-0 flex-1 rounded border px-2 py-1 text-xs font-semibold outline-none focus:border-[var(--accent)]"
                          style={{
                            backgroundColor: 'var(--bg-app)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => cycleAlignment(colIdx)}
                          title={alignTitle(table.alignments[colIdx] ?? 'left')}
                          className="rounded p-1 hover:bg-[var(--bg-hover)]"
                        >
                          {renderAlignIcon(table.alignments[colIdx] ?? 'left')}
                        </button>
                        {table.headers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeColumn(colIdx)}
                            title={t('tableModal.removeCol')}
                            className="rounded p-1 text-rose-500 hover:bg-[var(--bg-hover)]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </th>
                  ))}
                  <th
                    className="w-9 border-b p-1.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  />
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, rowIdx) => (
                  <tr key={rowIdx}>
                    {row.map((cell, colIdx) => (
                      <td
                        key={colIdx}
                        className="border-r border-b p-1.5 last:border-r-0"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <input
                          type="text"
                          value={cell}
                          onChange={(e) =>
                            updateCell(rowIdx, colIdx, e.target.value)
                          }
                          placeholder={t('tableModal.cellPlaceholder')}
                          className="w-full rounded border px-2 py-1 text-xs outline-none focus:border-[var(--accent)]"
                          style={{
                            backgroundColor: 'var(--bg-app)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        />
                      </td>
                    ))}
                    <td
                      className="border-b p-1 text-center"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      {table.rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRow(rowIdx)}
                          title={t('tableModal.removeRow')}
                          className="rounded p-1 text-rose-500 hover:bg-[var(--bg-hover)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <div
              className="mb-1 text-[11px] font-semibold"
              style={{ color: 'var(--text-muted)' }}
            >
              {t('tableModal.preview')}
            </div>
            <pre
              className="max-h-32 overflow-auto rounded-lg border p-2.5 font-mono text-xs"
              style={{
                backgroundColor: 'var(--code-block-bg)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {markdownPreview}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-end gap-2 border-t px-4 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--bg-hover)]"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {t('tableModal.cancel')}
          </button>
          <button
            type="button"
            onClick={() => onApply(markdownPreview)}
            className="rounded-md px-3.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {mode === 'edit' ? t('tableModal.apply') : t('tableModal.insert')}
          </button>
        </div>
      </div>
    </div>
  );
}

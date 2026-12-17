import { useEffect, useRef, useState } from 'react';
import { Check, Table2, X } from 'lucide-react';
import { useI18n } from '../../i18n';

interface InlineBlockEditorProps {
  initialValue: string;
  rangeLabel?: string;
  onApply: (nextValue: string) => void;
  onCancel: () => void;
  onOpenTableModal?: () => void;
}

export function InlineBlockEditor({
  initialValue,
  rangeLabel,
  onApply,
  onCancel,
  onOpenTableModal,
}: InlineBlockEditorProps) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(initialValue);
  const containerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const closedRef = useRef(false);
  const draftRef = useRef(draft);
  const onApplyRef = useRef(onApply);
  draftRef.current = draft;
  onApplyRef.current = onApply;

  useEffect(() => {
    setDraft(initialValue);
    closedRef.current = false;
  }, [initialValue]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.focus();
    const len = ta.value.length;
    ta.setSelectionRange(len, len);
  }, []);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.max(84, Math.min(480, ta.scrollHeight + 4))}px`;
  }, [draft]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      const container = containerRef.current;
      if (!container) return;
      if (container.contains(event.target as Node)) return;
      if (closedRef.current) return;
      closedRef.current = true;
      onApplyRef.current(draftRef.current);
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, []);

  const commit = () => {
    if (closedRef.current) return;
    closedRef.current = true;
    onApply(draft);
  };

  const cancel = () => {
    if (closedRef.current) return;
    closedRef.current = true;
    onCancel();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      commit();
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancel();
      return;
    }

    if (event.key === 'Tab') {
      event.preventDefault();
      const ta = event.currentTarget;
      const start = ta.selectionStart ?? 0;
      const end = ta.selectionEnd ?? 0;
      const next = `${draft.slice(0, start)}  ${draft.slice(end)}`;
      setDraft(next);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
        }
      });
    }
  };

  return (
    <div
      ref={containerRef}
      className="md-inline-editor"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="md-inline-editor-header">
        <span className="md-inline-editor-meta">
          {rangeLabel ? `${rangeLabel} · ` : ''}
          {t('viewEdit.editingHint')}
        </span>
        <div className="md-inline-editor-actions">
          {onOpenTableModal && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                closedRef.current = true;
                onOpenTableModal();
              }}
              className="md-inline-editor-btn"
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>{t('viewEdit.openTableEditor')}</span>
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={cancel}
            className="md-inline-editor-btn"
          >
            <X className="h-3.5 w-3.5" />
            <span>{t('viewEdit.cancel')}</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={commit}
            className="md-inline-editor-btn md-inline-editor-btn-primary"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{t('viewEdit.apply')}</span>
          </button>
        </div>
      </div>

      <textarea
        ref={textareaRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
        spellCheck={false}
        className="md-inline-editor-textarea"
      />
    </div>
  );
}

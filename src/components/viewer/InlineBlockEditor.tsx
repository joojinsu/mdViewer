import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { EditableBlockKind } from '../../lib/markdown/pipeline';
import type { CalloutType } from '../../lib/markdown/remarkCallout';

interface InlineBlockEditorProps {
  initialValue: string;
  blockKind?: EditableBlockKind;
  calloutType?: CalloutType;
  initialCursor?: 'start' | 'end' | number;
  placeholder?: string;
  onDraftChange?: (draft: string) => void;
  onApply: (nextValue: string) => void;
  onCancel: () => void;
  onNavigateAdjacent?: (direction: 'prev' | 'next', currentDraft: string) => void;
}

export function InlineBlockEditor({
  initialValue,
  blockKind = 'paragraph',
  calloutType,
  initialCursor = 'end',
  placeholder,
  onDraftChange,
  onApply,
  onCancel,
  onNavigateAdjacent,
}: InlineBlockEditorProps) {
  const [draft, setDraft] = useState(initialValue);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const closedRef = useRef(false);

  useEffect(() => {
    setDraft(initialValue);
    closedRef.current = false;
    onDraftChange?.(initialValue);
  }, [initialValue, onDraftChange]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.focus({ preventScroll: true });
    const len = ta.value.length;
    const pos =
      initialCursor === 'start'
        ? 0
        : initialCursor === 'end'
          ? len
          : Math.max(0, Math.min(len, initialCursor));
    ta.setSelectionRange(pos, pos);
  }, [initialCursor, initialValue]);

  useLayoutEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = '0px';
    ta.style.height = `${Math.max(24, ta.scrollHeight)}px`;
  }, [draft, blockKind]);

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
      onDraftChange?.(next);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
        }
      });
      return;
    }

    if (event.key === 'ArrowUp' && onNavigateAdjacent) {
      const ta = event.currentTarget;
      const start = ta.selectionStart ?? 0;
      const end = ta.selectionEnd ?? 0;
      if (start === end && !draft.slice(0, start).includes('\n')) {
        event.preventDefault();
        closedRef.current = true;
        onNavigateAdjacent('prev', draft);
      }
      return;
    }

    if (event.key === 'ArrowDown' && onNavigateAdjacent) {
      const ta = event.currentTarget;
      const start = ta.selectionStart ?? 0;
      const end = ta.selectionEnd ?? 0;
      if (start === end && !draft.slice(end).includes('\n')) {
        event.preventDefault();
        closedRef.current = true;
        onNavigateAdjacent('next', draft);
      }
    }
  };

  const wrapperClasses = [
    'md-live-editor',
    `md-live-editor-${blockKind}`,
    blockKind === 'callout' && calloutType
      ? `md-callout md-callout-${calloutType}`
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={wrapperClasses}
      data-testid="inline-block-editor"
      onClick={(e) => e.stopPropagation()}
    >
      <textarea
        ref={textareaRef}
        value={draft}
        rows={1}
        placeholder={placeholder}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          onDraftChange?.(next);
        }}
        onKeyDown={handleKeyDown}
        spellCheck={false}
        className="md-live-editor-textarea"
      />
    </div>
  );
}

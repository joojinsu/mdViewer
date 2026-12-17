import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Plus } from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  adjustRangeAfterDocChange,
  appendNewBlock,
  estimateCursorOffset,
  extractLines,
  replaceLines,
  type SourceLineRange,
} from '../../lib/markdown/blockEditor';
import {
  findTableAtLine,
  type DetectedTable,
} from '../../lib/editor/tableParser';
import {
  compileMarkdown,
  type EditableBlockKind,
  type TocItem,
} from '../../lib/markdown/pipeline';
import type { CalloutType } from '../../lib/markdown/remarkCallout';
import {
  collectPreviewAnchors,
  computeEditorTopLine,
  computePreviewScrollTop,
} from '../../lib/scrollSync';
import {
  applySearchHighlights,
  clearSearchHighlights,
} from '../../lib/viewerSearch';
import {
  useSettingsStore,
  type ViewerFontFamily,
  type ViewerMaxWidth,
} from '../../stores/useSettingsStore';
import { FrontmatterCard } from './FrontmatterCard';
import { InlineBlockEditor } from './InlineBlockEditor';
import { LightboxModal, type LightboxPayload } from './LightboxModal';
import type { ResolvedTheme } from './MermaidBlock';
import { ViewerSearchBar } from './ViewerSearchBar';
import { TableEditorModal } from '../editor/TableEditorModal';

export interface MarkdownPreviewHandle {
  scrollToLine: (line: number) => void;
  scrollToHeading: (id: string) => void;
  getPreviewElement: () => HTMLElement | null;
}

interface MarkdownPreviewProps {
  content: string;
  docPath?: string | null;
  resolvedTheme: ResolvedTheme;
  isEditable?: boolean;
  isViewMode?: boolean;
  onUpdateContent?: (nextContent: string) => void;
  onScrollLine?: (line: number) => void;
  onToggleCheckbox?: (line: number) => void;
  onTocChange?: (toc: TocItem[]) => void;
  onActiveHeadingChange?: (id: string | null) => void;
  searchOpen?: boolean;
  onCloseSearch?: () => void;
}

export const MarkdownPreview = forwardRef<
  MarkdownPreviewHandle,
  MarkdownPreviewProps
>(function MarkdownPreview(
  {
    content,
    docPath,
    resolvedTheme,
    isEditable = false,
    isViewMode = false,
    onUpdateContent,
    onScrollLine,
    onToggleCheckbox,
    onTocChange,
    onActiveHeadingChange,
    searchOpen = false,
    onCloseSearch,
  },
  ref,
) {
  const { t } = useI18n();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const articleRef = useRef<HTMLElement | null>(null);

  const {
    viewerFontFamily,
    viewerFontSize,
    viewerLineHeight,
    viewerMaxWidth,
    showFrontmatter,
  } = useSettingsStore();

  const [lightbox, setLightbox] = useState<LightboxPayload | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchIndex, setSearchIndex] = useState(0);
  const [totalMatches, setTotalMatches] = useState(0);
  const [editingSession, setEditingSession] = useState<{
    range: SourceLineRange;
    kind: EditableBlockKind;
    calloutType?: CalloutType;
    initialCursor: 'start' | 'end' | number;
  } | null>(null);
  const [addingNewBlock, setAddingNewBlock] = useState(false);
  const [tableEditTarget, setTableEditTarget] = useState<DetectedTable | null>(
    null,
  );

  const activeDraftRef = useRef<{
    range: SourceLineRange;
    initialValue: string;
    draft: string;
  } | null>(null);
  const newBlockDraftRef = useRef('');

  const canEditBlocks = Boolean(isEditable && isViewMode && onUpdateContent);

  useEffect(() => {
    if (!canEditBlocks) {
      activeDraftRef.current = null;
      newBlockDraftRef.current = '';
      setEditingSession(null);
      setAddingNewBlock(false);
      setTableEditTarget(null);
    }
  }, [canEditBlocks]);

  useEffect(() => {
    activeDraftRef.current = null;
    newBlockDraftRef.current = '';
    setEditingSession(null);
    setAddingNewBlock(false);
    setTableEditTarget(null);
  }, [docPath]);

  const commitActiveEdit = useCallback((): {
    prevDoc: string;
    nextDoc: string;
    editedRange: SourceLineRange | null;
  } => {
    const active = activeDraftRef.current;
    activeDraftRef.current = null;
    if (!active) {
      return { prevDoc: content, nextDoc: content, editedRange: null };
    }
    if (active.draft !== active.initialValue) {
      const nextDoc = replaceLines(content, active.range, active.draft);
      onUpdateContent?.(nextDoc);
      return { prevDoc: content, nextDoc, editedRange: active.range };
    }
    return { prevDoc: content, nextDoc: content, editedRange: null };
  }, [content, onUpdateContent]);

  useEffect(() => {
    if (!canEditBlocks || (!editingSession && !addingNewBlock)) return;

    const handleOutsideMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('.md-live-editor')) return;
      if (target.closest('[data-edit-block-btn="true"]')) return;

      if (articleRef.current?.contains(target)) {
        if (addingNewBlock) {
          const text = newBlockDraftRef.current;
          newBlockDraftRef.current = '';
          if (text.trim().length > 0) {
            onUpdateContent?.(appendNewBlock(content, text));
          }
          setAddingNewBlock(false);
        }
        return;
      }

      if (editingSession) {
        commitActiveEdit();
        setEditingSession(null);
      }
      if (addingNewBlock) {
        const text = newBlockDraftRef.current;
        newBlockDraftRef.current = '';
        if (text.trim().length > 0) {
          onUpdateContent?.(appendNewBlock(content, text));
        }
        setAddingNewBlock(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideMouseDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideMouseDown);
    };
  }, [
    addingNewBlock,
    canEditBlocks,
    commitActiveEdit,
    content,
    editingSession,
    onUpdateContent,
  ]);

  const beginSessionForRange = useCallback(
    (
      docText: string,
      range: SourceLineRange,
      kind: EditableBlockKind,
      calloutType: CalloutType | undefined,
      initialCursor: 'start' | 'end' | number,
    ) => {
      const initialValue = extractLines(docText, range);
      activeDraftRef.current = {
        range,
        initialValue,
        draft: initialValue,
      };
      setAddingNewBlock(false);
      setTableEditTarget(null);
      setEditingSession({ range, kind, calloutType, initialCursor });
    },
    [],
  );

  const compiledRef = useRef<ReturnType<typeof compileMarkdown> | null>(null);

  const handleStartEditBlock = useCallback(
    (range: SourceLineRange) => {
      if (!canEditBlocks) return;
      const { prevDoc, nextDoc, editedRange } = commitActiveEdit();
      const adjusted = editedRange
        ? adjustRangeAfterDocChange(range, editedRange, prevDoc, nextDoc)
        : range;
      const matched = compiledRef.current?.blocks.find(
        (b) => b.startLine === range.startLine && b.endLine === range.endLine,
      );
      beginSessionForRange(
        nextDoc,
        adjusted,
        matched?.kind ?? 'code',
        matched?.calloutType,
        'end',
      );
    },
    [beginSessionForRange, canEditBlocks, commitActiveEdit],
  );

  const handleNavigateAdjacent = useCallback(
    (direction: 'prev' | 'next', currentDraft: string) => {
      if (!editingSession) return;
      const initialValue = extractLines(content, editingSession.range);
      const changed = currentDraft !== initialValue;
      const nextDoc = changed
        ? replaceLines(content, editingSession.range, currentDraft)
        : content;
      const nextBlocks = compileMarkdown(nextDoc).blocks.filter(
        (b) => b.kind !== 'table' && b.kind !== 'mermaid',
      );

      const lineDelta =
        nextDoc.split(/\r?\n/).length - content.split(/\r?\n/).length;

      const neighbor =
        direction === 'prev'
          ? [...nextBlocks]
              .reverse()
              .find((b) => b.endLine < editingSession.range.startLine)
          : nextBlocks.find(
              (b) => b.startLine > editingSession.range.endLine + lineDelta,
            );

      if (!neighbor) {
        return;
      }

      if (changed) {
        onUpdateContent?.(nextDoc);
      }

      beginSessionForRange(
        nextDoc,
        { startLine: neighbor.startLine, endLine: neighbor.endLine },
        neighbor.kind,
        neighbor.calloutType,
        direction === 'prev' ? 'end' : 'start',
      );
    },
    [beginSessionForRange, content, editingSession, onUpdateContent],
  );

  const handleDraftChange = useCallback((nextDraft: string) => {
    if (activeDraftRef.current) {
      activeDraftRef.current.draft = nextDraft;
    }
  }, []);

  const renderInlineEditor = useCallback(
    (range: SourceLineRange) => {
      const initialValue = extractLines(content, range);
      return (
        <InlineBlockEditor
          initialValue={initialValue}
          blockKind={editingSession?.kind ?? 'paragraph'}
          calloutType={editingSession?.calloutType}
          initialCursor={editingSession?.initialCursor ?? 'end'}
          onDraftChange={handleDraftChange}
          onApply={(nextBlockText) => {
            activeDraftRef.current = null;
            if (nextBlockText !== initialValue) {
              const nextDoc = replaceLines(content, range, nextBlockText);
              onUpdateContent?.(nextDoc);
            }
            setEditingSession(null);
          }}
          onCancel={() => {
            activeDraftRef.current = null;
            setEditingSession(null);
          }}
          onNavigateAdjacent={handleNavigateAdjacent}
        />
      );
    },
    [
      content,
      editingSession?.calloutType,
      editingSession?.initialCursor,
      editingSession?.kind,
      handleDraftChange,
      handleNavigateAdjacent,
      onUpdateContent,
    ],
  );

  const onOpenImageLightbox = useCallback((src: string, alt?: string) => {
    setLightbox({ kind: 'image', src, alt });
  }, []);

  const onOpenMermaidLightbox = useCallback((svg: string, code: string) => {
    setLightbox({ kind: 'mermaid', svg, code });
  }, []);

  const compiled = useMemo(
    () =>
      compileMarkdown(content, {
        docPath,
        resolvedTheme,
        onToggleCheckbox: isEditable ? onToggleCheckbox : undefined,
        onOpenImageLightbox,
        onOpenMermaidLightbox,
        canEditBlocks,
        editingRange: canEditBlocks ? (editingSession?.range ?? null) : null,
        onStartEditBlock: handleStartEditBlock,
        renderInlineEditor,
      }),
    [
      canEditBlocks,
      content,
      docPath,
      editingSession?.range,
      handleStartEditBlock,
      isEditable,
      onOpenImageLightbox,
      onOpenMermaidLightbox,
      onToggleCheckbox,
      renderInlineEditor,
      resolvedTheme,
    ],
  );
  compiledRef.current = compiled;

  const totalLines = useMemo(() => content.split('\n').length, [content]);

  useEffect(() => {
    onTocChange?.(compiled.toc);
  }, [compiled.toc, onTocChange]);

  const updateActiveHeading = useCallback(() => {
    const container = scrollRef.current;
    if (!container || !onActiveHeadingChange) return;

    const headings = container.querySelectorAll<HTMLElement>(
      'h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]',
    );
    if (headings.length === 0) {
      onActiveHeadingChange(null);
      return;
    }

    const containerTop = container.getBoundingClientRect().top;
    let activeId: string | null = headings[0].id;
    for (const h of headings) {
      const relativeTop = h.getBoundingClientRect().top - containerTop;
      if (relativeTop <= 56) {
        activeId = h.id;
      } else {
        break;
      }
    }
    onActiveHeadingChange(activeId);
  }, [onActiveHeadingChange]);

  useEffect(() => {
    updateActiveHeading();
  }, [compiled.content, updateActiveHeading]);

  // Apply DOM search highlights in View mode
  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;

    if (!searchOpen) {
      clearSearchHighlights(article);
      setTotalMatches(0);
      return;
    }

    const { total, activeEl } = applySearchHighlights(
      article,
      searchQuery,
      searchIndex,
    );
    setTotalMatches(total);
    if (total > 0 && searchIndex >= total) {
      setSearchIndex(0);
    }
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [compiled.content, searchIndex, searchOpen, searchQuery]);

  useImperativeHandle(
    ref,
    () => ({
      scrollToLine: (line: number) => {
        const container = scrollRef.current;
        if (!container) return;
        const anchors = collectPreviewAnchors(container);
        const maxScrollTop = container.scrollHeight - container.clientHeight;
        const nextTop = computePreviewScrollTop(line, anchors, maxScrollTop);
        container.scrollTop = nextTop;
      },
      scrollToHeading: (id: string) => {
        const el = document.getElementById(id);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
      getPreviewElement: () => scrollRef.current,
    }),
    [],
  );

  const handleScroll = () => {
    const container = scrollRef.current;
    if (!container) return;

    updateActiveHeading();

    if (onScrollLine) {
      const anchors = collectPreviewAnchors(container);
      const line = computeEditorTopLine(
        container.scrollTop,
        anchors,
        totalLines,
      );
      onScrollLine(line);
    }
  };

  const handleArticleClick = (event: React.MouseEvent<HTMLElement>) => {
    if (!canEditBlocks) return;

    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('.md-live-editor')) return;

    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) {
      if (editingSession) {
        commitActiveEdit();
        setEditingSession(null);
      }
      return;
    }

    if (target.closest('[data-edit-block-btn="true"]')) {
      return;
    }

    if (
      target.closest(
        'a, input, button, img, .md-mermaid-card, .md-mermaid-error',
      )
    ) {
      if (editingSession) {
        commitActiveEdit();
        setEditingSession(null);
      }
      return;
    }

    const article = articleRef.current;
    if (!article) return;

    let blockEl: HTMLElement | null = target;
    while (blockEl && blockEl.parentElement !== article) {
      blockEl = blockEl.parentElement;
    }
    if (!blockEl || blockEl === article) {
      if (editingSession) {
        commitActiveEdit();
        setEditingSession(null);
      }
      return;
    }

    const rawStart = blockEl.getAttribute('data-source-line');
    if (!rawStart) {
      if (editingSession) {
        commitActiveEdit();
        setEditingSession(null);
      }
      return;
    }
    const startLine = Number.parseInt(rawStart, 10);
    if (!Number.isFinite(startLine)) return;

    const rawEnd = blockEl.getAttribute('data-source-end');
    const parsedEnd = rawEnd ? Number.parseInt(rawEnd, 10) : startLine;
    const endLine = Number.isFinite(parsedEnd) ? parsedEnd : startLine;

    let clickedText = '';
    let textOffset = 0;
    if (typeof document.caretRangeFromPoint === 'function') {
      const caretRange = document.caretRangeFromPoint(
        event.clientX,
        event.clientY,
      );
      if (caretRange && caretRange.startContainer.nodeType === Node.TEXT_NODE) {
        clickedText = caretRange.startContainer.textContent ?? '';
        textOffset = caretRange.startOffset;
      }
    }

    const { prevDoc, nextDoc, editedRange } = commitActiveEdit();
    const adjusted = editedRange
      ? adjustRangeAfterDocChange(
          { startLine, endLine },
          editedRange,
          prevDoc,
          nextDoc,
        )
      : { startLine, endLine };

    if (blockEl.tagName === 'TABLE') {
      setEditingSession(null);
      const detected = findTableAtLine(nextDoc, adjusted.startLine);
      if (detected) {
        setAddingNewBlock(false);
        setTableEditTarget(detected);
        return;
      }
    }

    const matched = compiled.blocks.find(
      (b) => b.startLine === startLine && b.endLine === endLine,
    );
    const kind: EditableBlockKind =
      matched?.kind ??
      (blockEl.classList.contains('md-code-block')
        ? 'code'
        : blockEl.classList.contains('md-callout')
          ? 'callout'
          : blockEl.classList.contains('katex-display')
            ? 'math'
            : 'paragraph');
    const calloutType =
      matched?.calloutType ??
      ((blockEl.getAttribute('data-callout') as CalloutType | null) ||
        undefined);

    const rawBlock = extractLines(nextDoc, adjusted);
    const initialCursor = estimateCursorOffset(
      rawBlock,
      clickedText,
      textOffset,
    );
    beginSessionForRange(
      nextDoc,
      adjusted,
      kind,
      calloutType,
      initialCursor,
    );
  };

  const maxWidthMap: Record<ViewerMaxWidth, string> = {
    narrow: '680px',
    medium: '820px',
    wide: '1040px',
    full: '100%',
  };

  const fontFamilyMap: Record<ViewerFontFamily, string> = {
    sans: '"Pretendard", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", sans-serif',
    serif:
      '"Noto Serif KR", "Batang", "AppleMyungjo", Georgia, "Times New Roman", serif',
    mono: '"JetBrains Mono", "D2Coding", "Fira Code", Consolas, monospace',
  };

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="md-print-container relative h-full w-full overflow-y-auto px-6 py-8 md:px-12"
      style={{ backgroundColor: 'var(--bg-app)' }}
      data-testid="markdown-preview"
    >
      {searchOpen && (
        <ViewerSearchBar
          query={searchQuery}
          activeIndex={totalMatches > 0 ? searchIndex % totalMatches : 0}
          totalMatches={totalMatches}
          onQueryChange={(q) => {
            setSearchQuery(q);
            setSearchIndex(0);
          }}
          onPrev={() =>
            setSearchIndex((idx) =>
              totalMatches > 0 ? (idx - 1 + totalMatches) % totalMatches : 0,
            )
          }
          onNext={() =>
            setSearchIndex((idx) =>
              totalMatches > 0 ? (idx + 1) % totalMatches : 0,
            )
          }
          onClose={() => {
            setSearchQuery('');
            onCloseSearch?.();
          }}
        />
      )}

      <div
        className="md-export-source mx-auto"
        style={{ maxWidth: maxWidthMap[viewerMaxWidth] }}
      >
        {showFrontmatter && compiled.frontmatter && (
          <FrontmatterCard frontmatter={compiled.frontmatter} />
        )}
        <article
          ref={articleRef}
          onClick={handleArticleClick}
          className={`md-prose ${canEditBlocks ? 'is-editable' : ''}`}
          style={{
            fontFamily: fontFamilyMap[viewerFontFamily],
            fontSize: `${viewerFontSize}px`,
            lineHeight: viewerLineHeight,
          }}
        >
          {compiled.content}
        </article>

        {canEditBlocks && (
          <div className="mt-6">
            {addingNewBlock ? (
              <InlineBlockEditor
                initialValue=""
                blockKind="paragraph"
                initialCursor="start"
                placeholder={t('viewEdit.newBlockPlaceholder')}
                onDraftChange={(next) => {
                  newBlockDraftRef.current = next;
                }}
                onApply={(blockText) => {
                  newBlockDraftRef.current = '';
                  if (blockText.trim().length > 0) {
                    onUpdateContent?.(appendNewBlock(content, blockText));
                  }
                  setAddingNewBlock(false);
                }}
                onCancel={() => {
                  newBlockDraftRef.current = '';
                  setAddingNewBlock(false);
                }}
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  commitActiveEdit();
                  newBlockDraftRef.current = '';
                  setEditingSession(null);
                  setTableEditTarget(null);
                  setAddingNewBlock(true);
                }}
                className="md-add-block-btn"
              >
                <Plus className="h-4 w-4" />
                <span>{t('viewEdit.addBlock')}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {tableEditTarget && (
        <TableEditorModal
          mode="edit"
          initialData={tableEditTarget.data}
          onApply={(nextTableMarkdown) => {
            const nextDoc = replaceLines(
              content,
              {
                startLine: tableEditTarget.startLine,
                endLine: tableEditTarget.endLine,
              },
              nextTableMarkdown,
            );
            onUpdateContent?.(nextDoc);
            setTableEditTarget(null);
          }}
          onClose={() => setTableEditTarget(null)}
        />
      )}

      <LightboxModal payload={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
});

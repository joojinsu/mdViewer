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
  extractLines,
  replaceLines,
  appendNewBlock,
  type SourceLineRange,
} from '../../lib/markdown/blockEditor';
import {
  findTableAtLine,
  type DetectedTable,
} from '../../lib/editor/tableParser';
import {
  compileMarkdown,
  type TocItem,
} from '../../lib/markdown/pipeline';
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
  const [editingRange, setEditingRange] = useState<SourceLineRange | null>(
    null,
  );
  const [addingNewBlock, setAddingNewBlock] = useState(false);
  const [tableEditTarget, setTableEditTarget] = useState<DetectedTable | null>(
    null,
  );

  const canEditBlocks = Boolean(isEditable && isViewMode && onUpdateContent);

  useEffect(() => {
    if (!canEditBlocks) {
      setEditingRange(null);
      setAddingNewBlock(false);
      setTableEditTarget(null);
    }
  }, [canEditBlocks]);

  useEffect(() => {
    setEditingRange(null);
    setAddingNewBlock(false);
    setTableEditTarget(null);
  }, [docPath]);

  const handleStartEditBlock = useCallback(
    (range: SourceLineRange) => {
      if (!canEditBlocks) return;
      setAddingNewBlock(false);
      setTableEditTarget(null);
      setEditingRange(range);
    },
    [canEditBlocks],
  );

  const renderInlineEditor = useCallback(
    (range: SourceLineRange) => {
      const initialValue = extractLines(content, range);
      const detectedTable = findTableAtLine(content, range.startLine);
      return (
        <InlineBlockEditor
          initialValue={initialValue}
          rangeLabel={t('viewEdit.lineRange', {
            start: range.startLine,
            end: range.endLine,
          })}
          onApply={(nextBlockText) => {
            if (nextBlockText !== initialValue) {
              const nextDoc = replaceLines(content, range, nextBlockText);
              onUpdateContent?.(nextDoc);
            }
            setEditingRange(null);
          }}
          onCancel={() => setEditingRange(null)}
          onOpenTableModal={
            detectedTable
              ? () => {
                  setEditingRange(null);
                  setTableEditTarget(detectedTable);
                }
              : undefined
          }
        />
      );
    },
    [content, onUpdateContent, t],
  );

  const compiled = useMemo(
    () =>
      compileMarkdown(content, {
        docPath,
        resolvedTheme,
        onToggleCheckbox: isEditable ? onToggleCheckbox : undefined,
        onOpenImageLightbox: (src, alt) =>
          setLightbox({ kind: 'image', src, alt }),
        onOpenMermaidLightbox: (svg, code) =>
          setLightbox({ kind: 'mermaid', svg, code }),
        canEditBlocks,
        editingRange: canEditBlocks ? editingRange : null,
        onStartEditBlock: handleStartEditBlock,
        renderInlineEditor,
      }),
    [
      canEditBlocks,
      content,
      docPath,
      editingRange,
      handleStartEditBlock,
      isEditable,
      onToggleCheckbox,
      renderInlineEditor,
      resolvedTheme,
    ],
  );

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

    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) {
      return;
    }

    const target = event.target as HTMLElement | null;
    if (!target) return;

    if (
      target.closest(
        'a, input, button, img, .md-inline-editor, .md-code-block, .md-mermaid-card, .md-mermaid-error',
      )
    ) {
      return;
    }

    const article = articleRef.current;
    if (!article) return;

    let blockEl: HTMLElement | null = target;
    while (blockEl && blockEl.parentElement !== article) {
      blockEl = blockEl.parentElement;
    }
    if (!blockEl || blockEl === article) return;

    const rawStart = blockEl.getAttribute('data-source-line');
    if (!rawStart) return;
    const startLine = Number.parseInt(rawStart, 10);
    if (!Number.isFinite(startLine)) return;

    const rawEnd = blockEl.getAttribute('data-source-end');
    const parsedEnd = rawEnd ? Number.parseInt(rawEnd, 10) : startLine;
    const endLine = Number.isFinite(parsedEnd) ? parsedEnd : startLine;

    if (blockEl.tagName === 'TABLE') {
      const detected = findTableAtLine(content, startLine);
      if (detected) {
        setEditingRange(null);
        setAddingNewBlock(false);
        setTableEditTarget(detected);
        return;
      }
    }

    setAddingNewBlock(false);
    setTableEditTarget(null);
    setEditingRange({ startLine, endLine });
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
                onApply={(blockText) => {
                  if (blockText.trim().length > 0) {
                    onUpdateContent?.(appendNewBlock(content, blockText));
                  }
                  setAddingNewBlock(false);
                }}
                onCancel={() => setAddingNewBlock(false)}
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditingRange(null);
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

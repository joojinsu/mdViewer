import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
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
import { LightboxModal, type LightboxPayload } from './LightboxModal';
import type { ResolvedTheme } from './MermaidBlock';
import { ViewerSearchBar } from './ViewerSearchBar';

export interface MarkdownPreviewHandle {
  scrollToLine: (line: number) => void;
  scrollToHeading: (id: string) => void;
  getPreviewElement: () => HTMLElement | null;
}

interface MarkdownPreviewProps {
  content: string;
  docPath?: string | null;
  resolvedTheme: ResolvedTheme;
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
    onScrollLine,
    onToggleCheckbox,
    onTocChange,
    onActiveHeadingChange,
    searchOpen = false,
    onCloseSearch,
  },
  ref,
) {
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

  const compiled = useMemo(
    () =>
      compileMarkdown(content, {
        docPath,
        resolvedTheme,
        onToggleCheckbox,
        onOpenImageLightbox: (src, alt) =>
          setLightbox({ kind: 'image', src, alt }),
        onOpenMermaidLightbox: (svg, code) =>
          setLightbox({ kind: 'mermaid', svg, code }),
      }),
    [content, docPath, onToggleCheckbox, resolvedTheme],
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
          className="md-prose"
          style={{
            fontFamily: fontFamilyMap[viewerFontFamily],
            fontSize: `${viewerFontSize}px`,
            lineHeight: viewerLineHeight,
          }}
        >
          {compiled.content}
        </article>
      </div>

      <LightboxModal payload={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
});

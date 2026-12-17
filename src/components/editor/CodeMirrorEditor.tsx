import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Compartment, EditorState } from '@codemirror/state';
import {
  EditorView,
  highlightActiveLine,
  keymap,
  lineNumbers as lineNumbersExt,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from '@codemirror/commands';
import {
  bracketMatching,
  defaultHighlightStyle,
  syntaxHighlighting,
} from '@codemirror/language';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { languages } from '@codemirror/language-data';
import { openSearchPanel, search, searchKeymap } from '@codemirror/search';
import {
  markdownFormattingKeymap,
  replaceRange,
} from '../../lib/editor/markdownCommands';
import {
  filterSlashItems,
  type SlashCommandItem,
} from '../../lib/editor/slashItems';
import { smartListKeymap } from '../../lib/editor/smartList';
import {
  createEmptyTable,
  findTableAtLine,
  type MarkdownTableData,
} from '../../lib/editor/tableParser';
import { useI18n } from '../../i18n';
import { buildPastedImageFileName } from '../../lib/pathUtils';
import { isTauriRuntime, saveImageAsset } from '../../lib/tauriApi';
import { Lock, Pencil } from 'lucide-react';
import { EditorToolbar } from './EditorToolbar';
import { SlashMenu } from './SlashMenu';
import { TableEditorModal } from './TableEditorModal';

export interface CodeMirrorEditorHandle {
  scrollToLine: (line: number) => void;
  focus: () => void;
  openFindReplace: () => void;
}

interface CodeMirrorEditorProps {
  value: string;
  docPath?: string | null;
  assetFolderName?: string;
  fontSize?: number;
  showLineNumbers: boolean;
  wordWrap: boolean;
  readOnly?: boolean;
  onEnableEdit?: () => void;
  onChange: (nextValue: string) => void;
  onCursorChange?: (line: number, col: number) => void;
  onScrollTopLine?: (topLine: number) => void;
  onEnsureSavedPath?: () => Promise<string | null>;
}

interface SlashTriggerState {
  from: number;
  to: number;
  query: string;
  position: { left: number; top: number };
}

interface TableModalState {
  mode: 'create' | 'edit';
  initialData: MarkdownTableData;
  range: { from: number; to: number } | null;
}

const SLASH_TRIGGER_RE = /(^|[\s])(\/([^\s/]*))$/;

const editorTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'var(--bg-app)',
    color: 'var(--text-primary)',
    fontSize: 'var(--editor-font-size, 14.5px)',
  },
  '.cm-scroller': {
    overflow: 'auto',
    fontFamily:
      '"JetBrains Mono", "D2Coding", "Fira Code", Consolas, monospace',
    lineHeight: '1.65',
    padding: '18px 0',
  },
  '.cm-content': {
    padding: '0 22px',
    caretColor: 'var(--accent)',
  },
  '.cm-gutters': {
    backgroundColor: 'var(--bg-app)',
    color: 'var(--text-muted)',
    borderRight: '1px solid var(--border-subtle)',
    paddingRight: '6px',
  },
  '.cm-activeLine': {
    backgroundColor: 'var(--editor-active-line)',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'var(--editor-active-line)',
    color: 'var(--text-primary)',
  },
  '.cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--editor-selection) !important',
  },
  '.cm-cursor': {
    borderLeftColor: 'var(--accent)',
  },
  '&.cm-focused': {
    outline: 'none',
  },
});

export const CodeMirrorEditor = forwardRef<
  CodeMirrorEditorHandle,
  CodeMirrorEditorProps
>(function CodeMirrorEditor(
  {
    value,
    docPath = null,
    assetFolderName = 'assets',
    fontSize = 14.5,
    showLineNumbers,
    wordWrap,
    readOnly = false,
    onEnableEdit,
    onChange,
    onCursorChange,
    onScrollTopLine,
    onEnsureSavedPath,
  },
  ref,
) {
  const { t } = useI18n();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const lineNumCompRef = useRef(new Compartment());
  const wrapCompRef = useRef(new Compartment());
  const readOnlyCompRef = useRef(new Compartment());
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  const [slashState, setSlashState] = useState<SlashTriggerState | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);
  const [isCursorInTable, setIsCursorInTable] = useState(false);
  const [tableModal, setTableModal] = useState<TableModalState | null>(null);

  const callbacksRef = useRef({
    onChange,
    onCursorChange,
    onScrollTopLine,
  });
  callbacksRef.current = { onChange, onCursorChange, onScrollTopLine };

  const filteredSlashItems = useMemo(
    () => (slashState ? filterSlashItems(slashState.query) : []),
    [slashState],
  );

  const getView = useCallback(() => viewRef.current, []);

  const handleOpenFindReplace = useCallback(() => {
    const view = viewRef.current;
    if (!view) return;
    openSearchPanel(view);
    view.focus();
  }, []);

  const handleOpenTableModal = useCallback(() => {
    const view = viewRef.current;
    if (!view) return;
    const head = view.state.selection.main.head;
    const lineNum = view.state.doc.lineAt(head).number;
    const detected = findTableAtLine(view.state.doc.toString(), lineNum);
    if (detected) {
      setTableModal({
        mode: 'edit',
        initialData: detected.data,
        range: { from: detected.from, to: detected.to },
      });
    } else {
      setTableModal({
        mode: 'create',
        initialData: createEmptyTable(3, 2),
        range: null,
      });
    }
  }, []);

  const executeSlashItem = useCallback(
    (item: SlashCommandItem) => {
      const view = viewRef.current;
      if (!view || !slashState) return;
      view.dispatch({
        changes: { from: slashState.from, to: slashState.to, insert: '' },
        selection: { anchor: slashState.from },
      });
      setSlashState(null);
      setSlashIndex(0);
      item.action(view, handleOpenTableModal);
    },
    [handleOpenTableModal, slashState],
  );

  useImperativeHandle(
    ref,
    () => ({
      scrollToLine: (line: number) => {
        const view = viewRef.current;
        if (!view) return;
        const total = view.state.doc.lines;
        const safeLine = Math.min(total, Math.max(1, line));
        const lineInfo = view.state.doc.line(safeLine);
        const block = view.lineBlockAt(lineInfo.from);
        view.scrollDOM.scrollTop = block.top;
      },
      focus: () => {
        viewRef.current?.focus();
      },
      openFindReplace: handleOpenFindReplace,
    }),
    [handleOpenFindReplace],
  );

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        callbacksRef.current.onChange(update.state.doc.toString());
      }
      if (update.selectionSet || update.docChanged) {
        const sel = update.state.selection.main;
        const line = update.state.doc.lineAt(sel.head);
        callbacksRef.current.onCursorChange?.(
          line.number,
          sel.head - line.from + 1,
        );

        const detected = findTableAtLine(
          update.state.doc.toString(),
          line.number,
        );
        setIsCursorInTable(Boolean(detected));

        // Detect `/` slash command trigger
        if (!readOnlyRef.current && sel.empty) {
          const textBeforeCursor = line.text.slice(0, sel.head - line.from);
          const match = SLASH_TRIGGER_RE.exec(textBeforeCursor);
          if (match) {
            const slashFrom = line.from + match.index + match[1].length;
            const query = match[3] ?? '';
            const coords = update.view.coordsAtPos(sel.head);
            if (coords) {
              setSlashState((prev) => {
                if (!prev || prev.query !== query) {
                  setSlashIndex(0);
                }
                return {
                  from: slashFrom,
                  to: sel.head,
                  query,
                  position: { left: coords.left, top: coords.bottom + 6 },
                };
              });
              return;
            }
          }
        }
        setSlashState(null);
      }
    });

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumCompRef.current.of(showLineNumbers ? lineNumbersExt() : []),
        wrapCompRef.current.of(wordWrap ? EditorView.lineWrapping : []),
        readOnlyCompRef.current.of([
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
        ]),
        highlightActiveLine(),
        bracketMatching(),
        history(),
        search({ top: true }),
        markdown({ base: markdownLanguage, codeLanguages: languages }),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        smartListKeymap,
        markdownFormattingKeymap,
        keymap.of([
          ...defaultKeymap,
          ...historyKeymap,
          ...searchKeymap,
          indentWithTab,
        ]),
        editorTheme,
        updateListener,
      ],
    });

    const view = new EditorView({
      state,
      parent: host,
    });
    viewRef.current = view;

    const handleScroll = () => {
      const topBlock = view.lineBlockAtHeight(view.scrollDOM.scrollTop);
      const line = view.state.doc.lineAt(topBlock.from).number;
      callbacksRef.current.onScrollTopLine?.(line);
      setSlashState(null);
    };

    view.scrollDOM.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      view.scrollDOM.removeEventListener('scroll', handleScroll);
      view.destroy();
      viewRef.current = null;
    };
    // Initialize editor instance once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Synchronize external value changes (e.g. tab switch, file load, checkbox toggle)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== value) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: value },
      });
    }
  }, [value]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: lineNumCompRef.current.reconfigure(
        showLineNumbers ? lineNumbersExt() : [],
      ),
    });
  }, [showLineNumbers]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: wrapCompRef.current.reconfigure(
        wordWrap ? EditorView.lineWrapping : [],
      ),
    });
  }, [wordWrap]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: readOnlyCompRef.current.reconfigure([
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
      ]),
    });
    if (readOnly) {
      setSlashState(null);
      setTableModal(null);
    }
  }, [readOnly]);

  const handleKeyDownCapture = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!slashState) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setSlashState(null);
      return;
    }

    if (filteredSlashItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      setSlashIndex((idx) => (idx + 1) % filteredSlashItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      setSlashIndex(
        (idx) =>
          (idx - 1 + filteredSlashItems.length) % filteredSlashItems.length,
      );
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      const safeIdx = Math.min(slashIndex, filteredSlashItems.length - 1);
      executeSlashItem(filteredSlashItems[safeIdx]);
    }
  };

  const handleApplyTable = (markdownTable: string) => {
    const view = viewRef.current;
    if (!view || !tableModal) return;

    if (tableModal.range) {
      replaceRange(
        view,
        tableModal.range.from,
        tableModal.range.to,
        markdownTable,
      );
    } else {
      const sel = view.state.selection.main;
      const line = view.state.doc.lineAt(sel.head);
      const needsLeadingNewline = line.text.trim().length > 0;
      const insertText = `${needsLeadingNewline ? '\n\n' : ''}${markdownTable}\n`;
      replaceRange(view, sel.from, sel.to, insertText);
    }
    setTableModal(null);
  };

  const insertImageFiles = async (files: File[]) => {
    const view = viewRef.current;
    if (!view || files.length === 0) return;

    try {
      if (isTauriRuntime()) {
        let targetDocPath = docPath;
        if (!targetDocPath) {
          targetDocPath = (await onEnsureSavedPath?.()) ?? null;
        }
        if (!targetDocPath) {
          window.alert(t('assets.saveDocFirst'));
          return;
        }

        const snippets: string[] = [];
        for (const file of files) {
          const buf = await file.arrayBuffer();
          const fileName = buildPastedImageFileName(file.name, file.type);
          const saved = await saveImageAsset(
            targetDocPath,
            assetFolderName,
            fileName,
            Array.from(new Uint8Array(buf)),
          );
          const alt = saved.relativePath.split('/').pop() ?? 'image';
          snippets.push(`![${alt}](${saved.relativePath})`);
        }

        const sel = view.state.selection.main;
        replaceRange(view, sel.from, sel.to, snippets.join('\n'));
        return;
      }

      // Browser preview fallback: embed as data URL
      const snippets: string[] = [];
      for (const file of files) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
        const alt = file.name || 'image';
        snippets.push(`![${alt}](${dataUrl})`);
      }
      const sel = view.state.selection.main;
      replaceRange(view, sel.from, sel.to, snippets.join('\n'));
    } catch (err) {
      window.alert(t('assets.pasteFailed', { message: String(err) }));
    }
  };

  const handlePasteCapture = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (readOnly) return;
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageFiles = items
      .filter((item) => item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((f): f is File => f !== null);

    if (imageFiles.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      void insertImageFiles(imageFiles);
    }
  };

  const handleDropCapture = (e: React.DragEvent<HTMLDivElement>) => {
    if (readOnly) return;
    const files = Array.from(e.dataTransfer?.files ?? []).filter((f) =>
      f.type.startsWith('image/'),
    );
    if (files.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      void insertImageFiles(files);
    }
  };

  return (
    <div
      className="no-print relative flex h-full w-full flex-col overflow-hidden"
      style={{ ['--editor-font-size' as string]: `${fontSize}px` }}
      onKeyDownCapture={handleKeyDownCapture}
      onPasteCapture={handlePasteCapture}
      onDropCapture={handleDropCapture}
    >
      {readOnly ? (
        <div
          className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-1.5 text-xs"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
          data-testid="editor-readonly-banner"
        >
          <span className="flex items-center gap-1.5 truncate">
            <Lock className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
            <span className="truncate">{t('editor.readOnlyBanner')}</span>
          </span>
          {onEnableEdit && (
            <button
              type="button"
              onClick={onEnableEdit}
              className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <Pencil className="h-3 w-3" />
              <span>{t('editor.switchToEdit')}</span>
            </button>
          )}
        </div>
      ) : (
        <EditorToolbar
          getView={getView}
          isCursorInTable={isCursorInTable}
          onOpenTableModal={handleOpenTableModal}
          onOpenFindReplace={handleOpenFindReplace}
        />
      )}

      <div
        ref={hostRef}
        className="min-h-0 flex-1 overflow-hidden"
        data-testid="codemirror-host"
      />

      {slashState && (
        <SlashMenu
          items={filteredSlashItems}
          activeIndex={Math.min(
            slashIndex,
            Math.max(0, filteredSlashItems.length - 1),
          )}
          position={slashState.position}
          onSelect={executeSlashItem}
          onHoverIndex={setSlashIndex}
        />
      )}

      {tableModal && (
        <TableEditorModal
          initialData={tableModal.initialData}
          mode={tableModal.mode}
          onApply={handleApplyTable}
          onClose={() => {
            setTableModal(null);
            viewRef.current?.focus();
          }}
        />
      )}
    </div>
  );
});

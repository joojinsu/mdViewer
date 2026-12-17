import { useEffect, useRef, useState } from 'react';
import type { EditorView } from '@codemirror/view';
import {
  Bold,
  CheckSquare,
  ChevronDown,
  Code,
  FileCode2,
  GitBranch,
  Image,
  Italic,
  Link,
  List,
  ListOrdered,
  MessageSquarePlus,
  Minus,
  Quote,
  Search,
  Sigma,
  Strikethrough,
  Table2,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  insertCallout,
  insertCodeBlock,
  insertHorizontalRule,
  insertImage,
  insertLink,
  insertMathBlock,
  insertMermaid,
  setHeadingLevel,
  toggleLinePrefix,
  wrapSelection,
} from '../../lib/editor/markdownCommands';
import type { CalloutType } from '../../lib/markdown/remarkCallout';

interface EditorToolbarProps {
  getView: () => EditorView | null;
  isCursorInTable: boolean;
  onOpenTableModal: () => void;
  onOpenFindReplace: () => void;
}

const CALLOUT_TYPES: CalloutType[] = [
  'note',
  'tip',
  'important',
  'warning',
  'caution',
];

export function EditorToolbar({
  getView,
  isCursorInTable,
  onOpenTableModal,
  onOpenFindReplace,
}: EditorToolbarProps) {
  const { t } = useI18n();
  const [openMenu, setOpenMenu] = useState<'callout' | 'mermaid' | null>(null);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (!menuWrapRef.current?.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [openMenu]);

  const run = (fn: (view: EditorView) => void) => {
    const view = getView();
    if (!view) return;
    fn(view);
  };

  return (
    <div ref={menuWrapRef} className="relative">
      <div className="md-editor-toolbar">
        {/* Headings */}
        <button
          type="button"
          onClick={() => run((v) => setHeadingLevel(v, 1))}
          title={t('editorToolbar.h1')}
          className="md-editor-tool-btn font-bold"
        >
          H1
        </button>
        <button
          type="button"
          onClick={() => run((v) => setHeadingLevel(v, 2))}
          title={t('editorToolbar.h2')}
          className="md-editor-tool-btn font-bold"
        >
          H2
        </button>
        <button
          type="button"
          onClick={() => run((v) => setHeadingLevel(v, 3))}
          title={t('editorToolbar.h3')}
          className="md-editor-tool-btn font-bold"
        >
          H3
        </button>

        <span className="md-editor-tool-sep" />

        {/* Inline formatting */}
        <button
          type="button"
          onClick={() =>
            run((v) => wrapSelection(v, '**', '**', '굵은 텍스트'))
          }
          title={t('editorToolbar.bold')}
          className="md-editor-tool-btn"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => run((v) => wrapSelection(v, '*', '*', '기울임'))}
          title={t('editorToolbar.italic')}
          className="md-editor-tool-btn"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => run((v) => wrapSelection(v, '~~', '~~', '취소선'))}
          title={t('editorToolbar.strike')}
          className="md-editor-tool-btn"
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => run((v) => wrapSelection(v, '`', '`', 'code'))}
          title={t('editorToolbar.inlineCode')}
          className="md-editor-tool-btn"
        >
          <Code className="h-3.5 w-3.5" />
        </button>

        <span className="md-editor-tool-sep" />

        {/* Lists & Quote */}
        <button
          type="button"
          onClick={() => run((v) => toggleLinePrefix(v, '> '))}
          title={t('editorToolbar.quote')}
          className="md-editor-tool-btn"
        >
          <Quote className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => run((v) => toggleLinePrefix(v, '- '))}
          title={t('editorToolbar.ul')}
          className="md-editor-tool-btn"
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => run((v) => toggleLinePrefix(v, '1. '))}
          title={t('editorToolbar.ol')}
          className="md-editor-tool-btn"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => run((v) => toggleLinePrefix(v, '- [ ] '))}
          title={t('editorToolbar.task')}
          className="md-editor-tool-btn"
        >
          <CheckSquare className="h-3.5 w-3.5" />
        </button>

        <span className="md-editor-tool-sep" />

        {/* Links, Code, Math, Table, Callout, Mermaid */}
        <button
          type="button"
          onClick={() => run(insertLink)}
          title={t('editorToolbar.link')}
          className="md-editor-tool-btn"
        >
          <Link className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => run(insertImage)}
          title={t('editorToolbar.image')}
          className="md-editor-tool-btn"
        >
          <Image className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => run((v) => insertCodeBlock(v, 'ts'))}
          title={t('editorToolbar.codeBlock')}
          className="md-editor-tool-btn"
        >
          <FileCode2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => run(insertMathBlock)}
          title={t('editorToolbar.math')}
          className="md-editor-tool-btn"
        >
          <Sigma className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenTableModal}
          title={
            isCursorInTable
              ? t('editorToolbar.tableEdit')
              : t('editorToolbar.tableInsert')
          }
          className={`md-editor-tool-btn ${
            isCursorInTable ? 'md-editor-tool-btn-active' : ''
          }`}
        >
          <Table2 className="h-3.5 w-3.5" />
          {isCursorInTable && (
            <span className="hidden sm:inline">
              {t('editorToolbar.tableEdit')}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() =>
            setOpenMenu((prev) => (prev === 'callout' ? null : 'callout'))
          }
          title={t('editorToolbar.callout')}
          className={`md-editor-tool-btn ${
            openMenu === 'callout' ? 'md-editor-tool-btn-active' : ''
          }`}
        >
          <MessageSquarePlus className="h-3.5 w-3.5" />
          <ChevronDown className="h-3 w-3 opacity-70" />
        </button>

        <button
          type="button"
          onClick={() =>
            setOpenMenu((prev) => (prev === 'mermaid' ? null : 'mermaid'))
          }
          title={t('editorToolbar.mermaid')}
          className={`md-editor-tool-btn ${
            openMenu === 'mermaid' ? 'md-editor-tool-btn-active' : ''
          }`}
        >
          <GitBranch className="h-3.5 w-3.5" />
          <ChevronDown className="h-3 w-3 opacity-70" />
        </button>

        <button
          type="button"
          onClick={() => run(insertHorizontalRule)}
          title={t('editorToolbar.divider')}
          className="md-editor-tool-btn"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <div className="ml-auto flex items-center">
          <button
            type="button"
            onClick={onOpenFindReplace}
            title={t('editorToolbar.findReplace')}
            className="md-editor-tool-btn"
          >
            <Search className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Dropdown menus rendered outside overflow-x container */}
      {openMenu === 'callout' && (
        <div
          className="absolute top-9 right-12 z-30 w-44 rounded-lg border p-1 shadow-lg"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
          }}
        >
          {CALLOUT_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => {
                run((v) => insertCallout(v, type));
                setOpenMenu(null);
              }}
              className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--text-primary)' }}
            >
              <span>{t(`callout.${type}`)}</span>
              <span
                className="font-mono text-[10px] uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                [!{type}]
              </span>
            </button>
          ))}
        </div>
      )}

      {openMenu === 'mermaid' && (
        <div
          className="absolute top-9 right-6 z-30 w-44 rounded-lg border p-1 shadow-lg"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <button
            type="button"
            onClick={() => {
              run((v) => insertMermaid(v, 'flowchart'));
              setOpenMenu(null);
            }}
            className="w-full rounded-md px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--text-primary)' }}
          >
            {t('editorToolbar.mermaidFlow')}
          </button>
          <button
            type="button"
            onClick={() => {
              run((v) => insertMermaid(v, 'sequence'));
              setOpenMenu(null);
            }}
            className="w-full rounded-md px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--text-primary)' }}
          >
            {t('editorToolbar.mermaidSeq')}
          </button>
        </div>
      )}
    </div>
  );
}

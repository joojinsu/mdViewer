import {
  createContext,
  isValidElement,
  useContext,
  type AnchorHTMLAttributes,
  type ImgHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
import yaml from 'js-yaml';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkFrontmatter from 'remark-frontmatter';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeSlug from 'rehype-slug';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import { toJsxRuntime } from 'hast-util-to-jsx-runtime';
import { visit } from 'unist-util-visit';
import { rehypeSourceLine } from './rehypeSourceLine';
import { remarkCallout, type CalloutType } from './remarkCallout';
import { openExternalUrl, resolveImageSrc } from '../tauriApi';
import { CalloutBlock } from '../../components/viewer/CalloutBlock';
import { CodeBlock } from '../../components/viewer/CodeBlock';
import {
  MermaidBlock,
  type ResolvedTheme,
} from '../../components/viewer/MermaidBlock';
import type { SourceLineRange } from './blockEditor';

export interface TocItem {
  id: string;
  text: string;
  depth: number;
  line: number;
}

export interface FrontmatterInfo {
  raw: string;
  data: Record<string, unknown> | null;
  parseError?: string;
}

export interface MarkdownRenderCallbacks {
  docPath?: string | null;
  onToggleCheckbox?: (line: number) => void;
  onOpenImageLightbox?: (src: string, alt?: string) => void;
  onOpenMermaidLightbox?: (svg: string, code: string) => void;
  resolvedTheme?: ResolvedTheme;
  canEditBlocks?: boolean;
  editingRange?: SourceLineRange | null;
  onStartEditBlock?: (range: SourceLineRange) => void;
  renderInlineEditor?: (range: SourceLineRange) => ReactNode;
}

export type EditableBlockKind =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'h5'
  | 'h6'
  | 'code'
  | 'mermaid'
  | 'callout'
  | 'blockquote'
  | 'math'
  | 'table'
  | 'list'
  | 'hr'
  | 'paragraph';

export interface EditableBlockMeta {
  startLine: number;
  endLine: number;
  kind: EditableBlockKind;
  calloutType?: CalloutType;
}

export interface CompiledMarkdownResult {
  content: ReactNode;
  toc: TocItem[];
  frontmatter: FrontmatterInfo | null;
  blocks: EditableBlockMeta[];
}

type SanitizeSchema = NonNullable<Parameters<typeof rehypeSanitize>[0]>;

const sanitizeSchema: SanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    '*': [
      ...(defaultSchema.attributes?.['*'] ?? []),
      'dataSourceLine',
      'dataSourceEnd',
      'data-source-line',
      'data-source-end',
      'dataCallout',
      'dataCalloutTitle',
      'data-callout',
      'data-callout-title',
    ],
    code: [
      ...(defaultSchema.attributes?.code ?? []),
      ['className', /^(language-[\w+-]+|math-inline|math-display)$/] as [
        string,
        RegExp,
      ],
    ],
    span: [
      ...(defaultSchema.attributes?.span ?? []),
      ['className', /^(math-inline|math-display)$/] as [string, RegExp],
    ],
    div: [
      ...(defaultSchema.attributes?.div ?? []),
      ['className', /^(math-inline|math-display)$/] as [string, RegExp],
    ],
    ul: [
      ...(defaultSchema.attributes?.ul ?? []),
      ['className', 'contains-task-list'] as [string, string],
    ],
    li: [
      ...(defaultSchema.attributes?.li ?? []),
      ['className', 'task-list-item'] as [string, string],
    ],
    input: [
      ...(defaultSchema.attributes?.input ?? []),
      ['type', 'checkbox'] as [string, string],
      'checked',
      'disabled',
    ],
  },
};

function hasClass(node: HastTextOrElement, target: string): boolean {
  const classes = node.properties?.className;
  if (Array.isArray(classes)) {
    return classes.some((item) => String(item) === target);
  }
  if (typeof classes === 'string') {
    return classes.split(/\s+/).includes(target);
  }
  return false;
}

interface MathRangeEntry {
  start?: number;
  end?: number;
}

function rehypeCaptureMathSourceLines() {
  return (tree: unknown) => {
    const root = tree as {
      data?: { mathDisplayRanges?: MathRangeEntry[] };
    };
    const ranges: MathRangeEntry[] = [];
    visit(tree as never, 'element', (node: HastTextOrElement) => {
      if (node.tagName !== 'pre') return;
      const firstChild = node.children?.[0];
      if (
        !firstChild ||
        firstChild.type !== 'element' ||
        firstChild.tagName !== 'code' ||
        (!hasClass(firstChild, 'math-display') &&
          !hasClass(firstChild, 'language-math'))
      ) {
        return;
      }
      ranges.push({
        start: parseSourceNumber(node.properties?.dataSourceLine),
        end: parseSourceNumber(node.properties?.dataSourceEnd),
      });
    });
    root.data = root.data ?? {};
    root.data.mathDisplayRanges = ranges;
  };
}

function rehypeRestoreMathSourceLines() {
  return (tree: unknown) => {
    const root = tree as {
      data?: { mathDisplayRanges?: MathRangeEntry[] };
    };
    const ranges = root.data?.mathDisplayRanges;
    if (!ranges || ranges.length === 0) return;

    visit(tree as never, 'element', (node: HastTextOrElement) => {
      if (!hasClass(node, 'katex-display')) return;
      if (node.properties?.dataSourceLine !== undefined) return;
      const next = ranges.shift();
      if (!next || next.start === undefined) return;
      node.properties = node.properties ?? {};
      node.properties.dataSourceLine = next.start;
      node.properties.dataSourceEnd = next.end ?? next.start;
    });
  };
}

const markdownProcessor = unified()
  .use(remarkParse)
  .use(remarkFrontmatter, ['yaml'])
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkCallout)
  .use(remarkRehype)
  .use(rehypeSourceLine)
  .use(rehypeSanitize, sanitizeSchema)
  .use(rehypeSlug)
  .use(rehypeCaptureMathSourceLines)
  .use(rehypeKatex, { strict: false, throwOnError: false })
  .use(rehypeRestoreMathSourceLines)
  .use(rehypeHighlight, { detect: true, ignoreMissing: true });

interface MdastYamlNode {
  type: string;
  value?: string;
}

function extractFrontmatter(mdast: {
  children?: MdastYamlNode[];
}): FrontmatterInfo | null {
  const yamlNode = mdast.children?.find((node) => node.type === 'yaml');
  if (!yamlNode || typeof yamlNode.value !== 'string') return null;

  const raw = yamlNode.value;
  try {
    const parsed = yaml.load(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { raw, data: parsed as Record<string, unknown> };
    }
    if (parsed === null || parsed === undefined) {
      return { raw, data: {} };
    }
    return { raw, data: { value: parsed } };
  } catch (err) {
    return {
      raw,
      data: null,
      parseError: err instanceof Error ? err.message : String(err),
    };
  }
}

interface HastTextOrElement {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastTextOrElement[];
}

function extractHastText(node: HastTextOrElement): string {
  if (node.type === 'text') return node.value ?? '';
  if (!node.children) return '';
  return node.children.map(extractHastText).join('');
}

function extractTocFromHast(hast: unknown): TocItem[] {
  const items: TocItem[] = [];
  visit(hast as never, 'element', (node: HastTextOrElement) => {
    if (!node.tagName || !/^h[1-6]$/.test(node.tagName)) return;
    const depth = Number.parseInt(node.tagName.slice(1), 10);
    const id =
      typeof node.properties?.id === 'string' ? node.properties.id : '';
    const rawLine = node.properties?.dataSourceLine;
    const line =
      typeof rawLine === 'number'
        ? rawLine
        : Number.parseInt(String(rawLine ?? '1'), 10) || 1;
    const text = extractHastText(node).trim();
    if (text && id) {
      items.push({ id, text, depth, line });
    }
  });
  return items;
}

function extractReactText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractReactText).join('');
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractReactText(node.props.children);
  }
  return '';
}

export function compileMarkdownToHast(markdown: string) {
  const mdast = markdownProcessor.parse(markdown);
  return markdownProcessor.runSync(mdast);
}

function stripKeyProp<T extends object>(props: T): Omit<T, 'key'> {
  const clean: Record<string, unknown> = {};
  for (const propName of Object.keys(props)) {
    if (propName !== 'key') {
      clean[propName] = (props as Record<string, unknown>)[propName];
    }
  }
  return clean as Omit<T, 'key'>;
}

function SafeAnchor(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const withoutKey = stripKeyProp(props);
  const { href, children, onClick, ...rest } = withoutKey;

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (!href) return;

    if (href.startsWith('#')) {
      e.preventDefault();
      const targetId = decodeURIComponent(href.slice(1));
      const el = document.getElementById(targetId);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) {
      e.preventDefault();
      void openExternalUrl(href);
    }
  };

  return jsx('a', {
    ...rest,
    href,
    onClick: handleClick,
    children,
  });
}

function parseSourceNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

const EMPTY_CALLBACKS: MarkdownRenderCallbacks = {};
const MarkdownRenderContext =
  createContext<MarkdownRenderCallbacks>(EMPTY_CALLBACKS);

function MarkdownBlockquote(
  props: React.BlockquoteHTMLAttributes<HTMLQuoteElement> & {
    'data-callout'?: string;
    'data-callout-title'?: string;
    'data-source-line'?: number | string;
    'data-source-end'?: number | string;
  },
) {
  const rest = stripKeyProp(props);
  const calloutType = rest['data-callout'] as CalloutType | undefined;
  const sourceLine = parseSourceNumber(rest['data-source-line']);
  const sourceEnd = parseSourceNumber(rest['data-source-end']);
  if (calloutType) {
    return jsx(CalloutBlock, {
      type: calloutType,
      title: rest['data-callout-title'],
      sourceLine,
      sourceEnd,
      children: rest.children,
    });
  }
  return jsx('blockquote', rest);
}

function MarkdownPre(
  props: React.HTMLAttributes<HTMLPreElement> & {
    'data-source-line'?: number | string;
    'data-source-end'?: number | string;
  },
) {
  const callbacks = useContext(MarkdownRenderContext);
  const rest = stripKeyProp(props);
  const sourceLine = parseSourceNumber(rest['data-source-line']);
  const sourceEnd = parseSourceNumber(rest['data-source-end']);
  const onEditBlock =
    callbacks.canEditBlocks &&
    callbacks.onStartEditBlock &&
    sourceLine !== undefined
      ? () =>
          callbacks.onStartEditBlock?.({
            startLine: sourceLine,
            endLine: sourceEnd ?? sourceLine,
          })
      : undefined;

  const child = Array.isArray(rest.children)
    ? rest.children[0]
    : rest.children;

  if (
    isValidElement<{ className?: string; children?: ReactNode }>(child) &&
    child.type === 'code'
  ) {
    const className = child.props.className ?? '';
    const rawCode = extractReactText(child.props.children).replace(/\n$/, '');

    if (className.includes('language-mermaid')) {
      return jsx(MermaidBlock, {
        code: rawCode,
        theme: callbacks.resolvedTheme ?? 'light',
        sourceLine,
        sourceEnd,
        onEditBlock,
        onOpenLightbox: callbacks.onOpenMermaidLightbox,
      });
    }

    // Skip special CodeBlock wrapper for display math if any pre wraps it
    if (!className.includes('math-display')) {
      const langMatch = /language-([a-zA-Z0-9_+-]+)/.exec(className);
      const language = langMatch?.[1];
      return jsx(CodeBlock, {
        language,
        rawCode,
        sourceLine,
        sourceEnd,
        onEditBlock,
        children: rest.children,
      });
    }
  }

  return jsx('pre', rest);
}

function MarkdownInput(
  props: InputHTMLAttributes<HTMLInputElement> & {
    'data-source-line'?: number | string;
  },
) {
  const callbacks = useContext(MarkdownRenderContext);
  const withoutKey = stripKeyProp(props);
  const {
    type,
    checked,
    disabled: _disabled,
    'data-source-line': rawLine,
    ...rest
  } = withoutKey;

  const line =
    rawLine !== undefined ? Number.parseInt(String(rawLine), 10) : NaN;

  if (type === 'checkbox' && Number.isFinite(line)) {
    if (callbacks.onToggleCheckbox) {
      return jsx('input', {
        ...rest,
        type: 'checkbox',
        checked: Boolean(checked),
        disabled: false,
        className: 'cursor-pointer',
        onChange: () => callbacks.onToggleCheckbox?.(line),
      });
    }
    return jsx('input', {
      ...rest,
      type: 'checkbox',
      checked: Boolean(checked),
      disabled: true,
    });
  }

  return jsx('input', withoutKey);
}

function MarkdownImg(props: ImgHTMLAttributes<HTMLImageElement>) {
  const callbacks = useContext(MarkdownRenderContext);
  const withoutKey = stripKeyProp(props);
  const { src, alt, className, onClick, ...rest } = withoutKey;
  const resolvedSrc = src ? resolveImageSrc(src, callbacks.docPath) : src;
  return jsx('img', {
    ...rest,
    src: resolvedSrc,
    alt,
    'data-raw-src': src,
    className: [className, 'cursor-zoom-in'].filter(Boolean).join(' '),
    onClick: (e: React.MouseEvent<HTMLImageElement>) => {
      onClick?.(e);
      if (resolvedSrc && callbacks.onOpenImageLightbox) {
        callbacks.onOpenImageLightbox(resolvedSrc, alt);
      }
    },
  });
}

const STABLE_COMPONENTS = {
  a: SafeAnchor,
  blockquote: MarkdownBlockquote,
  pre: MarkdownPre,
  input: MarkdownInput,
  img: MarkdownImg,
};

function classifyEditableBlock(node: HastTextOrElement): EditableBlockKind {
  const tag = node.tagName;
  if (
    tag === 'h1' ||
    tag === 'h2' ||
    tag === 'h3' ||
    tag === 'h4' ||
    tag === 'h5' ||
    tag === 'h6'
  ) {
    return tag;
  }
  if (tag === 'blockquote') {
    return node.properties?.dataCallout ? 'callout' : 'blockquote';
  }
  if (tag === 'pre') {
    const firstChild = node.children?.[0];
    if (
      firstChild &&
      firstChild.type === 'element' &&
      hasClass(firstChild, 'language-mermaid')
    ) {
      return 'mermaid';
    }
    return 'code';
  }
  if (tag === 'table') return 'table';
  if (tag === 'ul' || tag === 'ol') return 'list';
  if (tag === 'hr') return 'hr';
  if (hasClass(node, 'katex-display')) return 'math';
  return 'paragraph';
}

function extractEditableBlocksFromHast(hast: unknown): EditableBlockMeta[] {
  const children = (hast as { children?: HastTextOrElement[] }).children;
  if (!Array.isArray(children)) return [];

  const blocks: EditableBlockMeta[] = [];
  for (const child of children) {
    if (child.type !== 'element') continue;
    const startLine = parseSourceNumber(child.properties?.dataSourceLine);
    if (startLine === undefined) continue;
    const endLine =
      parseSourceNumber(child.properties?.dataSourceEnd) ?? startLine;
    const kind = classifyEditableBlock(child);
    const calloutType =
      typeof child.properties?.dataCallout === 'string'
        ? (child.properties.dataCallout as CalloutType)
        : undefined;
    blocks.push({ startLine, endLine, kind, calloutType });
  }
  return blocks;
}

export function compileMarkdown(
  markdown: string,
  callbacks?: MarkdownRenderCallbacks,
): CompiledMarkdownResult {
  const mdast = markdownProcessor.parse(markdown);
  const frontmatter = extractFrontmatter(
    mdast as unknown as { children?: MdastYamlNode[] },
  );
  const hast = markdownProcessor.runSync(mdast);
  const toc = extractTocFromHast(hast);
  const blocks = extractEditableBlocksFromHast(hast);

  const renderHast = (tree: unknown) =>
    toJsxRuntime(tree as never, {
      Fragment,
      jsx: jsx as never,
      jsxs: jsxs as never,
      components: STABLE_COMPONENTS as never,
    });

  let renderedContent: ReactNode;
  const editingRange = callbacks?.editingRange;
  const hastChildren = (hast as unknown as { children?: HastTextOrElement[] })
    .children;

  if (
    editingRange &&
    callbacks?.renderInlineEditor &&
    Array.isArray(hastChildren)
  ) {
    const matchIndex = hastChildren.findIndex((child) => {
      if (child.type !== 'element') return false;
      const startLine = parseSourceNumber(child.properties?.dataSourceLine);
      const endLine =
        parseSourceNumber(child.properties?.dataSourceEnd) ?? startLine;
      return (
        startLine === editingRange.startLine &&
        endLine === editingRange.endLine
      );
    });

    if (matchIndex !== -1) {
      const beforeTree = { type: 'root', children: hastChildren.slice(0, matchIndex) };
      const afterTree = { type: 'root', children: hastChildren.slice(matchIndex + 1) };
      renderedContent = jsxs(Fragment, {
        children: [
          renderHast(beforeTree),
          callbacks.renderInlineEditor(editingRange),
          renderHast(afterTree),
        ],
      });
    } else {
      renderedContent = renderHast(hast);
    }
  } else {
    renderedContent = renderHast(hast);
  }

  const content = jsx(MarkdownRenderContext.Provider, {
    value: callbacks ?? EMPTY_CALLBACKS,
    children: renderedContent,
  });

  return { content, toc, frontmatter, blocks };
}

export function renderMarkdownToReact(
  markdown: string,
  callbacks?: MarkdownRenderCallbacks,
): ReactNode {
  return compileMarkdown(markdown, callbacks).content;
}

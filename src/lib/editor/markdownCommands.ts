import { openSearchPanel } from '@codemirror/search';
import { keymap, type EditorView } from '@codemirror/view';
import type { CalloutType } from '../markdown/remarkCallout';

/**
 * Wraps the current selection with `prefix`/`suffix` (or toggles them off if already wrapped).
 * When selection is empty, inserts `placeholder` between markers and selects it.
 */
export function wrapSelection(
  view: EditorView,
  prefix: string,
  suffix: string,
  placeholder = 'text',
): boolean {
  const { state } = view;
  const { from, to, empty } = state.selection.main;

  if (empty) {
    const insert = `${prefix}${placeholder}${suffix}`;
    view.dispatch({
      changes: { from, to, insert },
      selection: {
        anchor: from + prefix.length,
        head: from + prefix.length + placeholder.length,
      },
    });
    view.focus();
    return true;
  }

  const selected = state.doc.sliceString(from, to);
  const before =
    from >= prefix.length ? state.doc.sliceString(from - prefix.length, from) : '';
  const after = state.doc.sliceString(to, to + suffix.length);

  if (before === prefix && after === suffix) {
    view.dispatch({
      changes: {
        from: from - prefix.length,
        to: to + suffix.length,
        insert: selected,
      },
      selection: {
        anchor: from - prefix.length,
        head: to - prefix.length,
      },
    });
    view.focus();
    return true;
  }

  view.dispatch({
    changes: { from, to, insert: `${prefix}${selected}${suffix}` },
    selection: {
      anchor: from + prefix.length,
      head: to + prefix.length,
    },
  });
  view.focus();
  return true;
}

/**
 * Sets or toggles a Markdown ATX heading (`#`..`###`) on the current line.
 */
export function setHeadingLevel(view: EditorView, level: 1 | 2 | 3): boolean {
  const { state } = view;
  const line = state.doc.lineAt(state.selection.main.head);
  const existing = /^(#{1,6})\s+/.exec(line.text);
  const targetPrefix = `${'#'.repeat(level)} `;

  if (existing && existing[1].length === level) {
    view.dispatch({
      changes: { from: line.from, to: line.from + existing[0].length, insert: '' },
    });
  } else if (existing) {
    view.dispatch({
      changes: {
        from: line.from,
        to: line.from + existing[0].length,
        insert: targetPrefix,
      },
    });
  } else {
    view.dispatch({
      changes: { from: line.from, to: line.from, insert: targetPrefix },
      selection: { anchor: state.selection.main.head + targetPrefix.length },
    });
  }

  view.focus();
  return true;
}

/**
 * Toggles a line-start prefix (e.g. `> `, `- `, `1. `, `- [ ] `) across selected lines.
 */
export function toggleLinePrefix(view: EditorView, prefix: string): boolean {
  const { state } = view;
  const { from, to } = state.selection.main;
  const startLine = state.doc.lineAt(from).number;
  const endLine = state.doc.lineAt(to).number;

  const lines: string[] = [];
  for (let n = startLine; n <= endLine; n++) {
    lines.push(state.doc.line(n).text);
  }

  const allHave = lines.every((l) => l.startsWith(prefix));
  const updated = lines
    .map((l) => (allHave ? l.slice(prefix.length) : `${prefix}${l}`))
    .join('\n');

  const rangeFrom = state.doc.line(startLine).from;
  const rangeTo = state.doc.line(endLine).to;
  const keepRange = !state.selection.main.empty && startLine !== endLine;

  view.dispatch({
    changes: { from: rangeFrom, to: rangeTo, insert: updated },
    selection: keepRange
      ? { anchor: rangeFrom, head: rangeFrom + updated.length }
      : { anchor: rangeFrom + updated.length },
  });
  view.focus();
  return true;
}

export function insertLink(view: EditorView): boolean {
  const { state } = view;
  const { from, to, empty } = state.selection.main;
  const label = empty ? '링크 텍스트' : state.doc.sliceString(from, to);
  const url = 'https://';
  const insert = `[${label}](${url})`;
  const urlStart = from + label.length + 3;

  view.dispatch({
    changes: { from, to, insert },
    selection: empty
      ? { anchor: from + 1, head: from + 1 + label.length }
      : { anchor: urlStart, head: urlStart + url.length },
  });
  view.focus();
  return true;
}

export function insertImage(view: EditorView): boolean {
  const { state } = view;
  const { from, to } = state.selection.main;
  const alt = '이미지 설명';
  const url = 'https://';
  const insert = `![${alt}](${url})`;
  const urlStart = from + alt.length + 4;

  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: urlStart, head: urlStart + url.length },
  });
  view.focus();
  return true;
}

export function insertCodeBlock(view: EditorView, language = ''): boolean {
  const { state } = view;
  const { from, to } = state.selection.main;
  const selected = state.doc.sliceString(from, to);
  const header = `\`\`\`${language}\n`;
  const body = selected || '';
  const footer = `\n\`\`\``;
  const insert = `${header}${body}${footer}`;
  const cursorPos = from + header.length;

  view.dispatch({
    changes: { from, to, insert },
    selection: selected
      ? { anchor: cursorPos, head: cursorPos + selected.length }
      : { anchor: cursorPos },
  });
  view.focus();
  return true;
}

export function insertMathBlock(view: EditorView): boolean {
  const { state } = view;
  const { from, to } = state.selection.main;
  const selected = state.doc.sliceString(from, to);
  const header = '$$\n';
  const footer = '\n$$';
  const insert = `${header}${selected}${footer}`;
  const cursorPos = from + header.length;

  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: cursorPos, head: cursorPos + selected.length },
  });
  view.focus();
  return true;
}

export function insertCallout(view: EditorView, type: CalloutType): boolean {
  const { state } = view;
  const { from, to } = state.selection.main;
  const tag = type.toUpperCase();
  const placeholder = '내용을 입력하세요.';
  const header = `> [!${tag}]\n> `;
  const insert = `${header}${placeholder}`;

  view.dispatch({
    changes: { from, to, insert },
    selection: {
      anchor: from + header.length,
      head: from + header.length + placeholder.length,
    },
  });
  view.focus();
  return true;
}

export function insertMermaid(
  view: EditorView,
  variant: 'flowchart' | 'sequence' = 'flowchart',
): boolean {
  const { state } = view;
  const { from, to } = state.selection.main;
  const body =
    variant === 'sequence'
      ? `sequenceDiagram\n    participant A as 사용자\n    participant B as 앱\n    A->>B: 요청\n    B-->>A: 응답`
      : `flowchart LR\n    A["시작"] --> B["처리"]\n    B --> C["완료"]`;
  const insert = `\`\`\`mermaid\n${body}\n\`\`\``;

  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + insert.length },
  });
  view.focus();
  return true;
}

export function insertHorizontalRule(view: EditorView): boolean {
  const { state } = view;
  const { from, to } = state.selection.main;
  const insert = '\n---\n';
  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + insert.length },
  });
  view.focus();
  return true;
}

export function insertTodayDate(view: EditorView): boolean {
  const { state } = view;
  const { from, to } = state.selection.main;
  const today = new Date().toISOString().slice(0, 10);
  view.dispatch({
    changes: { from, to, insert: today },
    selection: { anchor: from + today.length },
  });
  view.focus();
  return true;
}

export function replaceRange(
  view: EditorView,
  from: number,
  to: number,
  text: string,
): void {
  view.dispatch({
    changes: { from, to, insert: text },
    selection: { anchor: from + text.length },
  });
  view.focus();
}

export const markdownFormattingKeymap = keymap.of([
  { key: 'Mod-b', run: (view) => wrapSelection(view, '**', '**', '굵은 텍스트') },
  { key: 'Mod-i', run: (view) => wrapSelection(view, '*', '*', '기울임') },
  { key: 'Mod-Shift-x', run: (view) => wrapSelection(view, '~~', '~~', '취소선') },
  { key: 'Mod-k', run: insertLink },
  { key: 'Mod-`', run: (view) => wrapSelection(view, '`', '`', 'code') },
  { key: 'Mod-h', run: openSearchPanel },
]);

import { Prec } from '@codemirror/state';
import { keymap, type EditorView } from '@codemirror/view';

const TASK_RE = /^(\s*(?:>\s*)*)([-*+])\s+\[([ xX])\](?:\s+(.*))?$/;
const BULLET_RE = /^(\s*(?:>\s*)*)([-*+])(?:\s+(.*))?$/;
const ORDERED_RE = /^(\s*(?:>\s*)*)(\d+)\.(?:\s+(.*))?$/;
const ANY_LIST_RE = /^(\s*(?:>\s*)*)(?:[-*+]|\d+\.)\s+/;

/**
 * Handles Enter inside Markdown task/bullet/ordered lists:
 * - Empty list items exit the list by clearing the marker.
 * - Non-empty items continue on the next line (incrementing ordered numbers).
 */
export function handleSmartListEnter(view: EditorView): boolean {
  const { state } = view;
  const sel = state.selection.main;
  if (!sel.empty) return false;

  const line = state.doc.lineAt(sel.head);
  const text = line.text;

  const taskMatch = TASK_RE.exec(text);
  if (taskMatch) {
    const [, prefix, marker, , content = ''] = taskMatch;
    if (content.trim().length === 0) {
      view.dispatch({
        changes: { from: line.from, to: line.to, insert: prefix.trimEnd() },
        selection: { anchor: line.from + prefix.trimEnd().length },
      });
      return true;
    }
    const insertText = `\n${prefix}${marker} [ ] `;
    view.dispatch({
      changes: { from: sel.head, to: sel.head, insert: insertText },
      selection: { anchor: sel.head + insertText.length },
    });
    return true;
  }

  const bulletMatch = BULLET_RE.exec(text);
  if (bulletMatch) {
    const [, prefix, marker, content = ''] = bulletMatch;
    if (content.trim().length === 0) {
      view.dispatch({
        changes: { from: line.from, to: line.to, insert: prefix.trimEnd() },
        selection: { anchor: line.from + prefix.trimEnd().length },
      });
      return true;
    }
    const insertText = `\n${prefix}${marker} `;
    view.dispatch({
      changes: { from: sel.head, to: sel.head, insert: insertText },
      selection: { anchor: sel.head + insertText.length },
    });
    return true;
  }

  const orderedMatch = ORDERED_RE.exec(text);
  if (orderedMatch) {
    const [, prefix, numStr, content = ''] = orderedMatch;
    if (content.trim().length === 0) {
      view.dispatch({
        changes: { from: line.from, to: line.to, insert: prefix.trimEnd() },
        selection: { anchor: line.from + prefix.trimEnd().length },
      });
      return true;
    }
    const nextNum = Number.parseInt(numStr, 10) + 1;
    const insertText = `\n${prefix}${nextNum}. `;
    view.dispatch({
      changes: { from: sel.head, to: sel.head, insert: insertText },
      selection: { anchor: sel.head + insertText.length },
    });
    return true;
  }

  return false;
}

/**
 * Handles Tab / Shift-Tab indentation when the cursor is on a Markdown list item.
 */
export function handleSmartListIndent(
  view: EditorView,
  outdent: boolean,
): boolean {
  const { state } = view;
  const sel = state.selection.main;
  if (!sel.empty) return false;

  const line = state.doc.lineAt(sel.head);
  if (!ANY_LIST_RE.test(line.text)) return false;

  if (!outdent) {
    view.dispatch({
      changes: { from: line.from, to: line.from, insert: '  ' },
      selection: { anchor: sel.head + 2 },
    });
    return true;
  }

  let removeCount = 0;
  if (line.text.startsWith('  ')) {
    removeCount = 2;
  } else if (line.text.startsWith('\t') || line.text.startsWith(' ')) {
    removeCount = 1;
  }

  if (removeCount === 0) return true;

  view.dispatch({
    changes: { from: line.from, to: line.from + removeCount, insert: '' },
    selection: { anchor: Math.max(line.from, sel.head - removeCount) },
  });
  return true;
}

export const smartListKeymap = Prec.high(
  keymap.of([
    { key: 'Enter', run: handleSmartListEnter },
    { key: 'Tab', run: (view) => handleSmartListIndent(view, false) },
    { key: 'Shift-Tab', run: (view) => handleSmartListIndent(view, true) },
  ]),
);

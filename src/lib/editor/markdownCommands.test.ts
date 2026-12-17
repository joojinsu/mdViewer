import { describe, expect, it } from 'vitest';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import {
  insertCallout,
  insertMermaid,
  setHeadingLevel,
  toggleLinePrefix,
  wrapSelection,
} from './markdownCommands';

function createView(doc: string, anchor: number, head = anchor): EditorView {
  const parent = document.createElement('div');
  return new EditorView({
    state: EditorState.create({
      doc,
      selection: { anchor, head },
    }),
    parent,
  });
}

describe('markdownCommands', () => {
  it('wraps and unwraps inline formatting', () => {
    const view = createView('hello world', 6, 11);
    wrapSelection(view, '**', '**');
    expect(view.state.doc.toString()).toBe('hello **world**');

    // Calling again unwraps
    wrapSelection(view, '**', '**');
    expect(view.state.doc.toString()).toBe('hello world');
    view.destroy();
  });

  it('inserts placeholder when selection is empty', () => {
    const view = createView('', 0);
    wrapSelection(view, '`', '`', 'code');
    expect(view.state.doc.toString()).toBe('`code`');
    expect(view.state.selection.main.from).toBe(1);
    expect(view.state.selection.main.to).toBe(5);
    view.destroy();
  });

  it('sets, replaces, and toggles ATX heading levels', () => {
    const view = createView('Title', 2);
    setHeadingLevel(view, 2);
    expect(view.state.doc.toString()).toBe('## Title');

    setHeadingLevel(view, 1);
    expect(view.state.doc.toString()).toBe('# Title');

    setHeadingLevel(view, 1);
    expect(view.state.doc.toString()).toBe('Title');
    view.destroy();
  });

  it('toggles line prefixes and inserts callouts/mermaid blocks', () => {
    const quoteView = createView('Line A\nLine B', 0, 13);
    toggleLinePrefix(quoteView, '> ');
    expect(quoteView.state.doc.toString()).toBe('> Line A\n> Line B');
    toggleLinePrefix(quoteView, '> ');
    expect(quoteView.state.doc.toString()).toBe('Line A\nLine B');
    quoteView.destroy();

    const calloutView = createView('', 0);
    insertCallout(calloutView, 'warning');
    expect(calloutView.state.doc.toString()).toContain('> [!WARNING]\n> ');
    calloutView.destroy();

    const mermaidView = createView('', 0);
    insertMermaid(mermaidView, 'sequence');
    expect(mermaidView.state.doc.toString()).toContain('```mermaid\nsequenceDiagram');
    mermaidView.destroy();
  });
});

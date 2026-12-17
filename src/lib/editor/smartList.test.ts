import { describe, expect, it } from 'vitest';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { handleSmartListEnter, handleSmartListIndent } from './smartList';

function createView(doc: string, cursorPos: number): EditorView {
  const parent = document.createElement('div');
  return new EditorView({
    state: EditorState.create({
      doc,
      selection: { anchor: cursorPos },
    }),
    parent,
  });
}

describe('smartList', () => {
  it('continues task, bullet, and incremented ordered lists on Enter', () => {
    const taskView = createView('- [x] Done', 10);
    expect(handleSmartListEnter(taskView)).toBe(true);
    expect(taskView.state.doc.toString()).toBe('- [x] Done\n- [ ] ');
    taskView.destroy();

    const orderedView = createView('  2. Second item', 16);
    expect(handleSmartListEnter(orderedView)).toBe(true);
    expect(orderedView.state.doc.toString()).toBe(
      '  2. Second item\n  3. ',
    );
    orderedView.destroy();
  });

  it('clears empty list markers on Enter', () => {
    const view = createView('- First\n- ', 10);
    expect(handleSmartListEnter(view)).toBe(true);
    expect(view.state.doc.toString()).toBe('- First\n');
    view.destroy();

    const plainView = createView('Normal line', 11);
    expect(handleSmartListEnter(plainView)).toBe(false);
    plainView.destroy();
  });

  it('indents and outdents list lines via handleSmartListIndent', () => {
    const view = createView('- Item', 6);
    expect(handleSmartListIndent(view, false)).toBe(true);
    expect(view.state.doc.toString()).toBe('  - Item');

    expect(handleSmartListIndent(view, true)).toBe(true);
    expect(view.state.doc.toString()).toBe('- Item');
    view.destroy();
  });
});

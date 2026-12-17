import { describe, expect, it } from 'vitest';
import { toggleTaskCheckboxAtLine } from './checkboxToggle';

describe('toggleTaskCheckboxAtLine', () => {
  it('toggles unchecked and checked task items on targeted lines', () => {
    const md = [
      '# Tasks',
      '- [ ] First task',
      '  - [x] Nested done',
      '* [X] Uppercase X',
      '1. [ ] Numbered task',
      '> - [ ] Quoted task',
    ].join('\n');

    expect(toggleTaskCheckboxAtLine(md, 2)).toContain('- [x] First task');
    expect(toggleTaskCheckboxAtLine(md, 3)).toContain('  - [ ] Nested done');
    expect(toggleTaskCheckboxAtLine(md, 4)).toContain('* [ ] Uppercase X');
    expect(toggleTaskCheckboxAtLine(md, 5)).toContain('1. [x] Numbered task');
    expect(toggleTaskCheckboxAtLine(md, 6)).toContain('> - [x] Quoted task');
  });

  it('leaves non-checkbox lines and out-of-range lines unchanged', () => {
    const md = '# Heading\nRegular paragraph\n- [ ] Task';
    expect(toggleTaskCheckboxAtLine(md, 0)).toBe(md);
    expect(toggleTaskCheckboxAtLine(md, 2)).toBe(md);
    expect(toggleTaskCheckboxAtLine(md, 99)).toBe(md);
  });
});

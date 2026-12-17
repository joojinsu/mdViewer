import { beforeEach, describe, expect, it } from 'vitest';
import { useTabsStore } from './useTabsStore';

describe('useTabsStore', () => {
  beforeEach(() => {
    useTabsStore.setState({
      tabs: [
        {
          id: 'tab-welcome',
          title: 'Welcome.md',
          filePath: 'C:\\docs\\Welcome.md',
          content: '# Hello',
          savedContent: '# Hello',
          eol: 'LF',
          isDirty: false,
          cursorLine: 1,
          cursorCol: 1,
        },
      ],
      activeTabId: 'tab-welcome',
      closedTabs: [],
    });
  });

  it('creates a new tab and switches activeTabId', () => {
    const id = useTabsStore.getState().newTab('새 문서.md');
    const state = useTabsStore.getState();
    expect(state.tabs).toHaveLength(2);
    expect(state.activeTabId).toBe(id);
    expect(state.tabs[1].title).toBe('새 문서.md');
    expect(state.tabs[1].isDirty).toBe(false);
  });

  it('tracks dirty state accurately on updateContent and clears if reverted', () => {
    useTabsStore.getState().updateContent('tab-welcome', '# Updated');
    expect(useTabsStore.getState().tabs[0].isDirty).toBe(true);

    useTabsStore.getState().updateContent('tab-welcome', '# Hello');
    expect(useTabsStore.getState().tabs[0].isDirty).toBe(false);
  });

  it('toggles EOL between LF and CRLF and marks tab dirty', () => {
    useTabsStore.getState().toggleEol('tab-welcome');
    const tab = useTabsStore.getState().tabs[0];
    expect(tab.eol).toBe('CRLF');
    expect(tab.isDirty).toBe(true);
  });

  it('closes and reopens the last closed tab and updates renamed paths', () => {
    const secondId = useTabsStore.getState().newTab('Note.md');
    useTabsStore.getState().updateContent(secondId, 'Body');
    useTabsStore.getState().closeTab(secondId);

    expect(useTabsStore.getState().tabs).toHaveLength(1);
    expect(useTabsStore.getState().closedTabs).toHaveLength(1);

    const restored = useTabsStore.getState().reopenLastClosedTab();
    expect(restored).toBe(true);
    expect(useTabsStore.getState().tabs).toHaveLength(2);
    expect(useTabsStore.getState().tabs[1].content).toBe('Body');

    useTabsStore
      .getState()
      .updateTabPath('C:\\docs\\Welcome.md', 'C:\\docs\\Renamed.md', 'Renamed.md');
    expect(useTabsStore.getState().tabs[0].filePath).toBe(
      'C:\\docs\\Renamed.md',
    );
    expect(useTabsStore.getState().tabs[0].title).toBe('Renamed.md');
  });
});

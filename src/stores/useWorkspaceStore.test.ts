import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as tauriApi from '../lib/tauriApi';
import { useWorkspaceStore } from './useWorkspaceStore';

describe('useWorkspaceStore', () => {
  beforeEach(() => {
    useWorkspaceStore.setState({
      rootPath: null,
      rootName: null,
      tree: [],
      loading: false,
      expandedDirs: {},
      searchQuery: '',
      searchCaseSensitive: false,
      searchResults: [],
      searching: false,
      error: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('switches workspace root and clears stale expandedDirs when switching to a file in another folder', async () => {
    vi.spyOn(tauriApi, 'isTauriRuntime').mockReturnValue(true);
    const listSpy = vi
      .spyOn(tauriApi, 'listWorkspaceTree')
      .mockResolvedValue([
        {
          name: 'readme.md',
          path: 'C:\\ProjectB\\readme.md',
          isDir: false,
        },
      ]);

    useWorkspaceStore.setState({
      rootPath: 'C:\\ProjectA',
      rootName: 'ProjectA',
      expandedDirs: { 'C:\\ProjectA\\sub': true },
      tree: [
        {
          name: 'sub',
          path: 'C:\\ProjectA\\sub',
          isDir: true,
          children: [
            {
              name: 'a.md',
              path: 'C:\\ProjectA\\sub\\a.md',
              isDir: false,
            },
          ],
        },
      ],
    });

    await useWorkspaceStore
      .getState()
      .syncWorkspaceForFile('C:\\ProjectB\\readme.md');

    const state = useWorkspaceStore.getState();
    expect(listSpy).toHaveBeenCalledWith('C:\\ProjectB', false);
    expect(state.rootPath).toBe('C:\\ProjectB');
    expect(state.rootName).toBe('ProjectB');
    expect(state.expandedDirs).toEqual({});
  });

  it('keeps current workspace root and expands ancestor dirs when switching to a nested file inside workspace', async () => {
    vi.spyOn(tauriApi, 'isTauriRuntime').mockReturnValue(true);
    const listSpy = vi.spyOn(tauriApi, 'listWorkspaceTree');

    useWorkspaceStore.setState({
      rootPath: 'C:\\Docs',
      rootName: 'Docs',
      expandedDirs: {},
      tree: [
        {
          name: 'guide',
          path: 'C:\\Docs\\guide',
          isDir: true,
          children: [
            {
              name: 'nested',
              path: 'C:\\Docs\\guide\\nested',
              isDir: true,
              children: [
                {
                  name: 'intro.md',
                  path: 'C:\\Docs\\guide\\nested\\intro.md',
                  isDir: false,
                },
              ],
            },
          ],
        },
      ],
    });

    await useWorkspaceStore
      .getState()
      .syncWorkspaceForFile('c:/docs/guide/nested/intro.md');

    const state = useWorkspaceStore.getState();
    expect(listSpy).not.toHaveBeenCalled();
    expect(state.rootPath).toBe('C:\\Docs');
    expect(state.expandedDirs).toEqual({
      'C:\\Docs\\guide': true,
      'C:\\Docs\\guide\\nested': true,
    });
  });

  it('ignores stale out-of-order listWorkspaceTree responses from rapid tab switches', async () => {
    vi.spyOn(tauriApi, 'isTauriRuntime').mockReturnValue(true);

    let resolveFirst!: (nodes: tauriApi.FileNode[]) => void;
    const firstPromise = new Promise<tauriApi.FileNode[]>((resolve) => {
      resolveFirst = resolve;
    });

    let resolveSecond!: (nodes: tauriApi.FileNode[]) => void;
    const secondPromise = new Promise<tauriApi.FileNode[]>((resolve) => {
      resolveSecond = resolve;
    });

    vi.spyOn(tauriApi, 'listWorkspaceTree')
      .mockReturnValueOnce(firstPromise)
      .mockReturnValueOnce(secondPromise);

    const p1 = useWorkspaceStore.getState().openFolderPath('C:\\Folder1');
    const p2 = useWorkspaceStore.getState().openFolderPath('C:\\Folder2');

    const latestNodes: tauriApi.FileNode[] = [
      { name: 'two.md', path: 'C:\\Folder2\\two.md', isDir: false },
    ];
    resolveSecond(latestNodes);
    await p2;

    resolveFirst([{ name: 'one.md', path: 'C:\\Folder1\\one.md', isDir: false }]);
    await p1;

    const state = useWorkspaceStore.getState();
    expect(state.rootPath).toBe('C:\\Folder2');
    expect(state.tree).toEqual(latestNodes);
    expect(state.loading).toBe(false);
  });
});

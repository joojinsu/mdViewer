import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { open, save } from '@tauri-apps/plugin-dialog';
import { openUrl } from '@tauri-apps/plugin-opener';
import { isExternalOrDataUrl, resolveRelativePath } from './pathUtils';

export type EolType = 'LF' | 'CRLF';

export interface FileReadResult {
  path: string;
  name: string;
  content: string;
  eol: EolType;
  modifiedAt: number;
}

export interface FileWriteResult {
  modifiedAt: number;
}

export interface FileNode {
  name: string;
  path: string;
  isDir: boolean;
  children?: FileNode[] | null;
}

export interface SavedAssetResult {
  relativePath: string;
  absPath: string;
}

export interface SearchMatch {
  filePath: string;
  fileName: string;
  line: number;
  preview: string;
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function readMarkdownFile(path: string): Promise<FileReadResult> {
  return invoke<FileReadResult>('read_markdown_file', { path });
}

export async function writeMarkdownFile(
  path: string,
  content: string,
  eol: EolType,
): Promise<FileWriteResult> {
  return invoke<FileWriteResult>('write_markdown_file', {
    path,
    content,
    eol,
  });
}

export async function getLaunchArgs(): Promise<string[]> {
  if (!isTauriRuntime()) return [];
  return invoke<string[]>('get_launch_args');
}

export async function listWorkspaceTree(
  rootPath: string,
  showHidden = false,
): Promise<FileNode[]> {
  return invoke<FileNode[]>('list_workspace_tree', { rootPath, showHidden });
}

export async function createEntry(path: string, isDir: boolean): Promise<void> {
  return invoke<void>('create_entry', { path, isDir });
}

export async function renameEntry(
  oldPath: string,
  newPath: string,
): Promise<void> {
  return invoke<void>('rename_entry', { oldPath, newPath });
}

export async function deleteEntry(path: string): Promise<void> {
  return invoke<void>('delete_entry', { path });
}

export async function saveImageAsset(
  docPath: string,
  assetDirName: string,
  fileName: string,
  bytes: number[],
): Promise<SavedAssetResult> {
  return invoke<SavedAssetResult>('save_image_asset', {
    docPath,
    assetDirName,
    fileName,
    bytes,
  });
}

export async function searchWorkspace(
  rootPath: string,
  query: string,
  caseSensitive = false,
): Promise<SearchMatch[]> {
  return invoke<SearchMatch[]>('search_workspace', {
    rootPath,
    query,
    caseSensitive,
  });
}

export async function watchFile(path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>('watch_file', { path });
}

export async function unwatchFile(path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>('unwatch_file', { path });
}

export async function onExternalFileChanged(
  handler: (path: string) => void,
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  return listen<{ path: string }>('fs-file-changed', (event) => {
    if (event.payload?.path) {
      handler(event.payload.path);
    }
  });
}

export async function onSingleInstanceArgs(
  handler: (paths: string[]) => void,
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  return listen<{ paths?: string[] }>('single-instance-args', (event) => {
    const paths = event.payload?.paths;
    if (Array.isArray(paths) && paths.length > 0) {
      handler(paths);
    }
  });
}

export async function readFileAsDataUri(path: string): Promise<string> {
  return invoke<string>('read_file_as_data_uri', { path });
}

export async function saveHtmlExportDialog(
  defaultName: string,
  htmlContent: string,
): Promise<boolean> {
  if (isTauriRuntime()) {
    const targetPath = await save({
      defaultPath: defaultName,
      filters: [{ name: 'HTML', extensions: ['html', 'htm'] }],
    });
    if (!targetPath) return false;
    await invoke<void>('write_export_file', {
      path: targetPath,
      content: htmlContent,
    });
    return true;
  }

  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = defaultName.endsWith('.html')
    ? defaultName
    : `${defaultName}.html`;
  anchor.click();
  URL.revokeObjectURL(url);
  return true;
}

export function resolveImageSrc(src: string, docPath?: string | null): string {
  if (!src || isExternalOrDataUrl(src)) return src;
  if (!isTauriRuntime() || !docPath) return src;
  const absPath = resolveRelativePath(docPath, src);
  return convertFileSrc(absPath);
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauriRuntime()) {
    await openUrl(url);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

const MARKDOWN_FILTERS = [
  {
    name: 'Markdown',
    extensions: ['md', 'markdown', 'mdown', 'mkd', 'mdx', 'txt'],
  },
];

export async function openFolderDialog(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const selected = await open({
    multiple: false,
    directory: true,
  });
  if (!selected || Array.isArray(selected)) return null;
  return selected;
}

export async function openMarkdownViaDialog(): Promise<FileReadResult | null> {
  if (isTauriRuntime()) {
    const selected = await open({
      multiple: false,
      directory: false,
      filters: MARKDOWN_FILTERS,
    });
    if (!selected || Array.isArray(selected)) return null;
    return readMarkdownFile(selected);
  }

  // Browser preview fallback using a hidden file input
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.md,.markdown,.mdown,.mkd,.mdx,.txt,text/markdown,text/plain';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const raw = await file.text();
      const eol: EolType = raw.includes('\r\n') ? 'CRLF' : 'LF';
      resolve({
        path: file.name,
        name: file.name,
        content: raw.replace(/\r\n/g, '\n'),
        eol,
        modifiedAt: file.lastModified,
      });
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

export async function saveMarkdownViaDialog(
  defaultName: string,
  content: string,
  eol: EolType,
): Promise<{ path: string; name: string; modifiedAt: number } | null> {
  if (isTauriRuntime()) {
    const targetPath = await save({
      defaultPath: defaultName,
      filters: MARKDOWN_FILTERS,
    });
    if (!targetPath) return null;
    const res = await writeMarkdownFile(targetPath, content, eol);
    const parts = targetPath.split(/[/\\]/);
    const name = parts[parts.length - 1] || defaultName;
    return {
      path: targetPath,
      name,
      modifiedAt: res.modifiedAt,
    };
  }

  // Browser preview fallback: trigger file download
  const formatted =
    eol === 'CRLF'
      ? content.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n')
      : content.replace(/\r\n/g, '\n');
  const blob = new Blob([formatted], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = defaultName.endsWith('.md') ? defaultName : `${defaultName}.md`;
  anchor.click();
  URL.revokeObjectURL(url);
  return {
    path: anchor.download,
    name: anchor.download,
    modifiedAt: Date.now(),
  };
}

const EXTERNAL_URL_RE = /^(?:https?:|data:|blob:|asset:|tauri:|mailto:)/i;
const WINDOWS_ABS_RE = /^[a-zA-Z]:[\\/]/;

export function isExternalOrDataUrl(src: string): boolean {
  return EXTERNAL_URL_RE.test(src.trim());
}

export function isAbsoluteFilePath(path: string): boolean {
  const trimmed = path.trim();
  return (
    WINDOWS_ABS_RE.test(trimmed) ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('\\\\')
  );
}

export function getBaseName(filePath: string): string {
  const parts = filePath.replace(/[\\/]+$/, '').split(/[/\\]/);
  return parts[parts.length - 1] || filePath;
}

export function getParentDir(filePath: string): string {
  const clean = filePath.replace(/[\\/]+$/, '');
  const lastSlash = Math.max(clean.lastIndexOf('/'), clean.lastIndexOf('\\'));
  if (lastSlash === -1) return '';
  if (lastSlash === 0) return '/';
  if (lastSlash === 2 && WINDOWS_ABS_RE.test(clean)) {
    return clean.slice(0, 3);
  }
  return clean.slice(0, lastSlash);
}

export function joinPath(dir: string, name: string): string {
  const sep = dir.includes('\\') && !dir.includes('/') ? '\\' : '/';
  const trimmedDir = dir.replace(/[\\/]+$/, '');
  const trimmedName = name.replace(/^[\\/]+/, '');
  if (!trimmedDir) return trimmedName;
  return `${trimmedDir}${sep}${trimmedName}`;
}

/**
 * Resolves a Markdown relative image/file path against the current document's path.
 * Supports both Windows (`C:\...`) and POSIX (`/home/...`) base paths.
 */
export function resolveRelativePath(
  docPath: string,
  relativeSrc: string,
): string {
  let decoded = relativeSrc.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep raw path if percent-encoding is malformed
  }

  if (isAbsoluteFilePath(decoded)) {
    return decoded;
  }

  const baseDir = getParentDir(docPath);
  const isWindows = WINDOWS_ABS_RE.test(baseDir) || baseDir.includes('\\');
  const sep = isWindows ? '\\' : '/';

  let prefix = '';
  let remainder = baseDir;

  if (WINDOWS_ABS_RE.test(baseDir)) {
    prefix = baseDir.slice(0, 2);
    remainder = baseDir.slice(2);
  } else if (baseDir.startsWith('/')) {
    prefix = '';
  }

  const stack = remainder.split(/[/\\]/).filter(Boolean);
  const relSegments = decoded.split(/[/\\]/).filter(Boolean);

  for (const seg of relSegments) {
    if (seg === '.') continue;
    if (seg === '..') {
      if (stack.length > 0) stack.pop();
    } else {
      stack.push(seg);
    }
  }

  if (prefix) {
    return `${prefix}${sep}${stack.join(sep)}`;
  }
  return `${baseDir.startsWith('/') ? '/' : ''}${stack.join(sep)}`;
}

function extensionFromMime(mimeType?: string): string {
  const mime = (mimeType ?? '').toLowerCase();
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('gif')) return 'gif';
  if (mime.includes('svg')) return 'svg';
  return 'png';
}

export function buildPastedImageFileName(
  originalName?: string,
  mimeType?: string,
  now = new Date(),
): string {
  const trimmed = (originalName ?? '').trim();
  if (trimmed && trimmed.toLowerCase() !== 'image.png') {
    return trimmed;
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    '-',
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join('');
  const ext = extensionFromMime(mimeType);
  return `pasted-${stamp}.${ext}`;
}

export function normalizePathForCompare(filePath: string): string {
  const clean = filePath.trim().replace(/\\/g, '/');
  const isWindows = /^[a-zA-Z]:\//.test(clean) || clean.startsWith('//');
  let normalized = isWindows ? clean.toLowerCase() : clean;
  if (normalized !== '/' && !/^[a-zA-Z]:\/$/.test(normalized)) {
    normalized = normalized.replace(/\/+$/, '');
  }
  return normalized;
}

export function isSamePath(a: string, b: string): boolean {
  return normalizePathForCompare(a) === normalizePathForCompare(b);
}

export function isPathInsideDir(filePath: string, dirPath: string): boolean {
  const normFile = normalizePathForCompare(filePath);
  const normDir = normalizePathForCompare(dirPath);
  if (!normFile || !normDir || normFile === normDir) return false;
  const prefix = normDir.endsWith('/') ? normDir : `${normDir}/`;
  return normFile.startsWith(prefix);
}

export function getAncestorDirsBetween(
  filePath: string,
  rootDir: string,
): string[] {
  if (!isPathInsideDir(filePath, rootDir)) return [];
  const ancestors: string[] = [];
  let curr = getParentDir(filePath);
  while (curr && isPathInsideDir(curr, rootDir)) {
    ancestors.unshift(curr);
    const parent = getParentDir(curr);
    if (!parent || isSamePath(parent, curr)) break;
    curr = parent;
  }
  return ancestors;
}

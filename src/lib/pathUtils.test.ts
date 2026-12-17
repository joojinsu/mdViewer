import { describe, expect, it } from 'vitest';
import {
  buildPastedImageFileName,
  getBaseName,
  getParentDir,
  isExternalOrDataUrl,
  joinPath,
  resolveRelativePath,
} from './pathUtils';

describe('pathUtils', () => {
  it('detects external and data URLs', () => {
    expect(isExternalOrDataUrl('https://example.com/a.png')).toBe(true);
    expect(isExternalOrDataUrl('data:image/png;base64,AAA')).toBe(true);
    expect(isExternalOrDataUrl('assets/pic.png')).toBe(false);
    expect(isExternalOrDataUrl('./img.jpg')).toBe(false);
  });

  it('resolves relative paths for both Windows and POSIX documents', () => {
    expect(
      resolveRelativePath('C:\\docs\\notes\\guide.md', './assets/shot.png'),
    ).toBe('C:\\docs\\notes\\assets\\shot.png');

    expect(
      resolveRelativePath('C:\\docs\\notes\\guide.md', '../shared/pic%201.png'),
    ).toBe('C:\\docs\\shared\\pic 1.png');

    expect(
      resolveRelativePath('/home/user/docs/guide.md', 'assets/diagram.svg'),
    ).toBe('/home/user/docs/assets/diagram.svg');
  });

  it('handles parent dir, joinPath, and pasted image filenames', () => {
    expect(getBaseName('C:\\docs\\guide.md')).toBe('guide.md');
    expect(getParentDir('C:\\docs\\guide.md')).toBe('C:\\docs');
    expect(joinPath('C:\\docs', 'sub')).toBe('C:\\docs\\sub');
    expect(joinPath('/home/user', 'sub')).toBe('/home/user/sub');

    const fixed = new Date(2026, 11, 17, 9, 5, 3);
    expect(buildPastedImageFileName('image.png', 'image/png', fixed)).toBe(
      'pasted-20261217-090503.png',
    );
    expect(buildPastedImageFileName('custom-shot.webp', 'image/webp', fixed)).toBe(
      'custom-shot.webp',
    );
  });
});

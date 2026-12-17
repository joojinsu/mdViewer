import type { ResolvedTheme } from '../components/viewer/MermaidBlock';
import { isExternalOrDataUrl, resolveRelativePath } from './pathUtils';
import {
  isTauriRuntime,
  readFileAsDataUri,
  saveHtmlExportDialog,
} from './tauriApi';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function collectDocumentStyles(): string {
  const chunks: string[] = [];
  if (typeof document === 'undefined') return '';

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      for (const rule of Array.from(rules)) {
        chunks.push(rule.cssText);
      }
    } catch {
      // Skip cross-origin stylesheets if any
    }
  }
  return chunks.join('\n');
}

export function buildStandaloneHtml(options: {
  title: string;
  bodyHtml: string;
  resolvedTheme: ResolvedTheme;
  stylesCss: string;
}): string {
  const safeTitle = escapeHtml(options.title);
  return `<!doctype html>
<html lang="ko" data-theme="${options.resolvedTheme}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
${options.stylesCss}
    html, body {
      height: auto !important;
      overflow: auto !important;
      margin: 0;
      padding: 0;
      background-color: var(--bg-app);
      color: var(--text-primary);
    }
    .md-export-wrap {
      max-width: 860px;
      margin: 0 auto;
      padding: 40px 28px 72px;
    }
  </style>
</head>
<body>
  <main class="md-export-wrap">
    ${options.bodyHtml}
  </main>
</body>
</html>
`;
}

export async function exportPreviewToHtml(options: {
  title: string;
  previewContainer: HTMLElement;
  docPath: string | null;
  resolvedTheme: ResolvedTheme;
  inlineImages?: boolean;
}): Promise<boolean> {
  const {
    title,
    previewContainer,
    docPath,
    resolvedTheme,
    inlineImages = true,
  } = options;

  const wrapper = previewContainer.querySelector('.md-export-source') ?? previewContainer;
  const clone = wrapper.cloneNode(true) as HTMLElement;

  // Strip interactive-only editor/viewer chrome
  clone
    .querySelectorAll('.md-code-copy-btn, .md-mermaid-expand-btn, .md-viewer-search-bar')
    .forEach((el) => el.remove());

  if (inlineImages && isTauriRuntime() && docPath) {
    const imgs = Array.from(clone.querySelectorAll<HTMLImageElement>('img'));
    await Promise.all(
      imgs.map(async (img) => {
        const rawSrc = img.getAttribute('data-raw-src') ?? img.getAttribute('src');
        if (!rawSrc || isExternalOrDataUrl(rawSrc)) return;
        try {
          const absPath = resolveRelativePath(docPath, rawSrc);
          const dataUri = await readFileAsDataUri(absPath);
          img.setAttribute('src', dataUri);
        } catch {
          // Leave original src if local image cannot be read
        }
      }),
    );
  }

  const baseName = title.replace(/\.(md|markdown|mdown|mkd|mdx|txt)$/i, '');
  const html = buildStandaloneHtml({
    title: baseName,
    bodyHtml: clone.innerHTML,
    resolvedTheme,
    stylesCss: collectDocumentStyles(),
  });

  return saveHtmlExportDialog(`${baseName || 'document'}.html`, html);
}

const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/;
const FENCE_RE = /^\s*(```|~~~)/;
const SLIDE_BREAK_RE = /^\s*---\s*$/;

/**
 * Splits a Markdown document into presentation slides on standalone `---` lines,
 * ignoring leading YAML frontmatter and `---` lines inside fenced code blocks.
 */
export function splitMarkdownSlides(markdown: string): string[] {
  const withoutFrontmatter = markdown.replace(FRONTMATTER_RE, '');
  const lines = withoutFrontmatter.split(/\r?\n/);

  const slides: string[] = [];
  let buffer: string[] = [];
  let activeFence: string | null = null;

  for (const line of lines) {
    const fenceMatch = FENCE_RE.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!activeFence) {
        activeFence = marker;
      } else if (activeFence === marker) {
        activeFence = null;
      }
      buffer.push(line);
      continue;
    }

    if (!activeFence && SLIDE_BREAK_RE.test(line)) {
      const chunk = buffer.join('\n').trim();
      if (chunk.length > 0) {
        slides.push(chunk);
      }
      buffer = [];
      continue;
    }

    buffer.push(line);
  }

  const tail = buffer.join('\n').trim();
  if (tail.length > 0) {
    slides.push(tail);
  }

  if (slides.length === 0) {
    return [withoutFrontmatter.trim() || '# (Empty)'];
  }

  return slides;
}

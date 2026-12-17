const TASK_CHECKBOX_RE = /^(\s*(?:>\s*)*(?:[-*+]|\d+\.)\s+\[)([ xX])(\])/;

/**
 * Toggles a GFM task list checkbox (`[ ]` <-> `[x]`) on the given 1-based line
 * without modifying any other lines or indentation.
 */
export function toggleTaskCheckboxAtLine(
  markdown: string,
  lineNumber: number,
): string {
  if (!Number.isInteger(lineNumber) || lineNumber < 1) {
    return markdown;
  }

  const lines = markdown.split('\n');
  const index = lineNumber - 1;
  if (index >= lines.length) {
    return markdown;
  }

  const currentLine = lines[index];
  const match = TASK_CHECKBOX_RE.exec(currentLine);
  if (!match) {
    return markdown;
  }

  const nextState = match[2] === ' ' ? 'x' : ' ';
  lines[index] =
    currentLine.slice(0, match[1].length) +
    nextState +
    currentLine.slice(match[1].length + 1);

  return lines.join('\n');
}

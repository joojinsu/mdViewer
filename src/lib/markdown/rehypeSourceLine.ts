import { visit } from 'unist-util-visit';

interface HastNodeLike {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNodeLike[];
  position?: {
    start?: { line?: number };
    end?: { line?: number };
  };
}

const SYNCABLE_BLOCK_TAGS = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'pre',
  'blockquote',
  'table',
  'tr',
  'ul',
  'ol',
  'li',
  'hr',
]);

function attachLineToFirstCheckbox(node: HastNodeLike, line: number): boolean {
  if (!node.children) return false;
  for (const child of node.children) {
    if (
      child.type === 'element' &&
      child.tagName === 'input' &&
      child.properties?.type === 'checkbox'
    ) {
      child.properties.dataSourceLine = line;
      return true;
    }
    if (
      child.type === 'element' &&
      child.tagName === 'p' &&
      attachLineToFirstCheckbox(child, line)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Attaches source line numbers (`data-source-line`, `data-source-end`) to
 * block-level HAST elements and task list checkboxes for bidirectional scroll sync
 * and interactive checkbox toggling.
 */
export function rehypeSourceLine() {
  return (tree: unknown) => {
    visit(tree as never, 'element', (node: HastNodeLike) => {
      if (!node.tagName || !SYNCABLE_BLOCK_TAGS.has(node.tagName)) return;
      const startLine = node.position?.start?.line;
      const endLine = node.position?.end?.line;
      if (typeof startLine !== 'number') return;

      node.properties = node.properties ?? {};
      node.properties.dataSourceLine = startLine;
      if (typeof endLine === 'number') {
        node.properties.dataSourceEnd = endLine;
      }

      if (node.tagName === 'li') {
        attachLineToFirstCheckbox(node, startLine);
      }
    });
  };
}

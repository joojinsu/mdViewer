import { visit } from 'unist-util-visit';

export type CalloutType =
  | 'note'
  | 'tip'
  | 'important'
  | 'warning'
  | 'caution';

interface MdastNodeLike {
  type: string;
  value?: string;
  children?: MdastNodeLike[];
  data?: {
    hProperties?: Record<string, unknown>;
  };
}

const CALLOUT_HEADER_RE =
  /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:[ \t]+([^\n]*))?(?:\n|$)/i;

/**
 * Parses GitHub-style blockquote callouts (`> [!NOTE]`, `> [!TIP]`, etc.)
 * and attaches `dataCallout` / `dataCalloutTitle` to the blockquote's hProperties.
 */
export function remarkCallout() {
  return (tree: unknown) => {
    visit(tree as never, 'blockquote', (node: MdastNodeLike) => {
      const children = node.children;
      if (!children || children.length === 0) return;

      const firstChild = children[0];
      if (firstChild.type !== 'paragraph' || !firstChild.children?.length) {
        return;
      }

      const firstText = firstChild.children[0];
      if (firstText.type !== 'text' || typeof firstText.value !== 'string') {
        return;
      }

      const match = CALLOUT_HEADER_RE.exec(firstText.value);
      if (!match) return;

      const calloutType = match[1].toLowerCase() as CalloutType;
      const customTitle = match[2]?.trim();

      const remainder = firstText.value.slice(match[0].length);
      if (remainder.length > 0) {
        firstText.value = remainder;
      } else {
        firstChild.children.shift();
        // If paragraph started with `[!NOTE]\n` followed by a softbreak or empty node
        while (
          firstChild.children.length > 0 &&
          firstChild.children[0].type === 'break'
        ) {
          firstChild.children.shift();
        }
        if (firstChild.children.length === 0) {
          children.shift();
        }
      }

      node.data = node.data ?? {};
      node.data.hProperties = {
        ...(node.data.hProperties ?? {}),
        dataCallout: calloutType,
        ...(customTitle ? { dataCalloutTitle: customTitle } : {}),
      };
    });
  };
}

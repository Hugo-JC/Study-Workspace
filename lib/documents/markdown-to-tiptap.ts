import type { TipTapNode } from '@/types/workspace';

function parseInlineMarks(text: string): TipTapNode[] {
  if (!text) return [];
  const nodes: TipTapNode[] = [];
  // Matches **bold**, `code`, *italic*, or [label](url)
  const tokenRegex =
    /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push({
        type: 'text',
        text: text.slice(lastIndex, match.index),
      });
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push({
        type: 'text',
        text: token.slice(2, -2),
        marks: [{ type: 'bold' }],
      });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push({
        type: 'text',
        text: token.slice(1, -1),
        marks: [{ type: 'code' }],
      });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push({
        type: 'text',
        text: token.slice(1, -1),
        marks: [{ type: 'italic' }],
      });
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        nodes.push({
          type: 'text',
          text: linkMatch[1],
          marks: [{ type: 'link', attrs: { href: linkMatch[2] } }],
        });
      } else {
        nodes.push({ type: 'text', text: token });
      }
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push({
      type: 'text',
      text: text.slice(lastIndex),
    });
  }

  return nodes.filter((n) => (n.text?.length ?? 0) > 0);
}

function makeParagraph(text: string): TipTapNode {
  const inline = parseInlineMarks(text.trim());
  return inline.length > 0
    ? { type: 'paragraph', content: inline }
    : { type: 'paragraph', content: [] };
}

export function markdownToTipTapJson(
  markdown: string,
  fallbackTitle?: string
): TipTapNode {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: TipTapNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i += 1;
      }
      blocks.push({
        type: 'codeBlock',
        attrs: { language: lang || 'text' },
        content:
          codeLines.length > 0
            ? [{ type: 'text', text: codeLines.join('\n') }]
            : [],
      });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'horizontalRule' });
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = Math.min(headingMatch[1].length, 4);
      const inline = parseInlineMarks(headingMatch[2].trim());
      blocks.push({
        type: 'heading',
        attrs: { level },
        content: inline.length > 0 ? inline : [{ type: 'text', text: headingMatch[2].trim() }],
      });
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({
        type: 'blockquote',
        content: [makeParagraph(quoteLines.join(' '))],
      });
      continue;
    }

    // Task list
    if (/^[-*]\s+\[( |x|X)\]\s+/.test(trimmed)) {
      const items: TipTapNode[] = [];
      while (i < lines.length && /^[-*]\s+\[( |x|X)\]\s+/.test(lines[i].trim())) {
        const taskMatch = /^[-*]\s+\[( |x|X)\]\s+(.*)$/.exec(lines[i].trim());
        if (taskMatch) {
          items.push({
            type: 'taskItem',
            attrs: { checked: taskMatch[1].toLowerCase() === 'x' },
            content: [makeParagraph(taskMatch[2])],
          });
        }
        i += 1;
      }
      blocks.push({ type: 'taskList', content: items });
      continue;
    }

    // Bullet list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: TipTapNode[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim()) && !/^[-*]\s+\[( |x|X)\]\s+/.test(lines[i].trim())) {
        const text = lines[i].trim().replace(/^[-*+]\s+/, '');
        items.push({
          type: 'listItem',
          content: [makeParagraph(text)],
        });
        i += 1;
      }
      blocks.push({ type: 'bulletList', content: items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: TipTapNode[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const text = lines[i].trim().replace(/^\d+\.\s+/, '');
        items.push({
          type: 'listItem',
          content: [makeParagraph(text)],
        });
        i += 1;
      }
      blocks.push({ type: 'orderedList', content: items });
      continue;
    }

    // Paragraph (consume contiguous non-block lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        cur.startsWith('#') ||
        cur.startsWith('```') ||
        cur.startsWith('>') ||
        /^[-*+]\s+/.test(cur) ||
        /^\d+\.\s+/.test(cur) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }

    if (paraLines.length > 0) {
      blocks.push(makeParagraph(paraLines.join(' ')));
    } else {
      i += 1;
    }
  }

  if (blocks.length === 0) {
    blocks.push({
      type: 'heading',
      attrs: { level: 1 },
      content: [{ type: 'text', text: (fallbackTitle || 'Nova página').trim() }],
    });
    blocks.push({ type: 'paragraph', content: [] });
  }

  return {
    type: 'doc',
    content: blocks,
  };
}

import type { KnowledgeChunk, TipTapNode } from '../../types/workspace';

export function normalizeText(input: string): string {
  return input
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function tiptapJsonToPlainText(node: TipTapNode | null | undefined): string {
  if (!node) return '';
  if (typeof node.text === 'string') {
    return node.text;
  }
  const children = Array.isArray(node.content) ? node.content : [];
  const rendered = children.map((child) => tiptapJsonToPlainText(child));

  switch (node.type) {
    case 'doc':
      return normalizeText(rendered.join('\n\n'));
    case 'paragraph':
    case 'heading':
    case 'blockquote':
    case 'callout':
    case 'codeBlock':
      return rendered.join('');
    case 'bulletList':
    case 'orderedList':
    case 'taskList':
      return rendered.join('\n');
    case 'listItem':
    case 'taskItem': {
      const checked = node.attrs?.checked ? '[x] ' : node.type === 'taskItem' ? '[ ] ' : '- ';
      return `${checked}${rendered.join(' ').trim()}`;
    }
    case 'table':
      return rendered.join('\n');
    case 'tableRow':
      return rendered.join(' | ');
    case 'tableCell':
    case 'tableHeader':
      return rendered.join(' ').trim();
    case 'horizontalRule':
      return '---';
    case 'hardBreak':
      return '\n';
    default:
      return rendered.join('');
  }
}

function renderInlineMarks(node: TipTapNode): string {
  const base = node.text ?? '';
  if (!node.marks || node.marks.length === 0) return base;

  return node.marks.reduce((acc, mark) => {
    switch (mark.type) {
      case 'bold':
        return `**${acc}**`;
      case 'italic':
        return `*${acc}*`;
      case 'strike':
        return `~~${acc}~~`;
      case 'underline':
        return `<u>${acc}</u>`;
      case 'code':
        return `\`${acc}\``;
      case 'link': {
        const href = typeof mark.attrs?.href === 'string' ? mark.attrs.href : '#';
        return `[${acc}](${href})`;
      }
      default:
        return acc;
    }
  }, base);
}

export function tiptapJsonToMarkdown(node: TipTapNode | null | undefined): string {
  if (!node) return '';
  if (node.type === 'text') {
    return renderInlineMarks(node);
  }

  const children = Array.isArray(node.content) ? node.content : [];
  const childMd = children.map((c) => tiptapJsonToMarkdown(c));

  switch (node.type) {
    case 'doc':
      return normalizeText(childMd.filter(Boolean).join('\n\n'));
    case 'heading': {
      const level = Math.min(Math.max(Number(node.attrs?.level || 1), 1), 6);
      return `${'#'.repeat(level)} ${childMd.join('')}`;
    }
    case 'paragraph':
      return childMd.join('');
    case 'blockquote':
      return childMd
        .join('\n')
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n');
    case 'callout':
      return `> **Nota:** ${childMd.join('\n> ')}`;
    case 'codeBlock': {
      const lang = typeof node.attrs?.language === 'string' ? node.attrs.language : '';
      return `\`\`\`${lang}\n${childMd.join('')}\n\`\`\``;
    }
    case 'bulletList':
      return children
        .map((item) => `- ${tiptapJsonToMarkdown(item).replace(/\n/g, '\n  ')}`)
        .join('\n');
    case 'orderedList':
      return children
        .map(
          (item, index) =>
            `${index + 1}. ${tiptapJsonToMarkdown(item).replace(/\n/g, '\n   ')}`
        )
        .join('\n');
    case 'taskList':
      return children
        .map((item) => {
          const check = item.attrs?.checked ? '[x]' : '[ ]';
          return `- ${check} ${tiptapJsonToMarkdown(item).replace(/\n/g, '\n  ')}`;
        })
        .join('\n');
    case 'listItem':
    case 'taskItem':
      return childMd.filter(Boolean).join('\n');
    case 'horizontalRule':
      return '---';
    case 'image': {
      const src = typeof node.attrs?.src === 'string' ? node.attrs.src : '';
      const alt = typeof node.attrs?.alt === 'string' ? node.attrs.alt : 'imagem';
      return src ? `![${alt}](${src})` : '';
    }
    case 'table': {
      const rows = children.map((row) => {
        const cells = Array.isArray(row.content)
          ? row.content.map((cell) => tiptapJsonToMarkdown(cell).replace(/\n/g, ' '))
          : [];
        return `| ${cells.join(' | ')} |`;
      });
      if (rows.length > 0) {
        const colCount = Array.isArray(children[0]?.content) ? children[0].content.length : 1;
        const sep = `| ${Array.from({ length: colCount }, () => '---').join(' | ')} |`;
        rows.splice(1, 0, sep);
      }
      return rows.join('\n');
    }
    case 'tableRow':
    case 'tableCell':
    case 'tableHeader':
      return childMd.join(' ').trim();
    case 'hardBreak':
      return '  \n';
    default:
      return childMd.join('');
  }
}

export interface ChunkInput {
  workspaceId: string;
  originType: 'page' | 'source';
  originId: string;
  title: string;
  text: string;
  pages?: Array<{ pageNumber: number; text: string }>;
  notebookId?: string;
  targetWords?: number;
  overlapWords?: number;
}

function splitParagraphsIntoChunks(
  text: string,
  targetWords: number,
  overlapWords: number
): string[] {
  const clean = normalizeText(text);
  if (!clean) return [];

  const paragraphs = clean.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const chunks: string[] = [];
  let currentParts: string[] = [];
  let currentWordCount = 0;

  const countWords = (str: string) => str.trim().split(/\s+/).filter(Boolean).length;

  for (const para of paragraphs) {
    const paraWords = countWords(para);
    if (paraWords > targetWords) {
      if (currentParts.length > 0) {
        chunks.push(currentParts.join('\n\n'));
        currentParts = [];
        currentWordCount = 0;
      }
      const words = para.split(/\s+/);
      let idx = 0;
      while (idx < words.length) {
        const slice = words.slice(idx, idx + targetWords).join(' ');
        chunks.push(slice);
        if (idx + targetWords >= words.length) break;
        idx += Math.max(1, targetWords - overlapWords);
      }
      continue;
    }

    if (currentWordCount + paraWords > targetWords && currentParts.length > 0) {
      const finished = currentParts.join('\n\n');
      chunks.push(finished);

      // Keep trailing overlap words from finished chunk
      const finishedWords = finished.split(/\s+/);
      const overlapSlice =
        overlapWords > 0 && finishedWords.length > overlapWords
          ? finishedWords.slice(-overlapWords).join(' ')
          : '';
      currentParts = overlapSlice ? [overlapSlice, para] : [para];
      currentWordCount = countWords(currentParts.join(' '));
    } else {
      currentParts.push(para);
      currentWordCount += paraWords;
    }
  }

  if (currentParts.length > 0) {
    chunks.push(currentParts.join('\n\n'));
  }

  return chunks;
}

export function buildKnowledgeChunks(input: ChunkInput): KnowledgeChunk[] {
  const targetWords = input.targetWords ?? 520; // ~680 tokens
  const overlapWords = input.overlapWords ?? 75; // ~100 tokens
  const now = new Date().toISOString();
  const result: KnowledgeChunk[] = [];
  let chunkIndex = 0;

  if (input.pages && input.pages.length > 0) {
    for (const page of input.pages) {
      const segments = splitParagraphsIntoChunks(page.text, targetWords, overlapWords);
      for (const seg of segments) {
        result.push({
          id: `${input.originId}-chunk-${chunkIndex}`,
          workspace_id: input.workspaceId,
          origin_type: input.originType,
          origin_id: input.originId,
          title: input.title,
          chunk_index: chunkIndex,
          content: seg,
          embedding: null,
          embedding_model: 'gemini-embedding-2',
          embedding_dimensions: 768,
          metadata: {
            pageNumber: page.pageNumber,
            notebookId: input.notebookId,
            originTitle: input.title,
          },
          created_at: now,
        });
        chunkIndex += 1;
      }
    }
    return result;
  }

  const segments = splitParagraphsIntoChunks(input.text, targetWords, overlapWords);
  for (const seg of segments) {
    result.push({
      id: `${input.originId}-chunk-${chunkIndex}`,
      workspace_id: input.workspaceId,
      origin_type: input.originType,
      origin_id: input.originId,
      title: input.title,
      chunk_index: chunkIndex,
      content: seg,
      embedding: null,
      embedding_model: 'gemini-embedding-2',
      embedding_dimensions: 768,
      metadata: {
        notebookId: input.notebookId,
        originTitle: input.title,
      },
      created_at: now,
    });
    chunkIndex += 1;
  }

  return result;
}

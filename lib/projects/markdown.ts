import { tiptapJsonToMarkdown } from '@/lib/documents/chunking';
import { serializeSharedProjectPages } from '@/lib/projects/pages';
import type { Flashcard, FlashcardDeck, Notebook, Page } from '@/types/workspace';

export interface MarkdownTask { line: number; text: string; done: boolean; }

const TASK_RE = /^(\s*[-*+]\s+)\[( |x|X)\]\s?(.*)$/;

export function parseTasks(markdown: string): MarkdownTask[] {
  return markdown.split('\n').flatMap((raw, line) => {
    const match = raw.match(TASK_RE);
    return match ? [{ line, text: match[3], done: match[2].toLowerCase() === 'x' }] : [];
  });
}

export function toggleTask(markdown: string, line: number): string {
  const lines = markdown.split('\n');
  const match = lines[line]?.match(TASK_RE);
  if (!match) return markdown;
  lines[line] = `${match[1]}[${match[2].toLowerCase() === 'x' ? ' ' : 'x'}] ${match[3]}`;
  return lines.join('\n');
}

export function addTask(markdown: string, text: string): string {
  const trimmed = markdown.replace(/\s+$/, '');
  const hasTasks = parseTasks(trimmed).length > 0;
  return `${trimmed}${trimmed ? (hasTasks ? '\n' : '\n\n## Tarefas\n\n') : '## Tarefas\n\n'}- [ ] ${text.trim()}\n`;
}

export function headings(markdown: string) {
  return markdown.split('\n').flatMap((line, index) => {
    const match = line.match(/^(#{1,3})\s+(.+)$/);
    return match ? [{ level: match[1].length, text: match[2].trim(), line: index }] : [];
  });
}

export function wordCount(markdown: string) {
  const words = markdown.replace(/[#>*_`\-[\]()!]/g, ' ').trim().split(/\s+/).filter(Boolean);
  return words.length;
}

export function notebookToMarkdown(notebook: Notebook, pages: Page[]) {
  const notebookPages = pages.filter((page) => page.notebook_id === notebook.id).sort((a, b) => a.sort_order - b.sort_order);
  if (notebookPages.length > 1) {
    return serializeSharedProjectPages(
      notebookPages.map((page, index) => ({
        id: `pg-${index + 1}`,
        title: page.title,
        icon: page.icon && page.icon.length <= 4 ? page.icon : '📄',
        content: stripLeadingTitle(tiptapJsonToMarkdown(page.content_json), page.title),
      }))
    );
  }
  return [notebook.description, ...notebookPages.map((page) => `## ${page.title}\n\n${stripLeadingTitle(tiptapJsonToMarkdown(page.content_json), page.title)}`)].filter(Boolean).join('\n\n');
}

export function pageToMarkdown(page: Page) {
  return tiptapJsonToMarkdown(page.content_json);
}

export function deckToMarkdown(deck: FlashcardDeck, cards: Flashcard[]) {
  const deckCards = cards.filter((card) => card.deck_id === deck.id && !card.archived);
  return [deck.description, ...deckCards.map((card, index) => `### ${index + 1}. ${card.front.trim()}\n\n${card.back.trim()}`)].filter(Boolean).join('\n\n');
}

function stripLeadingTitle(markdown: string, title: string) {
  const lines = markdown.split('\n');
  if (lines[0]?.replace(/^#+\s*/, '').trim() === title.trim()) return lines.slice(1).join('\n').trim();
  return markdown.trim();
}

/** Splits a shared notebook back into pages on level-2 headings. */
export function splitIntoPages(markdown: string, fallbackTitle: string) {
  const sections: { title: string; body: string }[] = [];
  let intro = '';
  let current: { title: string; body: string } | null = null;
  for (const line of markdown.split('\n')) {
    const match = line.match(/^##\s+(.+)$/);
    if (match) {
      if (current) sections.push(current);
      current = { title: match[1].trim(), body: '' };
    } else if (current) current.body += `${line}\n`;
    else intro += `${line}\n`;
  }
  if (current) sections.push(current);
  if (sections.length === 0) return { intro: '', pages: [{ title: fallbackTitle, body: markdown }] };
  return { intro: intro.trim(), pages: sections };
}

/** Parses "### n. Front\n\nBack" blocks from a shared deck. */
export function parseDeckCards(markdown: string) {
  const cards: { front: string; back: string }[] = [];
  const blocks = markdown.split(/^###\s+/m).slice(1);
  for (const block of blocks) {
    const [first, ...rest] = block.split('\n');
    const front = first.replace(/^\d+\.\s*/, '').trim();
    const back = rest.join('\n').trim();
    if (front && back) cards.push({ front, back });
  }
  return cards;
}

export interface SharedProjectPage {
  id: string;
  title: string;
  icon: string;
  content: string;
}

const MULTI_HEADER = '<!-- SW_PAGES_V1 -->';
const PAGE_META_RE = /^<!--\s*@page:(\{.*\})\s*-->$/;

function sanitizePageMeta(
  raw: Partial<SharedProjectPage> | null,
  fallbackIndex: number
): SharedProjectPage {
  const id =
    typeof raw?.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 64)
      : `pg-${fallbackIndex + 1}`;
  const title =
    typeof raw?.title === 'string' && raw.title.trim()
      ? raw.title.trim().slice(0, 120)
      : `Página ${fallbackIndex + 1}`;
  const icon =
    typeof raw?.icon === 'string' && raw.icon.trim()
      ? raw.icon.trim().slice(0, 8)
      : '📄';
  return { id, title, icon, content: '' };
}

/**
 * Parses a SharedProject.content string into 1 or more structured pages.
 * Backward-compatible with plain Markdown single-page projects.
 */
export function parseSharedProjectPages(
  rawContent: string,
  fallbackTitle = 'Página principal'
): SharedProjectPage[] {
  const normalized = (rawContent || '').replace(/\r\n/g, '\n');
  if (!normalized.startsWith(MULTI_HEADER)) {
    return [
      {
        id: 'pg-1',
        title: fallbackTitle,
        icon: '📄',
        content: normalized,
      },
    ];
  }

  const lines = normalized.split('\n');
  const pages: SharedProjectPage[] = [];
  let current: SharedProjectPage | null = null;
  let bodyLines: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const match = line.match(PAGE_META_RE);
    if (match) {
      if (current) {
        current.content = bodyLines.join('\n').replace(/^\n+|\n+$/g, '');
        pages.push(current);
      }
      try {
        const parsed = JSON.parse(match[1]) as Partial<SharedProjectPage>;
        current = sanitizePageMeta(parsed, pages.length);
      } catch {
        current = sanitizePageMeta(null, pages.length);
      }
      bodyLines = [];
    } else if (current) {
      bodyLines.push(line);
    }
  }

  if (current) {
    current.content = bodyLines.join('\n').replace(/^\n+|\n+$/g, '');
    pages.push(current);
  }

  if (pages.length === 0) {
    return [
      {
        id: 'pg-1',
        title: fallbackTitle,
        icon: '📄',
        content: '',
      },
    ];
  }

  return pages;
}

/**
 * Serializes 1 or more SharedProjectPages into a single Markdown-compatible string.
 * Keeps single-page plain Markdown clean when default metadata hasn't been customized.
 */
export function serializeSharedProjectPages(
  pages: SharedProjectPage[],
  defaultSingleTitle = 'Página principal'
): string {
  if (pages.length === 0) return '';
  if (
    pages.length === 1 &&
    pages[0].title === defaultSingleTitle &&
    pages[0].icon === '📄'
  ) {
    return pages[0].content;
  }

  const parts: string[] = [MULTI_HEADER];
  for (const page of pages) {
    const meta = JSON.stringify({
      id: page.id,
      title: page.title.trim() || 'Sem título',
      icon: page.icon || '📄',
    });
    parts.push(`<!-- @page:${meta} -->`);
    if (page.content.trim()) {
      parts.push(page.content.replace(/^\n+|\n+$/g, ''));
    }
  }
  return parts.join('\n\n');
}

/** Exports all pages in a multi-page bundle into clean readable Markdown. */
export function sharedPagesToReadableMarkdown(
  projectTitle: string,
  pages: SharedProjectPage[]
): string {
  if (pages.length <= 1) {
    return `# ${projectTitle}\n\n${pages[0]?.content || ''}`;
  }
  return [
    `# ${projectTitle}`,
    ...pages.map((p) => `## ${p.icon} ${p.title}\n\n${p.content.trim()}`),
  ].join('\n\n---\n\n');
}

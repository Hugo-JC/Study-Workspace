import { markdownToTipTapJson } from '@/lib/documents/markdown-to-tiptap';
import { parseDeckCards, splitIntoPages } from '@/lib/projects/markdown';
import { parseSharedProjectPages } from '@/lib/projects/pages';
import type { SharedProject } from '@/lib/projects/client';
import { useWorkspaceStore } from '@/stores/workspace-store';

/** Copies a shared item into the local workspace and returns the route to open. */
export function importSharedItem(project: SharedProject, content: string): string {
  const store = useWorkspaceStore.getState();
  if (project.kind === 'deck') {
    const deck = store.createDeck({ title: project.title, description: project.description });
    for (const card of parseDeckCards(content)) {
      store.addFlashcard({ deckId: deck.id, front: card.front, back: card.back });
    }
    return `/study/flashcards/${deck.id}`;
  }

  const parsedMulti = parseSharedProjectPages(content, project.title);
  const notebook = store.createNotebook({
    title: project.title,
    description: project.description || 'Importado de um projeto partilhado',
    icon: project.icon || 'BookOpen',
    color: '#2DD4BF',
    cover: 'ocean-mist',
  });

  if (parsedMulti.length > 1) {
    for (const pg of parsedMulti) {
      store.createPage({
        notebookId: notebook.id,
        title: pg.title,
        icon: pg.icon,
        initialJson: markdownToTipTapJson(`# ${pg.title}\n\n${pg.content.trim()}`),
      });
    }
    return `/notebooks/${notebook.id}`;
  }

  const singleContent = parsedMulti[0]?.content ?? content;
  const { intro, pages } =
    project.kind === 'notebook'
      ? splitIntoPages(singleContent, project.title)
      : { intro: '', pages: [{ title: parsedMulti[0]?.title || project.title, body: singleContent }] };
  if (intro && project.kind === 'notebook' && !project.description) {
    store.updateNotebook(notebook.id, { description: intro.slice(0, 280) });
  }
  let firstPageId: string | null = null;
  for (const page of pages) {
    const created = store.createPage({
      notebookId: notebook.id,
      title: page.title,
      initialJson: markdownToTipTapJson(`# ${page.title}\n\n${page.body.trim()}`),
    });
    firstPageId ??= created.id;
  }
  return pages.length === 1 && firstPageId ? `/pages/${firstPageId}` : `/notebooks/${notebook.id}`;
}

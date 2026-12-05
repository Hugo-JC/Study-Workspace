'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Share2 } from 'lucide-react';
import { useSWRConfig } from 'swr';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { tiptapJsonToMarkdown } from '@/lib/documents/chunking';
import { sharedAction, sharedProjectsKey } from '@/lib/projects/client';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { Notebook } from '@/types/workspace';

export function ShareNotebook({ notebook }: { notebook: Notebook }) {
  const pages = useWorkspaceStore((s) => s.data.pages);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);
  const [message, setMessage] = useState('');
  const { mutate } = useSWRConfig();

  async function share() {
    const notebookPages = pages.filter((page) => page.notebook_id === notebook.id).sort((a, b) => a.sort_order - b.sort_order);
    const content = [notebook.description, ...notebookPages.map((page) => `## ${page.title}\n\n${tiptapJsonToMarkdown(page.content_json)}`)].filter(Boolean).join('\n\n');
    if (content.length > 100000) { setMessage('Este caderno é demasiado grande para uma cópia partilhada.'); return; }
    setBusy(true); setMessage('');
    try {
      await sharedAction({ action: 'share-notebook', title: notebook.title.slice(0, 120), content });
      await mutate(sharedProjectsKey);
      setCreated(true);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível partilhar o caderno.'); }
    finally { setBusy(false); }
  }

  return <Dialog onOpenChange={(open) => { if (open) { setCreated(false); setMessage(''); } }}>
    <DialogTrigger render={<Button type="button" variant="ghost" size="icon-sm" aria-label={`Partilhar ${notebook.title}`} />}><Share2 aria-hidden="true" /></DialogTrigger>
    <DialogContent>
      <DialogHeader><DialogTitle>Partilhar caderno</DialogTitle><DialogDescription>Cria uma cópia partilhada de {notebook.title} para convidares colaboradores.</DialogDescription></DialogHeader>
      <div className="rounded-xl border border-border bg-surface-elevated p-4 text-sm leading-relaxed text-muted-foreground">A cópia inclui o texto das páginas em Markdown. As fontes, ficheiros e organização em pastas não são incluídos. Alterações posteriores não sincronizam com o caderno original.</div>
      {message && <p role="alert" className="text-sm text-danger">{message}</p>}
      {created ? <div className="flex flex-col gap-3"><p role="status" className="text-sm text-foreground">Cópia criada. Abre os projetos partilhados para convidar pessoas.</p><Link href="/projects" className={buttonVariants()}>Abrir projetos partilhados</Link></div> : <DialogFooter><Button type="button" onClick={share} disabled={busy}>{busy ? 'A criar cópia...' : 'Criar cópia partilhada'}</Button></DialogFooter>}
    </DialogContent>
  </Dialog>;
}

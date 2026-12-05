'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, FileText, Info, Loader2, Users } from 'lucide-react';
import { useSWRConfig } from 'swr';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { InviteForm } from '@/components/projects/InviteForm';
import { KIND_LABEL, sharedAction, sharedProjectsKey, type SharedKind } from '@/lib/projects/client';
import { wordCount } from '@/lib/projects/markdown';

const INCLUDED: Record<Exclude<SharedKind, 'project'>, string> = {
  notebook: 'O texto de todas as páginas em Markdown, uma secção por página. Fontes, ficheiros e pastas ficam de fora.',
  page: 'O conteúdo da página em Markdown, com títulos, listas, tarefas e tabelas.',
  deck: 'Todas as cartas ativas (frente e verso). O progresso de revisão fica só contigo.',
};

export interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: Exclude<SharedKind, 'project'>;
  title: string;
  icon?: string;
  description?: string;
  getContent: () => string;
}

export function ShareDialog({ open, onOpenChange, kind, title, icon, description, getContent }: ShareDialogProps) {
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needsLogin, setNeedsLogin] = useState(false);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [invited, setInvited] = useState<string[]>([]);
  const preview = open ? getContent() : '';
  const words = open ? wordCount(preview) : 0;
  const tooLarge = preview.length > 100000;

  function reset(next: boolean) {
    if (next) { setProjectId(null); setInvited([]); setError(''); setNeedsLogin(false); }
    onOpenChange(next);
  }

  async function create() {
    setBusy(true);
    setError('');
    try {
      const result = await sharedAction<{ id: string }>({ action: 'share-item', kind, title: title.slice(0, 120), content: getContent(), description: (description || '').slice(0, 500), icon: icon && icon.length <= 4 ? icon : undefined });
      setProjectId(result.id);
      void mutate(sharedProjectsKey);
      toast.success(`${KIND_LABEL[kind]} partilhado`, { description: 'Convida pessoas para colaborarem.' });
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401) setNeedsLogin(true);
      setError(err instanceof Error ? err.message : 'Não foi possível partilhar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogContent className="gap-5 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{projectId ? 'Convidar colaboradores' : `Partilhar ${KIND_LABEL[kind].toLowerCase()}`}</DialogTitle>
          <DialogDescription>
            {projectId ? 'O espaço partilhado está pronto. Quem convidares vê-o em Projetos partilhados.' : 'Cria uma cópia colaborativa com histórico de versões, comentários e tarefas.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-elevated/50 p-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface text-xl">{icon && icon.length <= 4 ? icon : <FileText className="size-5 text-muted-foreground" />}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{title}</p>
            <p className="text-xs text-muted-foreground">{KIND_LABEL[kind]} · {words.toLocaleString('pt-PT')} palavras</p>
          </div>
          {projectId && <span className="flex size-6 items-center justify-center rounded-full bg-success/15 text-success animate-in zoom-in-50"><Check className="size-3.5" /></span>}
        </div>

        {!projectId ? (
          <>
            <div className="flex gap-2.5 text-xs leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <p>{INCLUDED[kind]} As alterações no espaço partilhado não mudam o original.</p>
            </div>
            {tooLarge && <p role="alert" className="text-xs text-danger">Este conteúdo é demasiado grande para partilhar (máx. 100 000 caracteres).</p>}
            {error && <p role="alert" className="text-xs text-danger">{error} {needsLogin && <Link href="/login" className="font-medium underline underline-offset-2">Iniciar sessão</Link>}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={() => reset(false)}>Cancelar</Button>
              <Button onClick={create} disabled={busy || tooLarge}>
                {busy ? <Loader2 className="animate-spin" /> : <Users />}
                {busy ? 'A partilhar...' : 'Criar espaço partilhado'}
              </Button>
            </div>
          </>
        ) : (
          <>
            <InviteForm projectId={projectId} autoFocus onInvited={(email) => setInvited((list) => [...list, email])} />
            {invited.length > 0 && (
              <ul className="flex flex-col gap-1.5">
                {invited.map((email) => (
                  <li key={email} className="flex items-center gap-2 text-xs text-muted-foreground animate-in fade-in slide-in-from-top-1">
                    <Check className="size-3.5 text-success" /> Convite enviado para <span className="font-medium text-foreground">{email}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={() => reset(false)}>Concluído</Button>
              <Link href={`/projects/${projectId}`} onClick={() => reset(false)} className={buttonVariants()}>
                Abrir espaço <ArrowRight data-icon="inline-end" />
              </Link>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

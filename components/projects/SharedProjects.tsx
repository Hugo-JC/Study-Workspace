'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FolderOpen, Plus, RefreshCw, Users } from 'lucide-react';
import useSWR from 'swr';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ProjectCard } from '@/components/projects/ProjectCard';
import { fetchSharedProjects, sharedAction, sharedProjectsKey } from '@/lib/projects/client';

export function SharedProjects() {
  const { data, error, mutate, isValidating } = useSWR(sharedProjectsKey, fetchSharedProjects, { refreshInterval: 30000, shouldRetryOnError: false });
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function create(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try { await sharedAction({ action: 'create', title }); setTitle(''); await mutate(); setMessage('Projeto criado.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível criar o projeto.'); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 pb-12">
    <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div className="flex flex-col gap-2"><div className="flex items-center gap-2 text-sm font-medium text-accent-teal"><Users className="size-4" /> Trabalho em conjunto</div><h1 className="text-balance font-heading text-3xl font-bold tracking-tight text-foreground">Projetos partilhados</h1><p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">Um espaço para criar, partilhar ideias e acompanhar cada alteração em conjunto.</p></div><Button variant="outline" onClick={() => void mutate()} disabled={isValidating}><RefreshCw data-icon="inline-start" className={isValidating ? 'animate-spin' : ''} /> {isValidating ? 'A atualizar...' : 'Atualizar'}</Button></header>
    {error ? <div className="surface-card flex flex-col items-start gap-3 rounded-2xl p-6"><p className="text-sm text-muted-foreground">{error.message}</p>{error.message.startsWith('Inicia sessão') && <Link href="/login" className={buttonVariants()}>Iniciar sessão</Link>}</div> : !data ? <p className="text-sm text-muted-foreground">A carregar projetos...</p> : <>
      <div className="surface-card flex flex-col gap-5 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"><div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground"><FolderOpen className="size-5" /></span><div className="flex flex-col gap-1"><h2 className="font-heading font-semibold">Começa algo em conjunto</h2><p className="text-sm leading-relaxed text-muted-foreground">Cria um projeto ou partilha uma cópia a partir dos teus cadernos.</p></div></div><Link href="/notebooks" className={buttonVariants({ variant: 'outline', size: 'sm' })}>Ver cadernos <ArrowRight data-icon="inline-end" /></Link></div>
      <form onSubmit={create} className="flex flex-col gap-2"><label htmlFor="project-title" className="text-sm font-semibold text-foreground">Novo projeto</label><div className="flex flex-col gap-2 sm:flex-row"><Input id="project-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Dá um nome ao projeto..." required maxLength={120} /><Button type="submit" disabled={busy || !title.trim()}><Plus data-icon="inline-start" /> Criar projeto</Button></div>{message && <p role="status" className="text-sm text-foreground">{message}</p>}</form>
      <section aria-label="Os teus projetos" className="flex flex-col gap-4"><div className="flex items-center justify-between"><h2 className="font-heading text-lg font-semibold text-foreground">Os teus espaços</h2><span className="text-sm text-muted-foreground">{data.projects.length} {data.projects.length === 1 ? 'espaço' : 'espaços'}</span></div>{data.projects.length === 0 ? <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border p-10 text-center"><FolderOpen className="size-6 text-muted-foreground" /><p className="font-medium text-foreground">Ainda não tens espaços partilhados.</p><p className="text-sm text-muted-foreground">Cria um projeto ou aceita um convite nas notificações.</p></div> : data.projects.map((project) => <ProjectCard key={project.id} project={project} isOwner={project.owner_id === data.userId} refresh={() => mutate()} />)}</section>
    </>}
  </div>;
}

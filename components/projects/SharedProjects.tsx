'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FolderOpen, Plus, Users } from 'lucide-react';
import useSWR from 'swr';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { fetchSharedProjects, sharedAction, sharedProjectsKey, type SharedProject } from '@/lib/projects/client';

function ProjectCard({ project, isOwner, refresh }: { project: SharedProject; isOwner: boolean; refresh: () => Promise<unknown> }) {
  const [content, setContent] = useState(project.content);
  const [version, setVersion] = useState(project.version);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const changedElsewhere = project.version !== version;

  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const result = await sharedAction({ action: 'save', projectId: project.id, content, version });
      setVersion(result.version);
      await refresh();
      setMessage('Alterações guardadas.');
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Não foi possível guardar.'); }
    finally { setBusy(false); }
  }
  async function invite(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const result = await sharedAction({ action: 'invite', projectId: project.id, email });
      setEmail('');
      setMessage(result.emailSent ? 'Convite criado e email enviado.' : 'Convite criado na caixa de notificações, mas o email não pôde ser enviado. Avisa a pessoa para consultar o workspace.');
      await refresh();
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Não foi possível convidar.'); }
    finally { setBusy(false); }
  }

  return (
    <article className="surface-card flex flex-col gap-5 rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-teal/15 text-accent-teal"><FolderOpen className="h-5 w-5" aria-hidden="true" /></span><div><h2 className="font-heading text-lg font-semibold text-foreground">{project.title}</h2><p className="text-sm text-muted-foreground">{isOwner ? 'Criado por ti' : 'Partilhado contigo'}</p></div></div>
        <span className="rounded-full bg-surface-elevated px-3 py-1 text-xs font-medium text-muted-foreground">{isOwner ? 'Proprietário' : 'Colaborador'}</span>
      </div>
      <form onSubmit={save} className="flex flex-col gap-3">
        <label htmlFor={`content-${project.id}`} className="text-sm font-medium text-foreground">Notas do projeto</label>
        <textarea id={`content-${project.id}`} value={content} onChange={(event) => setContent(event.target.value)} maxLength={100000} placeholder="Escreve aqui as notas que queres partilhar..." className="min-h-40 w-full resize-y rounded-xl border border-border bg-background p-3 text-sm leading-relaxed text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent-teal" />
        {changedElsewhere && <p className="text-sm text-muted-foreground">Existe uma versão mais recente. Copia as tuas alterações antes de atualizar a página.</p>}
        <div><Button size="sm" type="submit" disabled={busy || content === project.content || changedElsewhere}>Guardar alterações</Button></div>
      </form>
      {isOwner && <form onSubmit={invite} className="flex flex-col gap-2 border-t border-border pt-4"><label htmlFor={`invite-${project.id}`} className="text-sm font-medium text-foreground">Convidar colaborador</label><p className="text-sm text-muted-foreground">A pessoa tem de ter uma conta com email confirmado.</p><div className="flex flex-col gap-2 sm:flex-row"><Input id={`invite-${project.id}`} type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nome@exemplo.com" required maxLength={254} /><Button size="sm" type="submit" disabled={busy}>Enviar convite</Button></div></form>}
      {message && <p role="status" className="text-sm text-foreground">{message}</p>}
    </article>
  );
}

export function SharedProjects() {
  const { data, error, mutate } = useSWR(sharedProjectsKey, fetchSharedProjects, { refreshInterval: 30000, shouldRetryOnError: false });
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function create(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try { await sharedAction({ action: 'create', title }); setTitle(''); await mutate(); setMessage('Projeto criado.'); }
    catch (err) { setMessage(err instanceof Error ? err.message : 'Não foi possível criar o projeto.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-7">
      <header className="flex flex-col gap-2"><div className="flex items-center gap-2 text-sm font-medium text-accent-teal"><Users className="h-4 w-4" aria-hidden="true" /> Trabalho em conjunto</div><h1 className="text-balance font-heading text-3xl font-bold tracking-tight text-foreground">Projetos partilhados</h1><p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">Cria um espaço para trabalhar com outras pessoas. Os projetos partilhados são independentes dos teus cadernos locais.</p></header>
      {error ? <div className="surface-card flex flex-col items-start gap-3 rounded-2xl p-6"><p className="text-sm text-muted-foreground">{error.message}</p>{error.message.startsWith('Inicia sessão') && <Button render={<Link href="/login" />}>Iniciar sessão</Button>}</div> : !data ? <p className="text-sm text-muted-foreground">A carregar projetos...</p> : <>
        <form onSubmit={create} className="surface-card flex flex-col gap-3 rounded-2xl p-5"><label htmlFor="project-title" className="text-sm font-semibold text-foreground">Criar um projeto</label><div className="flex flex-col gap-2 sm:flex-row"><Input id="project-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Nome do projeto" required maxLength={120} /><Button type="submit" disabled={busy || !title.trim()}><Plus className="h-4 w-4" aria-hidden="true" /> Criar projeto</Button></div>{message && <p role="status" className="text-sm text-foreground">{message}</p>}</form>
        <section aria-label="Os teus projetos" className="flex flex-col gap-4"><div className="flex items-center justify-between"><h2 className="font-heading text-lg font-semibold text-foreground">Os teus projetos</h2><span className="text-sm text-muted-foreground">{data.projects.length}</span></div>{data.projects.length === 0 ? <div className="rounded-2xl border border-dashed border-border p-8 text-center"><p className="font-medium text-foreground">Ainda não tens projetos partilhados.</p><p className="pt-1 text-sm text-muted-foreground">Cria um projeto ou aceita um convite nas notificações.</p></div> : data.projects.map((project) => <ProjectCard key={project.id} project={project} isOwner={project.owner_id === data.userId} refresh={() => mutate()} />)}</section>
      </>}
    </div>
  );
}

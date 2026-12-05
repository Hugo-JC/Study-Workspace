'use client';

import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { BookOpen, Clock3, FolderOpen, GitCompareArrows, RotateCcw, Users } from 'lucide-react';
import useSWR from 'swr';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { sharedAction, type SharedProject, type SharedVersion } from '@/lib/projects/client';

async function fetchHistory(url: string): Promise<{ versions: SharedVersion[] }> {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Não foi possível carregar o histórico.');
  return data;
}

function Changes({ before, after }: { before: string; after: string }) {
  const oldLines = before.split('\n');
  const newLines = after.split('\n');
  let start = 0;
  while (start < oldLines.length && start < newLines.length && oldLines[start] === newLines[start]) start++;
  let end = 0;
  while (end < oldLines.length - start && end < newLines.length - start && oldLines[oldLines.length - 1 - end] === newLines[newLines.length - 1 - end]) end++;
  const removed = oldLines.slice(start, oldLines.length - end);
  const added = newLines.slice(start, newLines.length - end);
  if (before === after) return <p className="text-sm text-muted-foreground">Sem diferenças em relação à versão atual.</p>;
  return <div className="flex max-h-72 flex-col gap-2 overflow-auto rounded-xl bg-background p-3 font-mono text-xs leading-relaxed"><p className="text-muted-foreground">Trecho alterado · versão selecionada → versão atual</p>{removed.map((line, i) => <div key={`old-${i}`} className="whitespace-pre-wrap break-all text-danger">− {line || ' '}</div>)}{added.map((line, i) => <div key={`new-${i}`} className="whitespace-pre-wrap break-all text-accent-teal">+ {line || ' '}</div>)}</div>;
}

export function ProjectCard({ project, isOwner, refresh }: { project: SharedProject; isOwner: boolean; refresh: () => Promise<unknown> }) {
  const [content, setContent] = useState(project.content);
  const [baseContent, setBaseContent] = useState(project.content);
  const [version, setVersion] = useState(project.version);
  const [email, setEmail] = useState('');
  const [tab, setTab] = useState('edit');
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const changedElsewhere = project.version !== version;
  const dirty = content !== baseContent;
  const { data: history, error: historyError, mutate: refreshHistory } = useSWR<{ versions: SharedVersion[] }>(tab === 'history' ? `/api/shared-projects?history=${project.id}` : null, fetchHistory);
  const selectedVersion = history?.versions.find((item) => item.version === selected) ?? history?.versions[0];

  async function saveContent(nextContent: string) {
    setBusy(true); setMessage('');
    try {
      const result = await sharedAction({ action: 'save', projectId: project.id, content: nextContent, version });
      setContent(nextContent); setBaseContent(nextContent); setVersion(result.version);
      await refresh(); await refreshHistory();
      setMessage('Alterações guardadas numa nova versão.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível guardar.'); }
    finally { setBusy(false); }
  }

  function loadLatest() {
    if (dirty && !window.confirm('Tens alterações por guardar. Ao atualizar este editor, o rascunho será substituído. Continuar?')) return;
    setContent(project.content); setBaseContent(project.content); setVersion(project.version); setMessage('Editor atualizado.');
  }

  async function invite(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const result = await sharedAction({ action: 'invite', projectId: project.id, email });
      setEmail(''); setMessage(result.emailSent ? 'Convite criado e email enviado.' : 'Convite criado nas notificações. Não foi possível enviar o email.');
      await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível convidar.'); }
    finally { setBusy(false); }
  }

  return <article id={`project-${project.id}`} className="surface-card flex min-w-0 flex-col overflow-hidden rounded-2xl">
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border p-5 sm:p-6">
      <div className="flex min-w-0 items-start gap-3"><span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">{project.kind === 'notebook' ? <BookOpen className="size-5" /> : <FolderOpen className="size-5" />}</span><div className="min-w-0"><h2 className="break-words font-heading text-lg font-semibold text-foreground">{project.title}</h2><p className="text-sm text-muted-foreground">{project.kind === 'notebook' ? 'Cópia de caderno' : 'Projeto'} · {isOwner ? 'Criado por ti' : 'Partilhado contigo'}</p></div></div>
      <span className="rounded-full bg-surface-elevated px-3 py-1 text-xs font-medium text-muted-foreground">Versão {project.version}</span>
    </div>
    <div className="flex flex-col gap-4 p-5 sm:p-6">
      {changedElsewhere && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent-teal/30 bg-accent p-3 text-sm text-foreground"><span>Há uma versão mais recente. O teu rascunho continua aqui.</span><Button variant="outline" size="sm" onClick={loadLatest}>Carregar versão mais recente</Button></div>}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList><TabsTrigger value="edit">Editar</TabsTrigger><TabsTrigger value="preview">Pré-visualizar</TabsTrigger><TabsTrigger value="history">Histórico</TabsTrigger></TabsList>
        <TabsContent value="edit" className="flex flex-col gap-3 pt-4"><label htmlFor={`content-${project.id}`} className="text-sm font-medium text-foreground">Conteúdo partilhado</label><Textarea id={`content-${project.id}`} value={content} onChange={(event) => setContent(event.target.value)} maxLength={100000} placeholder="Escreve notas, tarefas e ideias em Markdown..." className="min-h-52 resize-y leading-relaxed" /><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">Suporta Markdown · {dirty ? 'Alterações por guardar' : 'Sem alterações por guardar'}</p><Button size="sm" disabled={busy || !dirty || changedElsewhere} onClick={() => void saveContent(content)}>Guardar alterações</Button></div></TabsContent>
        <TabsContent value="preview" className="pt-4"><div className="prose prose-sm max-w-none rounded-xl border border-border bg-background p-4 text-foreground dark:prose-invert">{content ? <ReactMarkdown skipHtml components={{ img: () => null }}>{content}</ReactMarkdown> : <p className="text-muted-foreground">Ainda não há conteúdo para apresentar.</p>}</div></TabsContent>
        <TabsContent value="history" className="flex flex-col gap-4 pt-4"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Clock3 className="size-4" /> Cada gravação cria uma versão. Podes comparar e restaurar.</div>{historyError ? <p className="text-sm text-danger">{historyError.message}</p> : !history ? <p className="text-sm text-muted-foreground">A carregar histórico...</p> : <><div className="flex max-h-48 flex-col gap-1 overflow-auto">{history.versions.map((item) => <button type="button" key={item.version} onClick={() => setSelected(item.version)} aria-pressed={selectedVersion?.version === item.version} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors ${selectedVersion?.version === item.version ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-surface-hover hover:text-foreground'}`}><span className="font-medium">Versão {item.version} · {item.author_name}</span><span className="text-xs">{new Date(item.created_at).toLocaleString('pt-PT')}</span></button>)}</div>{selectedVersion && <div className="flex flex-col gap-3"><div className="flex flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-2 text-sm font-medium"><GitCompareArrows className="size-4" /> Comparar com versão atual</span><Button size="sm" variant="outline" disabled={busy || changedElsewhere || selectedVersion.version === version} onClick={() => { if ((!dirty || window.confirm('Restaurar irá substituir o teu rascunho não guardado. Continuar?')) && window.confirm(`Restaurar a versão ${selectedVersion.version}? Será criada uma nova versão.`)) void saveContent(selectedVersion.content); }}><RotateCcw data-icon="inline-start" /> Restaurar</Button></div><Changes before={selectedVersion.content} after={project.content} /></div>}</>}</TabsContent>
      </Tabs>
      {isOwner && <form onSubmit={invite} className="flex flex-col gap-3 border-t border-border pt-4"><div className="flex items-center gap-2 text-sm font-medium text-foreground"><Users className="size-4 text-muted-foreground" /> Convidar colaborador</div><p className="text-sm text-muted-foreground">A pessoa deve ter uma conta com email confirmado.</p><div className="flex flex-col gap-2 sm:flex-row"><label htmlFor={`invite-${project.id}`} className="sr-only">Email do colaborador</label><Input id={`invite-${project.id}`} type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nome@exemplo.com" required maxLength={254} /><Button size="sm" type="submit" disabled={busy}>Enviar convite</Button></div></form>}
      {message && <p role="status" className="text-sm text-foreground">{message}</p>}
    </div>
  </article>;
}

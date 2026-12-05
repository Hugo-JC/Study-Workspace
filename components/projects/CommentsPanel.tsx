'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { Check, Loader2, MessageSquare, MoreHorizontal, RotateCcw, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Textarea } from '@/components/ui/textarea';
import { UserAvatar } from '@/components/projects/UserAvatar';
import { fetchJson, sharedAction, sharedDetailKey, type SharedComment, type SharedProject } from '@/lib/projects/client';
import { fullDate, timeAgo } from '@/lib/projects/time';
import { cn } from '@/lib/utils';

export function CommentsPanel({ project, userId, quote, onClearQuote, onChanged }: { project: SharedProject; userId: string; quote: string; onClearQuote: () => void; onChanged: () => void }) {
  const key = sharedDetailKey(project.id, 'comments');
  const { data, error, mutate, isLoading } = useSWR(key + `&c=${project.open_comments}`, (url: string) => fetchJson<{ comments: SharedComment[] }>(url), { keepPreviousData: true });
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<'open' | 'resolved'>('open');
  const comments = data?.comments ?? [];
  const visible = comments.filter((c) => (filter === 'open' ? !c.resolved : c.resolved));
  const resolvedCount = comments.filter((c) => c.resolved).length;

  async function send(event?: React.FormEvent) {
    event?.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try {
      await sharedAction({ action: 'comment', projectId: project.id, body: body.trim(), quote: quote || undefined });
      setBody('');
      onClearQuote();
      setFilter('open');
      await mutate();
      onChanged();
    } catch (err) { toast.error(err instanceof Error ? err.message : 'Não foi possível comentar.'); }
    finally { setBusy(false); }
  }

  async function act(body: Record<string, unknown>, optimistic: (list: SharedComment[]) => SharedComment[]) {
    const previous = data;
    void mutate({ comments: optimistic(comments) }, { revalidate: false });
    try { await sharedAction(body); onChanged(); void mutate(); }
    catch (err) { void mutate(previous, { revalidate: false }); toast.error(err instanceof Error ? err.message : 'Não foi possível concluir.'); }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b border-border px-3 py-2">
        {(['open', 'resolved'] as const).map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f} className={cn('rounded-md px-2.5 py-1 text-xs font-medium transition-colors', filter === f ? 'bg-surface-hover text-foreground' : 'text-muted-foreground hover:text-foreground')}>
            {f === 'open' ? `Abertos (${comments.length - resolvedCount})` : `Resolvidos (${resolvedCount})`}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto">
        {error ? <p className="p-4 text-sm text-muted-foreground">{error.message}</p>
          : isLoading && !data ? <div className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> A carregar...</div>
          : visible.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <MessageSquare className="size-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">{filter === 'open' ? 'Sem comentários abertos. Seleciona texto no editor para comentar uma parte.' : 'Nenhum comentário resolvido.'}</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-1 p-2">
              {visible.map((comment) => {
                const mine = comment.author_id === userId;
                const canManage = mine || project.role === 'owner';
                return (
                  <li key={comment.id} className={cn('group rounded-xl p-3 transition-colors hover:bg-surface-hover/40 animate-in fade-in', comment.resolved && 'opacity-70')}>
                    <div className="flex items-start gap-2.5">
                      <UserAvatar name={comment.author_name} seed={comment.author_id} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-[13px]"><span className="font-medium text-foreground">{mine ? 'Tu' : comment.author_name}</span> <span className="text-[11px] text-muted-foreground" title={fullDate(comment.created_at)}>{timeAgo(comment.created_at)}</span></p>
                          <div className="flex items-center opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                            <Button variant="ghost" size="icon-xs" aria-label={comment.resolved ? 'Reabrir' : 'Resolver'} onClick={() => act({ action: 'resolve-comment', commentId: comment.id, resolved: !comment.resolved }, (list) => list.map((c) => c.id === comment.id ? { ...c, resolved: !c.resolved } : c))}>
                              {comment.resolved ? <RotateCcw /> : <Check />}
                            </Button>
                            {canManage && (
                              <DropdownMenu>
                                <DropdownMenuTrigger render={<Button variant="ghost" size="icon-xs" aria-label="Mais ações" />}><MoreHorizontal /></DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem variant="destructive" onClick={() => act({ action: 'delete-comment', commentId: comment.id }, (list) => list.filter((c) => c.id !== comment.id))}><Trash2 /> Eliminar</DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                        </div>
                        {comment.quote && <p className="mt-1.5 line-clamp-2 border-l-2 border-accent-teal/60 pl-2 text-xs italic text-muted-foreground">{comment.quote}</p>}
                        <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-foreground">{comment.body}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
      </div>
      <form onSubmit={send} className="border-t border-border p-3">
        {quote && (
          <div className="mb-2 flex items-start gap-2 rounded-lg bg-surface-elevated/70 px-2.5 py-1.5 text-xs animate-in fade-in slide-in-from-bottom-1">
            <span className="line-clamp-2 flex-1 border-l-2 border-accent-teal/60 pl-2 italic text-muted-foreground">{quote}</span>
            <button type="button" onClick={onClearQuote} aria-label="Remover citação" className="text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>
          </div>
        )}
        <label htmlFor="comment-body" className="sr-only">Novo comentário</label>
        <Textarea
          id="comment-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(); } }}
          placeholder={quote ? 'Comentar a seleção...' : 'Escreve um comentário...'}
          maxLength={2000}
          rows={2}
          className="min-h-[64px] resize-none text-[13px]"
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="text-[11px] text-muted-foreground">⌘ + Enter para enviar</span>
          <Button type="submit" size="xs" disabled={busy || !body.trim()}>{busy && <Loader2 className="animate-spin" />}Comentar</Button>
        </div>
      </form>
    </div>
  );
}

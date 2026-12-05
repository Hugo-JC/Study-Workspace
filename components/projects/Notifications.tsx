'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, BellOff, Check, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { UserAvatar } from '@/components/projects/UserAvatar';
import { useSharedProjects, useSeenVersions, hasUnseenChanges } from '@/hooks/use-shared-projects';
import { useAccount } from '@/hooks/use-account';
import { KIND_LABEL, ROLE_LABEL, sharedAction } from '@/lib/projects/client';
import { timeAgo } from '@/lib/projects/time';

export function Notifications() {
  const router = useRouter();
  const { data: account } = useAccount();
  const { data, mutate } = useSharedProjects();
  const seen = useSeenVersions();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const invitations = data?.invitations ?? [];
  const updates = (data?.projects ?? []).filter((p) => hasUnseenChanges(p, seen, data?.userId)).slice(0, 5);
  const count = invitations.length + updates.length;

  async function respond(invitationId: string, accept: boolean) {
    setBusy(invitationId);
    try {
      const result = await sharedAction<{ projectId: string }>({ action: 'respond', invitationId, accept });
      await mutate();
      if (accept) {
        toast.success('Convite aceite', { action: { label: 'Abrir', onClick: () => router.push(`/projects/${result.projectId}`) } });
      } else toast('Convite recusado');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível responder ao convite.');
    } finally { setBusy(null); }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<Button type="button" variant="ghost" size="icon" aria-label={count ? `Notificações: ${count} por ver` : 'Notificações'} className="relative h-10 w-10 sm:h-9 sm:w-9" />}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {count > 0 && (
          <span className="absolute right-1.5 top-1.5 flex size-2" aria-hidden="true">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent-teal opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-accent-teal ring-2 ring-background" />
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,380px)] gap-0 p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-semibold text-foreground">Notificações</p>
          {count > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground tabular-nums">{count}</span>}
        </div>
        <div className="max-h-[420px] overflow-y-auto p-1.5">
          {!account ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <p className="text-sm text-muted-foreground">Inicia sessão para receberes convites e atualizações.</p>
              <Link href="/login" onClick={() => setOpen(false)} className="text-sm font-medium text-accent-teal hover:underline">Iniciar sessão</Link>
            </div>
          ) : count === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-surface-elevated"><BellOff className="size-4 text-muted-foreground" /></span>
              <p className="text-sm font-medium text-foreground">Está tudo em dia</p>
              <p className="text-xs text-muted-foreground">Convites e alterações de outras pessoas aparecem aqui.</p>
            </div>
          ) : (
            <>
              {invitations.map((invitation) => (
                <div key={invitation.id} className="flex gap-3 rounded-lg p-2.5 transition-colors hover:bg-surface-hover/60">
                  <UserAvatar name={invitation.inviter_name || invitation.inviter_email} seed={invitation.inviter_email} size="md" />
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <p className="text-[13px] leading-snug text-muted-foreground">
                      <span className="font-medium text-foreground">{invitation.inviter_name || invitation.inviter_email}</span> convidou-te para{' '}
                      <span className="font-medium text-foreground">{invitation.project_icon} {invitation.project_title}</span>
                    </p>
                    <p className="text-[11px] text-muted-foreground">{KIND_LABEL[invitation.kind] ?? 'Projeto'} · {ROLE_LABEL[invitation.role] ?? 'Pode editar'} · {timeAgo(invitation.created_at)}</p>
                    <div className="flex gap-1.5">
                      <Button size="xs" disabled={busy !== null} onClick={() => respond(invitation.id, true)}>{busy === invitation.id ? <Loader2 className="animate-spin" /> : <Check />} Aceitar</Button>
                      <Button size="xs" variant="ghost" disabled={busy !== null} onClick={() => respond(invitation.id, false)}><X /> Recusar</Button>
                    </div>
                  </div>
                </div>
              ))}
              {updates.length > 0 && <p className="px-2.5 pb-1 pt-2.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Alterações recentes</p>}
              {updates.map((project) => (
                <Link key={project.id} href={`/projects/${project.id}`} onClick={() => setOpen(false)} className="flex gap-3 rounded-lg p-2.5 transition-colors hover:bg-surface-hover/60">
                  <UserAvatar name={project.last_editor_name || 'Colaborador'} seed={project.last_editor_id} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] leading-snug text-muted-foreground"><span className="font-medium text-foreground">{project.last_editor_name || 'Alguém'}</span> atualizou <span className="font-medium text-foreground">{project.icon} {project.title}</span></p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">Versão {project.version} · {timeAgo(project.updated_at)}</p>
                  </div>
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent-teal" aria-hidden="true" />
                </Link>
              ))}
            </>
          )}
        </div>
        {account && (
          <div className="border-t border-border p-1.5">
            <Link href="/projects" onClick={() => setOpen(false)} className="flex h-8 items-center justify-center rounded-lg text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground">Ver todos os projetos partilhados</Link>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

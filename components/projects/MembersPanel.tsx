'use client';

import useSWR from 'swr';
import { Clock, Loader2, MoreHorizontal, UserMinus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuGroup } from '@/components/ui/dropdown-menu';
import { InviteForm } from '@/components/projects/InviteForm';
import { UserAvatar } from '@/components/projects/UserAvatar';
import { fetchJson, ROLE_LABEL, sharedAction, sharedDetailKey, type SharedMember, type SharedPendingInvite, type SharedProject } from '@/lib/projects/client';
import { timeAgo } from '@/lib/projects/time';

export function MembersPanel({ project, userId, onChanged }: { project: SharedProject; userId: string; onChanged: () => void }) {
  const { data, error, mutate, isLoading } = useSWR(sharedDetailKey(project.id, 'members') + `&m=${project.member_count}`, (url: string) => fetchJson<{ members: SharedMember[]; pending: SharedPendingInvite[] }>(url), { keepPreviousData: true });
  const isOwner = project.role === 'owner';

  async function act(body: Record<string, unknown>, success: string) {
    try { await sharedAction(body); toast.success(success); await mutate(); onChanged(); }
    catch (err) { toast.error(err instanceof Error ? err.message : 'Não foi possível concluir.'); }
  }

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-5">
      {isOwner && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-foreground">Convidar pessoas</h3>
          <InviteForm projectId={project.id} onInvited={() => void mutate()} />
        </section>
      )}
      <section className="flex flex-col gap-1">
        <h3 className="mb-1 text-sm font-semibold text-foreground">Com acesso {data && <span className="font-normal text-muted-foreground">· {data.members.length}</span>}</h3>
        {error ? <p className="text-sm text-muted-foreground">{error.message}</p> : isLoading && !data ? <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> A carregar...</div> : (
          <ul className="-mx-2 flex flex-col">
            {data?.members.map((member) => (
              <li key={member.user_id} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-hover/40">
                <UserAvatar name={member.name} seed={member.user_id} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{member.name}{member.user_id === userId && <span className="font-normal text-muted-foreground"> (tu)</span>}</p>
                  <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                </div>
                {isOwner && !member.is_owner ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger render={<Button variant="ghost" size="xs" className="text-muted-foreground" />}>
                      {ROLE_LABEL[member.role]} <MoreHorizontal />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuGroup>
                        <DropdownMenuLabel>Permissão</DropdownMenuLabel>
                        <DropdownMenuRadioGroup value={member.role} onValueChange={(role) => role !== member.role && act({ action: 'set-role', projectId: project.id, userId: member.user_id, role }, 'Permissão atualizada')}>
                          <DropdownMenuRadioItem value="editor">Pode editar</DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="viewer">Pode ver</DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                      </DropdownMenuGroup>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onClick={() => act({ action: 'remove-member', projectId: project.id, userId: member.user_id }, `${member.name} foi removido`)}><UserMinus /> Remover do projeto</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <span className="shrink-0 text-xs text-muted-foreground">{ROLE_LABEL[member.role]}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      {isOwner && data && data.pending.length > 0 && (
        <section className="flex flex-col gap-1">
          <h3 className="mb-1 text-sm font-semibold text-foreground">Convites pendentes <span className="font-normal text-muted-foreground">· {data.pending.length}</span></h3>
          <ul className="-mx-2 flex flex-col">
            {data.pending.map((invite) => (
              <li key={invite.id} className="flex items-center gap-3 rounded-lg px-2 py-2">
                <span className="flex size-8 items-center justify-center rounded-full border border-dashed border-border text-muted-foreground"><Clock className="size-3.5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-foreground">{invite.email}</p>
                  <p className="text-xs text-muted-foreground">{ROLE_LABEL[invite.role]} · enviado {timeAgo(invite.created_at)}</p>
                </div>
                <Button variant="ghost" size="icon-xs" aria-label={`Cancelar convite para ${invite.email}`} onClick={() => act({ action: 'cancel-invite', invitationId: invite.id }, 'Convite cancelado')}><X /></Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!isOwner && <p className="text-xs text-muted-foreground">Só o proprietário pode convidar pessoas e mudar permissões.</p>}
    </div>
  );
}

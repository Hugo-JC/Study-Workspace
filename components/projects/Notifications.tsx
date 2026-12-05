'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import useSWR from 'swr';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { fetchSharedProjects, sharedAction, sharedProjectsKey } from '@/lib/projects/client';

export function Notifications() {
  const { data, error, mutate } = useSWR(sharedProjectsKey, fetchSharedProjects, { refreshInterval: 30000, shouldRetryOnError: false });
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const count = data?.invitations.length ?? 0;

  async function respond(invitationId: string, accept: boolean) {
    setBusy(invitationId);
    setMessage('');
    try {
      await sharedAction({ action: 'respond', invitationId, accept });
      await mutate();
      setMessage(accept ? 'Convite aceite. O projeto está disponível em Projetos partilhados.' : 'Convite recusado.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Não foi possível responder ao convite.');
    } finally { setBusy(null); }
  }

  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" variant="ghost" size="icon" aria-label={count ? `Notificações: ${count} convites pendentes` : 'Notificações'} className="relative h-10 w-10 sm:h-9 sm:w-9" />}>
        <Bell className="h-4 w-4" aria-hidden="true" />
        {count > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-accent-teal" aria-hidden="true" />}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Notificações</DialogTitle>
          <DialogDescription>Convites para colaborar nos teus projetos.</DialogDescription>
        </DialogHeader>
        <div className="flex max-h-96 flex-col gap-3 overflow-y-auto">
          {error ? <p className="text-sm text-muted-foreground">{error.message} {error.message.startsWith('Inicia sessão') && <Link href="/login" className="text-accent-teal underline">Iniciar sessão</Link>}</p> : !data ? <p className="text-sm text-muted-foreground">A carregar notificações...</p> : count === 0 ? <p className="rounded-xl bg-surface-elevated p-4 text-sm text-muted-foreground">Ainda não tens convites pendentes.</p> : data.invitations.map((invitation) => (
            <div key={invitation.id} className="flex flex-col gap-3 rounded-xl border border-border p-4">
              <div className="flex flex-col gap-1"><p className="font-medium text-foreground">{invitation.project_title}</p><p className="break-all text-sm text-muted-foreground">{invitation.inviter_email} convidou-te para colaborar.</p></div>
              <div className="flex gap-2"><Button size="sm" disabled={busy !== null} onClick={() => respond(invitation.id, true)}>Aceitar</Button><Button size="sm" variant="outline" disabled={busy !== null} onClick={() => respond(invitation.id, false)}>Recusar</Button></div>
            </div>
          ))}
          {message && <p role="status" className="text-sm text-foreground">{message}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

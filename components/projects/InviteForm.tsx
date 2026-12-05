'use client';

import { useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OptionSelect } from '@/components/ui/option-select';
import { sharedAction } from '@/lib/projects/client';

export function InviteForm({ projectId, onInvited, autoFocus }: { projectId: string; onInvited?: (email: string) => void; autoFocus?: boolean }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setError('');
    try {
      const result = await sharedAction<{ emailSent: boolean }>({ action: 'invite', projectId, email: email.trim(), role });
      toast.success('Convite enviado', { description: result.emailSent ? `${email.trim()} recebeu um email e uma notificação.` : `${email.trim()} vai ver o convite nas notificações.` });
      onInvited?.(email.trim());
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível convidar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={`invite-${projectId}`} className="sr-only">Email do colaborador</label>
        <Input
          id={`invite-${projectId}`}
          type="email"
          value={email}
          autoFocus={autoFocus}
          onChange={(event) => { setEmail(event.target.value); setError(''); }}
          placeholder="nome@exemplo.com"
          maxLength={254}
          aria-invalid={Boolean(error)}
          className="h-9 flex-1"
        />
        <div className="flex gap-2">
          <OptionSelect value={role} onValueChange={(value) => setRole(value as 'editor' | 'viewer')} aria-label="Permissão" className="h-9 w-full sm:w-[136px]">
            <option value="editor">Pode editar</option>
            <option value="viewer">Pode ver</option>
          </OptionSelect>
          <Button type="submit" size="sm" disabled={busy || !email.trim()} className="shrink-0">
            {busy ? <Loader2 className="animate-spin" /> : <Send />}
            Convidar
          </Button>
        </div>
      </div>
      {error ? <p role="alert" className="text-xs text-danger">{error}</p> : <p className="text-xs text-muted-foreground">A pessoa precisa de uma conta com email confirmado.</p>}
    </form>
  );
}

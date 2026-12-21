'use client';

import { useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OptionSelect } from '@/components/ui/option-select';
import { sharedAction } from '@/lib/projects/client';

export function InviteForm({ projectId, onInvited, autoFocus }: { projectId: string; onInvited?: (name: string) => void; autoFocus?: boolean }) {
  const [targetName, setTargetName] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!targetName.trim()) return;
    setBusy(true);
    setError('');
    try {
      await sharedAction<{ emailSent: boolean }>({
        action: 'invite',
        projectId,
        email: targetName.trim(),
        role,
      });
      toast.success('Convite enviado', {
        description: `${targetName.trim()} vai ver o convite nas notificações ao entrar no perfil.`,
      });
      onInvited?.(targetName.trim());
      setTargetName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível convidar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={`invite-${projectId}`} className="sr-only">Nome do perfil colaborador</label>
        <Input
          id={`invite-${projectId}`}
          type="text"
          value={targetName}
          autoFocus={autoFocus}
          onChange={(event) => { setTargetName(event.target.value); setError(''); }}
          placeholder="Ex.: joao silva"
          maxLength={60}
          aria-invalid={Boolean(error)}
          className="h-9 flex-1"
        />
        <div className="flex gap-2">
          <OptionSelect value={role} onValueChange={(value) => setRole(value as 'editor' | 'viewer')} aria-label="Permissão" className="h-9 w-full sm:w-[136px]">
            <option value="editor">Pode editar</option>
            <option value="viewer">Pode ver</option>
          </OptionSelect>
          <Button type="submit" size="sm" disabled={busy || !targetName.trim()} className="shrink-0">
            {busy ? <Loader2 className="animate-spin" /> : <Send />}
            Convidar
          </Button>
        </div>
      </div>
      {error ? <p role="alert" className="text-xs text-danger">{error}</p> : <p className="text-xs text-muted-foreground">A pessoa deve ter um perfil local criado com esse nome.</p>}
    </form>
  );
}

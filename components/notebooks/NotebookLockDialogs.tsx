'use client';

import { useState } from 'react';
import { ArrowLeft, KeyRound, Loader2, Lock, LockOpen, ShieldCheck, ShieldOff } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { createNotebookLock, verifyNotebookPin } from '@/lib/security/pin';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { Notebook } from '@/types/workspace';

export function isNotebookLockedForSession(notebook: Notebook | null | undefined, unlockedIds: string[]): boolean {
  if (!notebook?.lock_enabled || !notebook.lock_hash || !notebook.lock_salt) return false;
  return !unlockedIds.includes(notebook.id);
}

/** Dialog to set, change, or remove the PIN/secret code of a notebook. */
export function SetNotebookLockDialog({
  notebook,
  open,
  onOpenChange,
}: {
  notebook: Notebook;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const setNotebookLock = useWorkspaceStore((s) => s.setNotebookLock);
  const lockNotebook = useUIStore((s) => s.lockNotebook);
  const unlockNotebook = useUIStore((s) => s.unlockNotebook);

  const alreadyLocked = Boolean(notebook.lock_enabled && notebook.lock_hash && notebook.lock_salt);
  const [currentCode, setCurrentCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const resetForm = () => {
    setCurrentCode('');
    setNewCode('');
    setConfirmCode('');
    setError('');
  };

  async function handleEnableOrUpdate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const trimmed = newCode.trim();
    if (trimmed.length < 4) {
      setError('Usa pelo menos 4 caracteres ou dígitos.');
      return;
    }
    if (trimmed !== confirmCode.trim()) {
      setError('Os códigos não coincidem.');
      return;
    }
    setBusy(true);
    try {
      if (alreadyLocked) {
        const ok = await verifyNotebookPin(currentCode, notebook.lock_salt!, notebook.lock_hash!);
        if (!ok) {
          setError('O código atual está incorreto.');
          setBusy(false);
          return;
        }
      }
      const lock = await createNotebookLock(trimmed);
      setNotebookLock(notebook.id, lock);
      lockNotebook(notebook.id);
      toast.success(`"${notebook.title}" trancado com código.`);
      resetForm();
      onOpenChange(false);
    } catch {
      setError('Não foi possível guardar o código.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveLock() {
    setError('');
    if (!alreadyLocked) return;
    if (!currentCode.trim()) {
      setError('Introduz o código atual para remover a proteção.');
      return;
    }
    setBusy(true);
    try {
      const ok = await verifyNotebookPin(currentCode, notebook.lock_salt!, notebook.lock_hash!);
      if (!ok) {
        setError('O código atual está incorreto.');
        setBusy(false);
        return;
      }
      setNotebookLock(notebook.id, { lock_enabled: false, lock_salt: null, lock_hash: null });
      unlockNotebook(notebook.id);
      toast.success(`Proteção removida de "${notebook.title}".`);
      resetForm();
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetForm();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-accent-teal" aria-hidden="true" />
            <span>{alreadyLocked ? 'Gerir código do caderno' : 'Trancar caderno com PIN'}</span>
          </DialogTitle>
          <DialogDescription>
            Quando trancado, o caderno oculta as páginas na barra lateral e exige o código para ler ou editar.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleEnableOrUpdate} className="space-y-4">
          {alreadyLocked && (
            <div className="space-y-1.5">
              <label htmlFor="nb-lock-current" className="block text-xs font-medium text-muted-foreground">
                Código atual
              </label>
              <Input
                id="nb-lock-current"
                type="password"
                autoComplete="off"
                value={currentCode}
                onChange={(e) => { setCurrentCode(e.target.value); setError(''); }}
                placeholder="Introduz o código atual"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="nb-lock-new" className="block text-xs font-medium text-muted-foreground">
              {alreadyLocked ? 'Novo PIN ou código' : 'PIN ou código secreto'}
            </label>
            <Input
              id="nb-lock-new"
              type="password"
              autoComplete="new-password"
              value={newCode}
              onChange={(e) => { setNewCode(e.target.value); setError(''); }}
              placeholder="Mínimo 4 dígitos ou caracteres"
              autoFocus={!alreadyLocked}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="nb-lock-confirm" className="block text-xs font-medium text-muted-foreground">
              Confirmar código
            </label>
            <Input
              id="nb-lock-confirm"
              type="password"
              autoComplete="new-password"
              value={confirmCode}
              onChange={(e) => { setConfirmCode(e.target.value); setError(''); }}
              placeholder="Repete o código"
            />
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-surface-elevated/70 px-3 py-2.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-teal" aria-hidden="true" />
            <span>
              O código é guardado apenas como hash SHA-256 com salt aleatório — nunca em texto simples.
            </span>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-danger">
              {error}
            </p>
          )}

          <DialogFooter className="gap-2 sm:justify-between">
            {alreadyLocked ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void handleRemoveLock()}
                className="text-danger hover:text-danger"
              >
                <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remover PIN</span>
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={busy}>
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{alreadyLocked ? 'Atualizar código' : 'Trancar agora'}</span>
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Compact dialog triggered from the Sidebar when clicking a locked notebook. */
export function UnlockNotebookDialog({
  notebook,
  open,
  onOpenChange,
  onUnlocked,
}: {
  notebook: Notebook;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUnlocked?: () => void;
}) {
  const unlockNotebook = useUIStore((s) => s.unlockNotebook);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (!notebook.lock_hash || !notebook.lock_salt) return;
    setBusy(true);
    setError('');
    const ok = await verifyNotebookPin(pin, notebook.lock_salt, notebook.lock_hash);
    setBusy(false);
    if (!ok) {
      setError('Código incorreto. Tenta novamente.');
      return;
    }
    unlockNotebook(notebook.id);
    setPin('');
    toast.success(`"${notebook.title}" desbloqueado nesta sessão.`);
    onOpenChange(false);
    onUnlocked?.();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) { setPin(''); setError(''); }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-accent-teal" aria-hidden="true" />
            <span>Caderno trancado</span>
          </DialogTitle>
          <DialogDescription>
            Introduz o PIN ou código para abrir &ldquo;{notebook.title}&rdquo;.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleUnlock} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="unlock-modal-pin" className="sr-only">
              PIN ou código
            </label>
            <Input
              id="unlock-modal-pin"
              type="password"
              autoComplete="off"
              autoFocus
              value={pin}
              onChange={(e) => { setPin(e.target.value); setError(''); }}
              placeholder="Introduz o código..."
              className="h-10 text-center tracking-widest"
            />
          </div>

          {error && (
            <p role="alert" className="text-center text-xs font-medium text-danger">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={busy || !pin.trim()}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>Desbloquear</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Full-pane unlock screen displayed on /notebooks/[id] and /pages/[id] while locked. */
export function UnlockNotebookScreen({ notebook }: { notebook: Notebook }) {
  const unlockNotebook = useUIStore((s) => s.unlockNotebook);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (!notebook.lock_hash || !notebook.lock_salt) return;
    setBusy(true);
    setError('');
    const ok = await verifyNotebookPin(pin, notebook.lock_salt, notebook.lock_hash);
    setBusy(false);
    if (!ok) {
      setError('PIN ou código incorreto.');
      return;
    }
    unlockNotebook(notebook.id);
    setPin('');
    toast.success(`"${notebook.title}" desbloqueado.`);
  }

  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center px-4 py-12">
      <div className="surface-card w-full rounded-3xl p-7 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-teal/15 text-accent-teal">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold tracking-wider text-accent-teal uppercase">
            Caderno protegido
          </p>
          <h1 className="font-heading text-xl font-bold text-foreground">
            {notebook.title}
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Este caderno está trancado. Introduz o teu código para aceder às páginas e apontamentos.
          </p>
        </div>

        <form onSubmit={handleUnlock} className="space-y-3.5">
          <div className="relative">
            <KeyRound
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="password"
              autoComplete="off"
              autoFocus
              aria-label="PIN ou código do caderno"
              value={pin}
              onChange={(e) => { setPin(e.target.value); setError(''); }}
              placeholder="Introduz o PIN ou código"
              className="h-11 pl-10 text-center tracking-widest"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-danger">
              {error}
            </p>
          )}

          <Button type="submit" disabled={busy || !pin.trim()} className="h-10 w-full">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LockOpen className="h-4 w-4" aria-hidden="true" />}
            <span>Desbloquear caderno</span>
          </Button>
        </form>

        <Link
          href="/notebooks"
          className={cn(
            buttonVariants({ variant: 'ghost', size: 'sm' }),
            'inline-flex items-center gap-1.5 text-muted-foreground'
          )}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Voltar aos cadernos</span>
        </Link>
      </div>
    </div>
  );
}

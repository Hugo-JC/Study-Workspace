'use client';

import { useState } from 'react';
import { ArrowRight, KeyRound, Loader2, ShieldCheck, User, UserCheck } from 'lucide-react';
import { motion, MotionConfig } from 'motion/react';
import { useSWRConfig } from 'swr';
import { toast } from 'sonner';
import { MascotLogo } from '@/components/shared/MascotLogo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { accountKey, vaultAuthRequest } from '@/hooks/use-account';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useWorkspaceStore } from '@/stores/workspace-store';

export function AuthGuestGate({
  onContinueAsGuest,
}: {
  onContinueAsGuest: () => void;
}) {
  const { mutate } = useSWRConfig();
  const replaceSnapshot = useWorkspaceStore((s) => s.replaceSnapshot);
  const currentData = useWorkspaceStore((s) => s.data);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError('Introduz um nome com pelo menos 2 caracteres.');
      return;
    }
    if (password.length < (mode === 'register' ? 4 : 1)) {
      setError(
        mode === 'register'
          ? 'A palavra-passe deve ter pelo menos 4 caracteres.'
          : 'Introduz a tua palavra-passe.'
      );
      return;
    }

    setBusy(true);
    setError('');

    const result =
      mode === 'register'
        ? await vaultAuthRequest({
            action: 'register',
            name: trimmedName,
            password,
            workspace: currentData,
          })
        : await vaultAuthRequest({
            action: 'login',
            name: trimmedName,
            password,
          });

    setBusy(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    if (
      result.data.workspace &&
      Array.isArray(result.data.workspace.notebooks)
    ) {
      replaceSnapshot(result.data.workspace);
    }
    await mutate(accountKey, result.data, { revalidate: false });
    toast.success(
      mode === 'register'
        ? `Perfil "${result.data.user?.name || trimmedName}" criado!`
        : `Bem-vindo de volta, ${result.data.user?.name || trimmedName}!`
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh w-full items-center justify-center bg-background px-4 py-10 text-foreground">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
          className="surface-card w-full max-w-md rounded-3xl p-7 sm:p-8 space-y-6"
        >
          <div className="flex flex-col items-center text-center space-y-2.5">
            <div className="flex h-15 w-15 items-center justify-center rounded-2xl bg-surface-elevated/80">
              <MascotLogo size={44} mood="happy" />
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-semibold tracking-wider text-accent-teal uppercase">
                Study Workspace
              </p>
              <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                Entra no teu espaço
              </h1>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Usa apenas um nome e palavra-passe. As tuas notas ficam guardadas no dispositivo e sincronizadas com o cofre local para acederes até em modo anónimo.
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Modo de acesso"
            className="grid grid-cols-2 rounded-xl bg-surface-elevated/80 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => { setMode('login'); setError(''); }}
              className={cn(
                'h-8.5 rounded-lg text-xs font-medium transition-colors',
                mode === 'login'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Entrar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => { setMode('register'); setError(''); }}
              className={cn(
                'h-8.5 rounded-lg text-xs font-medium transition-colors',
                mode === 'register'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Criar perfil
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="gate-name"
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nome do perfil</span>
              </label>
              <Input
                id="gate-name"
                type="text"
                autoComplete="username"
                required
                value={name}
                onChange={(e) => { setName(e.target.value); setError(''); }}
                placeholder="Ex.: Ana Silva"
                className="h-10"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="gate-password"
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Palavra-passe</span>
              </label>
              <Input
                id="gate-password"
                type="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                required
                minLength={mode === 'register' ? 4 : 1}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                placeholder={mode === 'register' ? 'Mínimo 4 caracteres' : 'A tua palavra-passe'}
                className="h-10"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-danger">
                {error}
              </p>
            )}

            <Button type="submit" disabled={busy} size="lg" className="h-10 w-full justify-between px-4">
              <span className="inline-flex items-center gap-2">
                {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{mode === 'register' ? 'Criar perfil e entrar' : 'Entrar'}</span>
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>

          <div className="space-y-3 border-t border-border/60 pt-4">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={onContinueAsGuest}
              className="h-10 w-full justify-between px-4"
            >
              <span className="inline-flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-accent-teal" aria-hidden="true" />
                <span>Continuar como visitante</span>
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </Button>

            <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-accent-teal" aria-hidden="true" />
              <span>Sem Supabase, sem email e sem nuvem externa.</span>
            </p>
          </div>
        </motion.div>
      </div>
    </MotionConfig>
  );
}

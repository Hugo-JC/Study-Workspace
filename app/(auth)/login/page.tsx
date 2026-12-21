'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, KeyRound, Loader2, User } from 'lucide-react';
import { useSWRConfig } from 'swr';
import { toast } from 'sonner';
import { MascotLogo } from '@/components/shared/MascotLogo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { accountKey, vaultAuthRequest } from '@/hooks/use-account';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

export default function LoginPage() {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const enterGuestMode = useUIStore((s) => s.enterGuestMode);
  const replaceSnapshot = useWorkspaceStore((s) => s.replaceSnapshot);

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const result = await vaultAuthRequest({
      action: 'login',
      name: name.trim(),
      password,
    });
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.data.workspace && Array.isArray(result.data.workspace.notebooks)) {
      replaceSnapshot(result.data.workspace);
    }
    await mutate(accountKey, result.data, { revalidate: false });
    toast.success(`Bem-vindo de volta, ${result.data.user?.name || name.trim()}!`);
    router.push('/home');
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="surface-card w-full max-w-sm rounded-3xl p-7 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5 font-heading text-sm font-semibold text-foreground">
            <MascotLogo size={26} mood="happy" />
            <span>Study Workspace</span>
          </div>
          <h1 className="pt-1 font-heading text-2xl font-bold tracking-tight text-foreground">
            Entrar no perfil
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Usa o teu nome e palavra-passe para abrir os teus cadernos em qualquer janela ou modo anónimo.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="login-name"
              className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Nome</span>
            </label>
            <Input
              id="login-name"
              type="text"
              autoComplete="username"
              required
              value={name}
              onChange={(e) => { setName(e.target.value); setError(''); }}
              placeholder="Ex.: Ana Silva"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Palavra-passe</span>
              </label>
              <Link
                href="/forgot-password"
                className="text-xs text-accent-teal hover:underline"
              >
                Ajuda
              </Link>
            </div>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(''); }}
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-danger" role="alert">
              {error}
            </p>
          )}

          <Button type="submit" disabled={loading} className="w-full justify-between px-4">
            <span className="inline-flex items-center gap-2">
              {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{loading ? 'A entrar...' : 'Entrar'}</span>
            </span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              enterGuestMode();
              router.push('/home');
            }}
          >
            Continuar como visitante
          </Button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          Ainda não tens perfil?{' '}
          <Link
            href="/register"
            className="font-medium text-accent-teal hover:underline"
          >
            Criar perfil
          </Link>
        </p>
      </div>
    </div>
  );
}

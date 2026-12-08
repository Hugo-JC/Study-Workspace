'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { useUIStore } from '@/stores/ui-store';

export default function LoginPage() {
  const router = useRouter();
  const enterGuestMode = useUIStore((s) => s.enterGuestMode);
  const supabaseAvailable = isSupabaseConfigured();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!supabaseAvailable) {
      router.push('/home');
      return;
    }
    const client = createClient();
    if (!client) return;
    setLoading(true);
    const { error: authErr } = await client.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    if (authErr) {
      setError(authErr.message);
      return;
    }
    router.push('/home');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="surface-card w-full max-w-sm rounded-2xl p-7 space-y-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 font-heading text-sm font-semibold text-foreground">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-teal/15 text-accent-teal">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Study Workspace</span>
          </div>
          <h1 className="pt-1 font-heading text-2xl font-bold tracking-tight text-foreground">
            Iniciar sessão
          </h1>
          <p className="text-xs text-muted-foreground">
            Acede aos teus cadernos, biblioteca privada e revisões FSRS.
          </p>
        </div>

        {!supabaseAvailable && (
          <div className="rounded-xl bg-surface-elevated p-4 text-xs text-muted-foreground space-y-2">
            <p>
              As variáveis Supabase ainda não estão configuradas neste ambiente. Podes usar o workspace em modo local persistente.
            </p>
            <Link
              href="/home"
              className="inline-flex items-center gap-1.5 font-medium text-accent-teal hover:underline"
            >
              <span>Entrar no Modo Local</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-xs font-medium text-muted-foreground"
            >
              Email
            </label>
            <Input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@exemplo.com"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="text-xs font-medium text-muted-foreground"
              >
                Palavra-passe
              </label>
              <Link
                href="/forgot-password"
                className="text-xs text-accent-teal hover:underline"
              >
                Esqueceste?
              </Link>
            </div>
            <Input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-danger" role="alert">
              {error}
            </p>
          )}

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'A entrar...' : 'Entrar'}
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
          Ainda não tens conta?{' '}
          <Link
            href="/register"
            className="font-medium text-accent-teal hover:underline"
          >
            Criar conta
          </Link>
        </p>
      </div>
    </div>
  );
}

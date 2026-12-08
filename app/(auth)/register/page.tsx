'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { useUIStore } from '@/stores/ui-store';

export default function RegisterPage() {
  const router = useRouter();
  const enterGuestMode = useUIStore((s) => s.enterGuestMode);
  const supabaseAvailable = isSupabaseConfigured();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!supabaseAvailable) {
      router.push('/home');
      return;
    }
    const client = createClient();
    if (!client) return;
    setLoading(true);
    const { error: signUpErr } = await client.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`,
        data: { display_name: name.trim() || 'Estudante' },
      },
    });
    setLoading(false);
    if (signUpErr) {
      setError(signUpErr.status === 429 ? 'Demasiadas tentativas. Tenta novamente mais tarde.' : signUpErr.code === 'weak_password' ? 'Escolhe uma palavra-passe mais forte.' : 'Não foi possível criar a conta. Verifica os dados e tenta novamente.');
      return;
    }
    setMessage('Conta criada. Verifica o teu email para confirmar o acesso.');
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
            Criar conta pessoal
          </h1>
          <p className="text-xs text-muted-foreground">
            O teu workspace é privado por padrão.
          </p>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="reg-name"
              className="block text-xs font-medium text-muted-foreground"
            >
              Nome
            </label>
            <Input
              id="reg-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Ana Silva"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reg-email"
              className="block text-xs font-medium text-muted-foreground"
            >
              Email
            </label>
            <Input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reg-password"
              className="block text-xs font-medium text-muted-foreground"
            >
              Palavra-passe
            </label>
            <Input
              id="reg-password"
              type="password"
              minLength={6}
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
          {message && (
            <p className="text-xs font-medium text-success">{message}</p>
          )}

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'A criar...' : 'Criar conta'}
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
          Já tens conta?{' '}
          <Link
            href="/login"
            className="font-medium text-accent-teal hover:underline"
          >
            Iniciar sessão
          </Link>
        </p>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isSupabaseConfigured()) {
      setError('Configura o Supabase para usar recuperação por email.');
      return;
    }
    const client = createClient();
    if (!client) return;
    const { error: resetErr } = await client.auth.resetPasswordForEmail(email);
    if (resetErr) {
      setError('Não foi possível enviar o email de recuperação. Tenta novamente em instantes.');
      return;
    }
    setSent(true);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="surface-card w-full max-w-sm rounded-2xl p-7 space-y-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 font-heading text-sm font-semibold text-foreground">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-teal/15 text-accent-teal">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Study Workspace</span>
          </div>
          <h1 className="pt-1 font-heading text-2xl font-bold tracking-tight text-foreground">
            Recuperar palavra-passe
          </h1>
        </div>

        {sent ? (
          <p className="text-xs text-success">
            Se existir uma conta associada a esse email, enviámos instruções de recuperação.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="forgot-email"
                className="block text-xs font-medium text-muted-foreground"
              >
                Email da conta
              </label>
              <Input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {error && (
              <p className="text-xs font-medium text-danger" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full">
              Enviar link de recuperação
            </Button>
          </form>
        )}

        <p className="text-center text-xs text-muted-foreground">
          <Link href="/login" className="text-accent-teal hover:underline">
            Voltar ao login
          </Link>
        </p>
      </div>
    </div>
  );
}

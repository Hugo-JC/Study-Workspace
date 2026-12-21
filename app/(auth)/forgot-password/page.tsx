import Link from 'next/link';
import { ArrowLeft, Shield } from 'lucide-react';
import { MascotLogo } from '@/components/shared/MascotLogo';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="surface-card w-full max-w-sm rounded-3xl p-7 space-y-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5 font-heading text-sm font-semibold text-foreground">
            <MascotLogo size={26} mood="idle" />
            <span>Study Workspace</span>
          </div>
          <h1 className="pt-1 font-heading text-2xl font-bold tracking-tight text-foreground">
            Sobre a palavra-passe local
          </h1>
        </div>

        <div className="rounded-xl bg-surface-elevated/80 p-4 text-xs leading-relaxed text-muted-foreground space-y-2">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <Shield className="h-4 w-4 text-accent-teal" aria-hidden="true" />
            <span>Privacidade sem nuvem externa</span>
          </div>
          <p>
            Como o Study Workspace não usa Supabase nem emails, a tua palavra-passe é protegida localmente com hash seguro (scrypt) e nunca é enviada para serviços externos.
          </p>
          <p>
            Podes alterar a palavra-passe a qualquer momento dentro de <strong>Definições</strong> quando estiveres com sessão iniciada, ou exportar os teus dados em <strong>.json</strong>.
          </p>
        </div>

        <Link
          href="/login"
          className={cn(buttonVariants({ variant: 'default' }), 'w-full justify-center gap-2')}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Voltar para entrar</span>
        </Link>
      </div>
    </div>
  );
}

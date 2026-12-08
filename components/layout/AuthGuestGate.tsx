'use client';

import Link from 'next/link';
import { ArrowRight, LogIn, UserCheck, UserPlus } from 'lucide-react';
import { motion, MotionConfig } from 'motion/react';
import { MascotLogo } from '@/components/shared/MascotLogo';
import { Button, buttonVariants } from '@/components/ui/button';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { cn } from '@/lib/utils';

export function AuthGuestGate({
  onContinueAsGuest,
}: {
  onContinueAsGuest: () => void;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh w-full items-center justify-center bg-background px-4 py-10 text-foreground">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
          className="surface-card w-full max-w-md rounded-3xl p-7 sm:p-9 space-y-7"
        >
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-elevated/80">
              <MascotLogo size={48} mood="happy" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold tracking-wider text-accent-teal uppercase">
                Study Workspace
              </p>
              <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                Entra no teu espaço de estudo
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Inicia sessão para sincronizar projetos partilhados e progresso, ou continua como visitante neste dispositivo.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <Link
              href="/login"
              className={cn(
                buttonVariants({ size: 'lg' }),
                'h-11 w-full justify-between px-4'
              )}
            >
              <span className="inline-flex items-center gap-2.5">
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Iniciar sessão</span>
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={onContinueAsGuest}
              className="h-11 w-full justify-between px-4"
            >
              <span className="inline-flex items-center gap-2.5">
                <UserCheck className="h-4 w-4 text-accent-teal" aria-hidden="true" />
                <span>Continuar como visitante</span>
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </Button>
          </div>

          <div className="flex items-center justify-between border-t border-border/60 pt-5 text-xs text-muted-foreground">
            <span>Ainda não tens conta?</span>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 font-medium text-accent-teal hover:underline"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Criar conta</span>
            </Link>
          </div>
        </motion.div>
      </div>
    </MotionConfig>
  );
}

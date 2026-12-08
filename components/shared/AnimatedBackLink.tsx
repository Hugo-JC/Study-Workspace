'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TRANSITION_FAST } from '@/lib/motion';

interface AnimatedBackLinkProps {
  href?: string;
  onClick?: () => void;
  label?: string;
  className?: string;
  variant?: 'default' | 'floating';
}

export function AnimatedBackLink({
  href,
  onClick,
  label = 'Voltar',
  className,
  variant = 'default',
}: AnimatedBackLinkProps) {
  const baseClass = cn(
    'group inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    variant === 'floating'
      ? 'bg-surface/85 text-foreground shadow-sm backdrop-blur-md hover:bg-surface'
      : 'bg-surface-elevated/60 text-muted-foreground hover:bg-surface-elevated hover:text-foreground',
    className
  );

  const inner = (
    <>
      <ArrowLeft
        className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-x-0.5"
        aria-hidden="true"
      />
      <span>{label}</span>
    </>
  );

  return (
    <motion.div
      initial={{ opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={TRANSITION_FAST}
      className="inline-flex"
    >
      {href ? (
        <Link href={href} className={baseClass}>
          {inner}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={baseClass}>
          {inner}
        </button>
      )}
    </motion.div>
  );
}

import {
  AlertCircle,
  Ban,
  BookOpenCheck,
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import type { LearningStatus, SourceProcessingStatus } from '@/types/workspace';

export const LEARNING_STATUS_CONFIG: Record<
  LearningStatus,
  { label: string; colorClass: string; Icon: typeof Circle }
> = {
  not_started: {
    label: 'Por iniciar',
    colorClass: 'text-muted-foreground',
    Icon: Circle,
  },
  learning: {
    label: 'A aprender',
    colorClass: 'text-accent-teal',
    Icon: Clock,
  },
  learned: {
    label: 'Aprendido',
    colorClass: 'text-success',
    Icon: BookOpenCheck,
  },
  review: {
    label: 'Rever',
    colorClass: 'text-warning',
    Icon: RotateCcw,
  },
};

export const SOURCE_STATUS_CONFIG: Record<
  SourceProcessingStatus,
  { label: string; colorClass: string; Icon: typeof CheckCircle2 }
> = {
  uploading: {
    label: 'A enviar',
    colorClass: 'text-accent-teal',
    Icon: Loader2,
  },
  queued: {
    label: 'Em fila',
    colorClass: 'text-muted-foreground',
    Icon: Clock,
  },
  processing: {
    label: 'A processar',
    colorClass: 'text-accent-teal',
    Icon: Loader2,
  },
  ready: {
    label: 'Pronto',
    colorClass: 'text-success',
    Icon: CheckCircle2,
  },
  failed: {
    label: 'Falhou',
    colorClass: 'text-danger',
    Icon: AlertCircle,
  },
  unsupported: {
    label: 'Não suportado',
    colorClass: 'text-warning',
    Icon: Ban,
  },
};

export function LearningStatusLabel({ status }: { status: LearningStatus }) {
  const cfg = LEARNING_STATUS_CONFIG[status];
  const Icon = cfg.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${cfg.colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function SourceStatusLabel({ status }: { status: SourceProcessingStatus }) {
  const cfg = SOURCE_STATUS_CONFIG[status];
  const Icon = cfg.Icon;
  const spin = status === 'uploading' || status === 'processing';
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${cfg.colorClass}`}>
      <Icon
        className={`h-3.5 w-3.5 shrink-0 ${spin ? 'animate-spin' : ''}`}
        aria-hidden="true"
      />
      <span>{cfg.label}</span>
    </span>
  );
}

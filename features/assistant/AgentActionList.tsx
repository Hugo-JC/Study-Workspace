'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  FileText,
  FolderPlus,
  HelpCircle,
  Layers,
  Pencil,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  cancelAgentAction,
  confirmAgentAction,
  undoAgentAction,
} from '@/features/assistant/agent-executor';
import type { AgentActionRecord, AgentToolName } from '@/types/workspace';

interface AgentActionListProps {
  messageId: string;
  actions: AgentActionRecord[];
}

function getToolIcon(tool: AgentToolName) {
  switch (tool) {
    case 'create_notebook':
    case 'update_notebook':
      return BookOpen;
    case 'create_folder':
      return FolderPlus;
    case 'create_page':
    case 'edit_page':
      return tool === 'edit_page' ? Pencil : FileText;
    case 'add_flashcard':
    case 'create_flashcard_deck':
      return Layers;
    case 'create_quiz':
      return HelpCircle;
    case 'delete_notebook':
    case 'delete_page':
    case 'delete_quiz':
    case 'delete_flashcard_deck':
      return Trash2;
    case 'navigate_to_view':
    default:
      return Compass;
  }
}

export function AgentActionList({ messageId, actions }: AgentActionListProps) {
  const router = useRouter();
  const [expandedPreviewIds, setExpandedPreviewIds] = useState<
    Record<string, boolean>
  >({});

  if (!actions || actions.length === 0) return null;

  return (
    <div className="mt-3 space-y-2.5" aria-label="Ações do agente no workspace">
      {actions.map((action, idx) => {
        const Icon = getToolIcon(action.tool);
        const isPending = action.status === 'pending_confirmation';
        const isExecuted = action.status === 'executed';
        const isConfirmed = action.status === 'confirmed';
        const isCancelled = action.status === 'cancelled';
        const isUndone = action.status === 'undone';
        const isFailed = action.status === 'failed';
        const isDestructive = action.tool.startsWith('delete_');

        const canUndo =
          isExecuted &&
          action.riskLevel === 'create' &&
          Boolean(action.createdEntityId);

        const canNavigate =
          Boolean(action.navigation?.href) &&
          !isCancelled &&
          !isUndone &&
          !isFailed &&
          !(isConfirmed && isDestructive);

        const editMarkdown =
          action.tool === 'edit_page' &&
          typeof action.args.contentMarkdown === 'string'
            ? action.args.contentMarkdown
            : null;
        const previewExpanded = Boolean(expandedPreviewIds[action.id]);

        return (
          <motion.div
            key={action.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, delay: Math.min(idx * 0.04, 0.2) }}
            className="rounded-2xl bg-surface-elevated/85 p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    isPending
                      ? isDestructive
                        ? 'bg-danger/12 text-danger'
                        : 'bg-warning/15 text-warning'
                      : isFailed
                        ? 'bg-danger/12 text-danger'
                        : isCancelled || isUndone
                          ? 'bg-surface-hover text-muted-foreground'
                          : 'bg-accent text-accent-teal'
                  }`}
                >
                  {isPending && isDestructive ? (
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>

                <div className="min-w-0 space-y-0.5">
                  <p className="truncate font-heading text-sm font-semibold text-foreground">
                    {action.title}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {action.error || action.summary}
                  </p>
                </div>
              </div>

              <span className="shrink-0 text-[11px] font-medium text-muted-foreground whitespace-nowrap">
                {isPending
                  ? 'Aguarda confirmação'
                  : isConfirmed
                    ? 'Confirmado'
                    : isCancelled
                      ? 'Cancelado'
                      : isUndone
                        ? 'Desfeito'
                        : isFailed
                          ? 'Falhou'
                          : action.riskLevel === 'navigate'
                            ? 'Atalho'
                            : 'Criado'}
              </span>
            </div>

            {isPending && editMarkdown && (
              <div className="rounded-xl bg-surface p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span>
                    {action.args.mode === 'replace'
                      ? 'Novo conteúdo proposto'
                      : 'Secção a acrescentar'}
                  </span>
                  {editMarkdown.length > 220 && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPreviewIds((prev) => ({
                          ...prev,
                          [action.id]: !prev[action.id],
                        }))
                      }
                      className="font-medium text-accent-teal hover:underline"
                    >
                      {previewExpanded ? 'Ver menos' : 'Ver tudo'}
                    </button>
                  )}
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-foreground/90">
                  {previewExpanded || editMarkdown.length <= 220
                    ? editMarkdown
                    : `${editMarkdown.slice(0, 220)}...`}
                </pre>
              </div>
            )}

            {(isPending || canNavigate || canUndo) && (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
                {isPending ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => cancelAgentAction(messageId, action.id)}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cancelar</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={isDestructive ? 'destructive' : 'default'}
                      onClick={() => confirmAgentAction(messageId, action.id)}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {isDestructive
                          ? 'Confirmar eliminação'
                          : 'Confirmar alteração'}
                      </span>
                    </Button>
                  </>
                ) : (
                  <>
                    {canUndo && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => undoAgentAction(messageId, action.id)}
                      >
                        <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Desfazer</span>
                      </Button>
                    )}

                    {canNavigate && action.navigation && (
                      <Button
                        type="button"
                        size="sm"
                        variant="default"
                        onClick={() => router.push(action.navigation!.href)}
                      >
                        <span>{action.navigation.label}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    )}
                  </>
                )}
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}

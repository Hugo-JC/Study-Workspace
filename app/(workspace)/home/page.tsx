'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  FileText,
  GraduationCap,
  Layers,
  Library,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { FormattedDate, useIsClient } from '@/components/shared/FormattedDate';
import { MascotLogo, NotebookIconBadge } from '@/components/shared/MascotLogo';
import { LearningStatusLabel } from '@/components/shared/StatusHelpers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getCoverGradient } from '@/lib/customization/presets';
import { SEED_ANCHOR_MS } from '@/lib/data/seed';
import { computeStudyMetrics } from '@/lib/progress/metrics';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { ContextMode } from '@/types/workspace';
import { OptionSelect } from '@/components/ui/option-select';

export default function HomePage() {
  const router = useRouter();
  const data = useWorkspaceStore((s) => s.data);
  const createThread = useWorkspaceStore((s) => s.createThread);
  const setQuickCreateOpen = useUIStore((s) => s.setQuickCreateOpen);
  const setAiDrawerOpen = useUIStore((s) => s.setAiDrawerOpen);
  const setActiveContext = useUIStore((s) => s.setActiveContext);

  const [aiQuestion, setAiQuestion] = useState('');
  const [aiMode, setAiMode] = useState<ContextMode>('notebook');

  const isClient = useIsClient();
  const now = useMemo(
    () => (isClient ? new Date() : new Date(SEED_ANCHOR_MS)),
    [isClient]
  );
  const metrics = useMemo(
    () => computeStudyMetrics(data, now, { utc: !isClient }),
    [data, now, isClient]
  );

  const greeting = (() => {
    const hour = isClient ? now.getHours() : now.getUTCHours();
    if (hour < 12) return 'Bom dia';
    if (hour < 19) return 'Boa tarde';
    return 'Boa noite';
  })();

  const continuePage = useMemo(() => {
    if (data.lastVisitedPageId) {
      const found = data.pages.find((p) => p.id === data.lastVisitedPageId);
      if (found) return found;
    }
    return [...data.pages].sort(
      (a, b) =>
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    )[0];
  }, [data.pages, data.lastVisitedPageId]);

  const continueNotebook = continuePage
    ? data.notebooks.find((n) => n.id === continuePage.notebook_id)
    : null;

  const topNotebooks = useMemo(
    () =>
      data.notebooks
        .filter((n) => !n.archived_at)
        .sort(
          (a, b) =>
            Number(b.is_favorite) - Number(a.is_favorite) ||
            new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
        )
        .slice(0, 6),
    [data.notebooks]
  );

  const recentPages = useMemo(
    () =>
      [...data.pages]
        .sort(
          (a, b) =>
            new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
        )
        .slice(0, 5),
    [data.pages]
  );

  const handleAskAi = (e: React.FormEvent) => {
    e.preventDefault();
    const q = aiQuestion.trim();
    if (!q) return;
    const thread = createThread({
      title: q.slice(0, 48),
      contextMode: aiMode,
      contextRefs:
        aiMode === 'notebook' && topNotebooks[0]
          ? { notebookId: topNotebooks[0].id }
          : aiMode === 'page' && continuePage
            ? { pageId: continuePage.id }
            : {},
    });
    setActiveContext({
      mode: aiMode,
      notebookId: topNotebooks[0]?.id ?? null,
      pageId: continuePage?.id ?? null,
    });
    setAiQuestion('');
    router.push(`/assistant?thread=${thread.id}&q=${encodeURIComponent(q)}`);
  };

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="mx-auto max-w-5xl space-y-7 sm:space-y-10 pb-6"
    >
      {/* Calm Header with Lumi Mascot Companion */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <MascotLogo size={42} mood="study" className="shrink-0 sm:h-12 sm:w-12" />
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-medium capitalize text-muted-foreground">
              <FormattedDate date={now} pattern="EEEE, d 'de' MMMM" />
            </p>
            <h1 className="truncate font-heading text-xl font-bold tracking-tight text-foreground sm:text-3xl">
              {greeting}, {data.profile.display_name}
            </h1>
          </div>
        </div>

        <Button
          type="button"
          onClick={() => setQuickCreateOpen(true)}
          className="hidden sm:inline-flex"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Novo caderno</span>
        </Button>
      </div>

      {/* Primary Focus: Your Notebooks */}
      <section aria-label="Os teus cadernos" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-base font-semibold tracking-tight text-foreground">
            Os teus cadernos
          </h2>
          <Link
            href="/notebooks"
            className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Ver todos
          </Link>
        </div>

        {topNotebooks.length === 0 ? (
          <div className="surface-card rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm text-muted-foreground">
              Ainda não tens cadernos criados. Começa por criar o primeiro caderno para organizar apontamentos e fontes.
            </p>
            <Button type="button" onClick={() => setQuickCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Criar primeiro caderno</span>
            </Button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {topNotebooks.map((nb) => {
              const pageCount = data.pages.filter(
                (p) => p.notebook_id === nb.id
              ).length;
              const sourceCount = data.sources.filter((s) =>
                s.notebook_ids.includes(nb.id)
              ).length;
              const coverGrad = getCoverGradient(nb.cover);
              return (
                <Link
                  key={nb.id}
                  href={`/notebooks/${nb.id}`}
                  className="surface-card card-interactive group flex min-w-0 flex-col overflow-hidden rounded-2xl hover:shadow-[var(--shadow-float)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="h-20 w-full shrink-0 overflow-hidden">
                    <div
                      className="h-full w-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                      style={{
                        background:
                          coverGrad ||
                          `linear-gradient(135deg, ${nb.color}33 0%, ${nb.color}0d 100%)`,
                      }}
                    />
                  </div>
                  <div className="flex flex-1 flex-col px-5 pb-5">
                    <div className="-mt-6 self-start rounded-2xl bg-surface p-1.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-0.5">
                      <NotebookIconBadge
                        icon={nb.icon}
                        color={nb.color}
                        size="lg"
                      />
                    </div>

                    <div className="mt-3 flex flex-1 flex-col gap-1.5">
                      <h3 className="truncate font-heading text-base font-semibold tracking-tight text-foreground transition-colors group-hover:text-accent-teal">
                        {nb.title}
                      </h3>
                      <p className="line-clamp-2 min-h-10 text-sm leading-5 text-muted-foreground">
                        {nb.description || 'Sem descrição'}
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-xs text-muted-foreground">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <FileText className="size-3.5" aria-hidden="true" />
                          {pageCount} {pageCount === 1 ? 'página' : 'páginas'}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Library className="size-3.5" aria-hidden="true" />
                          {sourceCount} {sourceCount === 1 ? 'fonte' : 'fontes'}
                        </span>
                      </div>
                      <span className="tabular-nums">
                        <FormattedDate date={nb.updated_at} pattern="d MMM" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Secondary Row: Continue Reading + FSRS Due */}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
        <section
          aria-label="Continuar a aprender"
          className="surface-card flex flex-col justify-between rounded-2xl p-5 sm:p-7 lg:col-span-2"
        >
          {continuePage ? (
            <>
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Continuar no caderno
                </p>
                <h2 className="mt-2 font-heading text-xl font-semibold tracking-tight text-foreground">
                  {continuePage.title}
                </h2>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>{continueNotebook?.title || 'Caderno'}</span>
                  <span aria-hidden="true">·</span>
                  <LearningStatusLabel status={continuePage.learning_status} />
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    <FormattedDate
                      date={continuePage.updated_at}
                      pattern="d 'de' MMM, HH:mm"
                    />
                  </span>
                </div>
                {continuePage.content_text && (
                  <p className="mt-4 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                    {continuePage.content_text
                      .replace(/\n{2,}/g, ' — ')
                      .replace(/\n/g, ' · ')}
                  </p>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href={`/pages/${continuePage.id}`}
                  className="group inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.98]"
                >
                  <span>Retomar página</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                {continueNotebook && (
                  <Link
                    href={`/notebooks/${continueNotebook.id}`}
                    className="inline-flex h-10 items-center rounded-xl bg-surface-elevated px-4 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 hover:bg-surface-hover active:scale-[0.98]"
                  >
                    Abrir caderno
                  </Link>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-medium text-muted-foreground">Começar</p>
              <h2 className="font-heading text-lg font-semibold text-foreground">
                Escreve a tua primeira nota
              </h2>
              <p className="text-sm text-muted-foreground">
                Cria um caderno para organizar os apontamentos e ligar documentos da Biblioteca.
              </p>
            </div>
          )}
        </section>

        <section
          aria-label="Para rever hoje"
          className="surface-card flex flex-col justify-between rounded-2xl p-5 sm:p-7"
        >
          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">
                Revisão FSRS
              </p>
              <Layers className="h-4 w-4 text-accent-teal" aria-hidden="true" />
            </div>
            <p className="mt-3 font-heading text-4xl font-bold tracking-tight tabular-nums text-foreground">
              {metrics.dueCardsCount}
            </p>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {metrics.dueCardsCount === 1
                ? 'cartão pendente para hoje'
                : 'cartões pendentes para hoje'}
            </p>

            <div className="mt-5 flex items-center gap-4 text-xs text-muted-foreground">
              <span className="tabular-nums">{metrics.weeklyMinutes}m esta semana</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {metrics.learnedPagesCount}/{metrics.totalPagesCount} aprendidas
              </span>
            </div>
          </div>

          <div className="mt-6">
            <Link
              href={
                data.decks[0]
                  ? `/study/flashcards/${data.decks[0].id}`
                  : '/study'
              }
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-surface-elevated px-4 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 hover:bg-surface-hover active:scale-[0.98]"
            >
              <GraduationCap className="h-4 w-4 text-accent-teal" aria-hidden="true" />
              <span>
                {metrics.dueCardsCount > 0
                  ? 'Iniciar revisão'
                  : 'Sala de Estudo'}
              </span>
            </Link>
          </div>
        </section>
      </div>

      {/* Bottom Row: Recent Notes & Quick Contextual Question */}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
        <section
          aria-label="Notas recentes"
          className="surface-card rounded-2xl p-5 sm:p-7 lg:col-span-2"
        >
          <div className="mb-4 sm:mb-5 flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold text-foreground">
              Notas recentes
            </h2>
            <Link
              href="/notebooks"
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Explorar cadernos
            </Link>
          </div>

          {recentPages.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Escreve a tua primeira nota para acompanhar a atividade recente.
            </p>
          ) : (
            <ul className="divide-y divide-border/70">
              {recentPages.map((pg) => {
                const nb = data.notebooks.find((n) => n.id === pg.notebook_id);
                return (
                  <li key={pg.id}>
                    <Link
                      href={`/pages/${pg.id}`}
                      className="flex items-center justify-between gap-4 rounded-xl px-2.5 py-3.5 -mx-2.5 transition-colors hover:bg-surface-elevated/70"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <FileText
                          className="h-4 w-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {pg.title}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {nb?.title || 'Caderno'} ·{' '}
                            <FormattedDate
                              date={pg.updated_at}
                              pattern="d 'de' MMM"
                            />
                          </p>
                        </div>
                      </div>
                      <LearningStatusLabel status={pg.learning_status} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section
          aria-label="Pergunta rápida"
          className="surface-card flex flex-col justify-between rounded-2xl p-5 sm:p-7 space-y-4"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent-teal" aria-hidden="true" />
                <h2 className="font-heading text-base font-semibold text-foreground">
                  Perguntar aos cadernos
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAiDrawerOpen(true)}
                className="text-xs font-medium text-accent-teal hover:underline"
              >
                Abrir painel
              </button>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Consulta notas ou pede resumos sem sair do foco de estudo.
            </p>
          </div>

          <form onSubmit={handleAskAi} className="space-y-3">
            <Input
              id="home-quick-question"
              type="text"
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              placeholder="Ex.: Resume os pontos-chave..."
              aria-label="Pergunta rápida para o assistente de IA"
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <OptionSelect
                value={aiMode}
                onChange={(e) => setAiMode(e.target.value as ContextMode)}
                aria-label="Contexto da pergunta"
                className="h-10 sm:h-9 text-xs"
              >
                <option value="notebook">Último caderno</option>
                <option value="page">Última página</option>
                <option value="general">Modo Geral</option>
              </OptionSelect>
              <Button
                type="submit"
                size="sm"
                disabled={!aiQuestion.trim()}
                className="h-10 sm:h-9"
              >
                <span>Perguntar</span>
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </form>
        </section>
      </div>
    </motion.div>
  );
}

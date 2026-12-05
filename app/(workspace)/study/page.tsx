'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  FileQuestion,
  GraduationCap,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useIsClient } from '@/components/shared/FormattedDate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { StudyTimerBar } from '@/features/study-room/StudyTimerBar';
import { SEED_ANCHOR_MS } from '@/lib/data/seed';
import { isCardDue } from '@/lib/fsrs/adapter';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { QuizQuestionType } from '@/types/workspace';
import { OptionSelect } from '@/components/ui/option-select';

type StudyTab = 'overview' | 'flashcards' | 'quizzes';

export default function StudyRoomPage() {
  const router = useRouter();
  const data = useWorkspaceStore((s) => s.data);
  const createDeck = useWorkspaceStore((s) => s.createDeck);
  const addFlashcard = useWorkspaceStore((s) => s.addFlashcard);
  const createQuiz = useWorkspaceStore((s) => s.createQuiz);
  const deleteQuiz = useWorkspaceStore((s) => s.deleteQuiz);

  const [tab, setTab] = useState<StudyTab>('overview');
  const [deckTitle, setDeckTitle] = useState('');
  const [deckNotebookId, setDeckNotebookId] = useState('');

  const [genKind, setGenKind] = useState<'flashcards' | 'quiz' | null>(null);
  const [genOriginKey, setGenOriginKey] = useState<string>('');
  const [genBusy, setGenBusy] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCards, setDraftCards] = useState<
    Array<{ front: string; back: string }>
  >([]);
  const [draftQuestions, setDraftQuestions] = useState<
    Array<{
      question_type: QuizQuestionType;
      prompt: string;
      options: string[];
      answer_key: string;
      explanation: string;
    }>
  >([]);

  const isClient = useIsClient();
  const now = useMemo(
    () => (isClient ? new Date() : new Date(SEED_ANCHOR_MS)),
    [isClient]
  );

  const dueCountByDeck = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of data.flashcards) {
      if (!c.archived && isCardDue(c.due_at, now)) {
        map.set(c.deck_id, (map.get(c.deck_id) || 0) + 1);
      }
    }
    return map;
  }, [data.flashcards, now]);

  const totalDue = useMemo(
    () =>
      data.flashcards.filter((c) => !c.archived && isCardDue(c.due_at, now))
        .length,
    [data.flashcards, now]
  );

  const originOptions = useMemo(() => {
    return [
      ...data.pages.map((p) => ({
        key: `page:${p.id}`,
        label: `Página: ${p.title}`,
        text: p.content_text,
        title: p.title,
        notebookId: p.notebook_id,
      })),
      ...data.sources
        .filter((s) => s.processing_status === 'ready' && s.extracted_text)
        .map((s) => ({
          key: `source:${s.id}`,
          label: `Fonte: ${s.title}`,
          text: s.extracted_text,
          title: s.title,
          notebookId: s.notebook_ids[0] || null,
        })),
    ];
  }, [data.pages, data.sources]);

  const handleCreateDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deckTitle.trim()) return;
    const deck = createDeck({
      title: deckTitle,
      notebookId: deckNotebookId || null,
    });
    setDeckTitle('');
    router.push(`/study/flashcards/${deck.id}`);
  };

  const handleRunAiGenerate = async (kind: 'flashcards' | 'quiz') => {
    setGenError(null);
    const chosen =
      originOptions.find((o) => o.key === genOriginKey) || originOptions[0];
    if (!chosen || chosen.text.trim().length < 30) {
      setGenError('Escolhe uma página ou fonte com conteúdo suficiente.');
      return;
    }

    setGenKind(kind);
    setGenBusy(true);
    setDraftCards([]);
    setDraftQuestions([]);
    setDraftTitle(chosen.title);

    try {
      const res = await fetch('/api/study/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          title: chosen.title,
          sourceText: chosen.text.slice(0, 20000),
          count: 4,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao gerar rascunho.');

      if (kind === 'flashcards') {
        setDraftCards(json.flashcards || []);
      } else {
        setDraftQuestions(json.questions || []);
      }
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Erro na geração por IA.');
    } finally {
      setGenBusy(false);
    }
  };

  const handleConfirmFlashcardsDraft = () => {
    if (draftCards.length === 0) return;
    const chosen =
      originOptions.find((o) => o.key === genOriginKey) || originOptions[0];
    const deck = createDeck({
      title: `Flashcards: ${draftTitle || 'Estudo'}`,
      notebookId: chosen?.notebookId ?? null,
    });
    draftCards.forEach((c) => {
      if (c.front.trim() && c.back.trim()) {
        addFlashcard({
          deckId: deck.id,
          front: c.front,
          back: c.back,
        });
      }
    });
    setDraftCards([]);
    setGenKind(null);
    router.push(`/study/flashcards/${deck.id}`);
  };

  const handleConfirmQuizDraft = () => {
    if (draftQuestions.length === 0) return;
    const chosen =
      originOptions.find((o) => o.key === genOriginKey) || originOptions[0];
    const quiz = createQuiz({
      title: `Quiz: ${draftTitle || 'Estudo'}`,
      notebookId: chosen?.notebookId ?? null,
      questions: draftQuestions,
    });
    setDraftQuestions([]);
    setGenKind(null);
    router.push(`/study/quizzes/${quiz.id}`);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8 sm:space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Sala de Estudo
          </h1>
          <p className="text-sm text-muted-foreground">
            Pratica recordação ativa com repetição espaçada FSRS e quizzes.
          </p>
        </div>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as StudyTab)}
          className="w-full sm:w-auto"
        >
          <TabsList className="grid h-10 w-full grid-cols-3 sm:inline-flex sm:h-9 sm:w-auto">
            <TabsTrigger value="overview">Visão geral</TabsTrigger>
            <TabsTrigger value="flashcards">Flashcards</TabsTrigger>
            <TabsTrigger value="quizzes">Quizzes</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Study Session Timer */}
      <StudyTimerBar />

      {/* Tab: Overview */}
      {tab === 'overview' && (
        <div className="grid gap-5 md:grid-cols-2 sm:gap-6">
          <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-4 sm:space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Layers className="h-4 w-4 text-accent-teal" />
                <h2 className="font-heading text-base font-semibold text-foreground">
                  Revisões pendentes hoje
                </h2>
              </div>
              <span className="font-heading text-xl font-bold tabular-nums text-foreground">
                {totalDue}
              </span>
            </div>

            {data.decks.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Ainda não tens decks de flashcards.
              </p>
            ) : (
              <ul className="space-y-2">
                {data.decks.slice(0, 4).map((deck) => {
                  const due = dueCountByDeck.get(deck.id) || 0;
                  const total = data.flashcards.filter(
                    (c) => c.deck_id === deck.id && !c.archived
                  ).length;
                  return (
                    <li key={deck.id}>
                      <Link
                        href={`/study/flashcards/${deck.id}`}
                        className="flex items-center justify-between rounded-xl bg-surface-elevated/60 px-4 py-3 text-xs transition-colors hover:bg-surface-hover"
                      >
                        <div>
                          <p className="font-medium text-foreground">
                            {deck.title}
                          </p>
                          <p className="mt-0.5 tabular-nums text-muted-foreground">
                            {total} cartões · {due} para rever
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-4 sm:space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="h-4 w-4 text-accent-teal" />
                <h2 className="font-heading text-base font-semibold text-foreground">
                  Quizzes recentes
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setTab('quizzes')}
                className="text-xs font-medium text-accent-teal hover:underline"
              >
                Gerir quizzes
              </button>
            </div>

            {data.quizzes.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Ainda não criaste quizzes.
              </p>
            ) : (
              <ul className="space-y-2">
                {data.quizzes.slice(0, 4).map((quiz) => {
                  const attempts = data.quizAttempts.filter(
                    (a) => a.quiz_id === quiz.id
                  );
                  const lastScore = attempts[0]?.score;
                  return (
                    <li key={quiz.id}>
                      <Link
                        href={`/study/quizzes/${quiz.id}`}
                        className="flex items-center justify-between rounded-xl bg-surface-elevated/60 px-4 py-3 text-xs transition-colors hover:bg-surface-hover"
                      >
                        <div>
                          <p className="font-medium text-foreground">
                            {quiz.title}
                          </p>
                          <p className="mt-0.5 tabular-nums text-muted-foreground">
                            {lastScore !== undefined
                              ? `Última nota: ${lastScore}%`
                              : 'Sem tentativas ainda'}
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* AI Draft Generator Bar */}
      {tab !== 'overview' && originOptions.length > 0 && (
        <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Sparkles className="h-4 w-4 shrink-0 text-accent-teal" />
              <div>
                <h2 className="font-heading text-sm font-semibold text-foreground">
                  Gerar rascunho por IA para revisão
                </h2>
                <p className="text-xs text-muted-foreground">
                  Os cartões ou perguntas gerados são sempre editáveis antes de guardar.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <OptionSelect
                value={genOriginKey || originOptions[0]?.key || ''}
                onChange={(e) => setGenOriginKey(e.target.value)}
                aria-label="Material de origem para geração"
                className="h-11 w-full rounded-xl border border-input bg-surface-elevated/60 px-3 text-xs text-foreground focus:outline-none sm:h-9 sm:w-auto sm:max-w-[240px]"
              >
                {originOptions.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </OptionSelect>

              <Button
                type="button"
                size="sm"
                className="h-11 w-full whitespace-nowrap sm:h-9 sm:w-auto"
                disabled={genBusy}
                onClick={() =>
                  void handleRunAiGenerate(
                    tab === 'flashcards' ? 'flashcards' : 'quiz'
                  )
                }
              >
                {genBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>
                  {tab === 'flashcards'
                    ? 'Gerar flashcards'
                    : 'Gerar quiz'}
                </span>
              </Button>
            </div>
          </div>

          {genError && (
            <p className="text-xs font-medium text-danger" role="alert">
              {genError}
            </p>
          )}

          {genKind === 'flashcards' && draftCards.length > 0 && (
            <div className="space-y-4 border-t border-border/70 pt-4">
              <p className="text-xs font-semibold text-foreground">
                Rever e editar cartões antes de guardar
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {draftCards.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-surface-elevated p-3.5 space-y-2"
                  >
                    <Input
                      type="text"
                      value={c.front}
                      onChange={(e) => {
                        const copy = [...draftCards];
                        copy[idx] = { ...copy[idx], front: e.target.value };
                        setDraftCards(copy);
                      }}
                      aria-label={`Frente do cartão ${idx + 1}`}
                    />
                    <Textarea
                      rows={2}
                      value={c.back}
                      onChange={(e) => {
                        const copy = [...draftCards];
                        copy[idx] = { ...copy[idx], back: e.target.value };
                        setDraftCards(copy);
                      }}
                      aria-label={`Verso do cartão ${idx + 1}`}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDraftCards([])}
                >
                  Descartar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleConfirmFlashcardsDraft}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Guardar deck</span>
                </Button>
              </div>
            </div>
          )}

          {genKind === 'quiz' && draftQuestions.length > 0 && (
            <div className="space-y-4 border-t border-border/70 pt-4">
              <p className="text-xs font-semibold text-foreground">
                Rever perguntas geradas antes de guardar
              </p>
              <div className="space-y-3">
                {draftQuestions.map((qq, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-surface-elevated p-3.5 space-y-2"
                  >
                    <Input
                      type="text"
                      value={qq.prompt}
                      onChange={(e) => {
                        const copy = [...draftQuestions];
                        copy[idx] = { ...copy[idx], prompt: e.target.value };
                        setDraftQuestions(copy);
                      }}
                    />
                    <Input
                      type="text"
                      value={qq.answer_key}
                      onChange={(e) => {
                        const copy = [...draftQuestions];
                        copy[idx] = {
                          ...copy[idx],
                          answer_key: e.target.value,
                        };
                        setDraftQuestions(copy);
                      }}
                      aria-label={`Resposta da pergunta ${idx + 1}`}
                      className="text-success"
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDraftQuestions([])}
                >
                  Descartar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleConfirmQuizDraft}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Guardar quiz</span>
                </Button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Tab: Flashcards */}
      {tab === 'flashcards' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateDeck}
            className="surface-card flex flex-col gap-2 rounded-2xl p-3 sm:flex-row sm:items-center sm:p-2.5"
          >
            <input
              type="text"
              value={deckTitle}
              onChange={(e) => setDeckTitle(e.target.value)}
              placeholder="Nome do novo deck..."
              aria-label="Nome do novo deck"
              className="h-10 w-full flex-1 bg-transparent px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none sm:h-9 sm:min-w-[180px]"
            />
            <OptionSelect
              value={deckNotebookId}
              onChange={(e) => setDeckNotebookId(e.target.value)}
              aria-label="Caderno associado ao deck"
              className="h-10 w-full rounded-xl bg-surface-elevated px-3 text-xs text-foreground focus:outline-none sm:h-9 sm:w-auto"
            >
              <option value="">Sem caderno</option>
              {data.notebooks.map((nb) => (
                <option key={nb.id} value={nb.id}>
                  {nb.title}
                </option>
              ))}
            </OptionSelect>
            <Button
              type="submit"
              size="sm"
              className="h-10 w-full whitespace-nowrap sm:h-9 sm:w-auto"
              disabled={!deckTitle.trim()}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Criar deck</span>
            </Button>
          </form>

          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {data.decks.map((deck) => {
              const due = dueCountByDeck.get(deck.id) || 0;
              const total = data.flashcards.filter(
                (c) => c.deck_id === deck.id && !c.archived
              ).length;
              return (
                <Link
                  key={deck.id}
                  href={`/study/flashcards/${deck.id}`}
                  className="surface-card rounded-2xl p-5 sm:p-6 transition-colors hover:bg-surface-elevated/80"
                >
                  <div className="flex items-center justify-between">
                    <Layers className="h-4 w-4 text-accent-teal" />
                    <span className="text-xs font-medium tabular-nums text-accent-teal">
                      {due} pendentes
                    </span>
                  </div>
                  <h3 className="mt-4 font-heading text-base font-semibold text-foreground">
                    {deck.title}
                  </h3>
                  <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                    {total} cartões no total
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab: Quizzes */}
      {tab === 'quizzes' && (
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
          {data.quizzes.length === 0 ? (
            <div className="surface-card rounded-2xl p-8 sm:p-10 text-center text-xs text-muted-foreground sm:col-span-2">
              Usa o gerador acima para criar o teu primeiro quiz a partir das tuas notas.
            </div>
          ) : (
            data.quizzes.map((quiz) => {
              const qCount = data.quizQuestions.filter(
                (q) => q.quiz_id === quiz.id
              ).length;
              const attempts = data.quizAttempts.filter(
                (a) => a.quiz_id === quiz.id
              );
              return (
                <div
                  key={quiz.id}
                  className="surface-card flex flex-col justify-between rounded-2xl p-5 sm:p-6"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/study/quizzes/${quiz.id}`}
                      className="flex min-w-0 items-center gap-2.5 font-heading text-base font-semibold text-foreground hover:text-accent-teal"
                    >
                      <FileQuestion className="h-4 w-4 shrink-0 text-accent-teal" />
                      <span className="truncate">{quiz.title}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => deleteQuiz(quiz.id)}
                      aria-label={`Eliminar quiz ${quiz.title}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-hover hover:text-danger sm:h-8 sm:w-8"
                    >
                      <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                  </div>
                  <div className="mt-5 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      {qCount} pergunta(s) · {attempts.length} tentativa(s)
                    </span>
                    <Link
                      href={`/study/quizzes/${quiz.id}`}
                      className="font-medium text-accent-teal hover:underline"
                    >
                      Responder
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

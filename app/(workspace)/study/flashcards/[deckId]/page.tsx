'use client';

import { use, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  Plus,
  Trash2,
} from 'lucide-react';
import { FormattedDate, useIsClient } from '@/components/shared/FormattedDate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SEED_ANCHOR_MS } from '@/lib/data/seed';
import { isCardDue, previewFSRSIntervals } from '@/lib/fsrs/adapter';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { FSRSRatingKey } from '@/types/workspace';
import { ShareItemButton } from '@/components/projects/ShareItemButton';
import { deckToMarkdown } from '@/lib/projects/markdown';

export default function FlashcardDeckPage({
  params,
}: {
  params: Promise<{ deckId: string }>;
}) {
  const { deckId } = use(params);
  const data = useWorkspaceStore((s) => s.data);
  const addFlashcard = useWorkspaceStore((s) => s.addFlashcard);
  const deleteFlashcard = useWorkspaceStore((s) => s.deleteFlashcard);
  const reviewFlashcard = useWorkspaceStore((s) => s.reviewFlashcard);

  const deck = data.decks.find((d) => d.id === deckId);
  const cards = useMemo(
    () => data.flashcards.filter((c) => c.deck_id === deckId && !c.archived),
    [data.flashcards, deckId]
  );

  const isClient = useIsClient();
  const now = useMemo(
    () => (isClient ? new Date() : new Date(SEED_ANCHOR_MS)),
    [isClient]
  );

  const dueCards = useMemo(
    () => cards.filter((c) => isCardDue(c.due_at, now)),
    [cards, now]
  );

  const [revealed, setRevealed] = useState(false);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [sessionReviewedCount, setSessionReviewedCount] = useState(0);

  const currentCard = dueCards[0] ?? null;

  const intervals = useMemo(() => {
    if (!currentCard) return null;
    return previewFSRSIntervals(currentCard.fsrs_state, now);
  }, [currentCard, now]);

  if (!deck) {
    return (
      <div className="surface-card mx-auto max-w-2xl rounded-2xl p-10 text-center space-y-4">
        <p className="text-sm font-medium text-foreground">
          Deck não encontrado.
        </p>
        <Link
          href="/study"
          className="inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground"
        >
          Voltar à Sala de Estudo
        </Link>
      </div>
    );
  }

  const handleRate = (rating: FSRSRatingKey) => {
    if (!currentCard) return;
    reviewFlashcard(currentCard.id, rating);
    setRevealed(false);
    setSessionReviewedCount((c) => c + 1);
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;
    addFlashcard({ deckId: deck.id, front, back });
    setFront('');
    setBack('');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8 sm:space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/study"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Voltar à Sala de Estudo</span>
        </Link>
        <span className="text-xs tabular-nums text-muted-foreground">
          {dueCards.length} pendente(s) · {sessionReviewedCount} revisto(s) nesta sessão
        </span>
      </div>

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {deck.title}
          </h1>
          {deck.description && (
            <p className="text-sm text-muted-foreground">{deck.description}</p>
          )}
        </div>
        <ShareItemButton
          kind="deck"
          title={deck.title}
          icon="🗂️"
          description={deck.description}
          getContent={() => deckToMarkdown(deck, useWorkspaceStore.getState().data.flashcards.filter((c) => c.deck_id === deck.id))}
          className="shrink-0"
        />
      </div>

      {/* Active Review Stage */}
      <section aria-label="Sessão de revisão FSRS">
        {currentCard ? (
          <div className="surface-card rounded-2xl p-5 sm:p-9 space-y-5 sm:space-y-6">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Pergunta</span>
              <span className="tabular-nums">
                Repetições: {currentCard.fsrs_state.reps}
              </span>
            </div>

            <p className="font-heading text-lg sm:text-xl font-semibold leading-relaxed text-foreground">
              {currentCard.front}
            </p>

            {!revealed ? (
              <div className="pt-2">
                <Button
                  type="button"
                  size="lg"
                  className="h-12 w-full sm:h-11 sm:w-auto"
                  onClick={() => setRevealed(true)}
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span>Mostrar resposta</span>
                </Button>
              </div>
            ) : (
              <div className="space-y-6 border-t border-border/70 pt-5 sm:pt-6">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Resposta
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                    {currentCard.back}
                  </p>
                </div>

                {intervals && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-muted-foreground">
                      Classifica a facilidade de recordação (FSRS):
                    </p>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {(
                        [
                          { key: 'again', label: 'Repetir', hint: intervals.again },
                          { key: 'hard', label: 'Difícil', hint: intervals.hard },
                          { key: 'good', label: 'Bom', hint: intervals.good },
                          { key: 'easy', label: 'Fácil', hint: intervals.easy },
                        ] as const
                      ).map((btn) => (
                        <button
                          key={btn.key}
                          type="button"
                          onClick={() => handleRate(btn.key)}
                          className="flex min-h-[54px] flex-col items-center justify-center rounded-xl bg-surface-elevated px-3 py-3 text-xs transition-colors hover:bg-surface-hover active:bg-surface-hover"
                        >
                          <span className="font-semibold text-foreground">
                            {btn.label}
                          </span>
                          <span className="mt-0.5 tabular-nums text-[11px] text-muted-foreground">
                            {btn.hint}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="surface-card rounded-2xl p-10 text-center space-y-2.5">
            <CheckCircle2 className="mx-auto h-6 w-6 text-success" />
            <h2 className="font-heading text-base font-semibold text-foreground">
              Revisão em dia neste deck
            </h2>
            <p className="text-xs text-muted-foreground">
              Todos os cartões deste deck estão agendados para datas futuras pelo FSRS.
            </p>
          </div>
        )}
      </section>

      {/* Add Card Form */}
      <form
        onSubmit={handleAddCard}
        className="surface-card rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <h2 className="font-heading text-sm font-semibold text-foreground">
          Adicionar cartão manual
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            type="text"
            value={front}
            onChange={(e) => setFront(e.target.value)}
            placeholder="Frente (pergunta ou conceito)..."
            aria-label="Frente do cartão"
            className="h-11 sm:h-10"
          />
          <Input
            type="text"
            value={back}
            onChange={(e) => setBack(e.target.value)}
            placeholder="Verso (resposta)..."
            aria-label="Verso do cartão"
            className="h-11 sm:h-10"
          />
        </div>
        <div className="flex justify-end">
          <Button
            type="submit"
            className="h-11 w-full sm:h-10 sm:w-auto"
            disabled={!front.trim() || !back.trim()}
          >
            <Plus className="h-4 w-4" />
            <span>Adicionar cartão</span>
          </Button>
        </div>
      </form>

      {/* Card List */}
      <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-3">
        <h2 className="font-heading text-sm font-semibold text-foreground">
          Cartões no deck ({cards.length})
        </h2>
        <ul className="divide-y divide-border/70">
          {cards.map((card) => (
            <li
              key={card.id}
              className="flex items-start justify-between gap-3 py-3.5 text-xs"
            >
              <div className="min-w-0 space-y-1">
                <p className="font-medium text-foreground">{card.front}</p>
                <p className="text-muted-foreground">{card.back}</p>
                <p className="text-[11px] tabular-nums text-muted-foreground">
                  Próxima revisão:{' '}
                  <FormattedDate
                    date={card.due_at}
                    pattern="d 'de' MMM, HH:mm"
                  />
                </p>
              </div>
              <button
                type="button"
                onClick={() => deleteFlashcard(card.id)}
                aria-label="Eliminar cartão"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-hover hover:text-danger sm:h-8 sm:w-8"
              >
                <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

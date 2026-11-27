'use client';

import { use, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { FormattedDate } from '@/components/shared/FormattedDate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { QuizAnswerRecord } from '@/types/workspace';

export default function QuizAttemptPage({
  params,
}: {
  params: Promise<{ quizId: string }>;
}) {
  const { quizId } = use(params);
  const data = useWorkspaceStore((s) => s.data);
  const submitQuizAttempt = useWorkspaceStore((s) => s.submitQuizAttempt);

  const quiz = data.quizzes.find((q) => q.id === quizId);
  const questions = useMemo(
    () =>
      data.quizQuestions
        .filter((qq) => qq.quiz_id === quizId)
        .sort((a, b) => a.sort_order - b.sort_order),
    [data.quizQuestions, quizId]
  );
  const attempts = useMemo(
    () => data.quizAttempts.filter((a) => a.quiz_id === quizId),
    [data.quizAttempts, quizId]
  );

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const startedAtRef = useRef<string>('');
  useEffect(() => {
    startedAtRef.current = new Date().toISOString();
  }, [quizId]);
  const [submittedRecord, setSubmittedRecord] = useState<{
    score: number;
    details: QuizAnswerRecord[];
  } | null>(null);

  if (!quiz) {
    return (
      <div className="surface-card mx-auto max-w-2xl rounded-2xl p-10 text-center space-y-4">
        <p className="text-sm font-medium text-foreground">
          Quiz não encontrado.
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (questions.length === 0) return;

    let correctCount = 0;
    const details: QuizAnswerRecord[] = questions.map((qq) => {
      const userAns = (answers[qq.id] || '').trim();
      const expected = qq.answer_key.trim();
      const isCorrect =
        qq.question_type === 'short_answer'
          ? userAns.toLowerCase().includes(expected.toLowerCase()) ||
            (expected.toLowerCase().includes(userAns.toLowerCase()) &&
              userAns.length >= 3)
          : userAns.toLowerCase() === expected.toLowerCase();

      if (isCorrect) correctCount += 1;

      return {
        question_id: qq.id,
        answer: userAns,
        is_correct: isCorrect,
        feedback: qq.explanation || `Resposta esperada: ${qq.answer_key}`,
      };
    });

    const score = Math.round((correctCount / questions.length) * 100);
    submitQuizAttempt({
      quizId: quiz.id,
      answers: details,
      score,
      startedAt: startedAtRef.current || new Date().toISOString(),
    });
    setSubmittedRecord({ score, details });
  };

  const resetAttempt = () => {
    setAnswers({});
    setSubmittedRecord(null);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-8 sm:space-y-7">
      <Link
        href="/study"
        className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Voltar à Sala de Estudo</span>
      </Link>

      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {quiz.title}
        </h1>
        <p className="text-xs tabular-nums text-muted-foreground">
          {questions.length} pergunta(s)
        </p>
      </div>

      {submittedRecord && (
        <div className="surface-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-xs text-muted-foreground">
              Resultado desta tentativa
            </p>
            <p className="mt-1 font-heading text-3xl font-bold tabular-nums text-foreground">
              {submittedRecord.score}%
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full sm:h-10 sm:w-auto"
            onClick={resetAttempt}
          >
            <RotateCcw className="h-4 w-4" />
            <span>Nova tentativa</span>
          </Button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
        {questions.map((qq, idx) => {
          const result = submittedRecord?.details.find(
            (d) => d.question_id === qq.id
          );
          return (
            <div
              key={qq.id}
              className="surface-card rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">
                  {idx + 1}. {qq.prompt}
                </p>
                {result &&
                  (result.is_correct ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-danger" />
                  ))}
              </div>

              {qq.question_type === 'short_answer' ? (
                <Input
                  type="text"
                  disabled={Boolean(submittedRecord)}
                  value={answers[qq.id] || ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [qq.id]: e.target.value }))
                  }
                  placeholder="Escreve a tua resposta..."
                  aria-label={`Resposta à pergunta ${idx + 1}`}
                  className="h-11 sm:h-10"
                />
              ) : (
                <div className="space-y-2">
                  {qq.options.map((opt) => {
                    const selected = answers[qq.id] === opt;
                    return (
                      <label
                        key={opt}
                        className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl px-4 py-3 text-sm sm:text-xs font-medium transition-colors ${
                          selected
                            ? 'bg-accent text-accent-foreground'
                            : 'bg-surface-elevated/60 text-foreground hover:bg-surface-hover'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${qq.id}`}
                          disabled={Boolean(submittedRecord)}
                          checked={selected}
                          onChange={() =>
                            setAnswers((prev) => ({ ...prev, [qq.id]: opt }))
                          }
                          className="h-4 w-4 shrink-0"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {result && (
                <div className="rounded-xl bg-surface-elevated p-3.5 text-xs space-y-1">
                  <p className="font-medium text-foreground">
                    Resposta correta: {qq.answer_key}
                  </p>
                  <p className="text-muted-foreground">{result.feedback}</p>
                </div>
              )}
            </div>
          );
        })}

        {!submittedRecord && questions.length > 0 && (
          <div className="flex justify-end">
            <Button
              type="submit"
              size="lg"
              className="h-12 w-full sm:h-11 sm:w-auto"
            >
              Submeter respostas
            </Button>
          </div>
        )}
      </form>

      {attempts.length > 0 && (
        <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-3">
          <h2 className="font-heading text-sm font-semibold text-foreground">
            Histórico de tentativas
          </h2>
          <ul className="divide-y divide-border/70 text-xs">
            {attempts.map((a) => (
              <li key={a.id} className="flex items-center justify-between py-2.5">
                <span className="tabular-nums text-muted-foreground">
                  <FormattedDate
                    date={a.completed_at}
                    pattern="d 'de' MMM, HH:mm"
                  />
                </span>
                <span className="font-semibold tabular-nums text-foreground">
                  {a.score}%
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

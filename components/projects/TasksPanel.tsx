'use client';

import { useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { parseTasks } from '@/lib/projects/markdown';
import { cn } from '@/lib/utils';

export function TasksPanel({ content, canEdit, onToggle, onAdd }: { content: string; canEdit: boolean; onToggle: (line: number) => void; onAdd: (text: string) => void }) {
  const tasks = parseTasks(content);
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('all');
  const done = tasks.filter((t) => t.done).length;
  const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const visible = tasks.filter((t) => filter === 'all' || (filter === 'done' ? t.done : !t.done));

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 p-4 sm:p-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-foreground">{tasks.length ? `${done} de ${tasks.length} concluídas` : 'Sem tarefas'}</p>
          <p className="text-xs text-muted-foreground">As tarefas são as caixas <code className="rounded bg-surface-elevated px-1 font-mono">- [ ]</code> do documento.</p>
        </div>
        <span className="font-heading text-2xl font-bold tabular-nums text-foreground">{percent}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-elevated" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso das tarefas">
        <div className="h-full rounded-full bg-accent-teal transition-[width] duration-500 ease-out" style={{ width: `${percent}%` }} />
      </div>
      {canEdit && (
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { onAdd(text); setText(''); } }} className="flex gap-2">
          <label htmlFor="new-task" className="sr-only">Nova tarefa</label>
          <Input id="new-task" value={text} onChange={(e) => setText(e.target.value)} placeholder="Adicionar tarefa..." maxLength={300} className="h-9" />
          <Button type="submit" size="sm" variant="outline" disabled={!text.trim()}><Plus /> Adicionar</Button>
        </form>
      )}
      {tasks.length > 0 && (
        <div className="flex gap-1">
          {(['all', 'todo', 'done'] as const).map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f} className={cn('rounded-md px-2.5 py-1 text-xs font-medium transition-colors', filter === f ? 'bg-surface-hover text-foreground' : 'text-muted-foreground hover:text-foreground')}>
              {f === 'all' ? 'Todas' : f === 'todo' ? `Por fazer (${tasks.length - done})` : `Concluídas (${done})`}
            </button>
          ))}
        </div>
      )}
      {tasks.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border py-12 text-center">
          <CheckCircle2 className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Adiciona a primeira tarefa para acompanhar o progresso do grupo.</p>
        </div>
      ) : (
        <ul className="-mx-2 flex flex-col">
          {visible.map((task) => (
            <li key={task.line}>
              <label className={cn('flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-hover/50', !canEdit && 'cursor-default')}>
                <Checkbox checked={task.done} disabled={!canEdit} onCheckedChange={() => onToggle(task.line)} className="mt-0.5" />
                <span className={cn('text-sm leading-relaxed transition-colors', task.done ? 'text-muted-foreground line-through' : 'text-foreground')}>{task.text || <em className="text-muted-foreground">Tarefa sem texto</em>}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

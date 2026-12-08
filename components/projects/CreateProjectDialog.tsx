'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useSWRConfig } from 'swr';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { EmojiPicker } from '@/components/projects/EmojiPicker';
import { cn } from '@/lib/utils';
import { sharedAction, sharedProjectsKey } from '@/lib/projects/client';
import { serializeSharedProjectPages } from '@/lib/projects/pages';

const TEMPLATES = [
  { id: 'blank', icon: '📁', label: 'Em branco', hint: 'Começa do zero', content: '' },
  {
    id: 'group',
    icon: '🧩',
    label: 'Trabalho de grupo (3 pág.)',
    hint: 'Objetivo, Pesquisa e Entrega',
    content: serializeSharedProjectPages([
      {
        id: 'pg-obj',
        title: 'Objetivo & Tarefas',
        icon: '🎯',
        content: '## Objetivo\n\nDescreve o que o grupo tem de entregar.\n\n## Tarefas\n\n- [ ] Dividir o trabalho\n- [ ] Pesquisa inicial\n- [ ] Rever e entregar',
      },
      {
        id: 'pg-research',
        title: 'Pesquisa & Notas',
        icon: '📚',
        content: '## Fontes principais\n\n- \n\n## Síntese\n\nEscreve aqui as descobertas do grupo.',
      },
      {
        id: 'pg-delivery',
        title: 'Entrega final',
        icon: '🚀',
        content: '## Checklist de revisão\n\n- [ ] Verificar referências\n- [ ] Rever formatação\n\n**Data de entrega:** ',
      },
    ]),
  },
  {
    id: 'plan',
    icon: '🗓️',
    label: 'Plano de estudo (2 pág.)',
    hint: 'Cronograma e Recursos',
    content: serializeSharedProjectPages([
      {
        id: 'pg-plan',
        title: 'Plano semanal',
        icon: '🗓️',
        content: '## Meta\n\n## Semana 1\n\n- [ ] \n\n## Semana 2\n\n- [ ] ',
      },
      {
        id: 'pg-res',
        title: 'Recursos & Bibliografia',
        icon: '🔖',
        content: '## Leituras recomendadas\n\n- \n\n## Exercícios\n\n- [ ] ',
      },
    ]),
  },
  { id: 'notes', icon: '📝', label: 'Notas de aula', hint: 'Resumo partilhado', content: '## Resumo\n\n## Conceitos-chave\n\n- \n\n## Dúvidas\n\n> Escreve aqui as dúvidas para a próxima aula.\n' },
];

export function CreateProjectDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState('blank');
  const [icon, setIcon] = useState('📁');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function pickTemplate(id: string) {
    const next = TEMPLATES.find((t) => t.id === id)!;
    if (icon === TEMPLATES.find((t) => t.id === template)?.icon) setIcon(next.icon);
    setTemplate(id);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError('');
    try {
      const content = TEMPLATES.find((t) => t.id === template)?.content || '';
      const result = await sharedAction<{ id: string }>({ action: 'create', title: title.trim(), description: description.trim(), icon, content });
      await mutate(sharedProjectsKey);
      toast.success('Projeto criado');
      onOpenChange(false);
      setTitle(''); setDescription(''); setTemplate('blank'); setIcon('📁');
      router.push(`/projects/${result.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar o projeto.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-5 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo projeto partilhado</DialogTitle>
          <DialogDescription>Um documento colaborativo com versões, comentários e tarefas.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <EmojiPicker value={icon} onChange={setIcon} className="border border-border bg-surface-elevated/60" />
            <div className="flex flex-1 flex-col gap-2">
              <label htmlFor="new-project-title" className="sr-only">Nome do projeto</label>
              <Input id="new-project-title" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nome do projeto" maxLength={120} required className="h-10 text-[15px] font-medium" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-project-desc" className="text-xs font-medium text-muted-foreground">Descrição <span className="font-normal">(opcional)</span></label>
            <Input id="new-project-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Para que serve este espaço?" maxLength={500} />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-xs font-medium text-muted-foreground">Modelo</legend>
            <div className="grid grid-cols-2 gap-2">
              {TEMPLATES.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => pickTemplate(t.id)}
                  aria-pressed={template === t.id}
                  className={cn('flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all duration-150 active:scale-[0.98]', template === t.id ? 'border-accent-teal/60 bg-accent ring-1 ring-accent-teal/30' : 'border-border hover:border-foreground/20 hover:bg-surface-hover/50')}
                >
                  <span className="text-lg leading-none">{t.icon}</span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium text-foreground">{t.label}</span>
                    <span className="block text-[11px] text-muted-foreground">{t.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
          {error && <p role="alert" className="text-xs text-danger">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={busy || !title.trim()}>{busy && <Loader2 className="animate-spin" />}Criar projeto</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

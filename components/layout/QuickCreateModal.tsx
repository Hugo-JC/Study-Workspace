'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, FileText, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

type CreateTab = 'notebook' | 'page' | 'deck';

export function QuickCreateModal() {
  const router = useRouter();
  const open = useUIStore((s) => s.quickCreateOpen);
  const setOpen = useUIStore((s) => s.setQuickCreateOpen);
  const activeNotebookId = useUIStore((s) => s.activeNotebookId);

  const allNotebooks = useWorkspaceStore((s) => s.data.notebooks);
  const notebooks = useMemo(
    () => allNotebooks.filter((n) => !n.archived_at),
    [allNotebooks]
  );
  const createNotebook = useWorkspaceStore((s) => s.createNotebook);
  const createPage = useWorkspaceStore((s) => s.createPage);
  const createDeck = useWorkspaceStore((s) => s.createDeck);

  const [tab, setTab] = useState<CreateTab>('notebook');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedNotebookId, setSelectedNotebookId] = useState<string>('');
  const [error, setError] = useState('');

  const effectiveNotebookId =
    selectedNotebookId || activeNotebookId || notebooks[0]?.id || '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Escreve um título antes de criar.');
      return;
    }

    if (tab === 'notebook') {
      const nb = createNotebook({ title, description });
      setTitle('');
      setDescription('');
      setOpen(false);
      router.push(`/notebooks/${nb.id}`);
      return;
    }

    if (tab === 'page') {
      if (!effectiveNotebookId) {
        setError('Cria primeiro um caderno para guardar esta página.');
        return;
      }
      const page = createPage({
        notebookId: effectiveNotebookId,
        title,
      });
      setTitle('');
      setOpen(false);
      router.push(`/pages/${page.id}`);
      return;
    }

    const deck = createDeck({
      title,
      description,
      notebookId: effectiveNotebookId || null,
    });
    setTitle('');
    setDescription('');
    setOpen(false);
    router.push(`/study/flashcards/${deck.id}`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Criar no workspace</DialogTitle>
          <DialogDescription>
            Adiciona um caderno, página de notas ou deck de flashcards.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(val) => {
            setTab(val as CreateTab);
            setError('');
          }}
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="notebook">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Caderno</span>
            </TabsTrigger>
            <TabsTrigger value="page">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Página</span>
            </TabsTrigger>
            <TabsTrigger value="deck">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Deck</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="quick-create-title"
              className="block text-xs font-medium text-muted-foreground"
            >
              Título
            </label>
            <Input
              id="quick-create-title"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                tab === 'notebook'
                  ? 'Ex.: Arquitetura de Computadores'
                  : tab === 'page'
                    ? 'Ex.: Pipeline de Instruções'
                    : 'Ex.: Revisão de Protocolos'
              }
            />
          </div>

          {(tab === 'page' || tab === 'deck') && notebooks.length > 0 && (
            <div className="space-y-1.5">
              <label
                htmlFor="quick-create-notebook"
                className="block text-xs font-medium text-muted-foreground"
              >
                Caderno associado
              </label>
              <Select
                value={effectiveNotebookId}
                onValueChange={(val) => setSelectedNotebookId(val ?? '')}
              >
                <SelectTrigger id="quick-create-notebook" className="w-full">
                  <SelectValue placeholder="Selecionar caderno" />
                </SelectTrigger>
                <SelectContent>
                  {notebooks.map((nb) => (
                    <SelectItem key={nb.id} value={nb.id}>
                      {nb.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {(tab === 'notebook' || tab === 'deck') && (
            <div className="space-y-1.5">
              <label
                htmlFor="quick-create-desc"
                className="block text-xs font-medium text-muted-foreground"
              >
                Descrição opcional
              </label>
              <Input
                id="quick-create-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Breve resumo do conteúdo..."
              />
            </div>
          )}

          {error && (
            <p className="text-xs font-medium text-danger" role="alert">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit">Criar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

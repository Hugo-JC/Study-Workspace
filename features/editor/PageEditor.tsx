'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import LinkExtension from '@tiptap/extension-link';
import ImageExtension from '@tiptap/extension-image';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { Table } from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import Placeholder from '@tiptap/extension-placeholder';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { common, createLowlight } from 'lowlight';
import {
  AlertCircle,
  Bold,
  Check,
  CheckSquare,
  Code,
  FileCode2,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Info,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Quote,
  Sparkles,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { TipTapNode } from '@/types/workspace';
import { CalloutExtension } from './CalloutExtension';

const lowlight = createLowlight(common);

interface PageEditorProps {
  pageId: string;
  pageTitle: string;
  initialContent: TipTapNode;
  version: number;
  onSave: (content: TipTapNode, expectedVersion: number) => {
    ok: boolean;
    conflict?: boolean;
  };
  onSaveStatusChange: (status: 'idle' | 'saving' | 'saved' | 'error') => void;
}

type AIActionType =
  | 'explain'
  | 'simplify'
  | 'summarize'
  | 'examples'
  | 'questions'
  | 'improve';

const AI_ACTIONS: Array<{ id: AIActionType; label: string }> = [
  { id: 'explain', label: 'Explicar' },
  { id: 'simplify', label: 'Simplificar' },
  { id: 'summarize', label: 'Resumir' },
  { id: 'examples', label: 'Dar exemplos' },
  { id: 'questions', label: 'Gerar perguntas' },
  { id: 'improve', label: 'Melhorar clareza' },
];

function ToolbarBtn({
  active,
  onClick,
  label,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs transition-colors ${
        active
          ? 'bg-accent text-accent-foreground'
          : 'text-muted-foreground hover:bg-surface-hover hover:text-foreground'
      }`}
    >
      {children}
    </button>
  );
}

export function PageEditor({
  pageId,
  pageTitle,
  initialContent,
  version,
  onSave,
  onSaveStatusChange,
}: PageEditorProps) {
  const versionRef = useRef(version);
  useEffect(() => {
    versionRef.current = version;
  }, [version]);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashFilter, setSlashFilter] = useState('');
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [imagePopoverOpen, setImagePopoverOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState('');

  const [selectedText, setSelectedText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiDraft, setAiDraft] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const triggerSave = useCallback(
    (json: TipTapNode) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      onSaveStatusChange('saving');
      debounceRef.current = setTimeout(() => {
        try {
          const result = onSave(json, versionRef.current);
          onSaveStatusChange(result.ok ? 'saved' : 'error');
        } catch {
          onSaveStatusChange('error');
        }
      }, 800);
    },
    [onSave, onSaveStatusChange]
  );

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const editor = useEditor(
    {
      immediatelyRender: false,
      extensions: [
        StarterKit.configure({
          codeBlock: false,
          link: false,
          underline: false,
        }),
        Underline,
        LinkExtension.configure({
          openOnClick: false,
          HTMLAttributes: { rel: 'noopener noreferrer nofollow' },
        }),
        ImageExtension,
        TaskList,
        TaskItem.configure({ nested: true }),
        Table.configure({ resizable: false }),
        TableRow,
        TableHeader,
        TableCell,
        CodeBlockLowlight.configure({ lowlight }),
        CalloutExtension,
        Placeholder.configure({
          placeholder: 'Escreve aqui ou digita "/" para inserir blocos...',
        }),
      ],
      content: initialContent,
      onUpdate: ({ editor: ed }) => {
        const json = ed.getJSON() as TipTapNode;
        triggerSave(json);

        const { from } = ed.state.selection;
        const textBefore = ed.state.doc.textBetween(
          Math.max(0, from - 24),
          from,
          '\n'
        );
        const match = textBefore.match(/(?:^|\s)\/([a-zA-Z0-9]*)$/);
        if (match) {
          setSlashOpen(true);
          setSlashFilter(match[1].toLowerCase());
        } else {
          setSlashOpen(false);
        }
      },
      onSelectionUpdate: ({ editor: ed }) => {
        const { from, to } = ed.state.selection;
        if (to - from > 4) {
          const text = ed.state.doc.textBetween(from, to, ' ').trim();
          setSelectedText(text);
        } else {
          setSelectedText('');
        }
      },
    },
    [pageId]
  );

  if (!editor) {
    return (
      <div className="space-y-3 py-6">
        <div className="h-6 w-2/3 animate-pulse rounded-lg bg-surface-elevated" />
        <div className="h-4 w-full animate-pulse rounded-lg bg-surface-elevated" />
        <div className="h-4 w-5/6 animate-pulse rounded-lg bg-surface-elevated" />
      </div>
    );
  }

  const removeSlashTrigger = () => {
    const { from } = editor.state.selection;
    const textBefore = editor.state.doc.textBetween(
      Math.max(0, from - 24),
      from,
      '\n'
    );
    const match = textBefore.match(/\/([a-zA-Z0-9]*)$/);
    if (match) {
      editor
        .chain()
        .focus()
        .deleteRange({ from: from - match[0].length, to: from })
        .run();
    }
    setSlashOpen(false);
  };

  const slashItems = [
    {
      id: 'h1',
      label: 'Título 1',
      keywords: 'h1 heading titulo',
      Icon: Heading1,
      run: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
    },
    {
      id: 'h2',
      label: 'Título 2',
      keywords: 'h2 subtitulo',
      Icon: Heading2,
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      id: 'h3',
      label: 'Título 3',
      keywords: 'h3 seccao',
      Icon: Heading3,
      run: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      id: 'bullet',
      label: 'Lista com marcadores',
      keywords: 'lista bullet ul',
      Icon: List,
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      id: 'ordered',
      label: 'Lista numerada',
      keywords: 'lista numerada ol',
      Icon: ListOrdered,
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      id: 'task',
      label: 'Checklist / Tarefas',
      keywords: 'task checklist todo',
      Icon: CheckSquare,
      run: () => editor.chain().focus().toggleTaskList().run(),
    },
    {
      id: 'callout',
      label: 'Bloco de informação',
      keywords: 'callout info nota',
      Icon: Info,
      run: () => editor.chain().focus().toggleCallout().run(),
    },
    {
      id: 'quote',
      label: 'Citação',
      keywords: 'quote citacao',
      Icon: Quote,
      run: () => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      id: 'code',
      label: 'Bloco de código',
      keywords: 'code codigo',
      Icon: FileCode2,
      run: () => editor.chain().focus().toggleCodeBlock().run(),
    },
    {
      id: 'table',
      label: 'Tabela simples',
      keywords: 'table tabela',
      Icon: TableIcon,
      run: () =>
        editor
          .chain()
          .focus()
          .insertTable({ rows: 3, cols: 2, withHeaderRow: true })
          .run(),
    },
    {
      id: 'hr',
      label: 'Separador horizontal',
      keywords: 'hr linha divider',
      Icon: Minus,
      run: () => editor.chain().focus().setHorizontalRule().run(),
    },
  ].filter(
    (item) =>
      !slashFilter ||
      item.label.toLowerCase().includes(slashFilter) ||
      item.keywords.includes(slashFilter)
  );

  const runAiAction = async (action: AIActionType) => {
    if (!selectedText || aiBusy) return;
    setAiBusy(true);
    setAiError(null);
    setAiDraft(null);
    try {
      const res = await fetch('/api/ai/editor-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          selectedText,
          pageTitle,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao gerar sugestão.');
      setAiDraft(json.suggestion || '');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Erro no assistente.');
    } finally {
      setAiBusy(false);
    }
  };

  const applyLink = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
    } else if (/^https?:\/\//i.test(trimmed)) {
      editor.chain().focus().setLink({ href: trimmed }).run();
    }
    setLinkUrl('');
    setLinkPopoverOpen(false);
  };

  const applyImage = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = imageUrl.trim();
    if (trimmed && /^https?:\/\//i.test(trimmed)) {
      editor.chain().focus().setImage({ src: trimmed, alt: pageTitle }).run();
    }
    setImageUrl('');
    setImagePopoverOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Translucent Floating Formatting Toolbar */}
      <div className="surface-card sticky top-2 z-10 flex flex-wrap items-center gap-0.5 rounded-2xl bg-surface/90 px-2.5 py-2 backdrop-blur-md">
        <ToolbarBtn
          active={editor.isActive('heading', { level: 1 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          label="Título 1"
        >
          <Heading1 className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('heading', { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          label="Título 2"
        >
          <Heading2 className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('heading', { level: 3 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          label="Título 3"
        >
          <Heading3 className="h-3.5 w-3.5" />
        </ToolbarBtn>

        <span className="mx-1.5 h-4 w-px bg-border" aria-hidden="true" />

        <ToolbarBtn
          active={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
          label="Negrito"
        >
          <Bold className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          label="Itálico"
        >
          <Italic className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('underline')}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          label="Sublinhado"
        >
          <UnderlineIcon className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('strike')}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          label="Rasurado"
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('code')}
          onClick={() => editor.chain().focus().toggleCode().run()}
          label="Código inline"
        >
          <Code className="h-3.5 w-3.5" />
        </ToolbarBtn>

        <span className="mx-1.5 h-4 w-px bg-border" aria-hidden="true" />

        <ToolbarBtn
          active={editor.isActive('bulletList')}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          label="Lista com marcadores"
        >
          <List className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('orderedList')}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          label="Lista numerada"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('taskList')}
          onClick={() => editor.chain().focus().toggleTaskList().run()}
          label="Lista de tarefas"
        >
          <CheckSquare className="h-3.5 w-3.5" />
        </ToolbarBtn>

        <span className="mx-1.5 h-4 w-px bg-border" aria-hidden="true" />

        <ToolbarBtn
          active={editor.isActive('blockquote')}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          label="Citação"
        >
          <Quote className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('callout')}
          onClick={() => editor.chain().focus().toggleCallout().run()}
          label="Bloco de informação"
        >
          <Info className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('codeBlock')}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          label="Bloco de código"
        >
          <FileCode2 className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('table')}
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 2, withHeaderRow: true })
              .run()
          }
          label="Inserir tabela"
        >
          <TableIcon className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          label="Separador horizontal"
        >
          <Minus className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('link')}
          onClick={() => {
            setLinkUrl(editor.getAttributes('link').href || 'https://');
            setLinkPopoverOpen(!linkPopoverOpen);
            setImagePopoverOpen(false);
          }}
          label="Inserir ligação"
        >
          <Link2 className="h-3.5 w-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          onClick={() => {
            setImagePopoverOpen(!imagePopoverOpen);
            setLinkPopoverOpen(false);
          }}
          label="Inserir imagem por URL"
        >
          <ImageIcon className="h-3.5 w-3.5" />
        </ToolbarBtn>
      </div>

      {/* Inline URL popovers */}
      {linkPopoverOpen && (
        <form
          onSubmit={applyLink}
          className="surface-card flex items-center gap-2 rounded-2xl p-2.5 text-xs"
        >
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://exemplo.com"
            aria-label="URL da ligação"
            className="flex-1 bg-transparent px-3 py-1.5 text-sm text-foreground focus:outline-none"
          />
          <Button type="submit" size="xs">
            Aplicar
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setLinkPopoverOpen(false)}
          >
            Cancelar
          </Button>
        </form>
      )}

      {imagePopoverOpen && (
        <form
          onSubmit={applyImage}
          className="surface-card flex items-center gap-2 rounded-2xl p-2.5 text-xs"
        >
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="URL da imagem (https://...)"
            aria-label="URL da imagem"
            className="flex-1 bg-transparent px-3 py-1.5 text-sm text-foreground focus:outline-none"
          />
          <Button type="submit" size="xs">
            Inserir
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setImagePopoverOpen(false)}
          >
            Cancelar
          </Button>
        </form>
      )}

      {/* Selection AI Actions Bar */}
      {selectedText && (
        <div className="surface-card flex flex-wrap items-center gap-1.5 rounded-2xl px-3.5 py-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-teal mr-1">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Seleção:</span>
          </span>
          {AI_ACTIONS.map((act) => (
            <button
              key={act.id}
              type="button"
              disabled={aiBusy}
              onClick={() => void runAiAction(act.id)}
              className="rounded-xl bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-hover disabled:opacity-50"
            >
              {act.label}
            </button>
          ))}
          {aiBusy && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-teal" />
          )}
        </div>
      )}

      {/* AI Suggestion Draft Preview */}
      {(aiDraft || aiError) && (
        <div className="surface-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-accent-teal" aria-hidden="true" />
              <span>Sugestão de IA (rascunho)</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setAiDraft(null);
                setAiError(null);
              }}
              aria-label="Fechar sugestão"
              className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {aiError ? (
            <p className="flex items-center gap-1.5 text-xs text-danger">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{aiError}</span>
            </p>
          ) : (
            <>
              <div className="whitespace-pre-wrap rounded-xl bg-surface-elevated p-4 text-sm leading-relaxed text-foreground">
                {aiDraft}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    if (aiDraft) {
                      editor.chain().focus().insertContent(aiDraft).run();
                      setAiDraft(null);
                    }
                  }}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Substituir seleção</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (aiDraft) {
                      const { to } = editor.state.selection;
                      editor
                        .chain()
                        .focus()
                        .insertContentAt(to, `\n\n${aiDraft}`)
                        .run();
                      setAiDraft(null);
                    }
                  }}
                >
                  Inserir abaixo
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Slash Menu */}
      {slashOpen && slashItems.length > 0 && (
        <div
          role="listbox"
          aria-label="Menu de blocos"
          className="surface-float w-72 rounded-2xl p-2"
        >
          <p className="px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            Inserir bloco
          </p>
          {slashItems.map((item) => {
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  removeSlashTrigger();
                  item.run();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-surface-hover"
              >
                <Icon
                  className="h-3.5 w-3.5 text-muted-foreground"
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Distraction-free Borderless Writing Canvas */}
      <div className="tiptap-editor py-2">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

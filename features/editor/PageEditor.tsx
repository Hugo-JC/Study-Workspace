'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  ArrowDown,
  ArrowUp,
  Bold,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Code,
  Columns,
  Copy,
  FileCode2,
  GripVertical,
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
  Paintbrush,
  Plus,
  Quote,
  Rows,
  Sparkles,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Type,
  Underline as UnderlineIcon,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import {
  useIsCoarsePointer,
  useIsMobile,
  useVirtualKeyboardState,
} from '@/hooks/use-mobile';
import {
  computeDocumentStats,
  extractHeadingsFromTipTap,
  type DocumentStats,
  type OutlineHeading,
} from '@/lib/customization/presets';
import type { PageFontStyle, TipTapNode } from '@/types/workspace';
import { CalloutExtension } from './CalloutExtension';
import {
  EDITOR_HIGHLIGHT_COLORS,
  EDITOR_TEXT_COLORS,
  HighlightMark,
  TextColorMark,
} from './EditorMarks';

const lowlight = createLowlight(common);

interface PageEditorProps {
  pageId: string;
  pageTitle: string;
  initialContent: TipTapNode;
  version: number;
  fontStyle?: PageFontStyle;
  onSave: (content: TipTapNode, expectedVersion: number) => {
    ok: boolean;
    conflict?: boolean;
  };
  onSaveStatusChange: (status: 'idle' | 'saving' | 'saved' | 'error') => void;
  onOutlineChange?: (headings: OutlineHeading[]) => void;
  onStatsChange?: (stats: DocumentStats) => void;
}

type AIActionType =
  | 'explain'
  | 'simplify'
  | 'summarize'
  | 'examples'
  | 'questions'
  | 'improve';

const AI_ACTIONS: Array<{ id: AIActionType; label: string; hint: string }> = [
  { id: 'improve', label: 'Melhorar escrita', hint: 'Refinar clareza e fluidez' },
  { id: 'explain', label: 'Explicar', hint: 'Desdobrar conceito com rigor' },
  { id: 'simplify', label: 'Simplificar', hint: 'Tornar direto e acessível' },
  { id: 'summarize', label: 'Resumir', hint: 'Condensar nos pontos-chave' },
  { id: 'examples', label: 'Dar exemplos', hint: 'Ilustrar com casos práticos' },
  { id: 'questions', label: 'Gerar perguntas', hint: 'Criar questões de estudo' },
];

interface SlashItem {
  id: string;
  group: 'Blocos básicos' | 'Listas' | 'Estrutura & Mídia';
  label: string;
  description: string;
  shortcut?: string;
  keywords: string;
  previewTitle: string;
  previewText: string;
  Icon: typeof Type;
  run: () => void;
}

interface FloatingPos {
  top: number;
  left: number;
}

interface HoveredBlockInfo {
  pos: number;
  nodeSize: number;
  top: number;
  typeLabel: string;
  text: string;
}

type MobileSheetType = null | 'blocks' | 'block_actions' | 'color' | 'ai' | 'link';

export function PageEditor({
  pageId,
  pageTitle,
  initialContent,
  version,
  fontStyle = 'sans',
  onSave,
  onSaveStatusChange,
  onOutlineChange,
  onStatsChange,
}: PageEditorProps) {
  const isMobile = useIsMobile();
  const isCoarsePointer = useIsCoarsePointer();
  const isTouchMode = isMobile || isCoarsePointer;
  const { open: keyboardOpen, offsetBottom: keyboardOffset } =
    useVirtualKeyboardState();

  const versionRef = useRef(version);
  useEffect(() => {
    versionRef.current = version;
  }, [version]);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Slash Menu state
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashFilter, setSlashFilter] = useState('');
  const [slashPos, setSlashPos] = useState<FloatingPos>({ top: 80, left: 0 });
  const [slashActiveIdx, setSlashActiveIdx] = useState(0);

  // Editor focus & Selection-only Bubble Toolbar state
  const [editorFocused, setEditorFocused] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const [bubblePos, setBubblePos] = useState<FloatingPos | null>(null);
  const [bubbleTurnIntoOpen, setBubbleTurnIntoOpen] = useState(false);
  const [bubbleColorOpen, setBubbleColorOpen] = useState(false);
  const [bubbleAiOpen, setBubbleAiOpen] = useState(false);
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');

  // Mobile Touch Sheet state
  const [mobileSheet, setMobileSheet] = useState<MobileSheetType>(null);
  const mobileSheetRef = useRef<MobileSheetType>(null);
  useEffect(() => {
    mobileSheetRef.current = mobileSheet;
  }, [mobileSheet]);
  const dockInteractingRef = useRef(false);
  const [mobileBlockTarget, setMobileBlockTarget] =
    useState<HoveredBlockInfo | null>(null);
  const [mobileTurnExpanded, setMobileTurnExpanded] = useState(false);

  // Image modal/inline input (triggered via Slash menu)
  const [imagePopoverOpen, setImagePopoverOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState('');

  // Hover block margin handles (+ / ⋮⋮) for fine-pointer desktop
  const [hoveredBlock, setHoveredBlock] = useState<HoveredBlockInfo | null>(null);
  const [blockMenuOpen, setBlockMenuOpen] = useState(false);
  const [blockMenuFilter, setBlockMenuFilter] = useState('');
  const [blockSubMenu, setBlockSubMenu] = useState<'none' | 'turn' | 'color'>('none');

  // Table & Code block quick contextual controls
  const [inTable, setInTable] = useState(false);
  const [inCodeBlock, setInCodeBlock] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);

  // AI Draft state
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

  const syncDerivedMetadata = useCallback(
    (json: TipTapNode, plainText: string) => {
      onOutlineChange?.(extractHeadingsFromTipTap(json));
      onStatsChange?.(computeDocumentStats(plainText));
    },
    [onOutlineChange, onStatsChange]
  );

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
        TextColorMark,
        HighlightMark,
        LinkExtension.configure({
          openOnClick: false,
          protocols: ['http', 'https', 'mailto'],
          isAllowedUri: (url, ctx) => {
            if (!ctx.defaultValidate(url)) return false;
            return /^(https?:|mailto:|\/(?!\/)|#)/i.test(url.trim());
          },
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
          placeholder: 'Escreve aqui ou usa "/" ou + Bloco para inserir blocos...',
        }),
      ],
      content: initialContent,
      onCreate: ({ editor: ed }) => {
        syncDerivedMetadata(ed.getJSON() as TipTapNode, ed.getText());
      },
      onFocus: () => {
        setEditorFocused(true);
      },
      onBlur: () => {
        // Keep mobile dock alive if a touch sheet is open or dock button was just tapped
        setTimeout(() => {
          setEditorFocused((prev) =>
            mobileSheetRef.current || dockInteractingRef.current ? prev : false
          );
        }, 180);
      },
      onUpdate: ({ editor: ed }) => {
        const json = ed.getJSON() as TipTapNode;
        triggerSave(json);
        syncDerivedMetadata(json, ed.getText());

        const { from } = ed.state.selection;
        const textBefore = ed.state.doc.textBetween(
          Math.max(0, from - 24),
          from,
          '\n'
        );
        const match = textBefore.match(/(?:^|\s)\/([a-zA-Z0-9]*)$/);
        if (match && wrapperRef.current) {
          try {
            const coords = ed.view.coordsAtPos(from);
            const wrapRect = wrapperRef.current.getBoundingClientRect();
            const top = coords.bottom - wrapRect.top + 8;
            const left = Math.max(
              0,
              Math.min(coords.left - wrapRect.left, Math.max(0, wrapRect.width - 310))
            );
            setSlashPos({ top, left });
          } catch {
            // ignore coordinate failure during unmount
          }
          setSlashOpen(true);
          setSlashFilter(match[1].toLowerCase());
          setSlashActiveIdx(0);
        } else {
          setSlashOpen(false);
        }
      },
      onSelectionUpdate: ({ editor: ed }) => {
        setInTable(ed.isActive('table'));
        setInCodeBlock(ed.isActive('codeBlock'));

        const { from, to, empty } = ed.state.selection;
        if (!empty && to > from) {
          const text = ed.state.doc.textBetween(from, to, ' ').trim();
          if (text.length > 0) {
            setSelectedText(text);
            if (!isTouchMode) {
              try {
                const startCoords = ed.view.coordsAtPos(from);
                const endCoords = ed.view.coordsAtPos(to);
                const midX = (startCoords.left + endCoords.right) / 2;
                const clampedLeft = Math.max(
                  16,
                  Math.min(midX - 210, window.innerWidth - 450)
                );
                const top = Math.max(72, startCoords.top - 50);
                setBubblePos({ top, left: clampedLeft });
              } catch {
                setBubblePos(null);
              }
            } else {
              setBubblePos(null);
            }
            return;
          }
        }
        setSelectedText('');
        setBubblePos(null);
        setBubbleTurnIntoOpen(false);
        setBubbleColorOpen(false);
        setBubbleAiOpen(false);
        setLinkPopoverOpen(false);
      },
    },
    [pageId]
  );

  // Close desktop menus on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSlashOpen(false);
        setBlockMenuOpen(false);
        setBubbleTurnIntoOpen(false);
        setBubbleColorOpen(false);
        setBubbleAiOpen(false);
        setLinkPopoverOpen(false);
        setMobileSheet(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Receive free Speech-to-Text dictated chunks (Ctrl+U / Cmd+U) directly into TipTap
  useEffect(() => {
    if (!editor) return;
    const onDictationInsert = (ev: Event) => {
      const custom = ev as CustomEvent<{ text: string; handled: boolean }>;
      if (!custom.detail || custom.detail.handled || !custom.detail.text) return;
      // Don't hijack if user is typing in a separate input/textarea (e.g. nearby Notes dock)
      const active = document.activeElement;
      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const raw = custom.detail.text;
      const parts = raw.split(/\n+/);
      const chain = editor.chain().focus();
      const { from } = editor.state.selection;
      const prevChar = from > 1 ? editor.state.doc.textBetween(from - 1, from) : '';
      const needsSpace =
        prevChar.length > 0 &&
        !/[\s\n]/.test(prevChar) &&
        !/^[,.;:!?)\n]/.test(raw);
      if (parts.length === 1) {
        chain.insertContent((needsSpace ? ' ' : '') + raw).run();
      } else {
        parts.forEach((part, idx) => {
          if (idx === 0) {
            if (part.trim()) chain.insertContent((needsSpace ? ' ' : '') + part.trim());
          } else {
            chain.splitBlock();
            if (part.trim()) chain.insertContent(part.trim());
          }
        });
        chain.run();
      }
      custom.detail.handled = true;
    };
    window.addEventListener('sw:dictation-insert', onDictationInsert);
    return () => window.removeEventListener('sw:dictation-insert', onDictationInsert);
  }, [editor]);

  const slashItems: SlashItem[] = useMemo(() => {
    if (!editor) return [];
    const items: SlashItem[] = [
      {
        id: 'paragraph',
        group: 'Blocos básicos',
        label: 'Texto',
        description: 'Parágrafo limpo para notas contínuas.',
        keywords: 'texto paragrafo normal',
        previewTitle: 'Texto simples',
        previewText: 'Começa a escrever em texto corrido com leitura focada.',
        Icon: Type,
        run: () => editor.chain().focus().setParagraph().run(),
      },
      {
        id: 'h1',
        group: 'Blocos básicos',
        label: 'Título 1',
        description: 'Título principal de secção grande.',
        shortcut: '#',
        keywords: 'h1 heading titulo',
        previewTitle: 'Título 1',
        previewText: 'Secção principal do documento.',
        Icon: Heading1,
        run: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
      },
      {
        id: 'h2',
        group: 'Blocos básicos',
        label: 'Título 2',
        description: 'Subtítulo para organizar tópicos.',
        shortcut: '##',
        keywords: 'h2 subtitulo',
        previewTitle: 'Título 2',
        previewText: 'Divisão intermédia de ideias.',
        Icon: Heading2,
        run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      },
      {
        id: 'h3',
        group: 'Blocos básicos',
        label: 'Título 3',
        description: 'Sub-secção compacta.',
        shortcut: '###',
        keywords: 'h3 seccao',
        previewTitle: 'Título 3',
        previewText: 'Detalhe específico dentro de um tópico.',
        Icon: Heading3,
        run: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      },
      {
        id: 'bullet',
        group: 'Listas',
        label: 'Lista com marcadores',
        description: 'Lista simples com pontos.',
        shortcut: '-',
        keywords: 'lista bullet ul',
        previewTitle: '• Lista rápida',
        previewText: 'Agrupa tópicos sem hierarquia numérica.',
        Icon: List,
        run: () => editor.chain().focus().toggleBulletList().run(),
      },
      {
        id: 'ordered',
        group: 'Listas',
        label: 'Lista numerada',
        description: 'Passos sequenciais e ordenados.',
        shortcut: '1.',
        keywords: 'lista numerada ol',
        previewTitle: '1. Sequência',
        previewText: 'Ideal para processos e etapas de estudo.',
        Icon: ListOrdered,
        run: () => editor.chain().focus().toggleOrderedList().run(),
      },
      {
        id: 'task',
        group: 'Listas',
        label: 'Lista de tarefas',
        description: 'Checklist interativa de revisão.',
        shortcut: '[]',
        keywords: 'task checklist todo tarefas',
        previewTitle: '☑ Checklist',
        previewText: 'Marca conceitos já dominados.',
        Icon: CheckSquare,
        run: () => editor.chain().focus().toggleTaskList().run(),
      },
      {
        id: 'callout',
        group: 'Estrutura & Mídia',
        label: 'Bloco de destaque',
        description: 'Caixa suave para regras e resumos.',
        keywords: 'callout info nota destaque',
        previewTitle: 'Nota em destaque',
        previewText: 'Sobressai definições importantes do texto.',
        Icon: Info,
        run: () => editor.chain().focus().toggleCallout().run(),
      },
      {
        id: 'quote',
        group: 'Estrutura & Mídia',
        label: 'Citação',
        description: 'Bloco de referência ou frase-chave.',
        shortcut: '"',
        keywords: 'quote citacao',
        previewTitle: '“Citação”',
        previewText: 'Enquadra definições literais ou autores.',
        Icon: Quote,
        run: () => editor.chain().focus().toggleBlockquote().run(),
      },
      {
        id: 'code',
        group: 'Estrutura & Mídia',
        label: 'Bloco de código',
        description: 'Código com destaque de sintaxe.',
        shortcut: '```',
        keywords: 'code codigo',
        previewTitle: '</> Código',
        previewText: 'Snippet formatado em fonte monospace.',
        Icon: FileCode2,
        run: () => editor.chain().focus().toggleCodeBlock().run(),
      },
      {
        id: 'table',
        group: 'Estrutura & Mídia',
        label: 'Tabela',
        description: 'Grelha estruturada para comparações.',
        keywords: 'table tabela',
        previewTitle: 'Tabela comparativa',
        previewText: 'Organiza conceitos em linhas e colunas.',
        Icon: TableIcon,
        run: () =>
          editor
            .chain()
            .focus()
            .insertTable({ rows: 3, cols: 2, withHeaderRow: true })
            .run(),
      },
      {
        id: 'image',
        group: 'Estrutura & Mídia',
        label: 'Imagem por URL',
        description: 'Incorpora diagramas ou esquemas.',
        keywords: 'imagem foto diagrama url',
        previewTitle: 'Imagem',
        previewText: 'Cola um link direto para ilustrar a nota.',
        Icon: ImageIcon,
        run: () => setImagePopoverOpen(true),
      },
      {
        id: 'hr',
        group: 'Estrutura & Mídia',
        label: 'Divisor horizontal',
        description: 'Separa secções visualmente.',
        shortcut: '---',
        keywords: 'hr linha divider divisor',
        previewTitle: 'Separador',
        previewText: 'Linha discreta entre blocos temáticos.',
        Icon: Minus,
        run: () => editor.chain().focus().setHorizontalRule().run(),
      },
    ];

    return items.filter(
      (item) =>
        !slashFilter ||
        item.label.toLowerCase().includes(slashFilter) ||
        item.keywords.includes(slashFilter)
    );
  }, [editor, slashFilter]);

  const removeSlashTrigger = useCallback(() => {
    if (!editor) return;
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
  }, [editor]);

  // Keyboard navigation inside Slash Menu
  useEffect(() => {
    if (!slashOpen || slashItems.length === 0) return;
    const handleSlashKeys = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashActiveIdx((prev) => (prev + 1) % slashItems.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashActiveIdx(
          (prev) => (prev - 1 + slashItems.length) % slashItems.length
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = slashItems[slashActiveIdx] || slashItems[0];
        if (chosen) {
          removeSlashTrigger();
          chosen.run();
        }
      }
    };
    window.addEventListener('keydown', handleSlashKeys, true);
    return () => window.removeEventListener('keydown', handleSlashKeys, true);
  }, [slashOpen, slashItems, slashActiveIdx, removeSlashTrigger]);

  // Helper to resolve current cursor block (used for mobile Touch Block Actions without hover)
  const getActiveTopBlockInfo = useCallback((): HoveredBlockInfo | null => {
    if (!editor || editor.isDestroyed) return null;
    try {
      const { $from } = editor.state.selection;
      if ($from.depth < 1) return null;
      const topNode = $from.node(1);
      const topStart = $from.before(1);
      const name = topNode.type.name;
      const typeLabel =
        name === 'heading'
          ? `Título ${topNode.attrs?.level ?? 1}`
          : name === 'bulletList'
            ? 'Lista'
            : name === 'orderedList'
              ? 'Lista numerada'
              : name === 'taskList'
                ? 'Tarefas'
                : name === 'blockquote'
                  ? 'Citação'
                  : name === 'codeBlock'
                    ? 'Código'
                    : name === 'table'
                      ? 'Tabela'
                      : name === 'callout'
                        ? 'Destaque'
                        : 'Texto';
      return {
        pos: topStart,
        nodeSize: topNode.nodeSize,
        top: 0,
        typeLabel,
        text: topNode.textContent.trim(),
      };
    } catch {
      return null;
    }
  }, [editor]);

  // Track hovered top-level ProseMirror block ONLY on desktop fine pointers (zero overhead on mobile)
  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      isTouchMode ||
      !editor ||
      editor.isDestroyed ||
      blockMenuOpen ||
      !wrapperRef.current
    ) {
      return;
    }
    const proseMirrorEl = wrapperRef.current.querySelector('.ProseMirror');
    if (!proseMirrorEl) return;

    const children = Array.from(proseMirrorEl.children) as HTMLElement[];
    const wrapRect = wrapperRef.current.getBoundingClientRect();
    const y = e.clientY;

    for (const child of children) {
      const rect = child.getBoundingClientRect();
      if (y >= rect.top - 4 && y <= rect.bottom + 4) {
        try {
          const domPos = editor.view.posAtDOM(child, 0);
          const resolved = editor.state.doc.resolve(Math.max(1, domPos));
          const topNode = resolved.node(1);
          const topStart = resolved.before(1);
          const tag = child.tagName.toLowerCase();
          const typeLabel =
            tag === 'h1'
              ? 'Título 1'
              : tag === 'h2'
                ? 'Título 2'
                : tag === 'h3'
                  ? 'Título 3'
                  : tag === 'ul'
                    ? 'Lista'
                    : tag === 'ol'
                      ? 'Lista numerada'
                      : tag === 'blockquote'
                        ? 'Citação'
                        : tag === 'pre'
                          ? 'Código'
                          : tag === 'table'
                            ? 'Tabela'
                            : child.dataset.callout
                              ? 'Destaque'
                              : 'Texto';

          setHoveredBlock({
            pos: topStart,
            nodeSize: topNode.nodeSize,
            top: rect.top - wrapRect.top + 3,
            typeLabel,
            text: topNode.textContent.trim(),
          });
        } catch {
          // ignore transient DOM sync error
        }
        return;
      }
    }
  };

  const runAiAction = async (action: AIActionType, customInputText?: string) => {
    const fallbackBlockText = getActiveTopBlockInfo()?.text ?? '';
    const targetText = (customInputText ?? (selectedText || fallbackBlockText)).trim();
    if (!targetText || aiBusy) return;
    setAiBusy(true);
    setAiError(null);
    setAiDraft(null);
    setBubbleAiOpen(false);
    setMobileSheet(null);
    try {
      const res = await fetch('/api/ai/editor-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          selectedText: targetText,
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

  if (!editor) {
    return (
      <div className="space-y-3 py-6">
        <div className="h-6 w-2/3 animate-pulse rounded-lg bg-surface-elevated" />
        <div className="h-4 w-full animate-pulse rounded-lg bg-surface-elevated" />
        <div className="h-4 w-5/6 animate-pulse rounded-lg bg-surface-elevated" />
      </div>
    );
  }

  const currentBlockLabel = editor.isActive('heading', { level: 1 })
    ? 'Título 1'
    : editor.isActive('heading', { level: 2 })
      ? 'Título 2'
      : editor.isActive('heading', { level: 3 })
        ? 'Título 3'
        : editor.isActive('bulletList')
          ? 'Lista'
          : editor.isActive('orderedList')
            ? 'Numerada'
            : editor.isActive('taskList')
              ? 'Tarefas'
              : editor.isActive('blockquote')
                ? 'Citação'
                : editor.isActive('callout')
                  ? 'Destaque'
                  : editor.isActive('codeBlock')
                    ? 'Código'
                    : 'Texto';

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
    setMobileSheet(null);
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

  const handleInsertBlockBelow = (block: HoveredBlockInfo) => {
    const insertAt = block.pos + block.nodeSize;
    editor
      .chain()
      .focus()
      .insertContentAt(insertAt, {
        type: 'paragraph',
        content: [{ type: 'text', text: '/' }],
      })
      .setTextSelection(insertAt + 2)
      .run();
  };

  const selectBlockRange = (block: HoveredBlockInfo) => {
    editor
      .chain()
      .focus()
      .setTextSelection({
        from: block.pos + 1,
        to: Math.max(block.pos + 1, block.pos + block.nodeSize - 1),
      })
      .run();
  };

  const duplicateBlock = (block: HoveredBlockInfo) => {
    const node = editor.state.doc.nodeAt(block.pos);
    if (!node) return;
    editor
      .chain()
      .focus()
      .insertContentAt(block.pos + block.nodeSize, node.toJSON())
      .run();
    setBlockMenuOpen(false);
    setMobileSheet(null);
  };

  const deleteBlock = (block: HoveredBlockInfo) => {
    editor
      .chain()
      .focus()
      .deleteRange({ from: block.pos, to: block.pos + block.nodeSize })
      .run();
    setBlockMenuOpen(false);
    setHoveredBlock(null);
    setMobileSheet(null);
  };

  const moveBlock = (block: HoveredBlockInfo, direction: 'up' | 'down') => {
    const doc = editor.state.doc;
    const node = doc.nodeAt(block.pos);
    if (!node) return;
    const resolved = doc.resolve(block.pos);
    const index = resolved.index(0);
    if (direction === 'up' && index > 0) {
      const prevNode = doc.child(index - 1);
      const prevPos = block.pos - prevNode.nodeSize;
      editor
        .chain()
        .focus()
        .deleteRange({ from: block.pos, to: block.pos + block.nodeSize })
        .insertContentAt(prevPos, node.toJSON())
        .run();
    } else if (direction === 'down' && index < doc.childCount - 1) {
      const nextNode = doc.child(index + 1);
      const insertAfter = block.pos + nextNode.nodeSize;
      editor
        .chain()
        .focus()
        .deleteRange({ from: block.pos, to: block.pos + block.nodeSize })
        .insertContentAt(insertAfter, node.toJSON())
        .run();
    }
    setBlockMenuOpen(false);
    setMobileSheet(null);
  };

  const copyActiveCodeBlock = () => {
    const { $from } = editor.state.selection;
    for (let d = $from.depth; d > 0; d -= 1) {
      const n = $from.node(d);
      if (n.type.name === 'codeBlock') {
        void navigator.clipboard.writeText(n.textContent);
        setCodeCopied(true);
        setTimeout(() => setCodeCopied(false), 1800);
        return;
      }
    }
  };

  const fontClass =
    fontStyle === 'serif'
      ? 'tiptap-font-serif'
      : fontStyle === 'mono'
        ? 'tiptap-font-mono'
        : '';

  const activeSlashItem = slashItems[slashActiveIdx] || slashItems[0];
  const slashGroups: Array<SlashItem['group']> = [
    'Blocos básicos',
    'Listas',
    'Estrutura & Mídia',
  ];

  const turnOptions = [
    { label: 'Texto', Icon: Type, run: () => editor.chain().focus().setParagraph().run() },
    { label: 'Título 1', Icon: Heading1, run: () => editor.chain().focus().setHeading({ level: 1 }).run() },
    { label: 'Título 2', Icon: Heading2, run: () => editor.chain().focus().setHeading({ level: 2 }).run() },
    { label: 'Título 3', Icon: Heading3, run: () => editor.chain().focus().setHeading({ level: 3 }).run() },
    { label: 'Lista com marcadores', Icon: List, run: () => editor.chain().focus().toggleBulletList().run() },
    { label: 'Lista numerada', Icon: ListOrdered, run: () => editor.chain().focus().toggleOrderedList().run() },
    { label: 'Lista de tarefas', Icon: CheckSquare, run: () => editor.chain().focus().toggleTaskList().run() },
    { label: 'Citação', Icon: Quote, run: () => editor.chain().focus().toggleBlockquote().run() },
    { label: 'Destaque', Icon: Info, run: () => editor.chain().focus().toggleCallout().run() },
    { label: 'Código', Icon: FileCode2, run: () => editor.chain().focus().toggleCodeBlock().run() },
  ];

  const showMobileTouchDock =
    isTouchMode && (editorFocused || selectedText.length > 0 || mobileSheet !== null);

  return (
    <div
      ref={wrapperRef}
      onMouseMove={!isTouchMode ? handleCanvasMouseMove : undefined}
      onMouseLeave={
        !isTouchMode
          ? () => {
              if (!blockMenuOpen) setHoveredBlock(null);
            }
          : undefined
      }
      className="relative"
    >
      {/* Desktop Left Margin Hover Block Handles (+ and ⋮⋮) */}
      {!isTouchMode && hoveredBlock && !slashOpen && (
        <div
          style={{ top: hoveredBlock.top }}
          className="absolute -left-11 z-10 hidden items-center gap-0.5 sm:flex"
        >
          <button
            type="button"
            onClick={() => handleInsertBlockBelow(hoveredBlock)}
            title="Clique para adicionar bloco abaixo"
            aria-label="Adicionar bloco abaixo"
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-surface-hover hover:text-foreground"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setBlockMenuOpen((v) => !v);
              setBlockMenuFilter('');
              setBlockSubMenu('none');
            }}
            title="Clique para abrir opções do bloco"
            aria-label="Opções do bloco"
            className="flex h-6 w-5 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-surface-hover hover:text-foreground"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Desktop Notion-style Block Actions Menu (opened via ⋮⋮) */}
      {!isTouchMode && blockMenuOpen && hoveredBlock && (
        <div
          style={{ top: hoveredBlock.top + 26, left: -12 }}
          role="menu"
          aria-label="Menu do bloco"
          className="surface-float absolute z-40 flex items-start gap-1.5"
        >
          <div className="surface-float w-60 rounded-xl border border-border p-1.5 text-xs">
            <input
              type="text"
              value={blockMenuFilter}
              onChange={(e) => setBlockMenuFilter(e.target.value)}
              placeholder="Pesquisar ações..."
              aria-label="Pesquisar ações do bloco"
              className="mb-1.5 w-full rounded-lg border border-border bg-background/70 px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent-teal/50"
            />
            <p className="px-2 py-1 text-[10px] font-medium text-muted-foreground">
              {hoveredBlock.typeLabel}
            </p>

            {(!blockMenuFilter || 'transformar em'.includes(blockMenuFilter.toLowerCase())) && (
              <button
                type="button"
                onClick={() => setBlockSubMenu(blockSubMenu === 'turn' ? 'none' : 'turn')}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-foreground hover:bg-surface-hover"
              >
                <span className="flex items-center gap-2">
                  <Type className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Transformar em</span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              </button>
            )}

            {(!blockMenuFilter || 'cor fundo destaque'.includes(blockMenuFilter.toLowerCase())) && (
              <button
                type="button"
                onClick={() => setBlockSubMenu(blockSubMenu === 'color' ? 'none' : 'color')}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-foreground hover:bg-surface-hover"
              >
                <span className="flex items-center gap-2">
                  <Paintbrush className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Cor</span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              </button>
            )}

            {(!blockMenuFilter || 'duplicar'.includes(blockMenuFilter.toLowerCase())) && (
              <button
                type="button"
                onClick={() => duplicateBlock(hoveredBlock)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-foreground hover:bg-surface-hover"
              >
                <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Duplicar</span>
              </button>
            )}

            {(!blockMenuFilter || 'mover subir'.includes(blockMenuFilter.toLowerCase())) && (
              <button
                type="button"
                onClick={() => moveBlock(hoveredBlock, 'up')}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-foreground hover:bg-surface-hover"
              >
                <ArrowUp className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Mover para cima</span>
              </button>
            )}

            {(!blockMenuFilter || 'mover descer'.includes(blockMenuFilter.toLowerCase())) && (
              <button
                type="button"
                onClick={() => moveBlock(hoveredBlock, 'down')}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-foreground hover:bg-surface-hover"
              >
                <ArrowDown className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Mover para baixo</span>
              </button>
            )}

            {hoveredBlock.text &&
              (!blockMenuFilter || 'ia explicar resumir'.includes(blockMenuFilter.toLowerCase())) && (
                <button
                  type="button"
                  onClick={() => {
                    selectBlockRange(hoveredBlock);
                    setBlockMenuOpen(false);
                    void runAiAction('improve', hoveredBlock.text);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-accent-teal hover:bg-surface-hover"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Pedir à IA sobre o bloco</span>
                </button>
              )}

            <div className="my-1 h-px bg-border" />

            <button
              type="button"
              onClick={() => deleteBlock(hoveredBlock)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-danger hover:bg-danger/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Excluir</span>
            </button>
          </div>

          {blockSubMenu === 'turn' && (
            <div className="surface-float w-48 rounded-xl border border-border p-1.5 text-xs">
              {turnOptions.map((opt) => {
                const Icon = opt.Icon;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      selectBlockRange(hoveredBlock);
                      opt.run();
                      setBlockMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-foreground hover:bg-surface-hover"
                  >
                    <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {blockSubMenu === 'color' && (
            <div className="surface-float max-h-80 w-52 overflow-y-auto rounded-xl border border-border p-2 text-xs space-y-2">
              <p className="px-1.5 text-[10px] font-medium text-muted-foreground">
                Cor do texto
              </p>
              <div className="space-y-0.5">
                {EDITOR_TEXT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      selectBlockRange(hoveredBlock);
                      editor.chain().focus().setTextColor(c.value).run();
                      setBlockMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-foreground hover:bg-surface-hover"
                  >
                    <span
                      className="flex h-5 w-5 items-center justify-center rounded border border-border font-semibold"
                      style={{ color: c.swatch }}
                    >
                      A
                    </span>
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
              <p className="px-1.5 pt-1 text-[10px] font-medium text-muted-foreground">
                Cor de fundo
              </p>
              <div className="space-y-0.5">
                {EDITOR_HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      selectBlockRange(hoveredBlock);
                      editor.chain().focus().setTextHighlight(c.value).run();
                      setBlockMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-foreground hover:bg-surface-hover"
                  >
                    <span
                      className="h-5 w-5 rounded border border-border"
                      style={{ backgroundColor: c.swatch }}
                    />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Desktop Selection-Only Floating Bubble Toolbar (Strictly hidden until text is selected) */}
      {!isTouchMode && selectedText && bubblePos && (
        <div
          role="toolbar"
          aria-label="Formatação da seleção"
          style={{ top: bubblePos.top, left: bubblePos.left }}
          className="surface-float fixed z-50 flex flex-wrap items-center gap-0.5 rounded-xl border border-border px-1.5 py-1 text-xs animate-in fade-in zoom-in-95 duration-100"
        >
          {/* Turn Into Block Dropdown */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setBubbleTurnIntoOpen((v) => !v);
                setBubbleColorOpen(false);
                setBubbleAiOpen(false);
                setLinkPopoverOpen(false);
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-foreground hover:bg-surface-hover whitespace-nowrap"
            >
              <span>{currentBlockLabel}</span>
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            </button>

            {bubbleTurnIntoOpen && (
              <div className="surface-float absolute left-0 top-9 z-40 w-48 rounded-xl border border-border p-1.5">
                {turnOptions.map((opt) => {
                  const Icon = opt.Icon;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        opt.run();
                        setBubbleTurnIntoOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-foreground hover:bg-surface-hover"
                    >
                      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

          {/* Inline Marks */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleBold().run()}
            aria-label="Negrito"
            aria-pressed={editor.isActive('bold')}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
              editor.isActive('bold')
                ? 'bg-accent text-accent-foreground'
                : 'text-foreground hover:bg-surface-hover'
            }`}
          >
            <Bold className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            aria-label="Itálico"
            aria-pressed={editor.isActive('italic')}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
              editor.isActive('italic')
                ? 'bg-accent text-accent-foreground'
                : 'text-foreground hover:bg-surface-hover'
            }`}
          >
            <Italic className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            aria-label="Sublinhado"
            aria-pressed={editor.isActive('underline')}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
              editor.isActive('underline')
                ? 'bg-accent text-accent-foreground'
                : 'text-foreground hover:bg-surface-hover'
            }`}
          >
            <UnderlineIcon className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleStrike().run()}
            aria-label="Rasurado"
            aria-pressed={editor.isActive('strike')}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
              editor.isActive('strike')
                ? 'bg-accent text-accent-foreground'
                : 'text-foreground hover:bg-surface-hover'
            }`}
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleCode().run()}
            aria-label="Código inline"
            aria-pressed={editor.isActive('code')}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
              editor.isActive('code')
                ? 'bg-accent text-accent-foreground'
                : 'text-foreground hover:bg-surface-hover'
            }`}
          >
            <Code className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setLinkUrl(editor.getAttributes('link').href || 'https://');
              setLinkPopoverOpen((v) => !v);
              setBubbleTurnIntoOpen(false);
              setBubbleColorOpen(false);
              setBubbleAiOpen(false);
            }}
            aria-label="Ligação"
            aria-pressed={editor.isActive('link')}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
              editor.isActive('link')
                ? 'bg-accent text-accent-foreground'
                : 'text-foreground hover:bg-surface-hover'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
          </button>

          {/* Text Color & Highlight Picker */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setBubbleColorOpen((v) => !v);
                setBubbleTurnIntoOpen(false);
                setBubbleAiOpen(false);
                setLinkPopoverOpen(false);
              }}
              aria-label="Cor do texto e realce"
              className="inline-flex h-7 items-center gap-0.5 rounded-lg px-2 text-xs font-semibold text-foreground hover:bg-surface-hover"
            >
              <span className="underline decoration-accent-teal decoration-2 underline-offset-2">
                A
              </span>
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            </button>

            {bubbleColorOpen && (
              <div className="surface-float absolute right-0 top-9 z-40 max-h-80 w-56 overflow-y-auto rounded-xl border border-border p-2 space-y-2">
                <p className="px-1.5 text-[10px] font-medium text-muted-foreground">
                  Cor do texto
                </p>
                <div className="grid grid-cols-5 gap-1 px-1">
                  {EDITOR_TEXT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      title={c.label}
                      aria-label={c.label}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        editor.chain().focus().setTextColor(c.value).run();
                        setBubbleColorOpen(false);
                      }}
                      className="flex h-7 w-full items-center justify-center rounded-md border border-border text-xs font-bold hover:bg-surface-hover"
                      style={{ color: c.swatch }}
                    >
                      A
                    </button>
                  ))}
                </div>
                <p className="px-1.5 pt-1 text-[10px] font-medium text-muted-foreground">
                  Realce (fundo)
                </p>
                <div className="grid grid-cols-5 gap-1 px-1">
                  {EDITOR_HIGHLIGHT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      title={c.label}
                      aria-label={c.label}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        editor.chain().focus().setTextHighlight(c.value).run();
                        setBubbleColorOpen(false);
                      }}
                      className="flex h-7 w-full items-center justify-center rounded-md border border-border hover:scale-105 transition-transform"
                      style={{ backgroundColor: c.swatch }}
                    >
                      {c.value === null && (
                        <X className="h-3 w-3 text-muted-foreground" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

          {/* Selection-Only AI Actions */}
          <div className="relative">
            <button
              type="button"
              disabled={aiBusy}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setBubbleAiOpen((v) => !v);
                setBubbleTurnIntoOpen(false);
                setBubbleColorOpen(false);
                setLinkPopoverOpen(false);
              }}
              className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-accent px-2.5 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-teal/20 whitespace-nowrap"
            >
              {aiBusy ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
              <span>Pedir à IA</span>
            </button>

            {bubbleAiOpen && (
              <div className="surface-float absolute right-0 top-9 z-40 w-60 rounded-xl border border-border p-1.5">
                <p className="px-2.5 py-1 text-[10px] font-medium text-muted-foreground">
                  Habilidades de texto
                </p>
                {AI_ACTIONS.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => void runAiAction(act.id)}
                    className="flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-surface-hover"
                  >
                    <span className="text-xs font-medium text-foreground">
                      {act.label}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {act.hint}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Inline Link Input attached cleanly to Bubble Toolbar */}
          {linkPopoverOpen && (
            <form
              onSubmit={applyLink}
              className="surface-float absolute left-0 top-10 z-40 flex w-72 items-center gap-1.5 rounded-xl border border-border p-1.5"
            >
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://exemplo.com"
                aria-label="URL da ligação"
                className="flex-1 bg-transparent px-2 py-1 text-xs text-foreground focus:outline-none"
              />
              <Button type="submit" size="xs">
                Aplicar
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Image URL Prompt */}
      {imagePopoverOpen && (
        <form
          onSubmit={applyImage}
          className="surface-card mb-4 flex flex-wrap items-center gap-2 rounded-xl p-3 text-xs"
        >
          <ImageIcon className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            type="url"
            autoFocus
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Cola o URL da imagem (https://...)"
            aria-label="URL da imagem"
            className="min-w-[180px] flex-1 bg-transparent px-2 py-1 text-sm text-foreground focus:outline-none"
          />
          <div className="flex items-center gap-1.5">
            <Button type="submit" size="sm">
              Inserir
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setImagePopoverOpen(false)}
            >
              Cancelar
            </Button>
          </div>
        </form>
      )}

      {/* AI Draft Output Panel (only shown after invoking an AI action) */}
      {(aiDraft || aiError) && (
        <div className="surface-card mb-5 rounded-2xl border border-border p-4 space-y-3">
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
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {aiError ? (
            <p className="flex items-center gap-1.5 text-xs text-danger">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{aiError}</span>
            </p>
          ) : (
            <>
              <div className="whitespace-pre-wrap rounded-xl bg-surface-elevated p-3.5 text-sm leading-relaxed text-foreground">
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

      {/* Contextual Table Quick Controls (only shown when cursor is inside a table) */}
      {inTable && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface/95 px-2.5 py-2 text-xs">
          <span className="mr-1 text-[11px] font-medium text-muted-foreground">
            Tabela:
          </span>
          <button
            type="button"
            onClick={() => editor.chain().focus().addRowAfter().run()}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1 text-foreground hover:bg-surface-hover"
          >
            <Rows className="h-3.5 w-3.5 text-accent-teal" />
            <span>+ Linha</span>
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().addColumnAfter().run()}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1 text-foreground hover:bg-surface-hover"
          >
            <Columns className="h-3.5 w-3.5 text-accent-teal" />
            <span>+ Coluna</span>
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteRow().run()}
            className="min-h-[36px] rounded-lg px-2.5 py-1 text-muted-foreground hover:bg-surface-hover hover:text-foreground"
          >
            − Linha
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteColumn().run()}
            className="min-h-[36px] rounded-lg px-2.5 py-1 text-muted-foreground hover:bg-surface-hover hover:text-foreground"
          >
            − Coluna
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().deleteTable().run()}
            className="ml-auto min-h-[36px] rounded-lg px-2.5 py-1 text-danger hover:bg-danger/10"
          >
            Apagar tabela
          </button>
        </div>
      )}

      {/* Contextual Code Block Quick Bar */}
      {inCodeBlock && (
        <div className="mb-2 flex items-center justify-end">
          <button
            type="button"
            onClick={copyActiveCodeBlock}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-muted-foreground hover:bg-surface-hover hover:text-foreground"
          >
            {codeCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-success" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copiar código</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Slash Menu (Desktop caret-positioned OR Mobile bottom-docked above keyboard/nav) */}
      {slashOpen && slashItems.length > 0 && (
        <div
          role="listbox"
          aria-label="Menu de blocos"
          style={
            isTouchMode
              ? { bottom: keyboardOpen ? keyboardOffset + 60 : undefined }
              : { top: slashPos.top, left: slashPos.left }
          }
          className={
            isTouchMode
              ? 'fixed inset-x-3 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-50 md:hidden'
              : 'absolute z-40 flex items-start gap-2'
          }
        >
          <div className="surface-float max-h-[45dvh] w-full overflow-y-auto rounded-2xl border border-border p-1.5 sm:max-h-80 sm:w-72">
            {slashGroups.map((group) => {
              const groupItems = slashItems.filter((i) => i.group === group);
              if (groupItems.length === 0) return null;
              return (
                <div key={group} className="mb-1.5 last:mb-0">
                  <p className="px-2.5 py-1 text-[10px] font-medium text-muted-foreground">
                    {group}
                  </p>
                  {groupItems.map((item) => {
                    const globalIdx = slashItems.findIndex((s) => s.id === item.id);
                    const isActive = globalIdx === slashActiveIdx;
                    const Icon = item.Icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setSlashActiveIdx(globalIdx)}
                        onClick={() => {
                          removeSlashTrigger();
                          item.run();
                        }}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm sm:min-h-0 sm:py-1.5 sm:text-xs transition-colors ${
                          isActive
                            ? 'bg-surface-hover text-foreground font-medium'
                            : 'text-foreground/90 hover:bg-surface-hover/70'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon
                            className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span>{item.label}</span>
                        </span>
                        {item.shortcut && (
                          <kbd className="font-mono text-[10px] text-muted-foreground">
                            {item.shortcut}
                          </kbd>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
            <div className="mt-1 flex items-center justify-between border-t border-border px-2.5 pt-1.5 pb-1 text-[11px] text-muted-foreground">
              <button
                type="button"
                onClick={() => setSlashOpen(false)}
                className="font-medium text-foreground"
              >
                Fechar
              </button>
              <kbd className="hidden font-mono sm:inline">esc</kbd>
            </div>
          </div>

          {/* Live Preview Card (desktop only) */}
          {!isTouchMode && activeSlashItem && (
            <div className="surface-float hidden w-52 rounded-2xl border border-border p-3 md:block">
              <div className="mb-2 rounded-xl border border-border/60 bg-background/80 p-3">
                <p className="font-heading text-sm font-semibold text-foreground">
                  {activeSlashItem.previewTitle}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                  {activeSlashItem.previewText}
                </p>
              </div>
              <p className="text-[11px] font-medium text-foreground">
                {activeSlashItem.label}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {activeSlashItem.description}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Distraction-free Borderless Writing Canvas */}
      <div className={`tiptap-editor ${fontClass} py-2`}>
        <EditorContent editor={editor} />
      </div>

      {/* MOBILE INNOVATION: Thumb-Zone Touch Formatting & Block Dock */}
      {showMobileTouchDock && !slashOpen && (
        <div
          role="toolbar"
          aria-label="Barra tátil do editor"
          onTouchStart={() => {
            dockInteractingRef.current = true;
            setTimeout(() => {
              dockInteractingRef.current = false;
            }, 380);
          }}
          style={
            keyboardOpen
              ? { bottom: `${keyboardOffset + 6}px` }
              : undefined
          }
          className={`surface-float fixed inset-x-2 z-40 rounded-2xl border border-border px-1.5 py-1 md:hidden ${
            !keyboardOpen
              ? 'bottom-[calc(4.15rem+env(safe-area-inset-bottom))]'
              : ''
          }`}
        >
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setMobileSheet('blocks')}
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl bg-surface-elevated px-2.5 text-xs font-semibold text-foreground active:bg-surface-hover"
            >
              <Plus className="h-3.5 w-3.5 text-accent-teal" />
              <span>Bloco</span>
            </button>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setMobileBlockTarget(getActiveTopBlockInfo());
                setMobileTurnExpanded(false);
                setMobileSheet('block_actions');
              }}
              aria-label="Ações do bloco atual"
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-foreground active:bg-surface-hover"
            >
              <GripVertical className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{currentBlockLabel}</span>
            </button>

            <span className="h-5 w-px shrink-0 bg-border" aria-hidden="true" />

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().toggleBold().run()}
              aria-label="Negrito"
              aria-pressed={editor.isActive('bold')}
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                editor.isActive('bold')
                  ? 'bg-accent text-accent-foreground'
                  : 'text-foreground active:bg-surface-hover'
              }`}
            >
              <Bold className="h-4 w-4" />
            </button>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().toggleItalic().run()}
              aria-label="Itálico"
              aria-pressed={editor.isActive('italic')}
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                editor.isActive('italic')
                  ? 'bg-accent text-accent-foreground'
                  : 'text-foreground active:bg-surface-hover'
              }`}
            >
              <Italic className="h-4 w-4" />
            </button>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              aria-label="Sublinhado"
              aria-pressed={editor.isActive('underline')}
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                editor.isActive('underline')
                  ? 'bg-accent text-accent-foreground'
                  : 'text-foreground active:bg-surface-hover'
              }`}
            >
              <UnderlineIcon className="h-4 w-4" />
            </button>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().toggleTaskList().run()}
              aria-label="Lista de tarefas"
              aria-pressed={editor.isActive('taskList')}
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                editor.isActive('taskList')
                  ? 'bg-accent text-accent-foreground'
                  : 'text-foreground active:bg-surface-hover'
              }`}
            >
              <CheckSquare className="h-4 w-4" />
            </button>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setMobileSheet('color')}
              aria-label="Cor e realce"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-foreground active:bg-surface-hover"
            >
              <span className="underline decoration-accent-teal decoration-2 underline-offset-2">
                A
              </span>
            </button>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setLinkUrl(editor.getAttributes('link').href || 'https://');
                setMobileSheet('link');
              }}
              aria-label="Inserir ligação"
              aria-pressed={editor.isActive('link')}
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                editor.isActive('link')
                  ? 'bg-accent text-accent-foreground'
                  : 'text-foreground active:bg-surface-hover'
              }`}
            >
              <Link2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled={aiBusy}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setMobileSheet('ai')}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3 text-xs font-semibold text-accent-foreground whitespace-nowrap"
            >
              {aiBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>IA</span>
            </button>

            <button
              type="button"
              onClick={() => {
                editor.commands.blur();
                setEditorFocused(false);
              }}
              aria-label="Ocultar barra de edição"
              className="inline-flex h-10 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground active:bg-surface-hover"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Touch Block Picker Sheet (+ Bloco) */}
      <Sheet
        open={mobileSheet === 'blocks'}
        onOpenChange={(open) => !open && setMobileSheet(null)}
      >
        <SheetContent
          side="bottom"
          className="max-h-[72dvh] rounded-t-3xl p-0 pb-[env(safe-area-inset-bottom)]"
        >
          <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-border" />
          <div className="border-b border-border/70 px-5 py-3.5">
            <SheetTitle className="text-sm font-semibold">
              Inserir bloco
            </SheetTitle>
          </div>
          <div className="overflow-y-auto p-3 space-y-3">
            {slashGroups.map((group) => {
              const groupItems = slashItems.filter((i) => i.group === group);
              return (
                <div key={group} className="space-y-1">
                  <p className="px-2 text-[11px] font-medium text-muted-foreground">
                    {group}
                  </p>
                  <div className="grid grid-cols-1 gap-1">
                    {groupItems.map((item) => {
                      const Icon = item.Icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setMobileSheet(null);
                            item.run();
                          }}
                          className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-surface-hover active:bg-surface-hover"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-elevated">
                            <Icon className="h-4 w-4 text-accent-teal" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-foreground">
                              {item.label}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {item.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>

      {/* Mobile Touch Block Actions Sheet (⋮⋮ Bloco atual) */}
      <Sheet
        open={mobileSheet === 'block_actions'}
        onOpenChange={(open) => !open && setMobileSheet(null)}
      >
        <SheetContent
          side="bottom"
          className="max-h-[75dvh] rounded-t-3xl p-0 pb-[env(safe-area-inset-bottom)]"
        >
          <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-border" />
          <div className="border-b border-border/70 px-5 py-3.5">
            <SheetTitle className="text-sm font-semibold">
              Bloco: {mobileBlockTarget?.typeLabel || currentBlockLabel}
            </SheetTitle>
          </div>
          <div className="overflow-y-auto p-3 space-y-1 text-sm">
            <button
              type="button"
              onClick={() => setMobileTurnExpanded((v) => !v)}
              className="flex min-h-[46px] w-full items-center justify-between rounded-xl px-3.5 text-foreground hover:bg-surface-hover"
            >
              <span className="flex items-center gap-3">
                <Type className="h-4 w-4 text-muted-foreground" />
                <span>Transformar em</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform ${
                  mobileTurnExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            {mobileTurnExpanded && (
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-surface-elevated p-2">
                {turnOptions.map((opt) => {
                  const Icon = opt.Icon;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        if (mobileBlockTarget) selectBlockRange(mobileBlockTarget);
                        opt.run();
                        setMobileSheet(null);
                      }}
                      className="flex min-h-[42px] items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-foreground hover:bg-surface-hover"
                    >
                      <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileSheet('color')}
              className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 text-foreground hover:bg-surface-hover"
            >
              <Paintbrush className="h-4 w-4 text-muted-foreground" />
              <span>Cor e realce</span>
            </button>

            {mobileBlockTarget && (
              <>
                <button
                  type="button"
                  onClick={() => duplicateBlock(mobileBlockTarget)}
                  className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 text-foreground hover:bg-surface-hover"
                >
                  <Copy className="h-4 w-4 text-muted-foreground" />
                  <span>Duplicar bloco</span>
                </button>
                <button
                  type="button"
                  onClick={() => moveBlock(mobileBlockTarget, 'up')}
                  className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 text-foreground hover:bg-surface-hover"
                >
                  <ArrowUp className="h-4 w-4 text-muted-foreground" />
                  <span>Mover para cima</span>
                </button>
                <button
                  type="button"
                  onClick={() => moveBlock(mobileBlockTarget, 'down')}
                  className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 text-foreground hover:bg-surface-hover"
                >
                  <ArrowDown className="h-4 w-4 text-muted-foreground" />
                  <span>Mover para baixo</span>
                </button>
                {mobileBlockTarget.text && (
                  <button
                    type="button"
                    onClick={() => {
                      selectBlockRange(mobileBlockTarget);
                      void runAiAction('improve', mobileBlockTarget.text);
                    }}
                    className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 text-accent-teal hover:bg-surface-hover"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Pedir à IA sobre este bloco</span>
                  </button>
                )}
                <div className="my-1 h-px bg-border" />
                <button
                  type="button"
                  onClick={() => deleteBlock(mobileBlockTarget)}
                  className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 text-danger hover:bg-danger/10"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Excluir bloco</span>
                </button>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Mobile Touch Color Sheet */}
      <Sheet
        open={mobileSheet === 'color'}
        onOpenChange={(open) => !open && setMobileSheet(null)}
      >
        <SheetContent
          side="bottom"
          className="max-h-[65dvh] rounded-t-3xl p-0 pb-[env(safe-area-inset-bottom)]"
        >
          <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-border" />
          <div className="border-b border-border/70 px-5 py-3.5">
            <SheetTitle className="text-sm font-semibold">
              Cor do texto e realce
            </SheetTitle>
          </div>
          <div className="overflow-y-auto p-4 space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Cor do texto
              </p>
              <div className="grid grid-cols-5 gap-2">
                {EDITOR_TEXT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    onClick={() => {
                      editor.chain().focus().setTextColor(c.value).run();
                      setMobileSheet(null);
                    }}
                    className="flex h-11 items-center justify-center rounded-xl border border-border text-sm font-bold hover:bg-surface-hover"
                    style={{ color: c.swatch }}
                  >
                    A
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Realce (fundo)
              </p>
              <div className="grid grid-cols-5 gap-2">
                {EDITOR_HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    onClick={() => {
                      editor.chain().focus().setTextHighlight(c.value).run();
                      setMobileSheet(null);
                    }}
                    className="flex h-11 items-center justify-center rounded-xl border border-border"
                    style={{ backgroundColor: c.swatch }}
                  >
                    {c.value === null && (
                      <X className="h-4 w-4 text-muted-foreground" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Mobile Touch AI Skills Sheet */}
      <Sheet
        open={mobileSheet === 'ai'}
        onOpenChange={(open) => !open && setMobileSheet(null)}
      >
        <SheetContent
          side="bottom"
          className="max-h-[68dvh] rounded-t-3xl p-0 pb-[env(safe-area-inset-bottom)]"
        >
          <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-border" />
          <div className="flex items-center gap-2 border-b border-border/70 px-5 py-3.5">
            <Sparkles className="h-4 w-4 text-accent-teal" />
            <SheetTitle className="text-sm font-semibold">
              {selectedText ? 'Habilidades IA na seleção' : 'Habilidades IA no bloco atual'}
            </SheetTitle>
          </div>
          <div className="overflow-y-auto p-3 space-y-1">
            {AI_ACTIONS.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => void runAiAction(act.id)}
                className="flex min-h-[48px] w-full flex-col justify-center rounded-xl px-4 py-2 text-left hover:bg-surface-hover active:bg-surface-hover"
              >
                <span className="text-sm font-medium text-foreground">
                  {act.label}
                </span>
                <span className="text-xs text-muted-foreground">{act.hint}</span>
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      {/* Mobile Touch Link Sheet */}
      <Sheet
        open={mobileSheet === 'link'}
        onOpenChange={(open) => !open && setMobileSheet(null)}
      >
        <SheetContent
          side="bottom"
          className="rounded-t-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
        >
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border" />
          <SheetTitle className="mb-3 text-sm font-semibold">
            Inserir ou editar ligação
          </SheetTitle>
          <form onSubmit={applyLink} className="space-y-3">
            <input
              type="url"
              autoFocus
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://exemplo.com"
              aria-label="URL da ligação"
              className="h-11 w-full rounded-xl bg-surface-elevated px-3.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent-teal/40"
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1 h-11"
                onClick={() => {
                  editor.chain().focus().unsetLink().run();
                  setMobileSheet(null);
                }}
              >
                Remover
              </Button>
              <Button type="submit" className="flex-1 h-11">
                Aplicar
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}

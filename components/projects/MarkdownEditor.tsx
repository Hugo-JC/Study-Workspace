'use client';

import { forwardRef, useCallback, useImperativeHandle, useRef } from 'react';
import { Bold, Code, Heading1, Heading2, Heading3, Italic, Link2, List, ListChecks, ListOrdered, Minus, Quote, Strikethrough, Table } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface MarkdownEditorHandle { focus: () => void; scrollToLine: (line: number) => void }

type Action =
  | { kind: 'wrap'; before: string; after?: string; placeholder: string }
  | { kind: 'prefix'; prefix: string | ((index: number) => string) }
  | { kind: 'insert'; text: string };

const TOOLS: { id: string; label: string; shortcut?: string; icon: typeof Bold; action: Action; group: number }[] = [
  { id: 'h1', label: 'Título 1', icon: Heading1, action: { kind: 'prefix', prefix: '# ' }, group: 0 },
  { id: 'h2', label: 'Título 2', icon: Heading2, action: { kind: 'prefix', prefix: '## ' }, group: 0 },
  { id: 'h3', label: 'Título 3', icon: Heading3, action: { kind: 'prefix', prefix: '### ' }, group: 0 },
  { id: 'bold', label: 'Negrito', shortcut: '⌘B', icon: Bold, action: { kind: 'wrap', before: '**', placeholder: 'texto' }, group: 1 },
  { id: 'italic', label: 'Itálico', shortcut: '⌘I', icon: Italic, action: { kind: 'wrap', before: '_', placeholder: 'texto' }, group: 1 },
  { id: 'strike', label: 'Riscado', icon: Strikethrough, action: { kind: 'wrap', before: '~~', placeholder: 'texto' }, group: 1 },
  { id: 'code', label: 'Código', shortcut: '⌘E', icon: Code, action: { kind: 'wrap', before: '`', placeholder: 'código' }, group: 1 },
  { id: 'link', label: 'Link', shortcut: '⌘K', icon: Link2, action: { kind: 'wrap', before: '[', after: '](https://)', placeholder: 'texto' }, group: 1 },
  { id: 'ul', label: 'Lista', icon: List, action: { kind: 'prefix', prefix: '- ' }, group: 2 },
  { id: 'ol', label: 'Lista numerada', icon: ListOrdered, action: { kind: 'prefix', prefix: (i) => `${i + 1}. ` }, group: 2 },
  { id: 'task', label: 'Tarefa', icon: ListChecks, action: { kind: 'prefix', prefix: '- [ ] ' }, group: 2 },
  { id: 'quote', label: 'Citação', icon: Quote, action: { kind: 'prefix', prefix: '> ' }, group: 2 },
  { id: 'table', label: 'Tabela', icon: Table, action: { kind: 'insert', text: '\n| Coluna | Coluna |\n| --- | --- |\n| | |\n' }, group: 3 },
  { id: 'hr', label: 'Divisor', icon: Minus, action: { kind: 'insert', text: '\n---\n' }, group: 3 },
];

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSave?: () => void;
  onSelectionChange?: (text: string) => void;
  readOnly?: boolean;
  className?: string;
  placeholder?: string;
}

export const MarkdownEditor = forwardRef<MarkdownEditorHandle, Props>(function MarkdownEditor({ value, onChange, onSave, onSelectionChange, readOnly, className, placeholder }, ref) {
  const area = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({
    focus: () => area.current?.focus(),
    scrollToLine: (line: number) => {
      const el = area.current;
      if (!el) return;
      const offset = value.split('\n').slice(0, line).join('\n').length + (line > 0 ? 1 : 0);
      el.focus();
      el.setSelectionRange(offset, offset);
      const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 24;
      el.scrollTop = Math.max(0, line * lineHeight - 80);
    },
  }), [value]);

  const apply = useCallback((action: Action) => {
    const el = area.current;
    if (!el || readOnly) return;
    const { selectionStart: start, selectionEnd: end } = el;
    const selected = value.slice(start, end);
    let next = value;
    let selStart = start;
    let selEnd = end;
    if (action.kind === 'wrap') {
      const after = action.after ?? action.before;
      const text = selected || action.placeholder;
      next = value.slice(0, start) + action.before + text + after + value.slice(end);
      selStart = start + action.before.length;
      selEnd = selStart + text.length;
    } else if (action.kind === 'insert') {
      next = value.slice(0, start) + action.text + value.slice(end);
      selStart = selEnd = start + action.text.length;
    } else {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const lineEnd = value.indexOf('\n', end) === -1 ? value.length : value.indexOf('\n', end);
      const block = value.slice(lineStart, lineEnd).split('\n');
      const sample = typeof action.prefix === 'string' ? action.prefix : action.prefix(0);
      const allPrefixed = block.every((l) => l.startsWith(sample.replace(/\d+/, '')) || (typeof action.prefix !== 'string' && /^\d+\.\s/.test(l)));
      const strip = (l: string) => l.replace(/^(#{1,6}\s|>\s|-\s\[[ xX]\]\s|[-*+]\s|\d+\.\s)/, '');
      const replaced = block.map((l, i) => allPrefixed ? strip(l) : (typeof action.prefix === 'string' ? action.prefix : action.prefix(i)) + strip(l)).join('\n');
      next = value.slice(0, lineStart) + replaced + value.slice(lineEnd);
      selStart = lineStart;
      selEnd = lineStart + replaced.length;
    }
    onChange(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(selStart, selEnd); });
  }, [value, onChange, readOnly]);

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    const mod = event.metaKey || event.ctrlKey;
    if (mod && event.key.toLowerCase() === 's') { event.preventDefault(); onSave?.(); return; }
    if (readOnly) return;
    if (mod) {
      const map: Record<string, string> = { b: 'bold', i: 'italic', e: 'code', k: 'link' };
      const tool = TOOLS.find((t) => t.id === map[event.key.toLowerCase()]);
      if (tool) { event.preventDefault(); apply(tool.action); return; }
    }
    const el = event.currentTarget;
    if (event.key === 'Tab') {
      event.preventDefault();
      const { selectionStart: s, selectionEnd: e } = el;
      onChange(value.slice(0, s) + '  ' + value.slice(e));
      requestAnimationFrame(() => el.setSelectionRange(s + 2, s + 2));
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      const { selectionStart: s, selectionEnd: e } = el;
      if (s !== e) return;
      const lineStart = value.lastIndexOf('\n', s - 1) + 1;
      const line = value.slice(lineStart, s);
      const match = line.match(/^(\s*)(- \[[ xX]\] |[-*+] |(\d+)\. |> )/);
      if (!match) return;
      event.preventDefault();
      if (line.trim() === match[2].trim()) {
        // Empty list item: end the list.
        onChange(value.slice(0, lineStart) + value.slice(s));
        requestAnimationFrame(() => el.setSelectionRange(lineStart, lineStart));
        return;
      }
      let marker = match[2];
      if (match[3]) marker = `${Number(match[3]) + 1}. `;
      if (marker.startsWith('- [')) marker = '- [ ] ';
      const insert = `\n${match[1]}${marker}`;
      onChange(value.slice(0, s) + insert + value.slice(s));
      requestAnimationFrame(() => el.setSelectionRange(s + insert.length, s + insert.length));
    }
  }

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      {!readOnly && (
        <div role="toolbar" aria-label="Formatação" className="sticky top-0 z-10 flex items-center gap-0.5 overflow-x-auto border-b border-border bg-surface/95 px-2 py-1.5 backdrop-blur [scrollbar-width:none]">
          {TOOLS.map((tool, index) => (
            <span key={tool.id} className="flex items-center">
              {index > 0 && TOOLS[index - 1].group !== tool.group && <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />}
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => apply(tool.action)}
                      aria-label={tool.label}
                      className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground active:scale-95"
                    />
                  }
                >
                  <tool.icon className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent>{tool.label}{tool.shortcut && <span className="ml-1.5 opacity-60">{tool.shortcut}</span>}</TooltipContent>
              </Tooltip>
            </span>
          ))}
        </div>
      )}
      <textarea
        ref={area}
        value={value}
        readOnly={readOnly}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        onSelect={(event) => {
          const el = event.currentTarget;
          onSelectionChange?.(value.slice(el.selectionStart, el.selectionEnd).trim().slice(0, 300));
        }}
        spellCheck
        placeholder={placeholder ?? 'Escreve em Markdown... Usa # para títulos, - [ ] para tarefas.'}
        aria-label="Conteúdo do documento"
        className="min-h-[420px] w-full flex-1 resize-none bg-transparent px-5 py-4 font-mono text-[13.5px] leading-6 text-foreground outline-none placeholder:text-muted-foreground/60 sm:px-6"
      />
    </div>
  );
});

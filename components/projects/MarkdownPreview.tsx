'use client';

import { createContext, memo, useContext } from 'react';

const LineContext = createContext<number | null>(null);
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';
import { sanitizeHref } from '@/lib/security/request';

export const MarkdownPreview = memo(function MarkdownPreview({ content, className, onToggleTask }: { content: string; className?: string; onToggleTask?: (line: number) => void }) {
  if (!content.trim()) return <p className={cn('md-prose text-muted-foreground/70', className)}>Ainda sem conteúdo.</p>;
  return (
    <div className={cn('md-prose', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ node: _node, href, ...props }) => {
            const safeHref = sanitizeHref(href);
            if (!safeHref) {
              return <span className="underline decoration-dotted">{props.children}</span>;
            }
            return <a {...props} href={safeHref} target="_blank" rel="noopener noreferrer" />;
          },
          li: ({ node, ...props }) => (
            <LineContext.Provider value={node?.position?.start.line ?? null}>
              <li {...props} />
            </LineContext.Provider>
          ),
          input: ({ node: _node, ...props }) => {
            if (props.type !== 'checkbox') return <input {...props} />;
            return <TaskCheckbox checked={Boolean(props.checked)} onToggleTask={onToggleTask} />;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});

function TaskCheckbox({ checked, onToggleTask }: { checked: boolean; onToggleTask?: (line: number) => void }) {
  const line = useContext(LineContext);
  return (
    <input
      type="checkbox"
      checked={checked}
      disabled={!onToggleTask || line === null}
      onChange={() => line !== null && onToggleTask?.(line - 1)}
      className="md-check"
      aria-label="Marcar tarefa"
    />
  );
}

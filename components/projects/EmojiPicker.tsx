'use client';

import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export const PROJECT_EMOJIS = ['📁', '📘', '📄', '🗂️', '🧠', '🎯', '🚀', '💡', '📝', '📚', '🧪', '🧮', '🌍', '🎨', '🎵', '⚙️', '🧩', '📊', '🗓️', '✅', '🔬', '🏛️', '💬', '⭐'];

export function EmojiPicker({ value, onChange, disabled, className, size = 'md' }: { value: string; onChange: (emoji: string) => void; disabled?: boolean; className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        aria-label="Escolher ícone"
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-xl leading-none transition-all duration-150 hover:bg-surface-hover active:scale-95 disabled:pointer-events-none focus-visible:ring-3 focus-visible:ring-ring outline-none',
          size === 'lg' ? 'size-16 text-5xl' : size === 'sm' ? 'size-6 text-sm' : 'size-10 text-2xl',
          className,
        )}
      >
        {value || '📁'}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <p className="px-1 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Ícone</p>
        <div className="grid grid-cols-8 gap-0.5">
          {PROJECT_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => { onChange(emoji); setOpen(false); }}
              className={cn('flex size-8 items-center justify-center rounded-lg text-lg transition-all hover:scale-110 hover:bg-surface-hover', value === emoji && 'bg-accent ring-1 ring-accent-teal/40')}
              aria-label={`Ícone ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

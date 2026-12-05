'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ShareDialog, type ShareDialogProps } from '@/components/projects/ShareDialog';

/** "Partilhar" button + share flow for notebooks, pages and decks. */
export function ShareItemButton({ variant = 'outline', label = 'Partilhar', className, ...dialog }: Omit<ShareDialogProps, 'open' | 'onOpenChange'> & { variant?: 'outline' | 'ghost'; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant={variant} size="sm" onClick={() => setOpen(true)} className={className}>
        <Share2 aria-hidden="true" />
        <span className="hidden sm:inline">{label}</span>
      </Button>
      <ShareDialog open={open} onOpenChange={setOpen} {...dialog} />
    </>
  );
}

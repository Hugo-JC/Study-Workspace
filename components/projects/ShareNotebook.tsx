'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ShareDialog } from '@/components/projects/ShareDialog';
import { notebookToMarkdown } from '@/lib/projects/markdown';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { Notebook } from '@/types/workspace';

/** Icon button that opens the share flow for a notebook. */
export function ShareNotebook({ notebook }: { notebook: Notebook }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tooltip>
        <TooltipTrigger render={<Button type="button" variant="ghost" size="icon-sm" aria-label={`Partilhar ${notebook.title}`} onClick={() => setOpen(true)} />}>
          <Share2 aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>Partilhar</TooltipContent>
      </Tooltip>
      <ShareNotebookDialog notebook={notebook} open={open} onOpenChange={setOpen} />
    </>
  );
}

export function ShareNotebookDialog({ notebook, open, onOpenChange }: { notebook: Notebook; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <ShareDialog
      open={open}
      onOpenChange={onOpenChange}
      kind="notebook"
      title={notebook.title}
      icon={notebook.icon && notebook.icon.length <= 4 ? notebook.icon : '📘'}
      description={notebook.description}
      getContent={() => notebookToMarkdown(notebook, useWorkspaceStore.getState().data.pages)}
    />
  );
}

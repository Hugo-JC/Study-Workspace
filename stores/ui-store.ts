'use client';

import { create } from 'zustand';
import type { ContextMode } from '@/types/workspace';

interface UIState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  aiDrawerOpen: boolean;
  commandPaletteOpen: boolean;
  quickCreateOpen: boolean;
  activeContextMode: ContextMode;
  activeNotebookId: string | null;
  activePageId: string | null;
  selectedSourceIds: string[];
  selectedPageIds: string[];
  toggleSidebar: () => void;
  setMobileNavOpen: (open: boolean) => void;
  setAiDrawerOpen: (open: boolean) => void;
  toggleAiDrawer: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setQuickCreateOpen: (open: boolean) => void;
  setActiveContext: (payload: {
    mode?: ContextMode;
    notebookId?: string | null;
    pageId?: string | null;
    sourceIds?: string[];
    pageIds?: string[];
  }) => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarCollapsed: false,
  mobileNavOpen: false,
  aiDrawerOpen: false,
  commandPaletteOpen: false,
  quickCreateOpen: false,
  activeContextMode: 'general',
  activeNotebookId: null,
  activePageId: null,
  selectedSourceIds: [],
  selectedPageIds: [],
  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  setAiDrawerOpen: (open) => set({ aiDrawerOpen: open }),
  toggleAiDrawer: () =>
    set((state) => ({ aiDrawerOpen: !state.aiDrawerOpen })),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setQuickCreateOpen: (open) => set({ quickCreateOpen: open }),
  setActiveContext: (payload) =>
    set((state) => ({
      activeContextMode: payload.mode ?? state.activeContextMode,
      activeNotebookId:
        payload.notebookId !== undefined
          ? payload.notebookId
          : state.activeNotebookId,
      activePageId:
        payload.pageId !== undefined ? payload.pageId : state.activePageId,
      selectedSourceIds: payload.sourceIds ?? state.selectedSourceIds,
      selectedPageIds: payload.pageIds ?? state.selectedPageIds,
    })),
}));

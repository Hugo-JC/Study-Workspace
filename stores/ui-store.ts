'use client';

import { create } from 'zustand';
import type { ContextMode } from '@/types/workspace';

const GUEST_MODE_KEY = 'study-workspace:guest-mode';

export type QuickCreateTab = 'notebook' | 'note' | 'page' | 'deck';

interface UIState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  aiDrawerOpen: boolean;
  commandPaletteOpen: boolean;
  quickCreateOpen: boolean;
  quickCreateTab: QuickCreateTab;
  guestMode: boolean;
  guestHydrated: boolean;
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
  setQuickCreateOpen: (open: boolean, tab?: QuickCreateTab) => void;
  hydrateGuestMode: () => void;
  enterGuestMode: () => void;
  exitGuestMode: () => void;
  setActiveContext: (payload: {
    mode?: ContextMode;
    notebookId?: string | null;
    pageId?: string | null;
    sourceIds?: string[];
    pageIds?: string[];
  }) => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  sidebarCollapsed: false,
  mobileNavOpen: false,
  aiDrawerOpen: false,
  commandPaletteOpen: false,
  quickCreateOpen: false,
  quickCreateTab: 'notebook',
  guestMode: false,
  guestHydrated: false,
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
  setQuickCreateOpen: (open, tab) =>
    set((state) => ({
      quickCreateOpen: open,
      quickCreateTab: tab ?? (open ? state.quickCreateTab : 'notebook'),
    })),
  hydrateGuestMode: () => {
    if (typeof window === 'undefined' || get().guestHydrated) return;
    let enabled = false;
    try {
      enabled = window.localStorage.getItem(GUEST_MODE_KEY) === '1';
    } catch {
      enabled = false;
    }
    set({ guestMode: enabled, guestHydrated: true });
  },
  enterGuestMode: () => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(GUEST_MODE_KEY, '1');
      } catch {
        // Ignore storage error
      }
    }
    set({ guestMode: true, guestHydrated: true });
  },
  exitGuestMode: () => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(GUEST_MODE_KEY);
      } catch {
        // Ignore storage error
      }
    }
    set({ guestMode: false, guestHydrated: true });
  },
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

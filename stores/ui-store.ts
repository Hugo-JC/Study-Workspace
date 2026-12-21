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
  /** Session-only unlocked notebook IDs (relocked automatically on refresh or manual lock) */
  unlockedNotebookIds: string[];
  /** Speech-to-text dictation HUD state (Ctrl+U / Cmd+U) */
  voiceDictationOpen: boolean;
  voiceDictationAutoStart: boolean;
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
  unlockNotebook: (notebookId: string) => void;
  lockNotebook: (notebookId: string) => void;
  lockAllNotebooks: () => void;
  setVoiceDictationOpen: (open: boolean, autoStart?: boolean) => void;
  toggleVoiceDictation: () => void;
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
  unlockedNotebookIds: [],
  voiceDictationOpen: false,
  voiceDictationAutoStart: false,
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
    set({ guestMode: false, guestHydrated: true, unlockedNotebookIds: [] });
  },
  unlockNotebook: (notebookId) =>
    set((state) =>
      state.unlockedNotebookIds.includes(notebookId)
        ? state
        : { unlockedNotebookIds: [...state.unlockedNotebookIds, notebookId] }
    ),
  lockNotebook: (notebookId) =>
    set((state) => ({
      unlockedNotebookIds: state.unlockedNotebookIds.filter((id) => id !== notebookId),
    })),
  lockAllNotebooks: () => set({ unlockedNotebookIds: [] }),
  setVoiceDictationOpen: (open, autoStart = false) =>
    set({ voiceDictationOpen: open, voiceDictationAutoStart: open ? autoStart : false }),
  toggleVoiceDictation: () =>
    set((state) => {
      const nextOpen = !state.voiceDictationOpen;
      return {
        voiceDictationOpen: nextOpen,
        voiceDictationAutoStart: nextOpen,
      };
    }),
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

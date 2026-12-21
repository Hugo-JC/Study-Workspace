'use client';

import { useEffect, useRef } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { WorkspaceSnapshot } from '@/types/workspace';

export interface VaultUser {
  id: string;
  name: string;
  username: string;
  createdAt: string;
  updatedAt: string;
}

export interface VaultSessionResponse {
  user: VaultUser | null;
  workspace: WorkspaceSnapshot | null;
}

export const accountKey = '/api/vault';

async function loadVaultSession(): Promise<VaultSessionResponse> {
  try {
    const res = await fetch(accountKey, { cache: 'no-store' });
    if (!res.ok) return { user: null, workspace: null };
    const json = (await res.json()) as Partial<VaultSessionResponse>;
    return {
      user: json.user ?? null,
      workspace: json.workspace ?? null,
    };
  } catch {
    return { user: null, workspace: null };
  }
}

export function accountDisplayName(user: VaultUser | null | undefined, fallback = 'Estudante') {
  if (!user) return fallback;
  return user.name?.trim() || user.username || fallback;
}

/** Current local Vault profile (null when signed out / guest mode). */
export function useAccount() {
  const swr = useSWR<VaultSessionResponse>(accountKey, loadVaultSession, {
    revalidateOnFocus: false,
    dedupingInterval: 5000,
  });
  return {
    ...swr,
    data: swr.data?.user ?? null,
    workspace: swr.data?.workspace ?? null,
  };
}

/** Resolved name + username handle for the UI. */
export function useIdentity() {
  const { data: account, isLoading } = useAccount();
  const profile = useWorkspaceStore((s) => s.data.profile);
  return {
    account: account ?? null,
    isLoading,
    name: account ? accountDisplayName(account, profile.display_name) : profile.display_name,
    username: account ? account.username : '',
    email: account ? `@${account.username}` : '',
  };
}

export async function vaultAuthRequest(
  payload:
    | { action: 'register'; name: string; password: string; workspace?: WorkspaceSnapshot | null }
    | { action: 'login'; name: string; password: string }
    | { action: 'logout' }
    | { action: 'rename'; name: string }
    | { action: 'change-password'; currentPassword: string; newPassword: string }
): Promise<{ ok: true; data: VaultSessionResponse } | { ok: false; error: string }> {
  try {
    const res = await fetch(accountKey, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = (await res.json().catch(() => ({}))) as VaultSessionResponse & { error?: string };
    if (!res.ok) {
      return { ok: false, error: json.error || 'Não foi possível concluir a operação.' };
    }
    return {
      ok: true,
      data: {
        user: json.user ?? null,
        workspace: json.workspace ?? null,
      },
    };
  } catch {
    return { ok: false, error: 'Erro de ligação ao cofre local.' };
  }
}

function workspaceHasContent(ws: WorkspaceSnapshot): boolean {
  return (
    ws.notebooks.length > 0 ||
    ws.pages.length > 0 ||
    ws.quickNotes.length > 0 ||
    ws.sources.length > 0 ||
    ws.decks.length > 0 ||
    ws.quizzes.length > 0
  );
}

/**
 * Mounted once at the root: hydrates workspace from local vault when entering
 * via Name + Password (even in incognito/other profiles) and debounces saves back
 * to the local vault while keeping localStorage instant and offline-first.
 */
export function AccountSync() {
  const { data: account, workspace: serverWorkspace } = useAccount();
  const { mutate } = useSWRConfig();
  const hydrated = useWorkspaceStore((s) => s.hydrated);
  const workspaceData = useWorkspaceStore((s) => s.data);
  const replaceSnapshot = useWorkspaceStore((s) => s.replaceSnapshot);
  const syncProfile = useWorkspaceStore((s) => s.syncProfile);

  const syncedUserIdRef = useRef<string | null>(null);
  const lastSavedJsonRef = useRef<string>('');
  const readyToAutoSaveRef = useRef<boolean>(false);

  // One-shot pull when user authenticates
  useEffect(() => {
    if (!hydrated) return;
    if (!account) {
      syncedUserIdRef.current = null;
      readyToAutoSaveRef.current = false;
      return;
    }
    if (syncedUserIdRef.current === account.id) return;

    syncedUserIdRef.current = account.id;
    syncProfile({ display_name: account.name, email: `@${account.username}` });

    if (serverWorkspace && typeof serverWorkspace === 'object' && Array.isArray(serverWorkspace.notebooks)) {
      replaceSnapshot({
        ...serverWorkspace,
        profile: {
          ...serverWorkspace.profile,
          display_name: account.name,
          email: `@${account.username}`,
        },
      });
      try {
        lastSavedJsonRef.current = JSON.stringify(serverWorkspace);
      } catch {
        lastSavedJsonRef.current = '';
      }
      readyToAutoSaveRef.current = true;
    } else if (workspaceHasContent(useWorkspaceStore.getState().data)) {
      // Newly created profile: seed server vault with current local workspace
      const snapshot = useWorkspaceStore.getState().data;
      const serialized = JSON.stringify(snapshot);
      lastSavedJsonRef.current = serialized;
      readyToAutoSaveRef.current = true;
      void fetch(accountKey, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', workspace: snapshot }),
      });
    } else {
      lastSavedJsonRef.current = '';
      readyToAutoSaveRef.current = true;
    }
  }, [account, hydrated, replaceSnapshot, serverWorkspace, syncProfile, mutate]);

  // Debounced auto-save to server vault so incognito/other profiles always see latest changes
  useEffect(() => {
    if (!hydrated || !account || !readyToAutoSaveRef.current) return;
    if (syncedUserIdRef.current !== account.id) return;

    let serialized = '';
    try {
      serialized = JSON.stringify(workspaceData);
    } catch {
      return;
    }
    if (!serialized || serialized === lastSavedJsonRef.current) return;

    const timer = window.setTimeout(() => {
      void fetch(accountKey, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', workspace: workspaceData }),
      })
        .then((res) => {
          if (res.ok) lastSavedJsonRef.current = serialized;
        })
        .catch(() => {
          // Keeps working seamlessly in localStorage
        });
    }, 900);

    return () => window.clearTimeout(timer);
  }, [account, hydrated, workspaceData]);

  return null;
}

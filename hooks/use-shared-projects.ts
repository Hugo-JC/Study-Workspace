'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { toast } from 'sonner';
import { fetchSharedProjects, sharedProjectsKey, type SharedData, type SharedProject } from '@/lib/projects/client';
import { useAccount } from '@/hooks/use-account';

/** Shared projects + invitations backed by the local Vault (no Supabase needed). */
export function useSharedProjects() {
  const { data: account } = useAccount();
  return useSWR<SharedData>(account ? sharedProjectsKey : null, fetchSharedProjects, {
    refreshInterval: 15000,
    revalidateOnFocus: true,
    keepPreviousData: true,
    dedupingInterval: 2000,
    shouldRetryOnError: false,
    onSuccess: () => { lastSynced = Date.now(); syncListeners.forEach((l) => l()); },
  });
}

let lastSynced: number | null = null;
const syncListeners = new Set<() => void>();
/** When shared data was last fetched successfully (for "Sincronizado há…" hints). */
export function useLastSynced() {
  return useSyncExternalStore(
    (listener) => { syncListeners.add(listener); return () => syncListeners.delete(listener); },
    () => lastSynced,
    () => null,
  );
}

// "Seen" versions are stored locally so cards can flag updates made by other people.
const SEEN_KEY = 'study-workspace:shared-seen';
const listeners = new Set<() => void>();
let seenCache: Record<string, number> | null = null;

function readSeen(): Record<string, number> {
  if (seenCache) return seenCache;
  try { seenCache = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}'); } catch { seenCache = {}; }
  return seenCache!;
}

export function markSeen(projectId: string, version: number) {
  const current = readSeen();
  if ((current[projectId] ?? 0) >= version) return;
  seenCache = { ...current, [projectId]: version };
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(seenCache)); } catch { /* storage full */ }
  listeners.forEach((listener) => listener());
}

const EMPTY: Record<string, number> = {};
export function useSeenVersions() {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    readSeen,
    () => EMPTY,
  );
}

export function hasUnseenChanges(project: SharedProject, seen: Record<string, number>, userId?: string) {
  const seenVersion = seen[project.id];
  if (seenVersion === undefined) return project.last_editor_id !== null && project.last_editor_id !== userId && project.version > 1;
  return project.version > seenVersion && project.last_editor_id !== userId;
}

/**
 * Mounted once in the app shell: polls local Vault shared items and notifies
 * when another local profile updates a shared project or sends an invitation.
 */
export function SharedRealtime() {
  const router = useRouter();
  const { data } = useSharedProjects();
  const previous = useRef<Map<string, number> | null>(null);
  const previousInvites = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!data) return;
    const versions = new Map(data.projects.map((p) => [p.id, p.version]));
    const invites = new Set(data.invitations.map((i) => i.id));
    if (previous.current) {
      for (const project of data.projects) {
        const before = previous.current.get(project.id);
        if (before !== undefined && project.version > before && project.last_editor_id && project.last_editor_id !== data.userId) {
          toast.info(`${project.last_editor_name || 'Alguém'} atualizou “${project.title}”`, {
            id: `shared-update-${project.id}`,
            description: `Nova versão ${project.version} disponível.`,
            action: { label: 'Abrir', onClick: () => router.push(`/projects/${project.id}`) },
          });
        }
      }
    }
    if (previousInvites.current) {
      for (const invitation of data.invitations) {
        if (!previousInvites.current.has(invitation.id)) {
          toast(`${invitation.inviter_name || invitation.inviter_email} convidou-te`, {
            id: `shared-invite-${invitation.id}`,
            description: `Para colaborar em “${invitation.project_title}”. Abre as notificações para responder.`,
          });
        }
      }
    }
    previous.current = versions;
    previousInvites.current = invites;
  }, [data, router]);

  return null;
}

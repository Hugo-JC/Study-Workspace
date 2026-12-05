export type SharedKind = 'project' | 'notebook' | 'page' | 'deck';
export type SharedRole = 'owner' | 'editor' | 'viewer';

export interface SharedProject {
  id: string;
  title: string;
  description: string;
  icon: string;
  content: string;
  version: number;
  owner_id: string;
  owner_name: string;
  updated_at: string;
  created_at: string;
  kind: SharedKind;
  role: SharedRole;
  last_editor_id: string | null;
  last_editor_name: string | null;
  member_count: number;
  open_comments: number;
}

export interface SharedVersion {
  version: number;
  content: string;
  author_name: string;
  author_id: string | null;
  message: string;
  created_at: string;
}

export interface SharedInvitation {
  id: string;
  project_title: string;
  project_icon: string;
  inviter_email: string;
  inviter_name: string;
  role: 'editor' | 'viewer';
  kind: SharedKind;
  created_at: string;
}

export interface SharedMember {
  user_id: string;
  name: string;
  email: string;
  role: SharedRole;
  is_owner: boolean;
  joined_at: string;
}

export interface SharedPendingInvite {
  id: string;
  email: string;
  role: 'editor' | 'viewer';
  created_at: string;
}

export interface SharedComment {
  id: string;
  author_id: string | null;
  author_name: string;
  body: string;
  quote: string;
  resolved: boolean;
  created_at: string;
}

export interface SharedData {
  projects: SharedProject[];
  invitations: SharedInvitation[];
  userId: string;
}

export const sharedProjectsKey = '/api/shared-projects';
export const sharedDetailKey = (id: string, part: 'history' | 'members' | 'comments') => `${sharedProjectsKey}?${part}=${id}`;

export const KIND_LABEL: Record<SharedKind, string> = {
  project: 'Projeto',
  notebook: 'Caderno',
  page: 'Página',
  deck: 'Deck de flashcards',
};

export const ROLE_LABEL: Record<SharedRole, string> = {
  owner: 'Proprietário',
  editor: 'Pode editar',
  viewer: 'Pode ver',
};

export async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: 'no-store' });
  let data: unknown = null;
  try { data = await response.json(); } catch { /* empty body */ }
  if (!response.ok) {
    const message = (data as { error?: string } | null)?.error || 'Não foi possível carregar os dados.';
    const error = new Error(message) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return data as T;
}

export const fetchSharedProjects = (url: string) => fetchJson<SharedData>(url);

export async function sharedAction<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch(sharedProjectsKey, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let data: Record<string, unknown> = {};
  try { data = await response.json(); } catch { /* empty body */ }
  if (!response.ok) {
    const error = new Error((data.error as string) || 'Não foi possível concluir a operação.') as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return data as T;
}

export function initials(name: string | null | undefined) {
  const parts = (name || '?').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

const AVATAR_TONES = ['#0F766E', '#2383E2', '#9333EA', '#C2410C', '#BE185D', '#4D7C0F', '#0369A1', '#A16207'];
export function avatarTone(seed: string | null | undefined) {
  let hash = 0;
  for (const ch of seed || '') hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export interface SharedProject {
  id: string;
  title: string;
  content: string;
  version: number;
  owner_id: string;
  updated_at: string;
  kind: 'project' | 'notebook';
}
export interface SharedVersion {
  version: number;
  content: string;
  author_name: string;
  created_at: string;
}
export interface SharedInvitation {
  id: string;
  project_title: string;
  inviter_email: string;
  created_at: string;
}
export interface SharedData {
  projects: SharedProject[];
  invitations: SharedInvitation[];
  userId: string;
}
export const sharedProjectsKey = '/api/shared-projects';
export async function fetchSharedProjects(url: string): Promise<SharedData> {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Não foi possível carregar os projetos.');
  return data;
}
export async function sharedAction(body: Record<string, unknown>) {
  const response = await fetch(sharedProjectsKey, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a operação.');
  return data;
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { sendInvitationEmail } from '@/lib/projects/email';

export const dynamic = 'force-dynamic';

const uuid = z.string().uuid();
const role = z.enum(['editor', 'viewer']);
const kind = z.enum(['project', 'notebook', 'page', 'deck']);
const icon = z.string().trim().min(1).max(40).optional();
const title = z.string().trim().min(1).max(120);

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), title, content: z.string().max(100000).optional(), description: z.string().max(500).optional(), icon }),
  z.object({ action: z.literal('share-item'), kind, title, content: z.string().max(100000), description: z.string().max(500).optional(), icon }),
  // Backwards compatible with the first version of notebook sharing.
  z.object({ action: z.literal('share-notebook'), title, content: z.string().max(100000) }),
  z.object({ action: z.literal('invite'), projectId: uuid, email: z.string().trim().email().max(254), role: role.optional() }),
  z.object({ action: z.literal('respond'), invitationId: uuid, accept: z.boolean() }),
  z.object({ action: z.literal('save'), projectId: uuid, content: z.string().max(100000), version: z.number().int().positive(), message: z.string().trim().max(200).optional() }),
  z.object({ action: z.literal('update-meta'), projectId: uuid, title, description: z.string().max(500), icon: z.string().trim().min(1).max(40) }),
  z.object({ action: z.literal('delete'), projectId: uuid }),
  z.object({ action: z.literal('leave'), projectId: uuid }),
  z.object({ action: z.literal('set-role'), projectId: uuid, userId: uuid, role }),
  z.object({ action: z.literal('remove-member'), projectId: uuid, userId: uuid }),
  z.object({ action: z.literal('cancel-invite'), invitationId: uuid }),
  z.object({ action: z.literal('comment'), projectId: uuid, body: z.string().trim().min(1).max(2000), quote: z.string().max(300).optional() }),
  z.object({ action: z.literal('resolve-comment'), commentId: uuid, resolved: z.boolean() }),
  z.object({ action: z.literal('delete-comment'), commentId: uuid }),
]);

function errorMessage(message: string) {
  if (message.includes('already_invited')) return 'Já existe um convite pendente para esta pessoa.';
  if (message.includes('already_member')) return 'Esta pessoa já faz parte do projeto.';
  if (message.includes('user_unavailable')) return 'Não foi encontrada uma conta confirmada com este email.';
  if (message.includes('invalid_recipient')) return 'Não podes convidar a tua própria conta.';
  if (message.includes('rate_limited')) return 'Atingiste o limite. Tenta novamente daqui a pouco.';
  if (message.includes('version_conflict')) return 'Outra pessoa guardou uma versão mais recente. Atualiza para ver as alterações antes de guardar.';
  if (message.includes('invitation_unavailable')) return 'Este convite já não está disponível.';
  if (message.includes('not_authorized')) return 'Não tens permissão para esta ação.';
  if (message.includes('invalid_title')) return 'Dá um nome válido (até 120 caracteres).';
  if (message.includes('invalid_content')) return 'O conteúdo é demasiado grande ou inválido.';
  return 'Não foi possível concluir a operação. Tenta novamente.';
}

async function authenticatedClient() {
  const client = await createClient();
  if (!client) return null;
  const { data: { user }, error } = await client.auth.getUser();
  return error || !user ? null : { client, user };
}

const noStore = { headers: { 'Cache-Control': 'private, no-store' } };

export async function GET(request: Request) {
  const auth = await authenticatedClient();
  if (!auth) return NextResponse.json({ error: 'Inicia sessão para usar projetos partilhados.' }, { status: 401 });
  const params = new URL(request.url).searchParams;

  const detail = (['history', 'members', 'comments'] as const).find((part) => params.has(part));
  if (detail) {
    const projectId = params.get(detail) || '';
    if (!uuid.safeParse(projectId).success) return NextResponse.json({ error: 'Projeto inválido.' }, { status: 400 });
    if (detail === 'history') {
      const { data, error } = await auth.client.rpc('list_shared_project_versions', { p_project_id: projectId });
      if (error) return NextResponse.json({ error: 'Não foi possível carregar o histórico.' }, { status: 403 });
      return NextResponse.json({ versions: data }, noStore);
    }
    if (detail === 'members') {
      const [members, pending] = await Promise.all([
        auth.client.rpc('list_shared_project_members', { p_project_id: projectId }),
        auth.client.rpc('list_shared_project_pending', { p_project_id: projectId }),
      ]);
      if (members.error) return NextResponse.json({ error: 'Não foi possível carregar os membros.' }, { status: 403 });
      return NextResponse.json({ members: members.data, pending: pending.error ? [] : pending.data }, noStore);
    }
    const { data, error } = await auth.client.rpc('list_shared_comments', { p_project_id: projectId });
    if (error) return NextResponse.json({ error: 'Não foi possível carregar os comentários.' }, { status: 403 });
    return NextResponse.json({ comments: data }, noStore);
  }

  const [projects, invitations] = await Promise.all([
    auth.client.rpc('list_shared_projects'),
    auth.client.rpc('list_shared_invitations'),
  ]);
  if (projects.error || invitations.error) {
    const missing = [projects.error?.message, invitations.error?.message].some((m) => m && /function|does not exist|schema cache/i.test(m));
    return NextResponse.json({ error: missing ? 'A base de dados precisa da migração mais recente dos projetos partilhados (20261205180000_shared_workspace_v2.sql).' : 'Não foi possível carregar os projetos e convites.' }, { status: 500 });
  }
  return NextResponse.json({ projects: projects.data, invitations: invitations.data, userId: auth.user.id }, noStore);
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return NextResponse.json({ error: 'Pedido inválido.' }, { status: 403 });
  const auth = await authenticatedClient();
  if (!auth) return NextResponse.json({ error: 'Inicia sessão para continuar.' }, { status: 401 });
  const raw = await request.text();
  if (raw.length > 120000) return NextResponse.json({ error: 'Pedido demasiado grande.' }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 }); }
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Verifica os dados introduzidos.' }, { status: 400 });
  const input = parsed.data;
  const rpc = async (fn: string, args: Record<string, unknown>, conflict = false) => {
    const { data, error } = await auth.client.rpc(fn, args);
    if (error) return { response: NextResponse.json({ error: errorMessage(error.message) }, { status: conflict && error.message.includes('version_conflict') ? 409 : error.message.includes('not_authorized') ? 403 : 400 }) };
    return { data };
  };

  switch (input.action) {
    case 'create':
    case 'share-item':
    case 'share-notebook': {
      const itemKind = input.action === 'share-item' ? input.kind : input.action === 'share-notebook' ? 'notebook' : 'project';
      const result = await rpc('create_shared_item', {
        p_title: input.title,
        p_content: ('content' in input && input.content) || '',
        p_kind: itemKind,
        p_icon: ('icon' in input && input.icon) || (itemKind === 'notebook' ? '📘' : itemKind === 'page' ? '📄' : itemKind === 'deck' ? '🗂️' : '📁'),
        p_description: ('description' in input && input.description) || '',
      });
      return result.response ?? NextResponse.json({ id: result.data });
    }
    case 'respond': {
      const result = await rpc('respond_shared_invitation', { p_invitation_id: input.invitationId, p_accept: input.accept });
      return result.response ?? NextResponse.json({ projectId: result.data });
    }
    case 'save': {
      const result = await rpc('save_shared_project_v2', { p_project_id: input.projectId, p_content: input.content, p_version: input.version, p_message: input.message || '' }, true);
      return result.response ?? NextResponse.json({ version: result.data });
    }
    case 'update-meta': {
      const result = await rpc('update_shared_project_meta', { p_project_id: input.projectId, p_title: input.title, p_description: input.description, p_icon: input.icon });
      return result.response ?? NextResponse.json({ ok: true });
    }
    case 'delete': {
      const result = await rpc('delete_shared_project', { p_project_id: input.projectId });
      return result.response ?? NextResponse.json({ ok: true });
    }
    case 'leave': {
      const result = await rpc('leave_shared_project', { p_project_id: input.projectId });
      return result.response ?? NextResponse.json({ ok: true });
    }
    case 'set-role': {
      const result = await rpc('set_shared_member_role', { p_project_id: input.projectId, p_user_id: input.userId, p_role: input.role });
      return result.response ?? NextResponse.json({ ok: true });
    }
    case 'remove-member': {
      const result = await rpc('remove_shared_member', { p_project_id: input.projectId, p_user_id: input.userId });
      return result.response ?? NextResponse.json({ ok: true });
    }
    case 'cancel-invite': {
      const result = await rpc('cancel_shared_invitation', { p_invitation_id: input.invitationId });
      return result.response ?? NextResponse.json({ ok: true });
    }
    case 'comment': {
      const result = await rpc('add_shared_comment', { p_project_id: input.projectId, p_body: input.body, p_quote: input.quote || '' });
      return result.response ?? NextResponse.json({ id: result.data });
    }
    case 'resolve-comment': {
      const result = await rpc('resolve_shared_comment', { p_comment_id: input.commentId, p_resolved: input.resolved });
      return result.response ?? NextResponse.json({ ok: true });
    }
    case 'delete-comment': {
      const result = await rpc('delete_shared_comment', { p_comment_id: input.commentId });
      return result.response ?? NextResponse.json({ ok: true });
    }
    case 'invite': {
      const { data: project } = await auth.client.from('shared_projects').select('title,owner_id').eq('id', input.projectId).maybeSingle();
      if (!project || project.owner_id !== auth.user.id) return NextResponse.json({ error: 'Só o proprietário pode convidar pessoas.' }, { status: 403 });
      const result = await rpc('invite_shared_project_v2', { p_project_id: input.projectId, p_email: input.email, p_role: input.role || 'editor' });
      if (result.response) return result.response;
      const inviter = (auth.user.user_metadata?.display_name as string | undefined) || auth.user.email || 'Uma pessoa';
      const emailSent = await sendInvitationEmail({ to: input.email, projectTitle: project.title, inviter, invitationId: String(result.data) });
      return NextResponse.json({ emailSent });
    }
  }
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { sendInvitationEmail } from '@/lib/projects/email';

export const dynamic = 'force-dynamic';

const uuid = z.string().uuid();
const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), title: z.string().trim().min(1).max(120) }),
  z.object({ action: z.literal('share-notebook'), title: z.string().trim().min(1).max(120), content: z.string().max(100000) }),
  z.object({ action: z.literal('invite'), projectId: uuid, email: z.string().trim().email().max(254) }),
  z.object({ action: z.literal('respond'), invitationId: uuid, accept: z.boolean() }),
  z.object({ action: z.literal('save'), projectId: uuid, content: z.string().max(100000), version: z.number().int().positive() }),
]);

function errorMessage(message: string) {
  if (message.includes('already_invited')) return 'Já existe um convite pendente para esta pessoa.';
  if (message.includes('already_member')) return 'Esta pessoa já faz parte do projeto.';
  if (message.includes('user_unavailable')) return 'Não foi encontrada uma conta confirmada com este email.';
  if (message.includes('invalid_recipient')) return 'Não podes convidar a tua própria conta.';
  if (message.includes('rate_limited')) return 'Atingiste o limite de convites. Tenta novamente mais tarde.';
  if (message.includes('version_conflict')) return 'O projeto foi alterado por outra pessoa. Copia o teu texto e atualiza a página antes de guardar novamente.';
  if (message.includes('invitation_unavailable')) return 'Este convite já não está disponível.';
  return 'Não foi possível concluir a operação. Tenta novamente.';
}

async function authenticatedClient() {
  const client = await createClient();
  if (!client) return null;
  const { data: { user }, error } = await client.auth.getUser();
  return error || !user ? null : { client, user };
}

export async function GET(request: Request) {
  const auth = await authenticatedClient();
  if (!auth) return NextResponse.json({ error: 'Inicia sessão para usar projetos partilhados.' }, { status: 401 });
  const projectId = new URL(request.url).searchParams.get('history');
  if (projectId) {
    if (!uuid.safeParse(projectId).success) return NextResponse.json({ error: 'Projeto inválido.' }, { status: 400 });
    const { data, error } = await auth.client.rpc('list_shared_project_versions', { p_project_id: projectId });
    if (error) return NextResponse.json({ error: 'Não foi possível carregar o histórico.' }, { status: 403 });
    return NextResponse.json({ versions: data }, { headers: { 'Cache-Control': 'private, no-store' } });
  }
  const [projects, invitations] = await Promise.all([
    auth.client.from('shared_projects').select('id,title,content,version,owner_id,updated_at,kind').order('updated_at', { ascending: false }),
    auth.client.rpc('list_shared_invitations'),
  ]);
  if (projects.error || invitations.error) return NextResponse.json({ error: 'Não foi possível carregar os projetos e convites.' }, { status: 500 });
  return NextResponse.json({ projects: projects.data, invitations: invitations.data, userId: auth.user.id }, { headers: { 'Cache-Control': 'private, no-store' } });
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

  if (input.action === 'create') {
    const { data, error } = await auth.client.rpc('create_shared_project', { p_title: input.title });
    if (error) return NextResponse.json({ error: errorMessage(error.message) }, { status: 400 });
    return NextResponse.json({ id: data });
  }
  if (input.action === 'share-notebook') {
    const { data, error } = await auth.client.rpc('create_shared_notebook_copy', { p_title: input.title, p_content: input.content });
    if (error) return NextResponse.json({ error: errorMessage(error.message) }, { status: 400 });
    return NextResponse.json({ id: data });
  }
  if (input.action === 'respond') {
    const { data, error } = await auth.client.rpc('respond_shared_invitation', { p_invitation_id: input.invitationId, p_accept: input.accept });
    if (error) return NextResponse.json({ error: errorMessage(error.message) }, { status: 400 });
    return NextResponse.json({ projectId: data });
  }
  if (input.action === 'save') {
    const { data, error } = await auth.client.rpc('save_shared_project', { p_project_id: input.projectId, p_content: input.content, p_version: input.version });
    if (error) return NextResponse.json({ error: errorMessage(error.message) }, { status: error.message.includes('version_conflict') ? 409 : 400 });
    return NextResponse.json({ version: data });
  }

  const { data: project } = await auth.client.from('shared_projects').select('title,owner_id').eq('id', input.projectId).maybeSingle();
  if (!project || project.owner_id !== auth.user.id) return NextResponse.json({ error: 'Sem permissão para convidar para este projeto.' }, { status: 403 });
  const { data: invitationId, error } = await auth.client.rpc('invite_shared_project', { p_project_id: input.projectId, p_email: input.email });
  if (error) return NextResponse.json({ error: errorMessage(error.message) }, { status: 400 });
  const emailSent = await sendInvitationEmail({ to: input.email, projectTitle: project.title, inviter: auth.user.email || 'Uma pessoa', invitationId });
  return NextResponse.json({ emailSent });
}

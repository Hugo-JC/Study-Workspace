import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifySameOrigin } from '@/lib/security/request';
import {
  getAuthenticatedVaultUser,
  normalizeUsername,
  readVaultDb,
  toPublicMembers,
  toPublicPendingInvites,
  toPublicSharedProject,
  writeVaultDb,
  type VaultSharedProject,
} from '@/lib/vault/store';

export const dynamic = 'force-dynamic';

const idSchema = z.string().trim().min(1).max(100);
const role = z.enum(['editor', 'viewer']);
const kind = z.enum(['project', 'notebook', 'page', 'deck']);
const icon = z.string().trim().min(1).max(40).optional();
const title = z.string().trim().min(1).max(120);

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), title, content: z.string().max(150000).optional(), description: z.string().max(500).optional(), icon }),
  z.object({ action: z.literal('share-item'), kind, title, content: z.string().max(150000), description: z.string().max(500).optional(), icon }),
  z.object({ action: z.literal('share-notebook'), title, content: z.string().max(150000) }),
  z.object({ action: z.literal('invite'), projectId: idSchema, email: z.string().trim().min(2).max(254), role: role.optional() }),
  z.object({ action: z.literal('respond'), invitationId: idSchema, accept: z.boolean() }),
  z.object({ action: z.literal('save'), projectId: idSchema, content: z.string().max(150000), version: z.number().int().positive(), message: z.string().trim().max(200).optional() }),
  z.object({ action: z.literal('update-meta'), projectId: idSchema, title, description: z.string().max(500), icon: z.string().trim().min(1).max(40) }),
  z.object({ action: z.literal('delete'), projectId: idSchema }),
  z.object({ action: z.literal('leave'), projectId: idSchema }),
  z.object({ action: z.literal('set-role'), projectId: idSchema, userId: idSchema, role }),
  z.object({ action: z.literal('remove-member'), projectId: idSchema, userId: idSchema }),
  z.object({ action: z.literal('cancel-invite'), invitationId: idSchema }),
  z.object({ action: z.literal('comment'), projectId: idSchema, body: z.string().trim().min(1).max(2000), quote: z.string().max(300).optional() }),
  z.object({ action: z.literal('resolve-comment'), commentId: idSchema, resolved: z.boolean() }),
  z.object({ action: z.literal('delete-comment'), commentId: idSchema }),
]);

const noStore = { headers: { 'Cache-Control': 'private, no-store' } };

function getMemberRole(project: VaultSharedProject, userId: string) {
  if (project.owner_id === userId) return 'owner' as const;
  return project.members.find((m) => m.user_id === userId)?.role ?? null;
}

export async function GET(request: Request) {
  const user = getAuthenticatedVaultUser(request);
  if (!user) {
    return NextResponse.json({ error: 'Entra com o teu nome e palavra-passe para usar projetos partilhados.' }, { status: 401 });
  }
  const db = readVaultDb();
  const params = new URL(request.url).searchParams;

  const detail = (['history', 'members', 'comments'] as const).find((part) => params.has(part));
  if (detail) {
    const projectId = params.get(detail) || '';
    const project = db.sharedProjects.find((p) => p.id === projectId);
    if (!project || !getMemberRole(project, user.id)) {
      return NextResponse.json({ error: 'Sem permissão para aceder a este projeto.' }, { status: 403 });
    }
    if (detail === 'history') {
      return NextResponse.json({ versions: project.versions }, noStore);
    }
    if (detail === 'members') {
      return NextResponse.json(
        {
          members: toPublicMembers(project),
          pending: project.owner_id === user.id ? toPublicPendingInvites(db, project.id) : [],
        },
        noStore
      );
    }
    return NextResponse.json({ comments: project.comments }, noStore);
  }

  const projects = db.sharedProjects
    .filter((p) => getMemberRole(p, user.id) !== null)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .map((p) => toPublicSharedProject(p, user.id));

  const invitations = db.invitations
    .filter((inv) => inv.recipient_username === user.username)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(({ id, project_title, project_icon, inviter_email, inviter_name, role: r, kind: k, created_at }) => ({
      id,
      project_title,
      project_icon,
      inviter_email,
      inviter_name,
      role: r,
      kind: k,
      created_at,
    }));

  return NextResponse.json({ projects, invitations, userId: user.id }, noStore);
}

export async function POST(request: Request) {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = getAuthenticatedVaultUser(request);
  if (!user) {
    return NextResponse.json({ error: 'Entra com o teu perfil para continuar.' }, { status: 401 });
  }

  const raw = await request.text();
  if (raw.length > 200000) {
    return NextResponse.json({ error: 'Pedido demasiado grande.' }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 });
  }

  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Verifica os dados introduzidos.' }, { status: 400 });
  }

  const input = parsed.data;
  const db = readVaultDb();
  const now = new Date().toISOString();

  switch (input.action) {
    case 'create':
    case 'share-item':
    case 'share-notebook': {
      const itemKind = input.action === 'share-item' ? input.kind : input.action === 'share-notebook' ? 'notebook' : 'project';
      const content = ('content' in input && input.content) || '';
      const id = crypto.randomUUID();
      const project: VaultSharedProject = {
        id,
        title: input.title,
        description: ('description' in input && input.description) || '',
        icon: ('icon' in input && input.icon) || (itemKind === 'notebook' ? '📘' : itemKind === 'page' ? '📄' : itemKind === 'deck' ? '🗂️' : '📁'),
        content,
        version: 1,
        owner_id: user.id,
        owner_name: user.displayName,
        updated_at: now,
        created_at: now,
        kind: itemKind,
        last_editor_id: user.id,
        last_editor_name: user.displayName,
        members: [
          {
            user_id: user.id,
            name: user.displayName,
            email: `@${user.username}`,
            role: 'owner',
            joined_at: now,
          },
        ],
        versions: [
          {
            version: 1,
            content,
            author_name: user.displayName,
            author_id: user.id,
            message: 'Versão inicial',
            created_at: now,
          },
        ],
        comments: [],
      };
      db.sharedProjects.unshift(project);
      writeVaultDb(db);
      return NextResponse.json({ id });
    }

    case 'invite': {
      const project = db.sharedProjects.find((p) => p.id === input.projectId);
      if (!project || project.owner_id !== user.id) {
        return NextResponse.json({ error: 'Só o proprietário pode convidar pessoas.' }, { status: 403 });
      }
      const targetKey = normalizeUsername(input.email.replace(/^@/, ''));
      if (targetKey === user.username) {
        return NextResponse.json({ error: 'Não podes convidar o teu próprio perfil.' }, { status: 400 });
      }
      const targetUser = db.users[targetKey];
      if (!targetUser) {
        return NextResponse.json({ error: 'Não foi encontrado um perfil com esse nome neste cofre local.' }, { status: 404 });
      }
      if (project.members.some((m) => m.user_id === targetUser.id)) {
        return NextResponse.json({ error: 'Esta pessoa já faz parte do projeto.' }, { status: 409 });
      }
      if (db.invitations.some((i) => i.project_id === project.id && i.recipient_username === targetKey)) {
        return NextResponse.json({ error: 'Já existe um convite pendente para este perfil.' }, { status: 409 });
      }
      db.invitations.unshift({
        id: crypto.randomUUID(),
        project_id: project.id,
        project_title: project.title,
        project_icon: project.icon,
        recipient_username: targetKey,
        inviter_id: user.id,
        inviter_email: `@${user.username}`,
        inviter_name: user.displayName,
        role: input.role || 'editor',
        kind: project.kind,
        created_at: now,
      });
      writeVaultDb(db);
      return NextResponse.json({ emailSent: false });
    }

    case 'respond': {
      const invIndex = db.invitations.findIndex(
        (i) => i.id === input.invitationId && i.recipient_username === user.username
      );
      if (invIndex === -1) {
        return NextResponse.json({ error: 'Este convite já não está disponível.' }, { status: 404 });
      }
      const [inv] = db.invitations.splice(invIndex, 1);
      if (input.accept) {
        const project = db.sharedProjects.find((p) => p.id === inv.project_id);
        if (project && !project.members.some((m) => m.user_id === user.id)) {
          project.members.push({
            user_id: user.id,
            name: user.displayName,
            email: `@${user.username}`,
            role: inv.role,
            joined_at: now,
          });
          project.updated_at = now;
        }
        writeVaultDb(db);
        return NextResponse.json({ projectId: inv.project_id });
      }
      writeVaultDb(db);
      return NextResponse.json({ projectId: null });
    }

    case 'save': {
      const project = db.sharedProjects.find((p) => p.id === input.projectId);
      const memberRole = project ? getMemberRole(project, user.id) : null;
      if (!project || (memberRole !== 'owner' && memberRole !== 'editor')) {
        return NextResponse.json({ error: 'Não tens permissão para editar este projeto.' }, { status: 403 });
      }
      if (project.version !== input.version) {
        return NextResponse.json(
          { error: 'Outra pessoa guardou uma versão mais recente. Atualiza antes de guardar.' },
          { status: 409 }
        );
      }
      project.content = input.content;
      project.version += 1;
      project.updated_at = now;
      project.last_editor_id = user.id;
      project.last_editor_name = user.displayName;
      project.versions.unshift({
        version: project.version,
        content: input.content,
        author_name: user.displayName,
        author_id: user.id,
        message: input.message || '',
        created_at: now,
      });
      project.versions = project.versions.slice(0, 40);
      writeVaultDb(db);
      return NextResponse.json({ version: project.version });
    }

    case 'update-meta': {
      const project = db.sharedProjects.find((p) => p.id === input.projectId);
      const memberRole = project ? getMemberRole(project, user.id) : null;
      if (!project || (memberRole !== 'owner' && memberRole !== 'editor')) {
        return NextResponse.json({ error: 'Não tens permissão para alterar este projeto.' }, { status: 403 });
      }
      project.title = input.title;
      project.description = input.description;
      project.icon = input.icon;
      project.updated_at = now;
      writeVaultDb(db);
      return NextResponse.json({ ok: true });
    }

    case 'delete': {
      const idx = db.sharedProjects.findIndex((p) => p.id === input.projectId && p.owner_id === user.id);
      if (idx === -1) {
        return NextResponse.json({ error: 'Só o proprietário pode eliminar este projeto.' }, { status: 403 });
      }
      db.sharedProjects.splice(idx, 1);
      db.invitations = db.invitations.filter((i) => i.project_id !== input.projectId);
      writeVaultDb(db);
      return NextResponse.json({ ok: true });
    }

    case 'leave': {
      const project = db.sharedProjects.find((p) => p.id === input.projectId);
      if (!project || project.owner_id === user.id) {
        return NextResponse.json({ error: 'O proprietário não pode sair do próprio projeto.' }, { status: 400 });
      }
      project.members = project.members.filter((m) => m.user_id !== user.id);
      writeVaultDb(db);
      return NextResponse.json({ ok: true });
    }

    case 'set-role': {
      const project = db.sharedProjects.find((p) => p.id === input.projectId);
      if (!project || project.owner_id !== user.id) {
        return NextResponse.json({ error: 'Só o proprietário pode alterar permissões.' }, { status: 403 });
      }
      const member = project.members.find((m) => m.user_id === input.userId && m.user_id !== project.owner_id);
      if (member) member.role = input.role;
      writeVaultDb(db);
      return NextResponse.json({ ok: true });
    }

    case 'remove-member': {
      const project = db.sharedProjects.find((p) => p.id === input.projectId);
      if (!project || project.owner_id !== user.id) {
        return NextResponse.json({ error: 'Só o proprietário pode remover membros.' }, { status: 403 });
      }
      project.members = project.members.filter((m) => m.user_id === project.owner_id || m.user_id !== input.userId);
      writeVaultDb(db);
      return NextResponse.json({ ok: true });
    }

    case 'cancel-invite': {
      const inv = db.invitations.find((i) => i.id === input.invitationId);
      if (!inv) return NextResponse.json({ ok: true });
      const project = db.sharedProjects.find((p) => p.id === inv.project_id);
      if (!project || project.owner_id !== user.id) {
        return NextResponse.json({ error: 'Sem permissão para cancelar este convite.' }, { status: 403 });
      }
      db.invitations = db.invitations.filter((i) => i.id !== input.invitationId);
      writeVaultDb(db);
      return NextResponse.json({ ok: true });
    }

    case 'comment': {
      const project = db.sharedProjects.find((p) => p.id === input.projectId);
      if (!project || !getMemberRole(project, user.id)) {
        return NextResponse.json({ error: 'Sem permissão para comentar.' }, { status: 403 });
      }
      const commentId = crypto.randomUUID();
      project.comments.push({
        id: commentId,
        project_id: project.id,
        author_id: user.id,
        author_name: user.displayName,
        body: input.body,
        quote: input.quote || '',
        resolved: false,
        created_at: now,
      });
      writeVaultDb(db);
      return NextResponse.json({ id: commentId });
    }

    case 'resolve-comment': {
      for (const p of db.sharedProjects) {
        const c = p.comments.find((cm) => cm.id === input.commentId);
        if (c && getMemberRole(p, user.id)) {
          c.resolved = input.resolved;
          writeVaultDb(db);
          return NextResponse.json({ ok: true });
        }
      }
      return NextResponse.json({ error: 'Comentário não encontrado.' }, { status: 404 });
    }

    case 'delete-comment': {
      for (const p of db.sharedProjects) {
        const idx = p.comments.findIndex((cm) => cm.id === input.commentId);
        if (idx !== -1) {
          const c = p.comments[idx];
          if (c.author_id !== user.id && p.owner_id !== user.id) {
            return NextResponse.json({ error: 'Sem permissão para eliminar este comentário.' }, { status: 403 });
          }
          p.comments.splice(idx, 1);
          writeVaultDb(db);
          return NextResponse.json({ ok: true });
        }
      }
      return NextResponse.json({ error: 'Comentário não encontrado.' }, { status: 404 });
    }
  }
}

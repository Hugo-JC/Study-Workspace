import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { readJsonWithLimit, verifySameOrigin } from '@/lib/security/request';
import {
  buildSessionCookieHeader,
  createSessionToken,
  findUserById,
  getAuthenticatedVaultUser,
  getPublicUser,
  hashPassword,
  normalizeUsername,
  readVaultDb,
  verifyPassword,
  writeVaultDb,
} from '@/lib/vault/store';
import type { WorkspaceSnapshot } from '@/types/workspace';

export const dynamic = 'force-dynamic';

const MAX_VAULT_PAYLOAD = 12 * 1024 * 1024; // 12 MB cap

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('register'),
    name: z.string().trim().min(2, 'O nome deve ter pelo menos 2 caracteres.').max(60),
    password: z.string().min(4, 'A palavra-passe deve ter pelo menos 4 caracteres.').max(128),
    workspace: z.unknown().optional(),
  }),
  z.object({
    action: z.literal('login'),
    name: z.string().trim().min(2).max(60),
    password: z.string().min(1).max(128),
  }),
  z.object({
    action: z.literal('logout'),
  }),
  z.object({
    action: z.literal('save'),
    workspace: z.record(z.string(), z.unknown()),
  }),
  z.object({
    action: z.literal('rename'),
    name: z.string().trim().min(2).max(60),
  }),
  z.object({
    action: z.literal('change-password'),
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(4).max(128),
  }),
]);

const noStore = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  const user = getAuthenticatedVaultUser(request);
  if (!user) {
    return NextResponse.json({ user: null, workspace: null }, { headers: noStore });
  }
  return NextResponse.json(
    {
      user: getPublicUser(user),
      workspace: user.workspace,
    },
    { headers: noStore }
  );
}

export async function POST(request: Request) {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const bodyRes = await readJsonWithLimit(request, MAX_VAULT_PAYLOAD);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = actionSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    const firstMsg = parsed.error.issues[0]?.message || 'Verifica os dados introduzidos.';
    return NextResponse.json({ error: firstMsg }, { status: 400 });
  }

  const input = parsed.data;
  const db = readVaultDb();

  if (input.action === 'logout') {
    const res = NextResponse.json({ ok: true }, { headers: noStore });
    res.headers.set('Set-Cookie', buildSessionCookieHeader(request, '', 0));
    return res;
  }

  if (input.action === 'register') {
    const key = normalizeUsername(input.name);
    if (key.length < 2) {
      return NextResponse.json({ error: 'Escolhe um nome válido.' }, { status: 400 });
    }
    if (db.users[key]) {
      return NextResponse.json(
        { error: 'Já existe um perfil com este nome. Usa "Entrar" com a tua palavra-passe.' },
        { status: 409 }
      );
    }
    const { salt, hash } = hashPassword(input.password);
    const now = new Date().toISOString();
    const record = {
      id: `usr-${crypto.randomUUID()}`,
      username: key,
      displayName: input.name.trim(),
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      updatedAt: now,
      workspace:
        input.workspace && typeof input.workspace === 'object'
          ? (input.workspace as WorkspaceSnapshot)
          : null,
    };
    db.users[key] = record;
    writeVaultDb(db);

    const token = createSessionToken(record.id);
    const res = NextResponse.json(
      { user: getPublicUser(record), workspace: record.workspace },
      { headers: noStore }
    );
    res.headers.set('Set-Cookie', buildSessionCookieHeader(request, token));
    return res;
  }

  if (input.action === 'login') {
    const key = normalizeUsername(input.name);
    const record = db.users[key];
    if (!record || !verifyPassword(input.password, record.passwordSalt, record.passwordHash)) {
      return NextResponse.json(
        { error: 'Nome ou palavra-passe incorretos.' },
        { status: 401 }
      );
    }
    const token = createSessionToken(record.id);
    const res = NextResponse.json(
      { user: getPublicUser(record), workspace: record.workspace },
      { headers: noStore }
    );
    res.headers.set('Set-Cookie', buildSessionCookieHeader(request, token));
    return res;
  }

  // Protected actions require active session cookie
  const currentUser = getAuthenticatedVaultUser(request);
  if (!currentUser) {
    return NextResponse.json({ error: 'Sessão expirada. Entra novamente.' }, { status: 401 });
  }
  const stored = findUserById(db, currentUser.id);
  if (!stored) {
    return NextResponse.json({ error: 'Perfil não encontrado.' }, { status: 404 });
  }

  if (input.action === 'save') {
    stored.workspace = input.workspace as unknown as WorkspaceSnapshot;
    stored.updatedAt = new Date().toISOString();
    writeVaultDb(db);
    return NextResponse.json({ ok: true, updatedAt: stored.updatedAt }, { headers: noStore });
  }

  if (input.action === 'rename') {
    const newKey = normalizeUsername(input.name);
    if (newKey !== stored.username && db.users[newKey]) {
      return NextResponse.json({ error: 'Esse nome já está em uso.' }, { status: 409 });
    }
    delete db.users[stored.username];
    stored.username = newKey;
    stored.displayName = input.name.trim();
    stored.updatedAt = new Date().toISOString();
    db.users[newKey] = stored;
    writeVaultDb(db);
    return NextResponse.json({ user: getPublicUser(stored) }, { headers: noStore });
  }

  if (input.action === 'change-password') {
    if (!verifyPassword(input.currentPassword, stored.passwordSalt, stored.passwordHash)) {
      return NextResponse.json({ error: 'A palavra-passe atual não está correta.' }, { status: 400 });
    }
    const { salt, hash } = hashPassword(input.newPassword);
    stored.passwordSalt = salt;
    stored.passwordHash = hash;
    stored.updatedAt = new Date().toISOString();
    writeVaultDb(db);
    return NextResponse.json({ ok: true }, { headers: noStore });
  }

  return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
}

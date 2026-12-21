import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { WorkspaceSnapshot } from '@/types/workspace';
import type {
  SharedComment,
  SharedInvitation,
  SharedKind,
  SharedMember,
  SharedPendingInvite,
  SharedProject,
  SharedRole,
  SharedVersion,
} from '@/lib/projects/client';

export interface VaultUserRecord {
  id: string;
  username: string; // normalized lowercase key
  displayName: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
  workspace: WorkspaceSnapshot | null;
}

export interface VaultSharedComment extends SharedComment {
  project_id: string;
}

export interface VaultSharedInvite extends SharedInvitation {
  project_id: string;
  recipient_username: string;
  inviter_id: string;
}

export interface VaultSharedProject {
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
  last_editor_id: string | null;
  last_editor_name: string | null;
  members: Array<{ user_id: string; name: string; email: string; role: SharedRole; joined_at: string }>;
  versions: SharedVersion[];
  comments: VaultSharedComment[];
}

export interface VaultDatabase {
  users: Record<string, VaultUserRecord>;
  sharedProjects: VaultSharedProject[];
  invitations: VaultSharedInvite[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const VAULT_FILE = path.resolve(DATA_DIR, 'vault.json');

function assertVaultPathSafe(targetPath: string) {
  if (!targetPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Caminho do cofre local inválido.');
  }
}

// Keep session secret in env if provided, otherwise ephemeral random bytes in memory
const globalForSecret = globalThis as typeof globalThis & { __swVaultSecret?: Buffer };
function getSessionSecret(): Buffer {
  if (process.env.VAULT_SESSION_SECRET && process.env.VAULT_SESSION_SECRET.length >= 16) {
    return Buffer.from(process.env.VAULT_SESSION_SECRET, 'utf8');
  }
  if (!globalForSecret.__swVaultSecret) {
    globalForSecret.__swVaultSecret = crypto.randomBytes(32);
  }
  return globalForSecret.__swVaultSecret;
}

export const VAULT_COOKIE_NAME = 'sw_vault_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + SESSION_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

export function readVaultDb(): VaultDatabase {
  assertVaultPathSafe(VAULT_FILE);
  try {
    if (!fs.existsSync(VAULT_FILE)) {
      return { users: {}, sharedProjects: [], invitations: [] };
    }
    const raw = fs.readFileSync(VAULT_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<VaultDatabase>;
    return {
      users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
      sharedProjects: Array.isArray(parsed.sharedProjects) ? parsed.sharedProjects : [],
      invitations: Array.isArray(parsed.invitations) ? parsed.invitations : [],
    };
  } catch {
    return { users: {}, sharedProjects: [], invitations: [] };
  }
}

export function writeVaultDb(db: VaultDatabase): void {
  assertVaultPathSafe(VAULT_FILE);
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  const tmpPath = path.resolve(DATA_DIR, `vault.${process.pid}.${Date.now()}.tmp`);
  assertVaultPathSafe(tmpPath);
  fs.writeFileSync(tmpPath, JSON.stringify(db), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, VAULT_FILE);
}

export function getPublicUser(record: VaultUserRecord) {
  return {
    id: record.id,
    name: record.displayName,
    username: record.username,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function findUserById(db: VaultDatabase, userId: string): VaultUserRecord | null {
  for (const user of Object.values(db.users)) {
    if (user.id === userId) return user;
  }
  return null;
}

export function parseCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

export function getAuthenticatedVaultUser(request: Request): VaultUserRecord | null {
  const token = parseCookieValue(request.headers.get('cookie'), VAULT_COOKIE_NAME);
  const userId = verifySessionToken(token);
  if (!userId) return null;
  const db = readVaultDb();
  return findUserById(db, userId);
}

export function buildSessionCookieHeader(request: Request, token: string, maxAgeSeconds = 30 * 24 * 60 * 60): string {
  const proto = request.headers.get('x-forwarded-proto') || (request.url.startsWith('https://') ? 'https' : 'http');
  const isHttps = proto.includes('https');
  const attrs = [
    `${VAULT_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  return attrs.join('; ');
}

export function toPublicSharedProject(p: VaultSharedProject, userId: string): SharedProject {
  const member = p.members.find((m) => m.user_id === userId);
  const role: SharedRole = p.owner_id === userId ? 'owner' : (member?.role ?? 'viewer');
  return {
    id: p.id,
    title: p.title,
    description: p.description,
    icon: p.icon,
    content: p.content,
    version: p.version,
    owner_id: p.owner_id,
    owner_name: p.owner_name,
    updated_at: p.updated_at,
    created_at: p.created_at,
    kind: p.kind,
    role,
    last_editor_id: p.last_editor_id,
    last_editor_name: p.last_editor_name,
    member_count: p.members.length,
    open_comments: p.comments.filter((c) => !c.resolved).length,
  };
}

export function toPublicMembers(p: VaultSharedProject): SharedMember[] {
  return p.members.map((m) => ({
    user_id: m.user_id,
    name: m.name,
    email: m.email,
    role: m.role,
    is_owner: m.user_id === p.owner_id,
    joined_at: m.joined_at,
  }));
}

export function toPublicPendingInvites(db: VaultDatabase, projectId: string): SharedPendingInvite[] {
  return db.invitations
    .filter((i) => i.project_id === projectId)
    .map((i) => ({
      id: i.id,
      email: i.recipient_username,
      role: i.role,
      created_at: i.created_at,
    }));
}

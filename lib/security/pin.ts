function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function generatePinSalt(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

/**
 * Computes a salted SHA-256 hash using Web Crypto API (works in browser & Node 20+).
 * Iterated stretching adds resistance against casual guessing of short PINs.
 */
export async function hashNotebookPin(pin: string, salt: string): Promise<string> {
  const normalized = pin.trim();
  const encoder = new TextEncoder();
  let material = encoder.encode(`sw-lock-v1:${salt}:${normalized}`);
  for (let i = 0; i < 1200; i += 1) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', material);
    material = new Uint8Array(digest);
  }
  return bytesToHex(material);
}

export async function createNotebookLock(pin: string): Promise<{ lock_enabled: true; lock_salt: string; lock_hash: string }> {
  const cleaned = pin.trim();
  if (cleaned.length < 4) {
    throw new Error('O código deve ter pelo menos 4 caracteres ou dígitos.');
  }
  const salt = generatePinSalt();
  const hash = await hashNotebookPin(cleaned, salt);
  return { lock_enabled: true, lock_salt: salt, lock_hash: hash };
}

export async function verifyNotebookPin(
  pin: string,
  salt: string | null | undefined,
  expectedHash: string | null | undefined
): Promise<boolean> {
  if (!salt || !expectedHash) return false;
  const computed = await hashNotebookPin(pin, salt);
  return timingSafeEqualHex(computed, expectedHash);
}

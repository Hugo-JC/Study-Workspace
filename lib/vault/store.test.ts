import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSessionToken,
  hashPassword,
  normalizeUsername,
  verifyPassword,
  verifySessionToken,
} from './store';

test('normalizes display names into stable accent-free vault keys', () => {
  assert.equal(normalizeUsername('  Ana   Silva  '), 'ana silva');
  assert.equal(normalizeUsername('João André'), 'joao andre');
});

test('hashes and verifies passwords with scrypt and random salt', () => {
  const a = hashPassword('segredo123');
  const b = hashPassword('segredo123');
  assert.notEqual(a.salt, b.salt);
  assert.notEqual(a.hash, b.hash);
  assert.equal(verifyPassword('segredo123', a.salt, a.hash), true);
  assert.equal(verifyPassword('errada', a.salt, a.hash), false);
});

test('creates and verifies HMAC-SHA256 session tokens and rejects tampering', () => {
  const token = createSessionToken('usr-test-123');
  assert.equal(verifySessionToken(token), 'usr-test-123');
  assert.equal(verifySessionToken(`${token}x`), null);
  assert.equal(verifySessionToken('invalid'), null);
});

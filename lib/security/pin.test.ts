import assert from 'node:assert/strict';
import test from 'node:test';
import { createNotebookLock, verifyNotebookPin } from './pin';

test('hashes notebook PIN with unique random salts and verifies accurately', async () => {
  const lockA = await createNotebookLock('2468');
  const lockB = await createNotebookLock('2468');

  assert.equal(lockA.lock_enabled, true);
  assert.notEqual(lockA.lock_salt, lockB.lock_salt);
  assert.notEqual(lockA.lock_hash, lockB.lock_hash);
  assert.notEqual(lockA.lock_hash, '2468');

  assert.equal(await verifyNotebookPin('2468', lockA.lock_salt, lockA.lock_hash), true);
  assert.equal(await verifyNotebookPin(' 2468 ', lockA.lock_salt, lockA.lock_hash), true);
  assert.equal(await verifyNotebookPin('9999', lockA.lock_salt, lockA.lock_hash), false);
  assert.equal(await verifyNotebookPin('', lockA.lock_salt, lockA.lock_hash), false);
});

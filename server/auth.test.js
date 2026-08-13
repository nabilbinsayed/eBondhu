const { test } = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHash] = storedHash.split(':');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return hash === originalHash;
}

test('hashPassword and verifyPassword correctly hash and verify passwords', () => {
  const password = 'mySecurePassword123';
  const hashed = hashPassword(password);

  assert.ok(hashed.includes(':'), 'Hash format should contain salt:hash separator');
  assert.strictEqual(verifyPassword(password, hashed), true, 'Valid password should verify successfully');
  assert.strictEqual(verifyPassword('wrongPassword', hashed), false, 'Invalid password should fail verification');
  assert.strictEqual(verifyPassword(password, ''), false, 'Empty hash should fail verification');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNewer, winners } from './merge.js';
import { seal, open, newGroupKey, sealWithPassphrase, openWithPassphrase, isPassphraseFile } from './crypto.js';
import { addDays, periodRange, startOfWeek, toKey } from './dates.js';

test('newer updatedAt wins', () => {
  assert.equal(isNewer({ updatedAt: 2 }, { updatedAt: 1 }), true);
  assert.equal(isNewer({ updatedAt: 1 }, { updatedAt: 2 }), false);
});

test('ties break on deviceId the same way on every device', () => {
  const a = { updatedAt: 5, deviceId: 'b' };
  const b = { updatedAt: 5, deviceId: 'a' };
  assert.equal(isNewer(a, b), true);
  assert.equal(isNewer(b, a), false);
});

test('winners skips stale and malformed records', () => {
  const local = new Map([['x', { id: 'x', updatedAt: 10 }]]);
  const w = winners(local, [
    { id: 'x', updatedAt: 9 },
    { id: 'x', updatedAt: 11 },
    { id: 'y', updatedAt: 1 },
    { id: 3, updatedAt: 1 },
    null,
  ]);
  assert.deepEqual(w.map((r) => r.id + r.updatedAt), ['x11', 'y1']);
});

test('tombstone beats older live record', () => {
  const local = new Map([['x', { id: 'x', updatedAt: 10, deleted: 0 }]]);
  assert.equal(winners(local, [{ id: 'x', updatedAt: 12, deleted: 1 }]).length, 1);
});

test('sealed bundle round-trips and rejects the wrong key', async () => {
  const k = newGroupKey();
  const obj = { format: 'ebondhu', collections: { journal: [{ id: '1', body: 'আজ ভালো দিন' }] } };
  const buf = await seal(obj, k);
  assert.deepEqual(await open(buf, k), obj);
  await assert.rejects(open(buf, newGroupKey()));
});

test('passphrase backup round-trips', async () => {
  const buf = await sealWithPassphrase({ a: 1 }, 'correct horse');
  assert.equal(isPassphraseFile(buf), true);
  assert.deepEqual(await openWithPassphrase(buf, 'correct horse'), { a: 1 });
  await assert.rejects(openWithPassphrase(buf, 'wrong'));
});

test('dates stay in local time', () => {
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(startOfWeek('2026-11-22'), '2026-11-16'); // Sunday -> Monday before
  assert.deepEqual(periodRange('month', 0, '2026-02-10'), { from: '2026-02-01', to: '2026-02-28' });
  assert.deepEqual(periodRange('month', -1, '2026-01-10'), { from: '2025-12-01', to: '2025-12-31' });
  assert.equal(toKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

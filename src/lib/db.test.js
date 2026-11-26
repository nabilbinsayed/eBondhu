import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db, save, remove, all, snapshot, mergeSnapshot, wipeAll } from './db.js';

test('two devices converge after exchanging snapshots', async () => {
  await wipeAll();
  const t = await save('trackers', { name: 'Reading', kind: 'number', unit: 'pages' });
  await save('entries', { id: `${t.id}:2026-11-20`, trackerId: t.id, date: '2026-11-20', value: 10 });
  const mine = await snapshot();

  // Simulate the other device: newer edit to the same entry, plus a deletion
  const other = structuredClone(mine);
  other.collections.entries[0] = { ...other.collections.entries[0], value: 25, updatedAt: Date.now() + 1000, deviceId: 'other' };
  other.collections.trackers.push({ id: 'z', name: 'Gym', kind: 'check', createdAt: 1, updatedAt: 1, deleted: 0, deviceId: 'other' });

  const changed = await mergeSnapshot(other);
  assert.equal(changed, 2);
  assert.equal((await db.entries.get(`${t.id}:2026-11-20`)).value, 25);
  assert.equal((await all('trackers')).length, 2);

  // Merging the same thing again is a no-op
  assert.equal(await mergeSnapshot(other), 0);

  await remove('trackers', 'z');
  assert.equal((await all('trackers')).length, 1);
  // An older copy of 'z' can't resurrect it
  assert.equal(await mergeSnapshot(other), 0);
  assert.equal((await all('trackers')).length, 1);
});

test('rejects files that are not eBondhu data', async () => {
  await assert.rejects(mergeSnapshot({ hello: 1 }));
});

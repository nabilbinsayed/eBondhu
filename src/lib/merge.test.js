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

test('checklist items merge concurrently without losing ticks or additions', () => {
  const local = new Map([['l1', {
    id: 'l1', title: 'Morning', daily: true, updatedAt: 200, deleted: 0, deviceId: 'pc',
    items: [
      { id: 'i1', text: 'Water', doneOn: '2026-12-08', updatedAt: 200, deleted: 0 },
      { id: 'i2', text: 'Stretch', doneOn: null, updatedAt: 100, deleted: 0 },
    ],
  }]]);
  const incoming = [{
    id: 'l1', title: 'Morning', daily: true, updatedAt: 190, deleted: 0, deviceId: 'phone',
    items: [
      { id: 'i1', text: 'Water', doneOn: null, updatedAt: 100, deleted: 0 },
      { id: 'i2', text: 'Stretch', doneOn: '2026-12-08', updatedAt: 190, deleted: 0 },
      { id: 'i3', text: 'Walk', doneOn: null, updatedAt: 185, deleted: 0 },
    ],
  }];
  const w = winners(local, incoming, 'lists');
  assert.equal(w.length, 1);
  const byId = new Map(w[0].items.map((x) => [x.id, x]));
  assert.equal(byId.get('i1').doneOn, '2026-12-08');
  assert.equal(byId.get('i2').doneOn, '2026-12-08');
  assert.equal(byId.get('i3').text, 'Walk');

  // Re-merging the same incoming record after applying is a no-op
  assert.equal(winners(new Map([['l1', w[0]]]), incoming, 'lists').length, 0);
});

test('checklist item deletion tombstone wins over older live item', () => {
  const local = new Map([['l1', {
    id: 'l1', title: 'Pack', daily: false, updatedAt: 100, deleted: 0, deviceId: 'pc',
    items: [{ id: 'i1', text: 'Keys', doneOn: null, updatedAt: 100, deleted: 0 }],
  }]]);
  const incoming = [{
    id: 'l1', title: 'Pack', daily: false, updatedAt: 150, deleted: 0, deviceId: 'phone',
    items: [{ id: 'i1', text: 'Keys', doneOn: null, updatedAt: 150, deleted: 1 }],
  }];
  const w = winners(local, incoming, 'lists');
  assert.equal(w.length, 1);
  assert.equal(w[0].items[0].deleted, 1);
});

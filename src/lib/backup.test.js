import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { save, all, wipeAll } from './db.js';
import { makeBackup, needsPassphrase, restoreBackup, makeExport } from './backup.js';

test('plain JSON backup restores and merges without wiping existing data', async () => {
  await wipeAll();
  await save('trackers', { id: 't1', name: 'Reading', kind: 'count', unit: 'pages' });
  const { name, bytes } = await makeBackup();
  assert.match(name, /^ebondhu-backup-\d{4}-\d{2}-\d{2}\.json$/);
  assert.equal(needsPassphrase(bytes), false);

  await wipeAll();
  await save('trackers', { id: 't2', name: 'Water', kind: 'count', unit: 'glasses' });
  const changed = await restoreBackup(bytes);
  assert.equal(changed, 1);
  const rows = await all('trackers');
  assert.deepEqual(rows.map((r) => r.id).sort(), ['t1', 't2']);
});

test('passphrase backup round-trips and rejects wrong passphrase', async () => {
  await wipeAll();
  await save('journal', {
    id: 'j1',
    date: '2026-12-01',
    title: 'First day',
    body: 'Quiet evening.',
    mood: 4,
    good: ['Finished notes', 'Walked outside'],
  });
  const { name, bytes } = await makeBackup('secret-pass');
  assert.match(name, /^ebondhu-backup-\d{4}-\d{2}-\d{2}\.ebp$/);
  assert.equal(needsPassphrase(bytes), true);

  await wipeAll();
  await assert.rejects(restoreBackup(bytes, 'wrong-pass'));
  const changed = await restoreBackup(bytes, 'secret-pass');
  assert.equal(changed, 1);
  const rows = await all('journal');
  assert.equal(rows[0].title, 'First day');
});

test('makeExport builds a zip with README, data.json, CSV tables, and Markdown journal', async () => {
  await wipeAll();
  await save('trackers', { id: 't1', name: 'Exercise', kind: 'check' });
  await save('journal', {
    id: 'abcdef123456',
    date: '2026-12-01',
    title: 'Study log',
    body: 'Reviewed algorithms.',
    mood: 5,
    good: ['Solved 3 problems'],
  });

  const { name, bytes } = await makeExport();
  assert.match(name, /^ebondhu-export-\d{4}-\d{2}-\d{2}\.zip$/);

  const files = unzipSync(bytes);
  assert.ok(files['README.txt']);
  assert.ok(files['data.json']);
  assert.ok(files['csv/trackers.csv']);
  assert.ok(files['csv/journal.csv']);
  assert.ok(files['journal/2026-12-01-abcdef.md']);

  const md = strFromU8(files['journal/2026-12-01-abcdef.md']);
  assert.match(md, /# Study log/);
  assert.match(md, /## Three good things/);
  assert.match(md, /- Solved 3 problems/);
});

test('new module collections round-trip through backup and CSV export', async () => {
  await wipeAll();
  await save('tuition_batches', { id: 'b1', name: 'Rafi', fee: 6000, billingMode: 'classes', classesPerCycle: 12 });
  await save('tuition_classes', { id: 'tc1', batchId: 'b1', date: '2026-12-11', status: 'done' });
  await save('tuition_payments', { id: 'tp1', batchId: 'b1', date: '2026-12-11', cycle: 1, amount: 6000 });
  await save('salat_logs', { id: '2026-12-11', date: '2026-12-11', waqts: { fajr: 'prayed', dhuhr: 'jamaat' } });
  await save('workout_routines', { id: 'wr1', name: 'Push Day', exercises: [] });
  await save('workout_logs', { id: 'wl1', routineId: 'wr1', date: '2026-12-11', durationMin: 40, exercises: [] });

  const { bytes } = await makeBackup();
  const { bytes: zipBytes } = await makeExport();
  const files = unzipSync(zipBytes);
  assert.ok(files['csv/tuition_batches.csv']);
  assert.ok(files['csv/tuition_classes.csv']);
  assert.ok(files['csv/tuition_payments.csv']);
  assert.ok(files['csv/salat_logs.csv']);
  assert.ok(files['csv/workout_routines.csv']);
  assert.ok(files['csv/workout_logs.csv']);

  await wipeAll();
  const changed = await restoreBackup(bytes);
  assert.equal(changed, 6);
  assert.equal((await all('tuition_batches'))[0].name, 'Rafi');
  assert.equal((await all('salat_logs'))[0].waqts.dhuhr, 'jamaat');
  assert.equal((await all('workout_logs'))[0].durationMin, 40);
});

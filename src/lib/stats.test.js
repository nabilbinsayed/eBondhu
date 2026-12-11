import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSchedule, isDue, nextDueIn, periodProgress, streakInfo, streak, entryMap, entryId, dayScores,
} from './stats.js';
import { trackerStats } from './insights.js';

const mkMap = (trackerId, dates, val = 1) =>
  entryMap(dates.map((date) => ({ id: entryId(trackerId, date), trackerId, date, value: val })));

test('normalizeSchedule handles all schedule types and legacy days[]', () => {
  assert.deepEqual(normalizeSchedule({}), { type: 'daily' });
  assert.deepEqual(normalizeSchedule({ days: [1, 3, 5] }), { type: 'weekdays', days: [1, 3, 5] });
  assert.deepEqual(normalizeSchedule({ schedule: { type: 'interval', every: 2, anchor: '2026-12-01', rolling: true } }),
    { type: 'interval', every: 2, anchor: '2026-12-01', rolling: true });
  assert.deepEqual(normalizeSchedule({ schedule: { type: 'weekly', times: 3 } }), { type: 'weekly', times: 3 });
  assert.deepEqual(normalizeSchedule({ schedule: { type: 'weekly', times: 7 } }), { type: 'daily' });
  assert.deepEqual(normalizeSchedule({ schedule: { type: 'monthly', times: 4 } }), { type: 'monthly', times: 4 });
});

test('fixed interval tracker is due every N days and streaks consecutive due days', () => {
  const tr = { id: 't1', kind: 'check', createdAt: new Date(2026, 11, 1).getTime(), schedule: { type: 'interval', every: 2, anchor: '2026-12-01', rolling: false } };
  assert.equal(isDue(tr, '2026-12-01'), true);
  assert.equal(isDue(tr, '2026-12-02'), false);
  assert.equal(isDue(tr, '2026-12-03'), true);
  assert.equal(isDue(tr, '2026-12-05'), true);

  const emap = mkMap('t1', ['2026-12-01', '2026-12-03', '2026-12-05']);
  assert.deepEqual(streakInfo(tr, emap, '2026-12-06'), { count: 3, unit: 'times' });
  assert.equal(nextDueIn(tr, emap, '2026-12-06'), 1);
  assert.equal(nextDueIn(tr, emap, '2026-12-07'), 0);
});

test('rolling interval tracker shifts next due based on last completion', () => {
  const tr = { id: 't2', kind: 'check', createdAt: new Date(2026, 11, 1).getTime(), schedule: { type: 'interval', every: 3, anchor: '2026-12-01', rolling: true } };
  const emap = mkMap('t2', ['2026-12-02', '2026-12-05']);
  assert.equal(isDue(tr, '2026-12-06', emap), false);
  assert.equal(isDue(tr, '2026-12-07', emap), false);
  assert.equal(isDue(tr, '2026-12-08', emap), true);
  assert.equal(nextDueIn(tr, emap, '2026-12-06'), 2);
  assert.equal(streak(tr, emap, '2026-12-07'), 2);
  assert.equal(streak(tr, emap, '2026-12-09'), 0);
});

test('weekly quota tracker tracks period progress and consecutive weeks without penalizing off-days', () => {
  const tr = { id: 't3', kind: 'check', createdAt: new Date(2026, 10, 1).getTime(), schedule: { type: 'weekly', times: 3 } };
  // Week of 2026-11-23 (Mon-Sun): 3 done; Week of 2026-11-30: 3 done; Week of 2026-12-07: 1 done so far
  const emap = mkMap('t3', [
    '2026-11-23', '2026-11-25', '2026-11-28',
    '2026-12-01', '2026-12-03', '2026-12-06',
    '2026-12-08',
  ]);
  assert.equal(isDue(tr, '2026-12-09', emap), false);
  const prog = periodProgress(tr, emap, '2026-12-09');
  assert.equal(prog.done, 1);
  assert.equal(prog.target, 3);
  assert.equal(prog.met, false);
  // In-progress week doesn't break the 2-week streak
  assert.deepEqual(streakInfo(tr, emap, '2026-12-09'), { count: 2, unit: 'weeks' });

  // Ledger gives credit on logged days and doesn't penalize unlogged days
  const scores = dayScores('2026-12-07', '2026-12-09', { trackers: [tr], entries: [...emap.entries()].map(([id, value]) => ({ id, trackerId: 't3', date: id.split(':')[1], value })) });
  assert.equal(scores.get('2026-12-07'), 0);
  assert.ok(scores.get('2026-12-08') > 0);

  const st = trackerStats(tr, emap, '2026-11-23', '2026-12-06');
  assert.equal(st.rate, 1);
  assert.equal(st.doneDays, 6);
});

test('monthly quota tracker counts consecutive months', () => {
  const tr = { id: 't4', kind: 'check', createdAt: new Date(2026, 8, 1).getTime(), schedule: { type: 'monthly', times: 2 } };
  const emap = mkMap('t4', ['2026-10-05', '2026-10-20', '2026-11-02', '2026-11-18', '2026-12-03']);
  assert.deepEqual(streakInfo(tr, emap, '2026-12-10'), { count: 2, unit: 'months' });
  const prog = periodProgress(tr, emap, '2026-12-10');
  assert.equal(prog.done, 1);
  assert.equal(prog.target, 2);
});

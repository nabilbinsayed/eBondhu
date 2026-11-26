import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rangeFor, daySeries, summarize, trend, byWeekday, splitBy, trackerStats, deadlineStats } from './insights.js';
import { entryMap } from './stats.js';

const T = { id: 't1', kind: 'count', target: 10, createdAt: new Date(2026, 0, 1).getTime() };
const ctx = (entries, checkins = [], sessions = []) => ({ trackers: [T], entries, checkins, sessions, journal: [] });

test('running week compares with the same days of last week', () => {
  const r = rangeFor('week', 0, '2020-01-01', '2026-11-25'); // Wednesday
  assert.equal(r.from, '2026-11-23');
  assert.equal(r.len, 3);
  assert.deepEqual(r.prev, { from: '2026-11-16', to: '2026-11-18' });
  assert.equal(r.running, true);
});

test('month and year ranges', () => {
  const m = rangeFor('month', 0, '2020-01-01', '2026-03-10');
  assert.deepEqual(m.prev, { from: '2026-02-01', to: '2026-02-10' });
  const y = rangeFor('year', 0, '2020-01-01', '2026-11-25');
  assert.equal(y.len, 365);
  assert.equal(y.bucket, 'week');
  assert.equal(rangeFor('all', 0, '2026-11-20', '2026-11-25').prev, null);
  const short = rangeFor('year', 0, '2026-10-01', '2026-11-25');
  assert.equal(short.from, '2026-10-01');
  assert.equal(short.prev, null);
});

test('day series and summary', () => {
  const entries = [
    { trackerId: 't1', date: '2026-11-01', value: 12 },
    { trackerId: 't1', date: '2026-11-02', value: 4 },
  ];
  const rows = daySeries('2026-11-01', '2026-11-03', ctx(entries, [{ date: '2026-11-02', mood: 4, sleep: 7 }], [{ date: '2026-11-03', minutes: 50 }]));
  assert.deepEqual(rows.map((r) => r.done), [1, 0, 0]);
  const s = summarize(rows);
  assert.equal(s.logged, 3);
  assert.equal(Math.round(s.completion * 100), 33);
  assert.equal(s.focus, 50);
  assert.equal(s.mood, 4);
});

test('weekly trend sums focus into hours', () => {
  const rows = [
    { key: '2026-11-23', focus: 60 }, { key: '2026-11-24', focus: 30 }, { key: '2026-11-30', focus: 120 },
  ];
  assert.deepEqual(trend(rows, 'focus', 'week'), [{ key: '2026-11-23', value: 1.5 }, { key: '2026-11-30', value: 2 }]);
});

test('weekday pattern is Monday first', () => {
  const w = byWeekday([{ key: '2026-11-23', focus: 30 }, { key: '2026-11-29', focus: 90 }], 'focus');
  assert.equal(w[0].day, 1);
  assert.equal(w[0].value, 30);
  assert.equal(w[6].value, 90);
});

test('split comparison needs enough days on both sides', () => {
  const rows = [8, 8, 8, 5, 5, 5].map((sleep, i) => ({ sleep, mood: sleep > 6 ? 4 : 2, key: String(i) }));
  assert.deepEqual(splitBy(rows, (r) => r.sleep >= 7, 'mood'), { yes: 4, no: 2, nYes: 3, nNo: 3 });
  assert.equal(splitBy(rows.slice(0, 4), (r) => r.sleep >= 7, 'mood'), null);
});

test('tracker stats: rate, total and best streak', () => {
  const emap = entryMap([10, 11, 2, 15].map((v, i) => ({ trackerId: 't1', date: `2026-11-0${i + 1}`, value: v })));
  const s = trackerStats(T, emap, '2026-11-01', '2026-11-04');
  assert.equal(s.rate, 0.75);
  assert.equal(s.total, 38);
  assert.equal(s.best, 2);
});

test('deadlines on time', () => {
  const d = deadlineStats([
    { done: true, doneAt: new Date(2026, 10, 3).getTime(), due: '2026-11-05' },
    { done: true, doneAt: new Date(2026, 10, 8).getTime(), due: '2026-11-05' },
    { done: false, due: '2020-01-01' },
  ], '2026-11-01', '2026-11-30');
  assert.deepEqual(d, { finished: 2, onTime: 1, overdue: 1, open: 1 });
});

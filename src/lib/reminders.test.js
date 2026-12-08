import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseTime,
  isPastTime,
  shouldRemindCheckin,
  dueDeadlinesSummary,
  shouldRemindDeadlines,
} from './reminders.js';

test('parseTime and isPastTime handle valid and invalid clock strings', () => {
  assert.deepEqual(parseTime('09:30'), { hours: 9, minutes: 30 });
  assert.deepEqual(parseTime('21:00'), { hours: 21, minutes: 0 });
  assert.equal(parseTime('25:00'), null);
  assert.equal(parseTime('bad'), null);

  const evening = new Date(2026, 11, 8, 21, 5);
  assert.equal(isPastTime(evening, '21:00'), true);
  assert.equal(isPastTime(evening, '21:05'), true);
  assert.equal(isPastTime(evening, '21:30'), false);
});

test('shouldRemindCheckin fires once per day only when not yet checked in', () => {
  const now = new Date(2026, 11, 8, 21, 15);
  const base = { enabled: true, checkinEnabled: true, checkinTime: '21:00', lastCheckinDay: null };

  assert.equal(shouldRemindCheckin({ config: base, now, todayKey: '2026-12-08', hasCheckin: false }), true);
  assert.equal(shouldRemindCheckin({ config: base, now, todayKey: '2026-12-08', hasCheckin: true }), false);
  assert.equal(shouldRemindCheckin({ config: { ...base, lastCheckinDay: '2026-12-08' }, now, todayKey: '2026-12-08', hasCheckin: false }), false);
  assert.equal(shouldRemindCheckin({ config: { ...base, enabled: false }, now, todayKey: '2026-12-08', hasCheckin: false }), false);
  assert.equal(shouldRemindCheckin({ config: { ...base, checkinTime: '22:00' }, now, todayKey: '2026-12-08', hasCheckin: false }), false);
});

test('dueDeadlinesSummary and shouldRemindDeadlines count overdue, today, and tomorrow tasks', () => {
  const tasks = [
    { id: '1', due: '2026-12-07', done: false },
    { id: '2', due: '2026-12-08', done: false },
    { id: '3', due: '2026-12-09', done: false },
    { id: '4', due: '2026-12-12', done: false },
    { id: '5', due: '2026-12-08', done: true },
  ];
  const summary = dueDeadlinesSummary(tasks, '2026-12-08');
  assert.deepEqual(summary, { overdue: 1, dueToday: 1, dueTomorrow: 1, total: 3 });

  const morning = new Date(2026, 11, 8, 9, 10);
  const cfg = { enabled: true, deadlinesEnabled: true, deadlinesTime: '09:00', lastDeadlinesDay: null };
  assert.deepEqual(shouldRemindDeadlines({ config: cfg, now: morning, todayKey: '2026-12-08', tasks }), summary);
  assert.equal(shouldRemindDeadlines({ config: { ...cfg, lastDeadlinesDay: '2026-12-08' }, now: morning, todayKey: '2026-12-08', tasks }), null);
  assert.equal(shouldRemindDeadlines({ config: cfg, now: new Date(2026, 11, 8, 8, 0), todayKey: '2026-12-08', tasks }), null);
});

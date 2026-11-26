import { addDays, today, weekday, daysInRange, toKey } from './dates.js';

export const KINDS = ['check', 'number', 'count', 'duration', 'rating'];

export const isDue = (tracker, dateKey) =>
  !tracker.days?.length || tracker.days.includes(weekday(dateKey));

export function isDone(tracker, value) {
  if (value == null || value === '' || Number.isNaN(Number(value))) return false;
  const v = Number(value);
  if (tracker.kind === 'check') return v >= 1;
  if (tracker.target && tracker.kind !== 'rating') return v >= Number(tracker.target);
  return v > 0;
}

export const entryId = (trackerId, date) => `${trackerId}:${date}`;

/** Map "trackerId:date" -> value */
export function entryMap(entries) {
  const m = new Map();
  for (const e of entries) if (!e.deleted) m.set(entryId(e.trackerId, e.date), e.value);
  return m;
}

export function streak(tracker, emap, ref = today()) {
  let s = 0;
  let k = ref;
  // today counts if done, but an unfinished today doesn't break the streak
  if (!isDone(tracker, emap.get(entryId(tracker.id, k)))) k = addDays(k, -1);
  const born = tracker.createdAt ? toKey(new Date(tracker.createdAt)) : '0000-00-00';
  for (let i = 0; i < 730 && k >= born; i++, k = addDays(k, -1)) {
    if (!isDue(tracker, k)) continue;
    if (isDone(tracker, emap.get(entryId(tracker.id, k)))) s++;
    else break;
  }
  return s;
}

/**
 * Per-day score 0..1 for the ledger: share of due trackers done, with a small
 * floor for days that had any activity at all.
 */
export function dayScores(from, to, { trackers, entries, checkins = [], sessions = [], journal = [] }) {
  const emap = entryMap(entries);
  const active = new Set([...checkins, ...sessions, ...journal].map((r) => r.date));
  const out = new Map();
  for (const k of daysInRange(from, to)) {
    const due = trackers.filter((t) => !t.archived && isDue(t, k));
    const done = due.filter((t) => isDone(t, emap.get(entryId(t.id, k)))).length;
    const anyEntry = trackers.some((t) => emap.has(entryId(t.id, k)));
    let score = due.length ? done / due.length : 0;
    if (score === 0 && (anyEntry || active.has(k))) score = 0.15;
    out.set(k, score);
  }
  return out;
}

export const level = (score) => (score <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil(score * 4))));

export function sumBy(rows, fn) {
  return rows.reduce((a, r) => a + (Number(fn(r)) || 0), 0);
}

export function avg(nums) {
  const v = nums.filter((x) => x != null && !Number.isNaN(Number(x))).map(Number);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export function goalProgress(goal, { entries, sessions, trackers }) {
  const from = goal.startDate || '0000-00-00';
  const to = goal.endDate || '9999-12-31';
  let current = Number(goal.current) || 0;
  if (goal.source === 'tracker' && goal.trackerId) {
    const t = trackers.find((x) => x.id === goal.trackerId);
    const rows = entries.filter((e) => e.trackerId === goal.trackerId && e.date >= from && e.date <= to);
    current = t?.kind === 'check' ? rows.filter((e) => Number(e.value) >= 1).length : sumBy(rows, (e) => e.value);
  } else if (goal.source === 'focus') {
    const rows = sessions.filter((s) => s.date >= from && s.date <= to && (!goal.subjectId || s.subjectId === goal.subjectId));
    current = sumBy(rows, (s) => s.minutes) / 60;
  }
  const target = Number(goal.target) || 0;
  return { current, target, pct: target ? Math.min(1, current / target) : 0 };
}

/** Percent change helper; null when there's nothing to compare to. */
export function delta(cur, prev) {
  if (cur == null || prev == null) return null;
  return cur - prev;
}

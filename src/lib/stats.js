import { addDays, diffDays, today, weekday, daysInRange, toKey, startOfWeek, startOfMonth, periodRange } from './dates.js';

export const KINDS = ['check', 'number', 'count', 'duration', 'rating'];
export const SCHEDULE_TYPES = ['daily', 'weekdays', 'interval', 'weekly', 'monthly'];

export function normalizeSchedule(tracker) {
  const s = tracker?.schedule;
  if (s && SCHEDULE_TYPES.includes(s.type)) {
    if (s.type === 'weekdays') {
      const days = Array.isArray(s.days) ? [...new Set(s.days.map(Number).filter((d) => d >= 0 && d <= 6))] : [];
      if (!days.length || days.length === 7) return { type: 'daily' };
      return { type: 'weekdays', days };
    }
    if (s.type === 'interval') {
      const every = Math.max(2, Math.min(90, Math.round(Number(s.every) || 2)));
      const anchor = s.anchor || (tracker?.createdAt ? toKey(new Date(tracker.createdAt)) : today());
      return { type: 'interval', every, anchor, rolling: !!s.rolling };
    }
    if (s.type === 'weekly') {
      const times = Math.max(1, Math.min(7, Math.round(Number(s.times) || 3)));
      return times === 7 ? { type: 'daily' } : { type: 'weekly', times };
    }
    if (s.type === 'monthly') {
      const times = Math.max(1, Math.min(31, Math.round(Number(s.times) || 4)));
      return { type: 'monthly', times };
    }
    return { type: 'daily' };
  }
  if (Array.isArray(tracker?.days) && tracker.days.length && tracker.days.length < 7) {
    return { type: 'weekdays', days: tracker.days };
  }
  return { type: 'daily' };
}

export function isQuotaSchedule(tracker) {
  const t = normalizeSchedule(tracker).type;
  return t === 'weekly' || t === 'monthly';
}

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

/**
 * Whether a tracker is explicitly scheduled on `dateKey`.
 * Quota trackers (X/week, X/month) return false here so individual off-days
 * are never penalized in daily completion denominators.
 */
export function isDue(tracker, dateKey, emap = null) {
  const s = normalizeSchedule(tracker);
  if (s.type === 'daily') return true;
  if (s.type === 'weekdays') return s.days.includes(weekday(dateKey));
  if (s.type === 'interval') {
    const diff = diffDays(dateKey, s.anchor);
    if (diff < 0) return false;
    if (!s.rolling || !emap) return diff % s.every === 0;
    for (let i = 1; i < s.every; i++) {
      if (isDone(tracker, emap.get(entryId(tracker.id, addDays(dateKey, -i))))) return false;
    }
    return true;
  }
  return false;
}

/** Days until next due date for interval trackers (0 if due today). */
export function nextDueIn(tracker, emap, dateKey = today()) {
  const s = normalizeSchedule(tracker);
  if (s.type !== 'interval') return isDue(tracker, dateKey, emap) ? 0 : null;
  if (isDone(tracker, emap?.get(entryId(tracker.id, dateKey)))) return s.every;
  const diff = diffDays(dateKey, s.anchor);
  if (diff < 0) return -diff;
  if (!s.rolling || !emap) {
    const rem = diff % s.every;
    return rem === 0 ? 0 : s.every - rem;
  }
  for (let i = 1; i < s.every; i++) {
    if (isDone(tracker, emap.get(entryId(tracker.id, addDays(dateKey, -i))))) {
      return s.every - i;
    }
  }
  return 0;
}

/** Progress within the current week/month for quota trackers. */
export function periodProgress(tracker, emap, dateKey = today()) {
  const s = normalizeSchedule(tracker);
  if (s.type !== 'weekly' && s.type !== 'monthly') return null;
  const period = s.type === 'weekly' ? 'week' : 'month';
  const { from, to } = periodRange(period, 0, dateKey);
  let done = 0;
  for (const k of daysInRange(from, to)) {
    if (isDone(tracker, emap.get(entryId(tracker.id, k)))) done++;
  }
  return { done, target: s.times, met: done >= s.times, period, from, to };
}

function rollingIntervalStreak(tracker, emap, every, ref) {
  const born = tracker.createdAt ? toKey(new Date(tracker.createdAt)) : '0000-00-00';
  let last = null;
  for (let i = 0; i < every; i++) {
    const k = addDays(ref, -i);
    if (k < born) break;
    if (isDone(tracker, emap.get(entryId(tracker.id, k)))) { last = k; break; }
  }
  if (!last) return 0;
  let count = 1;
  while (count < 730) {
    let prev = null;
    for (let i = 1; i <= every; i++) {
      const k = addDays(last, -i);
      if (k < born) break;
      if (isDone(tracker, emap.get(entryId(tracker.id, k)))) { prev = k; break; }
    }
    if (!prev) break;
    count++;
    last = prev;
  }
  return count;
}

function quotaStreak(tracker, emap, period, target, ref) {
  const born = tracker.createdAt ? toKey(new Date(tracker.createdAt)) : '0000-00-00';
  const bornStart = period === 'week' ? startOfWeek(born) : startOfMonth(born);
  const metIn = (offset) => {
    const { from, to } = periodRange(period, offset, ref);
    if (to < bornStart) return null;
    let done = 0;
    for (const k of daysInRange(from, to)) {
      if (isDone(tracker, emap.get(entryId(tracker.id, k)))) done++;
    }
    return done >= target;
  };
  let offset = metIn(0) ? 0 : -1;
  let count = 0;
  for (let i = 0; i < 120; i++, offset--) {
    const m = metIn(offset);
    if (!m) break;
    count++;
  }
  return count;
}

export function streakInfo(tracker, emap, ref = today()) {
  const s = normalizeSchedule(tracker);
  if (s.type === 'weekly') return { count: quotaStreak(tracker, emap, 'week', s.times, ref), unit: 'weeks' };
  if (s.type === 'monthly') return { count: quotaStreak(tracker, emap, 'month', s.times, ref), unit: 'months' };
  if (s.type === 'interval' && s.rolling) return { count: rollingIntervalStreak(tracker, emap, s.every, ref), unit: 'times' };

  let count = 0;
  let k = ref;
  // today counts if done, but an unfinished today doesn't break the streak
  if (!isDone(tracker, emap.get(entryId(tracker.id, k)))) k = addDays(k, -1);
  const born = tracker.createdAt ? toKey(new Date(tracker.createdAt)) : '0000-00-00';
  for (let i = 0; i < 730 && k >= born; i++, k = addDays(k, -1)) {
    if (!isDue(tracker, k, emap)) continue;
    if (isDone(tracker, emap.get(entryId(tracker.id, k)))) count++;
    else break;
  }
  return { count, unit: s.type === 'interval' ? 'times' : 'days' };
}

export function streak(tracker, emap, ref = today()) {
  return streakInfo(tracker, emap, ref).count;
}

/**
 * Per-day score 0..1 for the ledger: share of due trackers done, with a small
 * floor for days that had any activity (including quota trackers or modules).
 */
export function dayScores(from, to, { trackers, entries, checkins = [], sessions = [], journal = [], extraActiveDays = [] }) {
  const emap = entryMap(entries);
  const active = new Set([...checkins, ...sessions, ...journal].map((r) => r.date));
  for (const d of extraActiveDays) if (d) active.add(d);
  const out = new Map();
  for (const k of daysInRange(from, to)) {
    const live = trackers.filter((t) => !t.archived);
    const due = live.filter((t) => isDue(t, k, emap));
    const done = due.filter((t) => isDone(t, emap.get(entryId(t.id, k)))).length;
    const quotaDone = live.filter((t) => isQuotaSchedule(t) && isDone(t, emap.get(entryId(t.id, k)))).length;
    const anyEntry = live.some((t) => emap.has(entryId(t.id, k)));
    let score = due.length ? Math.min(1, (done + quotaDone * 0.5) / due.length) : (quotaDone > 0 ? Math.min(1, quotaDone * 0.5) : 0);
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

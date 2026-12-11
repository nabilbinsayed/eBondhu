// Analysis for the dashboard. Pure functions over plain records, so they're
// easy to test and cheap enough to run on every render of a year of data.

import { addDays, daysInRange, diffDays, periodRange, startOfWeek, startOfMonth, today, toKey, weekday } from './dates.js';
import { entryMap, entryId, isDone, isDue, isQuotaSchedule, normalizeSchedule, avg, sumBy } from './stats.js';

export const RANGES = ['week', 'month', 'quarter', 'year', 'all'];

/**
 * Current and comparison ranges. A running period is compared with the same
 * number of days of the one before, so a Tuesday isn't judged against a full week.
 */
export function rangeFor(kind, offset = 0, firstDate = today(), ref = today()) {
  let from, to, bucket;
  if (kind === 'week' || kind === 'month') {
    ({ from, to } = periodRange(kind, offset, ref));
    bucket = 'day';
  } else if (kind === 'quarter') {
    to = ref; from = addDays(ref, -89); bucket = 'week';
  } else if (kind === 'year') {
    to = ref; from = addDays(ref, -364); bucket = 'week';
  } else {
    to = ref; from = firstDate < ref ? firstDate : ref;
    bucket = diffDays(to, from) > 180 ? 'month' : diffDays(to, from) > 45 ? 'week' : 'day';
  }
  // Rolling ranges start no earlier than the first thing ever recorded, so
  // averages and "days logged" aren't diluted by days before you started
  let clipped = false;
  if ((kind === 'quarter' || kind === 'year') && firstDate > from) { from = firstDate; clipped = true; }
  const end = to > ref ? ref : to;
  const len = diffDays(end, from) + 1;
  let prev = null;
  if (kind !== 'all' && !clipped) {
    const fullLen = diffDays(to, from) + 1;
    const pFrom = kind === 'month' ? periodRange('month', offset - 1, ref).from : addDays(from, -fullLen);
    prev = { from: pFrom, to: addDays(pFrom, len - 1) };
    // Nothing to compare with if the previous period is from before you started
    if (prev.to < firstDate) prev = null;
  }
  return { from, to, end, len, bucket, prev, running: to > ref };
}

/** One row per day with everything the dashboard needs. */
export function daySeries(from, to, { trackers, entries, checkins, sessions, journal, emap = entryMap(entries) }) {
  const ci = new Map(checkins.map((c) => [c.date, c]));
  const focusBy = new Map();
  for (const s of sessions) if (s.date >= from && s.date <= to) focusBy.set(s.date, (focusBy.get(s.date) || 0) + (Number(s.minutes) || 0));
  const wrote = new Set(journal.filter((j) => j.date >= from && j.date <= to).map((j) => j.date));
  const live = trackers.filter((t) => !t.archived);
  return daysInRange(from, to).map((key) => {
    const born = (t) => !t.createdAt || toKey(new Date(t.createdAt)) <= key || emap.has(entryId(t.id, key));
    const due = live.filter((t) => isDue(t, key, emap) && born(t));
    const done = due.filter((t) => isDone(t, emap.get(entryId(t.id, key)))).length;
    const c = ci.get(key);
    const focus = focusBy.get(key) || 0;
    const anyEntry = live.some((t) => emap.has(entryId(t.id, key)));
    return {
      key,
      due: due.length,
      done,
      completion: due.length ? done / due.length : null,
      focus,
      mood: c?.mood ?? null,
      energy: c?.energy ?? null,
      sleep: c?.sleep === '' ? null : c?.sleep ?? null,
      journal: wrote.has(key),
      logged: anyEntry || !!c || focus > 0 || wrote.has(key),
    };
  });
}

export function summarize(rows) {
  if (!rows.length) return null;
  const withDue = rows.filter((r) => r.due);
  return {
    days: rows.length,
    logged: rows.filter((r) => r.logged).length,
    completion: withDue.length ? sumBy(withDue, (r) => r.done) / sumBy(withDue, (r) => r.due) : null,
    focus: sumBy(rows, (r) => r.focus),
    focusDays: rows.filter((r) => r.focus > 0).length,
    mood: avg(rows.map((r) => r.mood)),
    energy: avg(rows.map((r) => r.energy)),
    sleep: avg(rows.map((r) => r.sleep)),
    journalDays: rows.filter((r) => r.journal).length,
    perfect: withDue.filter((r) => r.done >= r.due).length,
  };
}

const bucketKey = (key, bucket) => (bucket === 'week' ? startOfWeek(key) : bucket === 'month' ? startOfMonth(key) : key);

/** Group daily rows into day/week/month points for a trend chart. */
export function trend(rows, field, bucket) {
  const groups = new Map();
  for (const r of rows) {
    const k = bucketKey(r.key, bucket);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  return [...groups.entries()].map(([key, rs]) => {
    let value;
    if (field === 'focus') value = bucket === 'day' ? rs[0].focus : sumBy(rs, (r) => r.focus) / 60;
    else if (field === 'completion') {
      const d = rs.filter((r) => r.due);
      value = d.length ? Math.round((sumBy(d, (r) => r.done) / sumBy(d, (r) => r.due)) * 100) : null;
    } else value = avg(rs.map((r) => r[field]));
    return { key, value: value == null ? null : Math.round(value * 10) / 10 };
  });
}

/** Average of a field by weekday, Monday first. */
export function byWeekday(rows, field) {
  const out = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ day: d, values: [] }));
  for (const r of rows) {
    const v = field === 'completion' ? r.completion : r[field];
    if (v == null) continue;
    out.find((x) => x.day === weekday(r.key)).values.push(v);
  }
  return out.map((x) => ({ day: x.day, value: avg(x.values), n: x.values.length }));
}

/** Compare a field on days that pass a test vs days that don't. */
export function splitBy(rows, test, field, minDays = 3) {
  const yes = rows.filter((r) => r[field] != null && test(r));
  const no = rows.filter((r) => r[field] != null && !test(r));
  if (yes.length < minDays || no.length < minDays) return null;
  return { yes: avg(yes.map((r) => r[field])), no: avg(no.map((r) => r[field])), nYes: yes.length, nNo: no.length };
}

export function trackerStats(tracker, emap, from, to) {
  const days = daysInRange(from, to).filter((k) => k <= today());
  const born = tracker.createdAt ? toKey(new Date(tracker.createdAt)) : '0000-00-00';
  const sched = normalizeSchedule(tracker);
  const values = days.map((k) => emap.get(entryId(tracker.id, k))).filter((v) => v != null).map(Number);

  if (isQuotaSchedule(tracker)) {
    const activeDays = days.filter((k) => k >= born || emap.has(entryId(tracker.id, k)));
    const doneDays = activeDays.filter((k) => isDone(tracker, emap.get(entryId(tracker.id, k))));
    const periodLen = sched.type === 'weekly' ? 7 : 30;
    const expected = activeDays.length ? Math.max(1, Math.round((activeDays.length / periodLen) * sched.times)) : 0;
    return {
      rate: expected ? Math.min(1, doneDays.length / expected) : null,
      doneDays: doneDays.length,
      dueDays: expected,
      total: tracker.kind === 'check' ? doneDays.length : values.reduce((a, b) => a + b, 0),
      average: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null,
      best: doneDays.length,
    };
  }

  const due = days.filter((k) => isDue(tracker, k, emap) && (k >= born || emap.has(entryId(tracker.id, k))));
  const doneDays = due.filter((k) => isDone(tracker, emap.get(entryId(tracker.id, k))));
  let best = 0, cur = 0;
  for (const k of due) { if (isDone(tracker, emap.get(entryId(tracker.id, k)))) { cur++; best = Math.max(best, cur); } else cur = 0; }
  return {
    rate: due.length ? doneDays.length / due.length : null,
    doneDays: doneDays.length,
    dueDays: due.length,
    total: tracker.kind === 'check' ? doneDays.length : values.reduce((a, b) => a + b, 0),
    average: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null,
    best,
  };
}

/** Deadlines finished in the range, and how many of them on time. */
export function deadlineStats(tasks, from, to) {
  const finished = tasks.filter((x) => x.done && x.doneAt && toKey(new Date(x.doneAt)) >= from && toKey(new Date(x.doneAt)) <= to);
  const onTime = finished.filter((x) => !x.due || toKey(new Date(x.doneAt)) <= x.due);
  const overdue = tasks.filter((x) => !x.done && x.due && x.due < today());
  return { finished: finished.length, onTime: onTime.length, overdue: overdue.length, open: tasks.filter((x) => !x.done).length };
}

/** The earliest date anything was recorded, so "All time" has a start. */
export function firstDate(...collections) {
  let min = today();
  for (const rows of collections) for (const r of rows) {
    const k = r.date || (r.createdAt ? toKey(new Date(r.createdAt)) : null);
    if (k && k < min) min = k;
  }
  return min;
}

// Local-calendar date helpers. Dates are stored as 'YYYY-MM-DD' in the
// user's own timezone, never sliced from an ISO (UTC) string.

const pad = (n) => String(n).padStart(2, '0');

export function toKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const today = () => toKey(new Date());

export function addDays(key, n) {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export function diffDays(a, b) {
  return Math.round((fromKey(a) - fromKey(b)) / 86400000);
}

/** Monday-based start of week. */
export function startOfWeek(key) {
  const d = fromKey(key);
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return toKey(d);
}

export function startOfMonth(key) {
  return key.slice(0, 8) + '01';
}

export function daysInRange(from, to) {
  const out = [];
  for (let k = from; k <= to; k = addDays(k, 1)) out.push(k);
  return out;
}

/** Inclusive range for a period ending today: 'week' | 'month'. */
export function periodRange(period, offset = 0, ref = today()) {
  if (period === 'week') {
    const from = addDays(startOfWeek(ref), offset * 7);
    return { from, to: addDays(from, 6) };
  }
  const d = fromKey(startOfMonth(ref));
  d.setMonth(d.getMonth() + offset);
  const from = toKey(d);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return { from, to: toKey(end) };
}

export const weekday = (key) => fromKey(key).getDay();

// A small iCalendar (RFC 5545) reader: enough for Google, Outlook and Apple
// calendar feeds. Reads events, time zones (through Intl), all-day events,
// repeating events (RRULE with EXDATE), and single changed or cancelled
// occurrences of a repeating event (RECURRENCE-ID).

const DAY = 86400000;
const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

// ── Lines and properties ────────────────────────────────────────

function unescapeText(v) {
  return v.replace(/\\([\\;,nN])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
}

function parseLine(line) {
  // NAME;PARAM=VALUE;PARAM="quoted:value":the value
  let i = 0, q = false;
  for (; i < line.length; i++) {
    const c = line[i];
    if (c === '"') q = !q;
    else if (c === ':' && !q) break;
  }
  const head = line.slice(0, i);
  const value = line.slice(i + 1);
  const [name, ...rest] = head.split(';');
  const params = {};
  for (const p of rest) {
    const eq = p.indexOf('=');
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, '');
  }
  return { name: name.toUpperCase(), params, value };
}

// ── Times ───────────────────────────────────────────────────────

const fmtCache = new Map();
function tzOffset(tz, ms) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
    fmtCache.set(tz, f);
  }
  const p = {};
  for (const { type, value } of f.formatToParts(ms)) p[type] = Number(value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

const validTz = new Map();
function knownTz(tz) {
  if (!tz) return false;
  if (!validTz.has(tz)) {
    try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); validTz.set(tz, true); } catch { validTz.set(tz, false); }
  }
  return validTz.get(tz);
}

/** Wall-clock time in a zone ('UTC', an IANA name, or null for local) to epoch ms. */
export function wallToMs(w, tz) {
  const guess = Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi, w.s);
  if (tz === 'UTC') return guess;
  if (!knownTz(tz)) return new Date(w.y, w.m - 1, w.d, w.h, w.mi, w.s).getTime();
  let ms = guess - tzOffset(tz, guess);
  const again = guess - tzOffset(tz, ms);
  if (again !== ms) ms = again;
  return ms;
}

function parseTime(prop) {
  const v = prop.value.trim();
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(v);
  if (!m) return null;
  const allDay = !m[4] || prop.params.VALUE === 'DATE';
  const w = { y: +m[1], m: +m[2], d: +m[3], h: allDay ? 0 : +m[4], mi: allDay ? 0 : +m[5], s: allDay ? 0 : +(m[6] || 0) };
  const tz = allDay ? null : m[7] ? 'UTC' : prop.params.TZID || null;
  return { w, tz, allDay };
}

function parseDuration(v) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v || '');
  if (!m) return null;
  const ms = ((+m[2] || 0) * 7 * DAY) + ((+m[3] || 0) * DAY) + ((+m[4] || 0) * 3600000) + ((+m[5] || 0) * 60000) + ((+m[6] || 0) * 1000);
  return m[1] === '-' ? -ms : ms;
}

function parseRule(v) {
  const r = {};
  for (const part of v.split(';')) {
    const [k, val] = part.split('=');
    if (k && val) r[k.toUpperCase()] = val;
  }
  if (!r.FREQ) return null;
  const nums = (s) => (s ? s.split(',').map(Number).filter((x) => !Number.isNaN(x)) : null);
  return {
    freq: r.FREQ,
    interval: Math.max(1, Number(r.INTERVAL) || 1),
    count: r.COUNT ? Number(r.COUNT) : null,
    until: r.UNTIL ? parseTime({ value: r.UNTIL, params: {} }) : null,
    byday: r.BYDAY ? r.BYDAY.split(',').map((x) => {
      const m = /^([+-]?\d+)?([A-Z]{2})$/.exec(x.trim());
      return m ? { n: m[1] ? Number(m[1]) : 0, wd: WEEKDAYS.indexOf(m[2]) } : null;
    }).filter((x) => x && x.wd >= 0) : null,
    bymonthday: nums(r.BYMONTHDAY),
    bymonth: nums(r.BYMONTH),
  };
}

// ── Parse ───────────────────────────────────────────────────────

/**
 * Parse calendar text into plain event records (safe to store as JSON).
 * Returns { name, events }.
 */
export function parseICS(text) {
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('not-ical');
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const events = [];
  let name = '';
  let ev = null, depth = 0;
  for (const raw of lines) {
    if (!raw) continue;
    const p = parseLine(raw);
    if (p.name === 'BEGIN') {
      if (p.value.toUpperCase() === 'VEVENT' && !ev) { ev = { exdates: [] }; depth = 0; }
      else if (ev) depth++;
      continue;
    }
    if (p.name === 'END') {
      if (ev && depth > 0) depth--;
      else if (ev && p.value.toUpperCase() === 'VEVENT') {
        if (ev.start) events.push(ev);
        ev = null;
      }
      continue;
    }
    if (!ev) {
      if (p.name === 'X-WR-CALNAME') name = unescapeText(p.value);
      continue;
    }
    if (depth > 0) continue; // inside VALARM and the like
    switch (p.name) {
      case 'UID': ev.uid = p.value; break;
      case 'SUMMARY': ev.title = unescapeText(p.value); break;
      case 'LOCATION': ev.location = unescapeText(p.value); break;
      case 'DESCRIPTION': ev.description = unescapeText(p.value).slice(0, 500); break;
      case 'STATUS': ev.cancelled = p.value.toUpperCase() === 'CANCELLED'; break;
      case 'DTSTART': ev.start = parseTime(p); break;
      case 'DTEND': ev.end = parseTime(p); break;
      case 'DURATION': ev.duration = parseDuration(p.value); break;
      case 'RRULE': ev.rule = parseRule(p.value); break;
      case 'RECURRENCE-ID': ev.recurrenceId = parseTime(p); break;
      case 'EXDATE':
        for (const v of p.value.split(',')) {
          const x = parseTime({ value: v, params: p.params });
          if (x) ev.exdates.push(x);
        }
        break;
      default: break;
    }
  }
  return { name, events };
}

// ── Expand into occurrences ─────────────────────────────────────

const pad = (n) => String(n).padStart(2, '0');
const dateKey = (w) => `${w.y}-${pad(w.m)}-${pad(w.d)}`;
// Plain calendar dates as UTC midnights, so day arithmetic never meets DST.
const dayNum = (y, m, d) => Date.UTC(y, m - 1, d) / DAY;
const fromDayNum = (n) => { const x = new Date(n * DAY); return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() }; };
const weekdayOf = (n) => new Date(n * DAY).getUTCDay();
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

const toMs = (t) => (t.allDay ? new Date(t.w.y, t.w.m - 1, t.w.d).getTime() : wallToMs(t.w, t.tz));

/** Days (as day numbers) in a month that match BYDAY / BYMONTHDAY, or the fallback day. */
function monthDays(y, m, rule, fallbackDay) {
  const dim = daysInMonth(y, m);
  const first = dayNum(y, m, 1);
  let out = [];
  if (rule.bymonthday) {
    for (const d of rule.bymonthday) {
      const day = d > 0 ? d : dim + d + 1;
      if (day >= 1 && day <= dim) out.push(first + day - 1);
    }
  } else if (rule.byday) {
    for (const { n, wd } of rule.byday) {
      const all = [];
      for (let i = 0; i < dim; i++) if (weekdayOf(first + i) === wd) all.push(first + i);
      if (!n) out.push(...all);
      else { const x = n > 0 ? all[n - 1] : all[all.length + n]; if (x !== undefined) out.push(x); }
    }
  } else if (fallbackDay <= dim) {
    out.push(first + fallbackDay - 1);
  }
  out = [...new Set(out)].sort((a, b) => a - b);
  return out;
}

/** Dates (day numbers) of a repeating event, in order, until `lastDay`. */
function* ruleDays(start, rule, lastDay) {
  const s = start.w;
  const startDay = dayNum(s.y, s.m, s.d);
  const keep = (n) => {
    const x = fromDayNum(n);
    if (rule.bymonth && !rule.bymonth.includes(x.m)) return false;
    return true;
  };
  const MAX = 20000;
  if (rule.freq === 'DAILY') {
    for (let i = 0, n = startDay; i < MAX && n <= lastDay; i++, n += rule.interval) {
      if (rule.byday && !rule.byday.some((b) => b.wd === weekdayOf(n))) continue;
      if (rule.bymonthday && !rule.bymonthday.includes(fromDayNum(n).d)) continue;
      if (keep(n)) yield n;
    }
  } else if (rule.freq === 'WEEKLY') {
    const wds = rule.byday ? [...new Set(rule.byday.map((b) => b.wd))] : [weekdayOf(startDay)];
    const offs = wds.map((wd) => (wd + 6) % 7).sort((a, b) => a - b); // Monday first
    const monday = startDay - ((weekdayOf(startDay) + 6) % 7);
    for (let i = 0, w = monday; i < MAX && w <= lastDay; i++, w += 7 * rule.interval) {
      for (const o of offs) {
        const n = w + o;
        if (n < startDay || n > lastDay) continue;
        if (keep(n)) yield n;
      }
    }
  } else if (rule.freq === 'MONTHLY') {
    for (let i = 0; i < MAX; i += rule.interval) {
      const mm = s.m - 1 + i;
      const y = s.y + Math.floor(mm / 12), m = (mm % 12) + 1;
      if (dayNum(y, m, 1) > lastDay) break;
      for (const n of monthDays(y, m, rule, s.d)) if (n >= startDay && n <= lastDay && keep(n)) yield n;
    }
  } else if (rule.freq === 'YEARLY') {
    for (let i = 0; i < MAX; i += rule.interval) {
      const y = s.y + i;
      if (dayNum(y, 1, 1) > lastDay) break;
      const months = rule.bymonth || [s.m];
      for (const m of months) {
        const r = rule.byday || rule.bymonthday ? rule : { ...rule, byday: null, bymonthday: null };
        for (const n of monthDays(y, m, r, s.d)) if (n >= startDay && n <= lastDay) yield n;
      }
    }
  }
}

function lengthOf(ev) {
  if (ev.end) return Math.max(0, toMs(ev.end) - toMs(ev.start));
  if (ev.duration != null) return ev.duration;
  return ev.start.allDay ? DAY : 0;
}

function occurrence(ev, start, startMs, len, calId) {
  let endKey = null;
  if (start.allDay) {
    // All-day events end on the morning of their DTEND date (exclusive).
    const days = Math.max(1, Math.round(len / DAY));
    endKey = dateKey(fromDayNum(dayNum(start.w.y, start.w.m, start.w.d) + days));
  }
  return {
    id: `${calId || ''}:${ev.uid || ev.title}:${startMs}`,
    uid: ev.uid || '', calId: calId || null,
    title: ev.title || '', location: ev.location || '',
    allDay: !!start.allDay,
    start: startMs, end: startMs + len,
    day: start.allDay ? dateKey(start.w) : null, endDay: endKey,
  };
}

/**
 * Every occurrence that overlaps [from, to) (epoch ms), sorted by start.
 * `events` come from parseICS.
 */
export function expand(events, from, to, calId = null) {
  const out = [];
  const overrides = new Map(); // uid -> Set of replaced start ms
  for (const ev of events) {
    if (!ev.recurrenceId) continue;
    const set = overrides.get(ev.uid) || new Set();
    set.add(toMs(ev.recurrenceId));
    overrides.set(ev.uid, set);
  }
  const overlaps = (s, len) => s < to && s + Math.max(len, 1) > from;

  for (const ev of events) {
    if (ev.cancelled) continue;
    const len = lengthOf(ev);
    if (ev.recurrenceId || !ev.rule) {
      const s = toMs(ev.start);
      if (overlaps(s, len)) out.push(occurrence(ev, ev.start, s, len, calId));
      continue;
    }
    const skip = new Set(ev.exdates.map(toMs));
    for (const x of overrides.get(ev.uid) || []) skip.add(x);
    const rule = ev.rule;
    const untilMs = rule.until ? (rule.until.allDay ? toMs(rule.until) + DAY - 1 : toMs(rule.until)) : Infinity;
    const last = new Date(to + DAY);
    const lastDay = dayNum(last.getUTCFullYear(), last.getUTCMonth() + 1, last.getUTCDate()) + 1;
    let count = 0;
    for (const n of ruleDays(ev.start, rule, lastDay)) {
      const d = fromDayNum(n);
      const start = { ...ev.start, w: { ...ev.start.w, y: d.y, m: d.m, d: d.d } };
      const s = toMs(start);
      if (s > untilMs) break;
      if (rule.count != null && ++count > rule.count) break;
      if (skip.has(s)) continue;
      if (s >= to) break;
      if (overlaps(s, len)) out.push(occurrence(ev, start, s, len, calId));
    }
  }
  return out.sort((a, b) => a.start - b.start || a.title.localeCompare(b.title));
}

/** Does an occurrence fall on a local calendar day ('YYYY-MM-DD')? */
export function onDay(o, key) {
  if (o.allDay) return o.day <= key && key < o.endDay;
  const [y, m, d] = key.split('-').map(Number);
  const a = new Date(y, m - 1, d).getTime();
  const b = new Date(y, m - 1, d + 1).getTime();
  return o.start < b && Math.max(o.end, o.start + 1) > a;
}

// Calendar subscriptions: Google Calendar (its secret iCal address), Outlook,
// Apple, or a shared .ics file.
//
// The list of calendars is a synced record, so every device knows about them.
// Each device fetches the links itself and keeps the events in its own meta
// store: events never go into backups or sync bundles, and a link refreshes
// wherever eBondhu is open. Events from a file are stored in the synced record,
// since there is nothing to fetch.

import { useSyncExternalStore } from 'react';
import { db, save, setMeta, newId, onLocalChange } from './db.js';
import { httpFetch, isApp } from './platform.js';
import { parseICS, expand } from './ical.js';

export const CAL_ID = 'calendars';
export const CAL_COLORS = ['cal-1', 'cal-2', 'cal-3', 'cal-4', 'cal-5'];
const STALE = 30 * 60 * 1000;
const MAX_FILE_EVENTS = 3000;

// ── Store ───────────────────────────────────────────────────────

let state = { data: new Map(), refreshing: false, loaded: false };
const listeners = new Set();
const set = (patch) => { state = { ...state, ...patch }; listeners.forEach((fn) => fn()); };
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

async function loadCache() {
  if (state.loaded) return;
  const rows = await db.meta.where('key').startsWith('cal:').toArray();
  set({ data: new Map(rows.map((r) => [r.key.slice(4), r.value])), loaded: true });
}

async function putCache(id, value) {
  await setMeta(`cal:${id}`, value);
  const data = new Map(state.data);
  data.set(id, value);
  set({ data });
}

/** Fetched events and refresh state, shared by every screen. */
export function useCalendarData() {
  if (!state.loaded) loadCache().catch(() => {});
  return useSyncExternalStore(subscribe, () => state);
}

// ── Subscriptions ───────────────────────────────────────────────

export const calendarList = (profiles) => profiles?.find((p) => p.id === CAL_ID)?.list || [];

async function saveList(list) {
  const prev = await db.profile.get(CAL_ID);
  await save('profile', { ...(prev && !prev.deleted ? prev : {}), id: CAL_ID, list });
}

async function currentList() {
  const r = await db.profile.get(CAL_ID);
  return r && !r.deleted ? r.list || [] : [];
}

/** Turn what people paste into a fetchable link, or explain why it won't work. */
export function normalizeUrl(input) {
  let url = String(input || '').trim();
  if (/^webcals?:\/\//i.test(url)) url = url.replace(/^webcals?:/i, 'https:');
  if (!/^https?:\/\//i.test(url)) throw new Error('bad-url');
  // The page people open in the browser, not the calendar feed
  if (/calendar\.google\.com\/calendar\/(u\/\d+\/)?(r|embed)\b/i.test(url)) throw new Error('google-page');
  return url;
}

async function download(url) {
  let res;
  try {
    res = await httpFetch(url, { headers: { Accept: 'text/calendar, text/plain;q=0.8' } });
  } catch {
    throw new Error(isApp ? 'offline' : 'browser');
  }
  if (res.status === 404 || res.status === 401 || res.status === 403) throw new Error('gone');
  if (!res.ok) throw new Error('offline');
  return parseICS(await res.text());
}

const nextColor = (list) => CAL_COLORS.find((c) => !list.some((x) => x.color === c)) || CAL_COLORS[list.length % CAL_COLORS.length];

/** Add a calendar link. Fetches it first so a wrong link is caught right away. */
export async function addCalendarUrl(input, name) {
  const url = normalizeUrl(input);
  const parsed = await download(url);
  const list = await currentList();
  if (list.some((x) => x.url === url)) throw new Error('exists');
  const cal = { id: newId(), url, name: (name || '').trim() || parsed.name || 'Calendar', color: nextColor(list) };
  await putCache(cal.id, { fetched: Date.now(), events: parsed.events, error: null });
  await saveList([...list, cal]);
  return cal;
}

/** Add events from a .ics file. They sync like the rest of your data. */
export async function addCalendarFile(text, fallbackName) {
  const parsed = parseICS(text);
  const list = await currentList();
  const cal = {
    id: newId(), url: null, name: parsed.name || fallbackName || 'Calendar', color: nextColor(list),
    events: parsed.events.slice(0, MAX_FILE_EVENTS),
  };
  await saveList([...list, cal]);
  return cal;
}

export async function updateCalendar(id, patch) {
  const list = await currentList();
  await saveList(list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
}

export async function removeCalendar(id) {
  const list = await currentList();
  await saveList(list.filter((x) => x.id !== id));
  await db.meta.delete(`cal:${id}`);
  const data = new Map(state.data);
  data.delete(id);
  set({ data });
}

/** Refetch calendar links that are older than half an hour (or all, when forced). */
export async function refreshCalendars({ force = false } = {}) {
  await loadCache();
  if (state.refreshing) return;
  const list = (await currentList()).filter((x) => x.url);
  const due = list.filter((x) => force || !state.data.get(x.id) || Date.now() - (state.data.get(x.id).fetched || 0) > STALE);
  if (!due.length) return;
  set({ refreshing: true });
  try {
    await Promise.all(due.map(async (cal) => {
      const prev = state.data.get(cal.id);
      try {
        const parsed = await download(cal.url);
        await putCache(cal.id, { fetched: Date.now(), events: parsed.events, error: null });
      } catch (e) {
        // Keep the last good copy; just note the problem.
        await putCache(cal.id, { ...(prev || { events: [] }), fetched: prev?.fetched || 0, failedAt: Date.now(), error: e.message });
      }
    }));
  } finally {
    set({ refreshing: false });
  }
}

let started = false;
/** Load cached events and keep links fresh while the app is open. */
export function startCalendars() {
  if (started) return;
  started = true;
  refreshCalendars().catch(() => {});
  setInterval(() => refreshCalendars().catch(() => {}), STALE);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshCalendars().catch(() => {});
  });
  // A calendar added on another device arrives through sync: fetch it here too.
  let timer = null;
  onLocalChange(() => {
    clearTimeout(timer);
    timer = setTimeout(() => refreshCalendars().catch(() => {}), 1500);
  });
}

// ── Reading ─────────────────────────────────────────────────────

/** All occurrences between two epoch ms across calendars, with their colour and name. */
export function occurrences(list, data, from, to) {
  const out = [];
  for (const cal of list) {
    if (cal.hidden) continue;
    const events = cal.url ? data.get(cal.id)?.events : cal.events;
    if (!events?.length) continue;
    for (const o of expand(events, from, to, cal.id)) out.push({ ...o, color: cal.color, calName: cal.name });
  }
  return out.sort((a, b) => (b.allDay - a.allDay) || a.start - b.start);
}

export const eventCount = (cal, data) => (cal.url ? data.get(cal.id)?.events?.length : cal.events?.length) || 0;

// ── Events into deadlines ───────────────────────────────────────

// "CSE-311", "CSE 311" and "cse311" are the same course; "CSE-31" is not.
const codeRe = (code) => {
  const m = /^([a-z]+)[\s\-_.]*(\d+[a-z]?)$/i.exec(String(code).trim());
  return m ? new RegExp(`(^|[^a-z])${m[1]}[\\s\\-_.]*${m[2]}(?![0-9])`, 'i') : null;
};

/** Guess which course an event belongs to from its title, by course code. */
export function courseFor(o, subjects) {
  const title = o.title || '';
  return (subjects || []).find((s) => {
    if (!s.code || s.deleted || s.archived) return false;
    const re = codeRe(s.code);
    return re ? re.test(title) : title.toLowerCase().includes(s.code.toLowerCase());
  }) || null;
}

export function kindFor(title) {
  if (/\b(exam|ct|class test|quiz|test|mid|midterm|final|viva)\b/i.test(title)) return 'exam';
  if (/\b(assignment|report|submission|submit|project|homework|hw)\b/i.test(title)) return 'assignment';
  return 'task';
}

export const calendarErrorText = (t, code) => ({
  'bad-url': t('That doesn’t look like a calendar link. It should start with https:// or webcal://'),
  'google-page': t('That’s the link to the Google Calendar page. Use the secret address in iCal format instead.'),
  'not-ical': t('That link didn’t return a calendar. Check that you copied the iCal address.'),
  gone: t('The calendar wasn’t found. The link may have been reset; copy it again.'),
  browser: t('Browsers block calendar links from other sites. Use the desktop or phone app, or open a .ics file instead.'),
  offline: t('Couldn’t reach the calendar. Check your connection.'),
  exists: t('That calendar is already added.'),
}[code] || t('Couldn’t add that calendar.'));

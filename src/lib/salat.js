// Pure offline Salat tracking + astronomical solar prayer times for Bangladesh.
// Zero network calls, zero GPS/location permissions: user picks a city preset.

import { daysInRange, fromKey, weekday } from './dates.js';
import { save } from './db.js';
import { haptic } from './android.js';

export const WAQTS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const SALAT_STATUSES = ['prayed', 'jamaat', 'qaza'];

export const BD_CITIES = [
  { id: 'dhaka', name: 'Dhaka', bn: 'ঢাকা', lat: 23.8103, lng: 90.4125 },
  { id: 'chattogram', name: 'Chattogram', bn: 'চট্টগ্রাম', lat: 22.3569, lng: 91.7832 },
  { id: 'sylhet', name: 'Sylhet', bn: 'সিলেট', lat: 24.8949, lng: 91.8687 },
  { id: 'rajshahi', name: 'Rajshahi', bn: 'রাজশাহী', lat: 24.3745, lng: 88.6042 },
  { id: 'khulna', name: 'Khulna', bn: 'খুলনা', lat: 22.8456, lng: 89.5403 },
  { id: 'barishal', name: 'Barishal', bn: 'বরিশাল', lat: 22.701, lng: 90.3535 },
  { id: 'rangpur', name: 'Rangpur', bn: 'রংপুর', lat: 25.7439, lng: 89.2752 },
  { id: 'mymensingh', name: 'Mymensingh', bn: 'ময়মনসিংহ', lat: 24.7471, lng: 90.4203 },
  { id: 'cumilla', name: 'Cumilla', bn: 'কুমিল্লা', lat: 23.4607, lng: 91.1809 },
  { id: 'gazipur', name: 'Gazipur', bn: 'গাজীপুর', lat: 23.9999, lng: 90.4203 },
  { id: 'narayanganj', name: 'Narayanganj', bn: 'নারায়ণগঞ্জ', lat: 23.6238, lng: 90.5 },
  { id: 'coxsbazar', name: 'Cox’s Bazar', bn: 'কক্সবাজার', lat: 21.4272, lng: 92.0058 },
  { id: 'bogura', name: 'Bogura', bn: 'বগুড়া', lat: 24.8465, lng: 89.3773 },
  { id: 'jashore', name: 'Jashore', bn: 'যশোর', lat: 23.1664, lng: 89.2081 },
  { id: 'dinajpur', name: 'Dinajpur', bn: 'দিনাজপুর', lat: 25.6217, lng: 88.6355 },
  { id: 'noakhali', name: 'Noakhali', bn: 'নোয়াখালী', lat: 22.8696, lng: 91.0994 },
];

export const DEFAULT_SALAT_CFG = {
  city: 'dhaka',
  madhab: 'hanafi',
  showTimes: true,
  trackJamaat: true,
};

export function cityById(id) {
  return BD_CITIES.find((c) => c.id === id) || BD_CITIES[0];
}

// ── Solar math (Karachi method: Fajr 18°, Isha 18°; standard in Bangladesh) ──

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const dsin = (d) => Math.sin(d * RAD);
const dcos = (d) => Math.cos(d * RAD);
const dtan = (d) => Math.tan(d * RAD);
const dasin = (x) => Math.asin(Math.max(-1, Math.min(1, x))) * DEG;
const dacos = (x) => Math.acos(Math.max(-1, Math.min(1, x))) * DEG;
const datan = (x) => Math.atan(x) * DEG;
const datan2 = (y, x) => Math.atan2(y, x) * DEG;
const fixAngle = (a) => ((a % 360) + 360) % 360;
const fixHour = (h) => ((h % 24) + 24) % 24;

function julianDate(year, month, day) {
  let y = year;
  let m = month;
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = datan2(dcos(e) * dsin(L), dcos(L)) / 15;
  const decl = dasin(dsin(e) * dsin(L));
  const eqT = q / 15 - fixHour(RA);
  return { decl, eqT };
}

function hourAngle(angle, lat, decl) {
  const num = -dsin(angle) - dsin(lat) * dsin(decl);
  const den = dcos(lat) * dcos(decl);
  return dacos(num / den) / 15;
}

function minutesFromHours(h) {
  const total = Math.round(fixHour(h) * 60);
  return total % 1440;
}

export function formatMinutes24(mins) {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Compute offline prayer times (in minutes since midnight + HH:mm strings) for a local YYYY-MM-DD date.
 */
export function prayerTimesForDate(dateKey, opts = {}) {
  const city = opts.lat != null && opts.lng != null ? opts : cityById(opts.city || 'dhaka');
  const lat = city.lat;
  const lng = city.lng;
  const tz = opts.tzOffset ?? 6; // BST (UTC+6)
  const madhab = opts.madhab || 'hanafi';
  const fajrAngle = opts.fajrAngle ?? 18;
  const ishaAngle = opts.ishaAngle ?? 18;

  const d = fromKey(dateKey);
  const jd = julianDate(d.getFullYear(), d.getMonth() + 1, d.getDate()) - lng / (15 * 24);
  const { decl, eqT } = sunPosition(jd + 0.5);
  const midday = fixHour(12 - eqT);
  const shift = tz - lng / 15;

  const tFajr = midday - hourAngle(fajrAngle, lat, decl) + shift;
  const tSunrise = midday - hourAngle(0.833, lat, decl) + shift;
  const tDhuhr = midday + shift + 2 / 60; // 2-minute precautionary margin past zenith

  const shadowFactor = madhab === 'shafi' ? 1 : 2;
  const asrAlt = -datan(1 / (shadowFactor + dtan(Math.abs(lat - decl))));
  const tAsr = midday + hourAngle(asrAlt, lat, decl) + shift;

  const tMaghrib = midday + hourAngle(0.833, lat, decl) + shift + 2 / 60;
  const tIsha = midday + hourAngle(ishaAngle, lat, decl) + shift;

  const mins = {
    fajr: minutesFromHours(tFajr),
    sunrise: minutesFromHours(tSunrise),
    dhuhr: minutesFromHours(tDhuhr),
    asr: minutesFromHours(tAsr),
    maghrib: minutesFromHours(tMaghrib),
    isha: minutesFromHours(tIsha),
  };

  return {
    date: dateKey,
    isFriday: weekday(dateKey) === 5,
    minutes: mins,
    times: {
      fajr: formatMinutes24(mins.fajr),
      sunrise: formatMinutes24(mins.sunrise),
      dhuhr: formatMinutes24(mins.dhuhr),
      asr: formatMinutes24(mins.asr),
      maghrib: formatMinutes24(mins.maghrib),
      isha: formatMinutes24(mins.isha),
    },
  };
}

/** Identify current and upcoming waqt given computed prayerTimes and a Date instance. */
export function currentAndNextWaqt(pt, now = new Date()) {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const m = pt.minutes;
  if (nowMin < m.fajr) return { current: 'isha', next: 'fajr', minutesUntilNext: m.fajr - nowMin };
  if (nowMin < m.sunrise) return { current: 'fajr', next: 'dhuhr', minutesUntilNext: m.dhuhr - nowMin };
  if (nowMin < m.dhuhr) return { current: null, next: 'dhuhr', minutesUntilNext: m.dhuhr - nowMin };
  if (nowMin < m.asr) return { current: 'dhuhr', next: 'asr', minutesUntilNext: m.asr - nowMin };
  if (nowMin < m.maghrib) return { current: 'asr', next: 'maghrib', minutesUntilNext: m.maghrib - nowMin };
  if (nowMin < m.isha) return { current: 'maghrib', next: 'isha', minutesUntilNext: m.isha - nowMin };
  return { current: 'isha', next: 'fajr', minutesUntilNext: 1440 - nowMin + m.fajr };
}

export function waqtDoneCount(log) {
  if (!log?.waqts) return 0;
  return WAQTS.filter((w) => !!log.waqts[w]).length;
}

/** Period stats across [from, to] for Salat dashboard & weekly view. */
export function salatSummary(logs = [], from, to) {
  const byDate = new Map();
  for (const l of logs) if (!l.deleted) byDate.set(l.date || l.id, l);
  const days = daysInRange(from, to);
  const byWaqt = Object.fromEntries(WAQTS.map((w) => [w, { done: 0, jamaat: 0, qaza: 0, rate: 0 }]));
  let totalDone = 0;
  let totalJamaat = 0;
  let fullDays = 0;

  for (const k of days) {
    const log = byDate.get(k);
    let dayCount = 0;
    for (const w of WAQTS) {
      const st = log?.waqts?.[w];
      if (!st) continue;
      dayCount++;
      totalDone++;
      byWaqt[w].done++;
      if (st === 'jamaat') { byWaqt[w].jamaat++; totalJamaat++; }
      if (st === 'qaza') byWaqt[w].qaza++;
    }
    if (dayCount === 5) fullDays++;
  }

  for (const w of WAQTS) {
    byWaqt[w].rate = days.length ? byWaqt[w].done / days.length : 0;
  }

  const totalPossible = days.length * 5;
  return {
    days: days.length,
    totalDone,
    totalPossible,
    rate: totalPossible ? totalDone / totalPossible : 0,
    totalJamaat,
    fullDays,
    byWaqt,
  };
}

export function waqtLabel(t, w, isFriday = false) {
  if (w === 'dhuhr' && isFriday) return t('Jumu’ah');
  return {
    fajr: t('Fajr'),
    dhuhr: t('Dhuhr'),
    asr: t('Asr'),
    maghrib: t('Maghrib'),
    isha: t('Isha'),
  }[w];
}

export function formatTimeShort(hhmm, lang, n) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const h12 = h % 12 || 12;
  const mm = String(m).padStart(2, '0');
  if (lang === 'bn') {
    const nf2 = new Intl.NumberFormat('bn-BD', { minimumIntegerDigits: 2 });
    return `${n(h12)}:${nf2.format(m)}`;
  }
  return `${h12}:${mm} ${h >= 12 ? 'pm' : 'am'}`;
}

export async function cycleWaqtStatus(day, existingLog, waqt, trackJamaat) {
  haptic('light');
  const cur = existingLog?.waqts?.[waqt] || null;
  const order = trackJamaat ? [null, 'prayed', 'jamaat', 'qaza'] : [null, 'prayed', 'qaza'];
  const next = order[(order.indexOf(cur) + 1) % order.length];
  await save('salat_logs', {
    ...(existingLog || {}),
    id: day,
    date: day,
    waqts: { ...(existingLog?.waqts || {}), [waqt]: next },
  });
}

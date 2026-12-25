// Local reminders for daily check-ins, upcoming deadlines, and offline Salat waqts.
// Stored per device in localStorage so phone and laptop can have different schedules.

import { all } from './db.js';
import { today, addDays, diffDays } from './dates.js';
import { bn } from './bn.js';
import { resolveEnabledModules, isModuleEnabled } from './modules.js';
import { PROFILE_ID } from './program.js';
import { WAQTS, DEFAULT_SALAT_CFG, prayerTimesForDate } from './salat.js';
import {
  isAndroidBridge,
  checkAndroidPermissions,
  requestAndroidPermission,
  sendAndroidNotification,
  scheduleAndroidAlarms,
  cancelAndroidReminders,
} from './android.js';

const LS = 'eb.reminders';

const DEFAULTS = {
  enabled: false,
  checkinEnabled: true,
  checkinTime: '21:00',
  deadlinesEnabled: true,
  deadlinesTime: '09:00',
  salatEnabled: false,
  lastCheckinDay: null,
  lastDeadlinesDay: null,
};

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(LS)) }; } catch { return { ...DEFAULTS }; }
}

let cfg = load();
const subs = new Set();
const persist = () => { try { localStorage.setItem(LS, JSON.stringify(cfg)); } catch { /* ignore */ } };
const emit = () => subs.forEach((fn) => fn({ ...cfg }));

export const getRemindersConfig = () => ({ ...cfg });

export function updateRemindersConfig(patch) {
  cfg = { ...cfg, ...patch };
  persist();
  emit();
  syncAndroidAlarms().catch(() => {});
  return { ...cfg };
}

export function subscribeReminders(fn) {
  subs.add(fn);
  fn({ ...cfg });
  return () => subs.delete(fn);
}

// ── Pure schedule logic ─────────────────────────────────────────

export function parseTime(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
}

export function isPastTime(now, hhmm) {
  const parsed = parseTime(hhmm);
  if (!parsed) return false;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const targetMin = parsed.hours * 60 + parsed.minutes;
  return nowMin >= targetMin;
}

export function shouldRemindCheckin({ config, now, todayKey, hasCheckin }) {
  if (!config.enabled || !config.checkinEnabled) return false;
  if (hasCheckin) return false;
  if (config.lastCheckinDay === todayKey) return false;
  return isPastTime(now, config.checkinTime);
}

export function dueDeadlinesSummary(tasks, todayKey) {
  let overdue = 0;
  let dueToday = 0;
  let dueTomorrow = 0;
  for (const task of tasks || []) {
    if (!task || task.done || task.deleted || !task.due) continue;
    const d = diffDays(task.due, todayKey);
    if (d < 0) overdue += 1;
    else if (d === 0) dueToday += 1;
    else if (d === 1) dueTomorrow += 1;
  }
  return { overdue, dueToday, dueTomorrow, total: overdue + dueToday + dueTomorrow };
}

export function shouldRemindDeadlines({ config, now, todayKey, tasks }) {
  if (!config.enabled || !config.deadlinesEnabled) return null;
  if (config.lastDeadlinesDay === todayKey) return null;
  if (!isPastTime(now, config.deadlinesTime)) return null;
  const summary = dueDeadlinesSummary(tasks, todayKey);
  return summary.total > 0 ? summary : null;
}

function translateWith(lang, str, vars) {
  let out = lang === 'bn' ? (bn[str] ?? str) : str;
  if (vars) {
    const nf = new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-GB');
    for (const [k, v] of Object.entries(vars)) {
      out = out.replaceAll(`{${k}}`, typeof v === 'number' ? nf.format(v) : v);
    }
  }
  return out;
}

function currentLang() {
  try { return localStorage.getItem('eb.lang') || 'bn'; } catch { return 'bn'; }
}

function translate(str, vars) {
  return translateWith(currentLang(), str, vars);
}

function localTimestamp(dateKey, hours, minutes) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, hours, minutes, 0, 0).getTime();
}

/**
 * Pure alarm list builder for Android AlarmManager.
 * Schedules daily check-in, study deadlines (when Study is enabled & items exist),
 * and today + tomorrow's 5 offline Salat waqts (when Salat module + salatEnabled are on).
 */
export function buildUpcomingAlarms({
  config,
  now = new Date(),
  lang = 'bn',
  salatEnabled = false,
  salatCfg = DEFAULT_SALAT_CFG,
  hasStudy = false,
  tasks = [],
}) {
  const alarms = [];
  const nowMs = now.getTime();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const todayKey = `${y}-${m}-${d}`;
  const t = (s, vars) => translateWith(lang, s, vars);

  if (config?.enabled && config?.checkinEnabled) {
    const parsed = parseTime(config.checkinTime);
    if (parsed) {
      let at = localTimestamp(todayKey, parsed.hours, parsed.minutes);
      if (at <= nowMs + 5000) at += 86_400_000;
      alarms.push({
        id: 2101,
        triggerAt: at,
        channel: 'ebondhu_reminders',
        title: t('eBondhu · Daily check-in'),
        body: t('Take 10 seconds to log your mood, energy and today’s trackers.'),
        route: '#/',
        repeatDaily: true,
      });
    }
  }

  if (config?.enabled && config?.deadlinesEnabled && hasStudy) {
    const parsed = parseTime(config.deadlinesTime);
    const summary = dueDeadlinesSummary(tasks, todayKey);
    if (parsed && summary.total > 0) {
      let at = localTimestamp(todayKey, parsed.hours, parsed.minutes);
      if (at <= nowMs + 5000) at += 86_400_000;
      const parts = [];
      if (summary.overdue) parts.push(t('{n} overdue', { n: summary.overdue }));
      if (summary.dueToday) parts.push(t('{n} due today', { n: summary.dueToday }));
      if (summary.dueTomorrow) parts.push(t('{n} due tomorrow', { n: summary.dueTomorrow }));
      alarms.push({
        id: 2102,
        triggerAt: at,
        channel: 'ebondhu_reminders',
        title: t('eBondhu · Upcoming deadlines'),
        body: parts.join(' · '),
        route: '#/study',
        repeatDaily: true,
      });
    }
  }

  if (salatEnabled) {
    const days = [todayKey, addDays(todayKey, 1)];
    const waqtNames = {
      fajr: 'Fajr',
      dhuhr: 'Dhuhr',
      asr: 'Asr',
      maghrib: 'Maghrib',
      isha: 'Isha',
    };
    days.forEach((dayKey, dayIdx) => {
      const pt = prayerTimesForDate(dayKey, salatCfg || DEFAULT_SALAT_CFG);
      WAQTS.forEach((w, wIdx) => {
        const mins = pt.minutes[w];
        const hh = Math.floor(mins / 60) % 24;
        const mm = mins % 60;
        const at = localTimestamp(dayKey, hh, mm);
        if (at <= nowMs + 5000) return;
        const nameKey = w === 'dhuhr' && pt.isFriday ? 'Jumu’ah' : waqtNames[w];
        const name = t(nameKey);
        alarms.push({
          id: 2200 + dayIdx * 10 + wIdx,
          triggerAt: at,
          channel: 'ebondhu_salat',
          title: t('Salat · {w}', { w: name }),
          body: t('Time for {w}. Tap to log your prayer.', { w: name }),
          route: '#/salat',
          repeatDaily: false,
        });
      });
    });
  }

  return alarms;
}

// ── Notifications ───────────────────────────────────────────────

export function notificationsSupported() {
  if (isAndroidBridge()) return true;
  return typeof Notification !== 'undefined';
}

export function notificationPermission() {
  if (isAndroidBridge()) {
    const perms = checkAndroidPermissions();
    if (!perms) return 'default';
    return perms.notifications ? 'granted' : 'default';
  }
  return typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
}

export async function requestNotificationPermission() {
  if (isAndroidBridge()) {
    const perms = checkAndroidPermissions();
    if (perms?.notifications) return 'granted';
    requestAndroidPermission('notifications');
    // Re-check briefly after system dialog may finish (caller also listens to eb-android-perms).
    return new Promise((resolve) => {
      const finish = () => {
        cleanup();
        resolve(notificationPermission());
      };
      const timer = setTimeout(finish, 800);
      const cleanup = () => {
        clearTimeout(timer);
        window.removeEventListener('eb-android-perms', finish);
      };
      window.addEventListener('eb-android-perms', finish, { once: true });
    });
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendNotification(title, body, tag = 'eb-reminder', { channel = 'ebondhu_reminders', route = '#/', id = 1901 } = {}) {
  if (isAndroidBridge()) {
    return sendAndroidNotification({ id, channel, title, body, route });
  }
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
    new Notification(title, { body, icon: './favicon.svg', tag });
    return true;
  } catch {
    return false;
  }
}

export async function syncAndroidAlarms(now = new Date()) {
  if (!isAndroidBridge()) return 0;
  try {
    const profiles = await all('profile');
    const profile = profiles.find((p) => p.id === PROFILE_ID);
    const mods = resolveEnabledModules(profile);
    const hasStudy = isModuleEnabled(mods, 'study');
    const hasSalat = isModuleEnabled(mods, 'salat');
    const salatOn = hasSalat && !!cfg.salatEnabled;
    if (!cfg.enabled && !salatOn) {
      cancelAndroidReminders();
      return 0;
    }
    const tasks = hasStudy && cfg.enabled && cfg.deadlinesEnabled ? await all('tasks') : [];
    const salatCfg = { ...DEFAULT_SALAT_CFG, ...(profile?.salat || {}) };
    const alarms = buildUpcomingAlarms({
      config: cfg,
      now,
      lang: currentLang(),
      salatEnabled: salatOn,
      salatCfg,
      hasStudy,
      tasks,
    });
    if (!alarms.length) {
      cancelAndroidReminders();
      return 0;
    }
    scheduleAndroidAlarms(alarms);
    return alarms.length;
  } catch {
    return 0;
  }
}

export async function checkReminders(now = new Date()) {
  // On Android native builds, AlarmManager handles exact background delivery.
  if (isAndroidBridge()) return 0;
  if (!cfg.enabled) return 0;
  if (notificationPermission() !== 'granted') return 0;
  const todayKey = today();
  let sent = 0;

  if (cfg.checkinEnabled && cfg.lastCheckinDay !== todayKey && isPastTime(now, cfg.checkinTime)) {
    const checkins = await all('checkins');
    const hasCheckin = checkins.some((c) => c.id === todayKey || c.date === todayKey);
    if (shouldRemindCheckin({ config: cfg, now, todayKey, hasCheckin })) {
      if (sendNotification(
        translate('eBondhu · Daily check-in'),
        translate('Take 10 seconds to log your mood, energy and today’s trackers.'),
        `eb-checkin-${todayKey}`,
      )) {
        updateRemindersConfig({ lastCheckinDay: todayKey });
        sent += 1;
      }
    }
  }

  if (cfg.deadlinesEnabled && cfg.lastDeadlinesDay !== todayKey && isPastTime(now, cfg.deadlinesTime)) {
    const profiles = await all('profile');
    const mods = resolveEnabledModules(profiles.find((p) => p.id === PROFILE_ID));
    if (isModuleEnabled(mods, 'study')) {
      const tasks = await all('tasks');
      const summary = shouldRemindDeadlines({ config: cfg, now, todayKey, tasks });
      if (summary) {
        const parts = [];
        if (summary.overdue) parts.push(translate('{n} overdue', { n: summary.overdue }));
        if (summary.dueToday) parts.push(translate('{n} due today', { n: summary.dueToday }));
        if (summary.dueTomorrow) parts.push(translate('{n} due tomorrow', { n: summary.dueTomorrow }));
        if (sendNotification(
          translate('eBondhu · Upcoming deadlines'),
          parts.join(' · '),
          `eb-deadlines-${todayKey}`,
        )) {
          updateRemindersConfig({ lastDeadlinesDay: todayKey });
          sent += 1;
        }
      }
    }
  }

  return sent;
}

let started = false;
export function startReminders() {
  if (started) return;
  started = true;
  if (isAndroidBridge()) {
    setTimeout(() => { syncAndroidAlarms().catch(() => {}); }, 2500);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) syncAndroidAlarms().catch(() => {});
    });
    window.addEventListener('eb-android-perms', () => {
      syncAndroidAlarms().catch(() => {});
    });
    return;
  }
  setTimeout(() => { checkReminders().catch(() => {}); }, 5000);
  setInterval(() => { checkReminders().catch(() => {}); }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkReminders().catch(() => {});
  });
}

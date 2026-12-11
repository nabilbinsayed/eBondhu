// Local reminders for daily check-ins and upcoming deadlines.
// Stored per device in localStorage so phone and laptop can have different schedules.

import { all } from './db.js';
import { today, diffDays } from './dates.js';
import { bn } from './bn.js';
import { resolveEnabledModules, isModuleEnabled } from './modules.js';
import { PROFILE_ID } from './program.js';

const LS = 'eb.reminders';

const DEFAULTS = {
  enabled: false,
  checkinEnabled: true,
  checkinTime: '21:00',
  deadlinesEnabled: true,
  deadlinesTime: '09:00',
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

// ── Notifications ───────────────────────────────────────────────

export function notificationsSupported() {
  return typeof Notification !== 'undefined';
}

export function notificationPermission() {
  return notificationsSupported() ? Notification.permission : 'unsupported';
}

export async function requestNotificationPermission() {
  if (!notificationsSupported()) return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

function translate(str, vars) {
  let lang = 'bn';
  try { lang = localStorage.getItem('eb.lang') || 'bn'; } catch { /* default */ }
  let out = lang === 'bn' ? (bn[str] ?? str) : str;
  if (vars) {
    const nf = new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-GB');
    for (const [k, v] of Object.entries(vars)) {
      out = out.replaceAll(`{${k}}`, typeof v === 'number' ? nf.format(v) : v);
    }
  }
  return out;
}

export function sendNotification(title, body, tag = 'eb-reminder') {
  try {
    if (!notificationsSupported() || Notification.permission !== 'granted') return false;
    new Notification(title, { body, icon: './favicon.svg', tag });
    return true;
  } catch {
    return false;
  }
}

export async function checkReminders(now = new Date()) {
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
  setTimeout(() => { checkReminders().catch(() => {}); }, 5000);
  setInterval(() => { checkReminders().catch(() => {}); }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkReminders().catch(() => {});
  });
}

// Reminders service for daily-task notifications.
//
// Goals are tagged with an optional `remind_at` ISO-like time of day string
// ("HH:MM"). When the user grants notification permission, we walk every
// uncompleted daily goal and schedule a one-shot setTimeout that fires the
// Notification API at that time. We track the timer id per goal so we can
// cancel/reschedule as the user adds, edits, or completes tasks.

const TIMERS = new Map();      // goalId -> timeoutId
const PERMISSION_KEY = 'ebondhu_notification_permission';

export function getPermission() {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export async function requestPermission() {
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    localStorage.setItem(PERMISSION_KEY, result);
    return result;
  } catch {
    return 'denied';
  }
}

function fireNotification(goal) {
  if (typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification('eBondhu reminder 💚', {
      body: `Time for: ${goal.title}`,
      icon: '/favicon.ico',
      tag: `ebondhu-${goal.id}`
    });
  } catch (err) {
    console.error('Notification failed:', err);
  }
}

// Parse "HH:MM" into ms-until-fire for today (or tomorrow if already past).
function msUntil(remindAt, now = new Date()) {
  if (!remindAt || typeof remindAt !== 'string') return null;
  const [h, m] = remindAt.split(':').map(n => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  const target = new Date(now);
  target.setHours(h, m, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime() - now.getTime();
}

export function scheduleTaskReminder(goal) {
  cancelTaskReminder(goal.id);
  if (!goal || goal.type !== 'daily') return;
  if (goal.completed === 1) return;
  if (getPermission() !== 'granted') return;
  const ms = msUntil(goal.remind_at);
  if (ms == null) return;
  // Cap to 24h to avoid runaway timers across days.
  const safeMs = Math.min(ms, 24 * 60 * 60 * 1000);
  const id = setTimeout(() => fireNotification(goal), safeMs);
  TIMERS.set(goal.id, id);
}

export function cancelTaskReminder(goalId) {
  const id = TIMERS.get(goalId);
  if (id) {
    clearTimeout(id);
    TIMERS.delete(goalId);
  }
}

export function rescheduleAll(goals) {
  // Cancel everything currently scheduled.
  const scheduledIds = Array.from(TIMERS.keys());
  for (const id of scheduledIds) {
    cancelTaskReminder(id);
  }
  if (getPermission() !== 'granted') return;
  if (!Array.isArray(goals)) return;
  goals
    .filter(g => g && g.type === 'daily' && g.completed !== 1)
    .forEach(g => scheduleTaskReminder(g));
}
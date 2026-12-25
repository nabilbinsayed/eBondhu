// Safe wrapper around the native Android JavascriptInterface (window.EBondhuAndroid).
// All calls are clean no-ops on Web and Desktop.

function bridge() {
  if (typeof window === 'undefined') return null;
  return window.EBondhuAndroid || null;
}

export const isAndroidBridge = () => !!bridge();

export function syncSystemBars(isDark) {
  const b = bridge();
  if (!b || typeof b.setSystemBarStyle !== 'function') return;
  try { b.setSystemBarStyle(!!isDark); } catch { /* ignore */ }
}

export function syncInsets() {
  const b = bridge();
  if (!b || typeof b.syncInsets !== 'function') return;
  try { b.syncInsets(); } catch { /* ignore */ }
}

export function setKeepScreenOn(on) {
  const b = bridge();
  if (!b || typeof b.setKeepScreenOn !== 'function') return;
  try { b.setKeepScreenOn(!!on); } catch { /* ignore */ }
}

export function haptic(kind = 'light') {
  const b = bridge();
  if (!b || typeof b.haptic !== 'function') return;
  try { b.haptic(kind); } catch { /* ignore */ }
}

export function checkAndroidPermissions() {
  const b = bridge();
  if (!b || typeof b.checkPermissions !== 'function') return null;
  try { return JSON.parse(b.checkPermissions()); } catch { return null; }
}

export function requestAndroidPermission(kind) {
  const b = bridge();
  if (!b || typeof b.requestPermission !== 'function') return;
  try { b.requestPermission(kind); } catch { /* ignore */ }
}

export function sendAndroidNotification({ id = 1001, channel = 'ebondhu_reminders', title, body, route = '#/' }) {
  const b = bridge();
  if (!b || typeof b.sendNotification !== 'function') return false;
  try {
    b.sendNotification(Number(id) || 1001, channel, String(title || ''), String(body || ''), String(route || '#/'));
    return true;
  } catch {
    return false;
  }
}

export function scheduleAndroidAlarms(alarms) {
  const b = bridge();
  if (!b || typeof b.scheduleAlarms !== 'function') return false;
  try {
    b.scheduleAlarms(JSON.stringify(alarms || []));
    return true;
  } catch {
    return false;
  }
}

export function cancelAndroidReminders() {
  const b = bridge();
  if (!b || typeof b.cancelAllReminders !== 'function') return false;
  try {
    b.cancelAllReminders();
    return true;
  } catch {
    return false;
  }
}

export function getAndroidLockStats() {
  const b = bridge();
  if (!b || typeof b.getLockStats !== 'function') return { active: false, blockedCount: 0, endsAt: 0, lockEnabled: false };
  try {
    return JSON.parse(b.getLockStats());
  } catch {
    return { active: false, blockedCount: 0, endsAt: 0, lockEnabled: false };
  }
}

export function startAndroidSound(config) {
  const b = bridge();
  if (!b || typeof b.soundStart !== 'function') return false;
  try {
    b.soundStart(JSON.stringify(config || {}));
    return true;
  } catch {
    return false;
  }
}

export function updateAndroidSound(config) {
  const b = bridge();
  if (!b || typeof b.soundUpdate !== 'function') return false;
  try {
    b.soundUpdate(JSON.stringify(config || {}));
    return true;
  } catch {
    return false;
  }
}

export function stopAndroidSound() {
  const b = bridge();
  if (!b || typeof b.soundStop !== 'function') return false;
  try {
    b.soundStop();
    return true;
  } catch {
    return false;
  }
}

export function getAndroidSoundState() {
  const b = bridge();
  if (!b || typeof b.soundState !== 'function') return null;
  try {
    return JSON.parse(b.soundState());
  } catch {
    return null;
  }
}

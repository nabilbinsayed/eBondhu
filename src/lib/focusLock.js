// Device-local Focus Lock configuration, pure matching rules, and native bridge
// for Android (YPT-style app blocking) and Desktop (process watcher + browser guard).

import { isApp, hasFolders, invoke } from './platform.js';
import { getAndroidLockStats } from './android.js';

const LS_KEY = 'eb.focusLock';

export const DEFAULT_BLOCKED_DOMAINS = [
  'youtube.com',
  'facebook.com',
  'instagram.com',
  'tiktok.com',
  'reddit.com',
  'x.com',
];

export const DEFAULT_ANDROID_BLOCKED = [
  'com.instagram.android',
  'com.facebook.katana',
  'com.facebook.orca',
  'com.google.android.youtube',
  'com.zhiliaoapp.musically',
  'com.ss.android.ugc.trill',
  'com.reddit.frontpage',
  'com.twitter.android',
];

export const ANDROID_PRESETS = {
  social: [
    'com.instagram.android',
    'com.facebook.katana',
    'com.facebook.lite',
    'com.facebook.orca',
    'com.zhiliaoapp.musically',
    'com.ss.android.ugc.trill',
    'com.reddit.frontpage',
    'com.twitter.android',
    'com.snapchat.android',
    'com.whatsapp',
    'org.telegram.messenger',
  ],
  video: [
    'com.google.android.youtube',
    'com.netflix.mediaclient',
    'com.amazon.avod.thirdpartyclient',
    'tv.twitch.android.app',
    'com.spotify.music',
  ],
  essentials: [
    'com.android.calculator2',
    'com.google.android.calculator',
    'com.sec.android.app.popupcalculator',
    'com.android.deskclock',
    'com.google.android.deskclock',
    'com.google.android.dialer',
    'com.android.dialer',
    'com.google.android.apps.docs',
    'com.google.android.keep',
    'md.obsidian',
  ],
};

export const EMERGENCY_PACKAGES = new Set([
  'app.ebondhu',
  'com.android.dialer',
  'com.google.android.dialer',
  'com.samsung.android.dialer',
  'com.android.phone',
  'com.android.server.telecom',
  'com.android.emergency',
  'com.android.systemui',
  'com.android.inputmethod.latin',
  'com.google.android.inputmethod.latin',
]);

export const DEFAULT_ANDROID_ALLOWED = [
  'app.ebondhu',
  'com.android.calculator2',
  'com.google.android.calculator',
  'com.sec.android.app.popupcalculator',
  'com.android.deskclock',
  'com.google.android.deskclock',
];

export const STRICT_PHRASE = {
  en: 'I choose to end this focus session early',
  bn: 'আমি এখনই ফোকাস সেশন শেষ করতে চাই',
};

const DEFAULTS = {
  enabled: false,
  mode: 'blocklist', // 'blocklist' | 'allowlist'
  strict: false,
  strictModeType: 'phrase', // 'phrase' | 'cooldown'
  desktopAction: 'close', // 'close' | 'notify'
  desktopApps: [],
  blockedDomains: DEFAULT_BLOCKED_DOMAINS,
  androidPackages: DEFAULT_ANDROID_BLOCKED,
  androidAllowed: DEFAULT_ANDROID_ALLOWED,
};

export function normalizeDomain(input) {
  let s = String(input || '').trim().toLowerCase();
  if (!s) return null;
  s = s.replace(/^https?:\/\//, '');
  s = s.split(/[/?#]/)[0];
  s = s.split(':')[0];
  s = s.replace(/^www\./, '');
  if (!s || !s.includes('.') || /[^a-z0-9.-]/.test(s) || s.startsWith('.') || s.endsWith('.')) return null;
  return s;
}

export function matchesBlockedDomain(hostname, blockedDomains = []) {
  const host = normalizeDomain(hostname);
  if (!host) return false;
  for (const raw of blockedDomains) {
    const dom = normalizeDomain(raw);
    if (!dom) continue;
    if (host === dom || host.endsWith(`.${dom}`)) return true;
  }
  return false;
}

export function isPackageBlocked(pkg, cfg) {
  if (!pkg || !cfg?.enabled) return false;
  if (EMERGENCY_PACKAGES.has(pkg)) return false;
  if (cfg.mode === 'allowlist') {
    const allowed = new Set([...EMERGENCY_PACKAGES, ...(cfg.androidAllowed || [])]);
    return !allowed.has(pkg);
  }
  return (cfg.androidPackages || []).includes(pkg);
}

export function strictPhraseMatches(input, lang = 'en') {
  const expected = STRICT_PHRASE[lang === 'bn' ? 'bn' : 'en'];
  return String(input || '').trim().toLowerCase() === expected.toLowerCase();
}

export function canBypassFocusControl(strictActive) {
  return !strictActive;
}

export function getFocusLockConfig() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return { ...DEFAULTS };
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}

const subs = new Set();
export function subscribeFocusLock(fn) {
  subs.add(fn);
  fn(getFocusLockConfig());
  return () => subs.delete(fn);
}

export function updateFocusLockConfig(patch) {
  const next = { ...getFocusLockConfig(), ...patch };
  try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  subs.forEach((fn) => { try { fn(next); } catch { /* ignore */ } });
  return next;
}

// ── Platform capability & native bridges ────────────────────────

export const isAndroidNative = () => typeof window !== 'undefined' && !!window.EBondhuAndroid;
export const isDesktopNative = () => isApp && hasFolders;

export async function checkFocusLockPermissions() {
  if (isAndroidNative()) {
    try {
      return JSON.parse(window.EBondhuAndroid.checkPermissions());
    } catch {
      return { platform: 'android', usageStats: false, overlay: false, notifications: false, camera: false, exactAlarm: false, ready: false };
    }
  }
  if (isDesktopNative()) {
    return { platform: 'desktop', ready: true, extensionPort: 47831 };
  }
  return { platform: 'web', ready: false };
}

export async function requestFocusLockPermission(kind) {
  if (isAndroidNative()) {
    try { window.EBondhuAndroid.requestPermission(kind); } catch { /* ignore */ }
  }
}

export async function listLockableApps() {
  if (isAndroidNative()) {
    try {
      const rows = JSON.parse(window.EBondhuAndroid.listLaunchableApps());
      return Array.isArray(rows) ? rows : [];
    } catch {
      return [];
    }
  }
  if (isDesktopNative()) {
    try {
      const names = await invoke('focus_lock_list_apps');
      return Array.isArray(names) ? names.map((name) => ({ id: name, label: name })) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function getLockStats() {
  if (isAndroidNative()) return getAndroidLockStats();
  return { active: false, blockedCount: 0, endsAt: 0, lockEnabled: false };
}

export async function engageFocusLock({
  endsAt,
  label = '',
  phase = 'focus',
  lockEnabled = true,
  lang = 'bn',
  isDark = true,
  config = getFocusLockConfig(),
}) {
  if (isAndroidNative()) {
    try {
      window.EBondhuAndroid.startLock(JSON.stringify({
        endsAt,
        label,
        phase,
        lang,
        isDark: !!isDark,
        lockEnabled: !!lockEnabled && phase === 'focus',
        mode: config?.mode || 'blocklist',
        strict: !!config?.strict,
        blockedPackages: config?.androidPackages || [],
        allowedPackages: [...EMERGENCY_PACKAGES, ...(config?.androidAllowed || [])],
      }));
      return true;
    } catch {
      return false;
    }
  }
  if (!lockEnabled || phase !== 'focus') return false;
  if (isDesktopNative()) {
    try {
      await invoke('focus_lock_start', {
        config: {
          endsAt,
          label,
          action: config.desktopAction || 'close',
          blockedApps: config.desktopApps || [],
          blockedDomains: config.blockedDomains || [],
        },
      });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function releaseFocusLock() {
  if (isAndroidNative()) {
    try { window.EBondhuAndroid.stopLock(); } catch { /* ignore */ }
    return true;
  }
  if (isDesktopNative()) {
    try { await invoke('focus_lock_stop'); } catch { /* ignore */ }
    return true;
  }
  return false;
}

export async function updateTrayStatus(text) {
  if (!isDesktopNative()) return;
  try { await invoke('update_tray_status', { text }); } catch { /* ignore */ }
}

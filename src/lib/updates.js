/* global __APP_VERSION__ */
// Lightweight, privacy-friendly update checker using GitHub Releases.
// Makes a single anonymous GET request at most once every 24 hours inside
// the native app (web PWA updates automatically via its service worker).

import { httpFetch, isApp } from './platform.js';

export const REPO_URL = 'https://github.com/nabilbinsayed/eBondhu';
export const RELEASES_LATEST_URL = `${REPO_URL}/releases/latest`;
export const RELEASES_LATEST_API = 'https://api.github.com/repos/nabilbinsayed/eBondhu/releases/latest';
export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.3.1';

const CACHE_KEY = 'eb.updateCheck';
const DISMISS_KEY = 'eb.updateDismissed';
const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

export function parseVersion(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0];
  if (!/^\d+(?:\.\d+){0,2}$/.test(cleaned)) return null;
  const parts = cleaned.split('.').map(Number);
  while (parts.length < 3) parts.push(0);
  return parts;
}

export function compareVersions(a, b) {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

export function isNewerVersion(latest, current = APP_VERSION) {
  return compareVersions(latest, current) > 0;
}

export function downloadUrlFor(ua = typeof navigator !== 'undefined' ? navigator.userAgent : '', platform = typeof navigator !== 'undefined' ? navigator.platform : '') {
  const base = `${RELEASES_LATEST_URL}/download`;
  const s = `${ua} ${platform}`;
  if (/Android/i.test(s)) return `${base}/eBondhu-android.apk`;
  if (/Windows|Win32|Win64/i.test(s)) return `${base}/eBondhu-windows-x64-setup.exe`;
  if (/Mac|Darwin/i.test(s)) return `${base}/eBondhu-macos.dmg`;
  if (/Linux|X11/i.test(s)) return `${base}/eBondhu-linux-x86_64.AppImage`;
  return RELEASES_LATEST_URL;
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCache(data) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* private mode or quota */
  }
}

export function getDismissedVersion() {
  try {
    return localStorage.getItem(DISMISS_KEY) || '';
  } catch {
    return '';
  }
}

export function dismissUpdate(version) {
  try {
    if (version) localStorage.setItem(DISMISS_KEY, version);
  } catch {
    /* ignore */
  }
}

/**
 * Checks GitHub for a newer release.
 * Returns { status: 'update' | 'current' | 'error' | 'skipped', version, url }.
 */
export async function checkForUpdate({ force = false, currentVersion = APP_VERSION } = {}) {
  if (!force && !isApp) return { status: 'skipped', version: currentVersion, url: downloadUrlFor() };

  const cached = readCache();
  if (!force && cached?.checkedAt && Date.now() - cached.checkedAt < CHECK_INTERVAL_MS && cached.version) {
    const hasUpdate = isNewerVersion(cached.version, currentVersion);
    return {
      status: hasUpdate ? 'update' : 'current',
      version: cached.version,
      url: downloadUrlFor(),
      checkedAt: cached.checkedAt,
    };
  }

  try {
    const res = await httpFetch(RELEASES_LATEST_API, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `eBondhu/${currentVersion}`,
      },
    });
    if (!res.ok) return { status: 'error', version: currentVersion, url: RELEASES_LATEST_URL };
    const data = JSON.parse(await res.text());
    const tag = typeof data?.tag_name === 'string' ? data.tag_name.trim() : '';
    const version = tag.replace(/^v/i, '');
    if (!parseVersion(version)) return { status: 'error', version: currentVersion, url: RELEASES_LATEST_URL };
    const checkedAt = Date.now();
    writeCache({ version, checkedAt });
    return {
      status: isNewerVersion(version, currentVersion) ? 'update' : 'current',
      version,
      url: downloadUrlFor(),
      checkedAt,
    };
  } catch {
    return { status: 'error', version: currentVersion, url: RELEASES_LATEST_URL };
  }
}

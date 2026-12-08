// Device sync. One encrypted bundle format, several ways to carry it:
//   p2p    — direct device-to-device via iroh (app only; LAN or internet)
//   webdav — an encrypted file per device on any WebDAV server
//   folder — the same files in any folder (app only)
//   file   — manual sync file, works everywhere

import { snapshot, mergeSnapshot, onLocalChange, deviceId } from './db.js';
import { seal, open, newGroupKey, b64url, fromB64url } from './crypto.js';
import { isApp, hasFolders, invoke, listen, folder, httpFetch } from './platform.js';
import { strToU8, strFromU8 } from 'fflate';

const LS = 'eb.sync';

function load() {
  try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; }
}
let cfg = { devices: [], ...load() };
const persist = () => { try { localStorage.setItem(LS, JSON.stringify(cfg)); } catch { /* ignore */ } };

// ── Observable status for the UI ────────────────────────────────

let status = { state: 'idle', lastSync: cfg.lastSync || null, error: null, nodeId: null };
const subs = new Set();
const emit = () => subs.forEach((fn) => fn({ ...status, cfg: { ...cfg } }));
export function subscribe(fn) {
  subs.add(fn); fn({ ...status, cfg: { ...cfg } });
  return () => subs.delete(fn);
}
const setStatus = (patch) => { status = { ...status, ...patch }; emit(); };

export const getConfig = () => ({ ...cfg });
export function updateConfig(patch) { cfg = { ...cfg, ...patch }; persist(); emit(); }

export function deviceName() {
  if (cfg.deviceName) return cfg.deviceName;
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'Android phone';
  if (/iPhone|iPad/i.test(ua)) return 'iPhone';
  if (/Windows/i.test(ua)) return 'Windows PC';
  if (/Mac/i.test(ua)) return 'Mac';
  if (/Linux/i.test(ua)) return 'Linux PC';
  return 'This device';
}

function ensureGroup() {
  if (!cfg.groupKey) { cfg.groupKey = newGroupKey(); persist(); }
  return cfg.groupKey;
}

export const isPaired = () => !!cfg.groupKey && cfg.devices.length > 0;

// ── Bundles ─────────────────────────────────────────────────────

async function outbound() {
  const snap = await snapshot();
  return seal({ ...snap, deviceName: deviceName(), nodeId: status.nodeId }, ensureGroup());
}

function rememberDevice(snap, via) {
  if (!snap.deviceId || snap.deviceId === deviceId()) return;
  const others = cfg.devices.filter((d) => d.deviceId !== snap.deviceId);
  const prev = cfg.devices.find((d) => d.deviceId === snap.deviceId) || {};
  cfg.devices = [...others, {
    ...prev,
    deviceId: snap.deviceId,
    name: snap.deviceName || prev.name || 'Device',
    nodeId: snap.nodeId || prev.nodeId || null,
    lastSync: Date.now(),
    via,
  }];
  persist();
}

/** Decrypt and merge a bundle from anywhere. Returns records changed, or null if it wasn't ours. */
export async function receive(bytes, via) {
  if (!cfg.groupKey) return null;
  let snap;
  try { snap = await open(bytes, cfg.groupKey); } catch { return null; }
  const changed = await mergeSnapshot(snap);
  rememberDevice(snap, via);
  emit();
  return changed;
}

// ── Pairing ─────────────────────────────────────────────────────

export async function pairCode() {
  const payload = { v: 1, k: ensureGroup(), i: deviceId(), d: deviceName(), n: status.nodeId };
  // Have a bundle ready for the new device's first connection
  if (isApp && status.nodeId) await invoke('p2p_set_outbox', await outbound());
  return 'ebondhu:pair:' + b64url(strToU8(JSON.stringify(payload)));
}

export async function acceptPairCode(raw) {
  const code = raw.trim().replace(/^ebondhu:pair:/, '');
  let p;
  try { p = JSON.parse(strFromU8(fromB64url(code))); } catch { throw new Error('bad-code'); }
  if (p.v !== 1 || !p.k || !p.i) throw new Error('bad-code');
  if (p.i === deviceId()) throw new Error('same-device');
  cfg.groupKey = p.k;
  cfg.devices = [...cfg.devices.filter((d) => d.deviceId !== p.i), { deviceId: p.i, name: p.d, nodeId: p.n || null, lastSync: null }];
  persist(); emit();
  await syncNow();
}

export function forgetDevice(id) {
  cfg.devices = cfg.devices.filter((d) => d.deviceId !== id);
  persist(); emit();
}

/** Leave the sync group: new key, no known devices. Data stays. */
export function leaveGroup() {
  cfg.groupKey = null; cfg.devices = []; cfg.lastSync = null;
  persist();
  setStatus({ lastSync: null, error: null });
}

/**
 * Rotate the group key so forgotten or lost devices can no longer decrypt
 * future bundles. Local data stays intact; other devices must pair again.
 */
export async function rotateGroupKey() {
  cfg.groupKey = newGroupKey();
  cfg.devices = [];
  cfg.lastSync = null;
  persist();
  setStatus({ lastSync: null, error: null });
  if (isApp && status.nodeId) {
    try { await invoke('p2p_set_outbox', await outbound()); } catch { /* ignore */ }
  }
  return cfg.groupKey;
}

// ── Transports ──────────────────────────────────────────────────

async function syncP2P(bytes) {
  if (!isApp || !status.nodeId) return 0;
  await invoke('p2p_set_outbox', bytes);
  let changed = 0;
  for (const d of cfg.devices.filter((x) => x.nodeId)) {
    try {
      const theirs = await invoke('p2p_sync', { nodeId: d.nodeId });
      const c = await receive(new Uint8Array(theirs), 'p2p');
      if (c > 0) changed += c;
    } catch { /* device offline; try next time */ }
  }
  return changed;
}

const davAuth = () => (cfg.webdav?.user ? { Authorization: 'Basic ' + btoa(unescape(encodeURIComponent(`${cfg.webdav.user}:${cfg.webdav.pass || ''}`))) } : {});
const davBase = () => cfg.webdav.url.replace(/\/+$/, '') + '/ebondhu-sync';

async function syncWebDAV(bytes) {
  if (!cfg.webdav?.url || !cfg.groupKey) return 0;
  const base = davBase();
  await httpFetch(base + '/', { method: 'MKCOL', headers: davAuth() }).catch(() => {});
  const put = await httpFetch(`${base}/${deviceId()}.ebn`, { method: 'PUT', headers: { ...davAuth(), 'Content-Type': 'application/octet-stream' }, body: bytes });
  if (!put.ok) throw new Error(`WebDAV ${put.status}`);
  const list = await httpFetch(base + '/', { method: 'PROPFIND', headers: { ...davAuth(), Depth: '1' } });
  if (!list.ok) throw new Error(`WebDAV ${list.status}`);
  const xml = await list.text();
  const names = [...xml.matchAll(/<(?:\w+:)?href>([^<]+\.ebn)<\/(?:\w+:)?href>/gi)]
    .map((m) => decodeURIComponent(m[1].split('/').pop()))
    .filter((n) => n !== `${deviceId()}.ebn`);
  let changed = 0;
  for (const name of names) {
    const r = await httpFetch(`${base}/${encodeURIComponent(name)}`, { headers: davAuth() });
    if (r.ok) {
      const c = await receive(await r.bytes(), 'webdav');
      if (c > 0) changed += c;
    }
  }
  return changed;
}

async function syncFolder(bytes) {
  if (!hasFolders || !cfg.folder || !cfg.groupKey) return 0;
  await folder.write(cfg.folder, `${deviceId()}.ebn`, bytes);
  let changed = 0;
  for (const name of await folder.list(cfg.folder)) {
    if (!name.endsWith('.ebn') || name === `${deviceId()}.ebn`) continue;
    const c = await receive(await folder.read(cfg.folder, name), 'folder');
    if (c > 0) changed += c;
  }
  return changed;
}

/** Manual: a sync file to carry over by hand. */
export async function exportSyncFile() {
  return { name: `ebondhu-sync-${deviceName().replace(/\W+/g, '-').toLowerCase()}.ebn`, bytes: await outbound() };
}

// ── Orchestration ───────────────────────────────────────────────

let running = null;
export async function syncNow() {
  if (!cfg.groupKey) return;
  if (running) return running;
  running = (async () => {
    setStatus({ state: 'syncing', error: null });
    const errors = [];
    let received = 0;
    try {
      const bytes = await outbound();
      for (const t of [syncP2P, syncWebDAV, syncFolder]) {
        try { received += await t(bytes); } catch (e) { errors.push(e.message); }
      }
      if (errors.length === 0) {
        cfg.lastSync = Date.now();
        persist();
      }
      // send the post-merge state so peers that connect to us get the latest
      if (received > 0 && isApp && status.nodeId) await invoke('p2p_set_outbox', await outbound());
      setStatus({ state: 'idle', lastSync: cfg.lastSync || null, error: errors[0] || null });
    } catch (e) {
      setStatus({ state: 'idle', error: e.message });
    } finally {
      running = null;
    }
  })();
  return running;
}

let started = false;
export async function startSync() {
  if (started) return;
  started = true;
  if (isApp) {
    try {
      const nodeId = await invoke('p2p_start');
      setStatus({ nodeId });
      await listen('p2p-received', async (ev) => {
        const changed = await receive(new Uint8Array(ev.payload), 'p2p');
        if (changed > 0 && cfg.groupKey) await invoke('p2p_set_outbox', await outbound());
      });
      if (cfg.groupKey) await invoke('p2p_set_outbox', await outbound());
    } catch (e) {
      setStatus({ error: String(e) });
    }
  }
  let t = null;
  onLocalChange(() => {
    clearTimeout(t);
    t = setTimeout(() => { if (isPaired() || cfg.webdav?.url || cfg.folder) syncNow(); }, 4000);
  });
  const tick = () => { if (isPaired() || cfg.webdav?.url || cfg.folder) syncNow(); };
  setInterval(tick, 120000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  tick();
}

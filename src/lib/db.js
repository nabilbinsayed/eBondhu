import Dexie from 'dexie';
import { COLLECTIONS, winners, validSnapshot } from './merge.js';

export const db = new Dexie('ebondhu');

db.version(1).stores({
  trackers: 'id, updatedAt',
  entries: 'id, trackerId, date, updatedAt',
  checkins: 'id, date, updatedAt',
  subjects: 'id, updatedAt',
  sessions: 'id, date, subjectId, updatedAt',
  tasks: 'id, due, updatedAt',
  marks: 'id, subjectId, updatedAt',
  goals: 'id, updatedAt',
  journal: 'id, date, updatedAt',
  meta: 'key', // device-local, never synced
});

// v2: syllabus topic progress and the study profile (program, term, scale)
db.version(2).stores({
  topics: 'id, subjectId, updatedAt',
  profile: 'id, updatedAt',
});

// v3: checklists (items live inside the list record)
db.version(3).stores({
  lists: 'id, updatedAt',
});

// v4: first-party modules (tuition, salat, workout)
db.version(4).stores({
  tuition_batches: 'id, updatedAt',
  tuition_classes: 'id, batchId, date, updatedAt',
  tuition_payments: 'id, batchId, date, updatedAt',
  salat_logs: 'id, date, updatedAt',
  workout_routines: 'id, updatedAt',
  workout_logs: 'id, routineId, date, updatedAt',
});

// ── Device identity ─────────────────────────────────────────────

const uuid = () =>
  (globalThis.crypto?.randomUUID?.() ??
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    }));

export const newId = uuid;

let cachedDeviceId = null;
export function deviceId() {
  if (cachedDeviceId) return cachedDeviceId;
  try {
    cachedDeviceId = localStorage.getItem('eb.deviceId');
    if (!cachedDeviceId) {
      cachedDeviceId = uuid();
      localStorage.setItem('eb.deviceId', cachedDeviceId);
    }
  } catch {
    cachedDeviceId = cachedDeviceId || uuid();
  }
  return cachedDeviceId;
}

// ── Change notifications (sync listens to these) ────────────────

const listeners = new Set();
export function onLocalChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const emitChange = () => listeners.forEach((fn) => { try { fn(); } catch { /* ignore */ } });

// ── Writes ──────────────────────────────────────────────────────

/** Insert or update a record. Pass `id` to update; fields are merged. */
export async function save(table, fields) {
  const now = Date.now();
  const id = fields.id || uuid();
  const prev = fields.id ? await db[table].get(id) : null;
  const rec = {
    ...(prev || {}),
    ...fields,
    id,
    createdAt: prev?.createdAt ?? now,
    updatedAt: Math.max(now, (prev?.updatedAt ?? 0) + 1),
    deleted: 0,
    deviceId: deviceId(),
  };
  await db[table].put(rec);
  emitChange();
  return rec;
}

/** Insert many new records in one transaction, with a single change event. */
export async function saveMany(table, list) {
  if (!list.length) return [];
  const now = Date.now();
  const dev = deviceId();
  const recs = list.map((fields) => ({ ...fields, id: fields.id || uuid(), createdAt: now, updatedAt: now, deleted: 0, deviceId: dev }));
  await db[table].bulkPut(recs);
  emitChange();
  return recs;
}

/** Soft delete so the deletion syncs to other devices. */
export async function remove(table, id) {
  const prev = await db[table].get(id);
  if (!prev) return;
  await db[table].put({
    id,
    createdAt: prev.createdAt,
    updatedAt: Math.max(Date.now(), prev.updatedAt + 1),
    deleted: 1,
    deviceId: deviceId(),
    // keep keys used by indexes so queries stay cheap
    date: prev.date,
    trackerId: prev.trackerId,
    subjectId: prev.subjectId,
    due: prev.due,
    batchId: prev.batchId,
    routineId: prev.routineId,
  });
  emitChange();
}

// ── Reads ───────────────────────────────────────────────────────

export const alive = (rows) => rows.filter((r) => !r.deleted);

export async function all(table) {
  return alive(await db[table].toArray());
}

export async function between(table, from, to, index = 'date') {
  return alive(await db[table].where(index).between(from, to, true, true).toArray());
}

// ── Snapshots (backup, export, sync bundle) ─────────────────────

export async function snapshot({ includeDeleted = true } = {}) {
  const collections = {};
  for (const name of COLLECTIONS) {
    const rows = await db[name].toArray();
    collections[name] = includeDeleted ? rows : alive(rows);
  }
  return {
    format: 'ebondhu',
    version: 1,
    deviceId: deviceId(),
    createdAt: Date.now(),
    collections,
  };
}

/** Merge a snapshot into the local database. Returns number of records changed. */
export async function mergeSnapshot(snap) {
  if (!validSnapshot(snap)) throw new Error('Not an eBondhu file');
  let changed = 0;
  await db.transaction('rw', COLLECTIONS.map((n) => db[n]), async () => {
    for (const name of COLLECTIONS) {
      const incoming = snap.collections[name];
      if (!Array.isArray(incoming) || !incoming.length) continue;
      const ids = incoming.map((r) => r?.id).filter((x) => typeof x === 'string');
      const local = await db[name].bulkGet(ids);
      const map = new Map();
      local.forEach((r) => r && map.set(r.id, r));
      const win = winners(map, incoming, name);
      if (win.length) {
        await db[name].bulkPut(win);
        changed += win.length;
      }
    }
  });
  if (changed) emitChange();
  return changed;
}

export async function wipeAll() {
  await Promise.all(COLLECTIONS.map((n) => db[n].clear()));
  emitChange();
}

// ── Device-local key/value ──────────────────────────────────────

export async function getMeta(key, fallback = null) {
  const row = await db.meta.get(key);
  return row ? row.value : fallback;
}
export async function setMeta(key, value) {
  await db.meta.put({ key, value });
}

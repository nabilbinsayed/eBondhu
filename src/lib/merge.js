// Pure merge rules shared by sync, restore and import.
// A record wins when it was updated later; ties go to the higher deviceId so
// every device reaches the same answer.

export const COLLECTIONS = [
  'trackers', 'entries', 'checkins', 'subjects', 'sessions',
  'tasks', 'marks', 'goals', 'journal', 'topics', 'profile', 'lists',
  'tuition_batches', 'tuition_classes', 'tuition_payments',
  'salat_logs', 'workout_routines', 'workout_logs',
];

export function isNewer(a, b) {
  if (!b) return true;
  if (!a) return false;
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt;
  return String(a.deviceId || '') > String(b.deviceId || '');
}

function itemNewer(a, aParent, b, bParent) {
  if (!b) return true;
  if (!a) return false;
  const aAt = typeof a.updatedAt === 'number' ? a.updatedAt : aParent.updatedAt;
  const bAt = typeof b.updatedAt === 'number' ? b.updatedAt : bParent.updatedAt;
  if (aAt !== bAt) return aAt > bAt;
  const aDev = String(a.deviceId || aParent.deviceId || '');
  const bDev = String(b.deviceId || bParent.deviceId || '');
  return aDev > bDev;
}

function sameItem(a, b) {
  return a.id === b.id
    && a.text === b.text
    && (a.doneOn ?? null) === (b.doneOn ?? null)
    && Boolean(a.deleted) === Boolean(b.deleted)
    && (a.updatedAt ?? null) === (b.updatedAt ?? null);
}

/**
 * Merge two checklist (`lists`) records at the item level so concurrent ticks,
 * additions, and removals on phone and PC don't clobber each other.
 * Returns the merged record if anything changed locally, or null if local wins as-is.
 */
export function mergeListRecord(local, incoming) {
  if (!local) return incoming;
  const incomingWinsMeta = isNewer(incoming, local);
  const meta = incomingWinsMeta ? incoming : local;
  if (meta.deleted) return incomingWinsMeta ? incoming : null;

  const localItems = Array.isArray(local.items) ? local.items : [];
  const incomingItems = Array.isArray(incoming.items) ? incoming.items : [];
  const byId = new Map();
  const order = [];

  for (const item of localItems) {
    if (!item || typeof item.id !== 'string') continue;
    byId.set(item.id, { item, parent: local });
    order.push(item.id);
  }
  for (const item of incomingItems) {
    if (!item || typeof item.id !== 'string') continue;
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, { item, parent: incoming });
      order.push(item.id);
    } else if (itemNewer(item, incoming, prev.item, prev.parent)) {
      byId.set(item.id, { item, parent: incoming });
    }
  }

  const mergedItems = order.map((id) => byId.get(id).item);
  const itemsChanged = mergedItems.length !== localItems.length
    || mergedItems.some((item, idx) => !localItems[idx] || !sameItem(item, localItems[idx]));

  if (!incomingWinsMeta && !itemsChanged) return null;

  return {
    ...meta,
    updatedAt: Math.max(local.updatedAt, incoming.updatedAt),
    items: mergedItems,
  };
}

/**
 * Given local records (by id) and incoming records, return the incoming
 * records that should be written locally.
 */
export function winners(localById, incoming, collection = null) {
  const out = [];
  for (const r of incoming || []) {
    if (!r || typeof r.id !== 'string' || typeof r.updatedAt !== 'number') continue;
    const local = localById.get(r.id);
    if (collection === 'lists' && local && !local.deleted && !r.deleted) {
      const merged = mergeListRecord(local, r);
      if (merged) out.push(merged);
      continue;
    }
    if (isNewer(r, local)) out.push(r);
  }
  return out;
}

export function validSnapshot(s) {
  return !!s && s.format === 'ebondhu' && typeof s.collections === 'object';
}

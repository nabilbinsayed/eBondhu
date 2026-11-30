// Pure merge rules shared by sync, restore and import.
// A record wins when it was updated later; ties go to the higher deviceId so
// every device reaches the same answer.

export const COLLECTIONS = [
  'trackers', 'entries', 'checkins', 'subjects', 'sessions',
  'tasks', 'marks', 'goals', 'journal', 'topics', 'profile', 'lists',
];

export function isNewer(a, b) {
  if (!b) return true;
  if (!a) return false;
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt;
  return String(a.deviceId || '') > String(b.deviceId || '');
}

/**
 * Given local records (by id) and incoming records, return the incoming
 * records that should be written locally.
 */
export function winners(localById, incoming) {
  const out = [];
  for (const r of incoming || []) {
    if (!r || typeof r.id !== 'string' || typeof r.updatedAt !== 'number') continue;
    if (isNewer(r, localById.get(r.id))) out.push(r);
  }
  return out;
}

export function validSnapshot(s) {
  return !!s && s.format === 'ebondhu' && typeof s.collections === 'object';
}

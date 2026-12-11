// Pure first-party module state helpers. Stored on the synced profile record so
// toggling a module applies across all paired devices without deleting data.

import { save } from './db.js';
import { PROFILE_ID } from './program.js';

export const MODULE_IDS = ['study', 'tuition', 'salat', 'workout', 'goals', 'journal'];

export function normalizeModules(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const id of list) {
    if (MODULE_IDS.includes(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function resolveEnabledModules(profile) {
  if (Array.isArray(profile?.modules)) return normalizeModules(profile.modules);
  return [];
}

export function isModuleEnabled(modules, id) {
  return Array.isArray(modules) && modules.includes(id);
}

export async function setEnabledModules(ids) {
  const next = normalizeModules(ids);
  return save('profile', { id: PROFILE_ID, modules: next });
}

export async function toggleModule(currentModules, id, enabled) {
  const cur = new Set(normalizeModules(currentModules));
  if (enabled) cur.add(id);
  else cur.delete(id);
  return setEnabledModules([...cur]);
}

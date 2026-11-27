import { zipSync, strToU8, strFromU8 } from 'fflate';
import { snapshot, mergeSnapshot, getMeta, setMeta } from './db.js';
import { sealWithPassphrase, isPassphraseFile, openWithPassphrase } from './crypto.js';
import { today } from './dates.js';
import { hasFolders, folder } from './platform.js';

// ── Full backup ─────────────────────────────────────────────────

export async function makeBackup(passphrase) {
  const snap = await snapshot({ includeDeleted: false });
  if (passphrase) return { name: `ebondhu-backup-${today()}.ebp`, bytes: await sealWithPassphrase(snap, passphrase) };
  return { name: `ebondhu-backup-${today()}.json`, bytes: strToU8(JSON.stringify(snap, null, 1)) };
}

export const needsPassphrase = (bytes) => isPassphraseFile(bytes);

/** Restore merges into what's already here, it never wipes. */
export async function restoreBackup(bytes, passphrase) {
  const snap = isPassphraseFile(bytes)
    ? await openWithPassphrase(bytes, passphrase || '')
    : JSON.parse(strFromU8(bytes));
  return mergeSnapshot(snap);
}

// ── Open export (zip of JSON, CSV and Markdown) ─────────────────

function csv(rows) {
  if (!rows.length) return '';
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((c) => c !== 'deviceId' && c !== 'deleted');
  const cell = (v) => {
    if (v == null) return '';
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n';
}

function journalMarkdown(e) {
  const lines = [`# ${e.title || e.date}`, '', `Date: ${e.date}`];
  if (e.mood) lines.push(`Mood: ${e.mood}/5`);
  lines.push('', e.body || '');
  const good = (e.good || []).filter(Boolean);
  if (good.length) lines.push('', '## Three good things', '', ...good.map((g) => `- ${g}`));
  return lines.join('\n') + '\n';
}

const README = `eBondhu export

data.json     everything, in the same format eBondhu imports
csv/          one table per collection, opens in any spreadsheet
journal/      one Markdown file per journal entry

Every record has id, createdAt and updatedAt (milliseconds since 1970).
Dates are local calendar days, YYYY-MM-DD.
`;

export async function makeExport() {
  const snap = await snapshot({ includeDeleted: false });
  const files = {
    'README.txt': strToU8(README),
    'data.json': strToU8(JSON.stringify(snap, null, 1)),
  };
  for (const [name, rows] of Object.entries(snap.collections)) {
    if (rows.length) files[`csv/${name}.csv`] = strToU8(csv(rows));
  }
  for (const e of snap.collections.journal) {
    files[`journal/${e.date}-${e.id.slice(0, 6)}.md`] = strToU8(journalMarkdown(e));
  }
  return { name: `ebondhu-export-${today()}.zip`, bytes: zipSync(files) };
}

// ── Automatic backups (app only) ────────────────────────────────

const KEEP = 10;

export async function autoBackupIfDue() {
  if (!hasFolders) return false;
  const dir = await getMeta('autoBackupDir');
  if (!dir) return false;
  const last = await getMeta('autoBackupLast');
  if (last === today()) return false;
  const { name, bytes } = await makeBackup();
  await folder.write(dir, name, bytes);
  await setMeta('autoBackupLast', today());
  const mine = (await folder.list(dir)).filter((n) => /^ebondhu-backup-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort();
  for (const old of mine.slice(0, Math.max(0, mine.length - KEEP))) await folder.remove(dir, old);
  return true;
}

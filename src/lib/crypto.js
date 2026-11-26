// Encrypted bundle format, used for every sync transport and for
// passphrase-protected backups.
//
//   bytes 0-3   magic 'EBN1' (group key) or 'EBP1' (passphrase)
//   bytes 4-19  salt (EBP1 only)
//   next 12     AES-GCM IV
//   rest        AES-GCM( gzip( JSON ) )
//
// The group key is 32 random bytes, shared once when devices pair.

import { gzipSync, gunzipSync, strToU8, strFromU8 } from 'fflate';

const subtle = globalThis.crypto.subtle;
const MAGIC_KEY = [0x45, 0x42, 0x4e, 0x31]; // EBN1
const MAGIC_PASS = [0x45, 0x42, 0x50, 0x31]; // EBP1

export function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64url(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

export function randomBytes(n) {
  return globalThis.crypto.getRandomValues(new Uint8Array(n));
}

export const newGroupKey = () => b64url(randomBytes(32));

async function importKey(raw) {
  return subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function passKey(pass, salt) {
  const base = await subtle.importKey('raw', strToU8(pass), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

const startsWith = (buf, magic) => magic.every((b, i) => buf[i] === b);

export async function seal(obj, groupKeyB64) {
  const key = await importKey(fromB64url(groupKeyB64));
  const iv = randomBytes(12);
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, gzipSync(strToU8(JSON.stringify(obj)))));
  const out = new Uint8Array(4 + 12 + ct.length);
  out.set(MAGIC_KEY, 0); out.set(iv, 4); out.set(ct, 16);
  return out;
}

export async function open(bytes, groupKeyB64) {
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!startsWith(buf, MAGIC_KEY)) throw new Error('Not a sync file');
  const key = await importKey(fromB64url(groupKeyB64));
  const pt = await subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(4, 16) }, key, buf.slice(16));
  return JSON.parse(strFromU8(gunzipSync(new Uint8Array(pt))));
}

export async function sealWithPassphrase(obj, pass) {
  const salt = randomBytes(16);
  const key = await passKey(pass, salt);
  const iv = randomBytes(12);
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, gzipSync(strToU8(JSON.stringify(obj)))));
  const out = new Uint8Array(4 + 16 + 12 + ct.length);
  out.set(MAGIC_PASS, 0); out.set(salt, 4); out.set(iv, 20); out.set(ct, 32);
  return out;
}

export const isPassphraseFile = (buf) => startsWith(buf, MAGIC_PASS);

export async function openWithPassphrase(buf, pass) {
  const key = await passKey(pass, buf.slice(4, 20));
  const pt = await subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(20, 32) }, key, buf.slice(32));
  return JSON.parse(strFromU8(gunzipSync(new Uint8Array(pt))));
}

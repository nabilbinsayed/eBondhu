import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { strFromU8 } from 'fflate';
import { save, all, wipeAll } from './db.js';
import { seal, fromB64url, newGroupKey } from './crypto.js';

const mem = new Map();
if (!globalThis.localStorage || (() => { try { globalThis.localStorage.getItem('x'); return false; } catch { return true; } })()) {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => { mem.set(k, String(v)); },
      removeItem: (k) => { mem.delete(k); },
    },
  });
}

const sync = await import('./sync.js');

test('pairCode encodes group key and receive merges matching bundles while ignoring foreign ones', async () => {
  await wipeAll();
  sync.leaveGroup();

  const code = await sync.pairCode();
  assert.ok(code.startsWith('ebondhu:pair:'));
  const payload = JSON.parse(strFromU8(fromB64url(code.replace(/^ebondhu:pair:/, ''))));
  assert.equal(payload.v, 1);
  assert.ok(payload.k);
  assert.ok(payload.i);

  const foreign = await seal({
    format: 'ebondhu',
    version: 1,
    deviceId: 'foreign-dev',
    collections: { trackers: [{ id: 'bad', name: 'Bad', kind: 'check', updatedAt: 100, deleted: 0 }] },
  }, newGroupKey());
  assert.equal(await sync.receive(foreign, 'file'), null);

  const peerBundle = await seal({
    format: 'ebondhu',
    version: 1,
    deviceId: 'peer-phone',
    deviceName: 'Phone',
    collections: {
      trackers: [{ id: 't-peer', name: 'Water', kind: 'count', createdAt: 1, updatedAt: 500, deleted: 0, deviceId: 'peer-phone' }],
    },
  }, payload.k);
  const changed = await sync.receive(peerBundle, 'file');
  assert.equal(changed, 1);

  const trackers = await all('trackers');
  assert.equal(trackers.length, 1);
  assert.equal(trackers[0].name, 'Water');
  assert.equal(sync.getConfig().devices.some((d) => d.deviceId === 'peer-phone' && d.via === 'file'), true);
});

test('syncNow preserves lastSync on WebDAV failure and updates it on success', async () => {
  await wipeAll();
  sync.leaveGroup();
  await save('trackers', { id: 't1', name: 'Study', kind: 'duration' });
  await sync.pairCode();

  const origFetch = globalThis.fetch;
  let lastSeen = null;
  const unsub = sync.subscribe((s) => { lastSeen = s; });

  try {
    sync.updateConfig({ webdav: { url: 'https://dav.example.test/remote.php/dav/files/u', user: 'u', pass: 'p' }, lastSync: 123456 });

    globalThis.fetch = async () => ({ ok: false, status: 503, text: async () => '', arrayBuffer: async () => new ArrayBuffer(0) });
    await sync.syncNow();
    assert.equal(sync.getConfig().lastSync, 123456);
    assert.match(lastSeen.error, /WebDAV 503/);

    globalThis.fetch = async (_url, init) => {
      if (init?.method === 'PROPFIND') {
        return { ok: true, status: 207, text: async () => '<d:multistatus></d:multistatus>', arrayBuffer: async () => new ArrayBuffer(0) };
      }
      return { ok: true, status: 201, text: async () => '', arrayBuffer: async () => new ArrayBuffer(0) };
    };
    await sync.syncNow();
    assert.ok(sync.getConfig().lastSync > 123456);
    assert.equal(lastSeen.error, null);
  } finally {
    unsub();
    globalThis.fetch = origFetch;
    sync.updateConfig({ webdav: null, lastSync: null });
    sync.leaveGroup();
  }
});

test('rotateGroupKey invalidates old key bundles and clears known devices', async () => {
  await wipeAll();
  sync.leaveGroup();
  const code = await sync.pairCode();
  const oldKey = JSON.parse(strFromU8(fromB64url(code.replace(/^ebondhu:pair:/, '')))).k;

  const firstPeer = await seal({
    format: 'ebondhu',
    version: 1,
    deviceId: 'lost-tablet',
    deviceName: 'Tablet',
    collections: { trackers: [{ id: 't-old', name: 'Old', kind: 'check', createdAt: 1, updatedAt: 100, deleted: 0, deviceId: 'lost-tablet' }] },
  }, oldKey);
  assert.equal(await sync.receive(firstPeer, 'file'), 1);
  assert.equal(sync.getConfig().devices.length, 1);

  const newKey = await sync.rotateGroupKey();
  assert.notEqual(newKey, oldKey);
  assert.equal(sync.getConfig().devices.length, 0);

  // Old key bundle is now rejected
  const stalePeer = await seal({
    format: 'ebondhu',
    version: 1,
    deviceId: 'lost-tablet',
    collections: { trackers: [{ id: 't-stale', name: 'Stale', kind: 'check', createdAt: 1, updatedAt: 200, deleted: 0, deviceId: 'lost-tablet' }] },
  }, oldKey);
  assert.equal(await sync.receive(stalePeer, 'file'), null);

  // New key bundle is accepted
  const freshPeer = await seal({
    format: 'ebondhu',
    version: 1,
    deviceId: 'trusted-phone',
    deviceName: 'Phone',
    collections: { trackers: [{ id: 't-new', name: 'Fresh', kind: 'check', createdAt: 1, updatedAt: 300, deleted: 0, deviceId: 'trusted-phone' }] },
  }, newKey);
  assert.equal(await sync.receive(freshPeer, 'file'), 1);
  assert.equal(sync.getConfig().devices.length, 1);
  assert.equal(sync.getConfig().devices[0].deviceId, 'trusted-phone');
  sync.leaveGroup();
});

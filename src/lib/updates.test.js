import test from 'node:test';
import assert from 'node:assert/strict';
import { compareVersions, isNewerVersion, parseVersion, downloadUrlFor } from './updates.js';

test('parseVersion normalizes tags and rejects invalid strings', () => {
  assert.deepEqual(parseVersion('v0.3.1'), [0, 3, 1]);
  assert.deepEqual(parseVersion('1.2'), [1, 2, 0]);
  assert.deepEqual(parseVersion('0.4.0-beta.1'), [0, 4, 0]);
  assert.equal(parseVersion('not-a-version'), null);
  assert.equal(parseVersion(''), null);
});

test('compareVersions and isNewerVersion handle semver cleanly', () => {
  assert.equal(compareVersions('v0.3.1', '0.3.0'), 1);
  assert.equal(compareVersions('0.3.0', 'v0.3.0'), 0);
  assert.equal(compareVersions('0.2.9', '0.3.0'), -1);
  assert.equal(compareVersions('0.10.0', '0.9.5'), 1);
  assert.equal(isNewerVersion('v0.3.2', '0.3.1'), true);
  assert.equal(isNewerVersion('v0.3.1', '0.3.1'), false);
  assert.equal(isNewerVersion('invalid', '0.3.1'), false);
});

test('downloadUrlFor maps each platform to its stable release asset', () => {
  assert.match(downloadUrlFor('Mozilla/5.0 (Linux; Android 14)', 'Linux armv8l'), /eBondhu-android\.apk$/);
  assert.match(downloadUrlFor('Mozilla/5.0 (Windows NT 10.0; Win64)', 'Win32'), /eBondhu-windows-x64-setup\.exe$/);
  assert.match(downloadUrlFor('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 'MacIntel'), /eBondhu-macos\.dmg$/);
  assert.match(downloadUrlFor('Mozilla/5.0 (X11; Linux x86_64)', 'Linux x86_64'), /eBondhu-linux-x86_64\.AppImage$/);
  assert.match(downloadUrlFor('UnknownOS', ''), /releases\/latest$/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeDomain, matchesBlockedDomain, isPackageBlocked, strictPhraseMatches, STRICT_PHRASE,
  canBypassFocusControl,
} from './focusLock.js';

test('normalizeDomain cleans URLs and rejects invalid values', () => {
  assert.equal(normalizeDomain('https://www.YouTube.com/watch?v=123'), 'youtube.com');
  assert.equal(normalizeDomain('  m.facebook.com:443/feed '), 'm.facebook.com');
  assert.equal(normalizeDomain('not a domain'), null);
  assert.equal(normalizeDomain('localhost'), null);
});

test('matchesBlockedDomain matches exact domain and subdomains without false positives', () => {
  const list = ['youtube.com', 'x.com'];
  assert.equal(matchesBlockedDomain('youtube.com', list), true);
  assert.equal(matchesBlockedDomain('www.youtube.com', list), true);
  assert.equal(matchesBlockedDomain('m.youtube.com', list), true);
  assert.equal(matchesBlockedDomain('notyoutube.com', list), false);
  assert.equal(matchesBlockedDomain('example.com', list), false);
});

test('isPackageBlocked respects blocklist, allowlist, and emergency packages', () => {
  const blockCfg = { enabled: true, mode: 'blocklist', androidPackages: ['com.instagram.android'] };
  assert.equal(isPackageBlocked('com.instagram.android', blockCfg), true);
  assert.equal(isPackageBlocked('com.android.calculator2', blockCfg), false);
  assert.equal(isPackageBlocked('app.ebondhu', blockCfg), false);

  const allowCfg = { enabled: true, mode: 'allowlist', androidAllowed: ['com.android.calculator2'] };
  assert.equal(isPackageBlocked('com.instagram.android', allowCfg), true);
  assert.equal(isPackageBlocked('com.android.calculator2', allowCfg), false);
  assert.equal(isPackageBlocked('com.android.dialer', allowCfg), false); // emergency always allowed
  assert.equal(isPackageBlocked('app.ebondhu', allowCfg), false);
});

test('strictPhraseMatches validates exact English and Bangla unlock phrases', () => {
  assert.equal(strictPhraseMatches(STRICT_PHRASE.en, 'en'), true);
  assert.equal(strictPhraseMatches(STRICT_PHRASE.en.toUpperCase(), 'en'), true);
  assert.equal(strictPhraseMatches('let me out', 'en'), false);
  assert.equal(strictPhraseMatches(STRICT_PHRASE.bn, 'bn'), true);
  assert.equal(canBypassFocusControl(true), false);
  assert.equal(canBypassFocusControl(false), true);
});

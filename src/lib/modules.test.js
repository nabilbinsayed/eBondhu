import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeModules, resolveEnabledModules, isModuleEnabled } from './modules.js';

test('normalizeModules deduplicates and drops unknown module ids', () => {
  assert.deepEqual(normalizeModules(['study', 'tuition', 'study', 'bogus', 'salat']), ['study', 'tuition', 'salat']);
  assert.deepEqual(normalizeModules(null), []);
});

test('resolveEnabledModules reads profile.modules cleanly', () => {
  assert.deepEqual(resolveEnabledModules(null), []);
  assert.deepEqual(resolveEnabledModules({}), []);
  assert.deepEqual(resolveEnabledModules({ modules: ['tuition', 'salat'] }), ['tuition', 'salat']);
  assert.equal(isModuleEnabled(['tuition', 'salat'], 'tuition'), true);
  assert.equal(isModuleEnabled(['tuition', 'salat'], 'study'), false);
});

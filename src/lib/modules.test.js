import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeModules, resolveEnabledModules, isModuleEnabled } from './modules.js';
import { PROFILE_ID, isGpaEnabled, forgetProgram, getProfile } from './program.js';
import { save } from './db.js';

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

test('isGpaEnabled stays off unless opted in, program set, or grades exist', () => {
  assert.equal(isGpaEnabled(null, []), false);
  assert.equal(isGpaEnabled({ modules: ['study'] }, [{ name: 'Math', credits: 0 }]), false);
  assert.equal(isGpaEnabled({ trackGpa: false }, [{ name: 'Math', grade: 'A+' }]), false);
  assert.equal(isGpaEnabled({ trackGpa: true }, []), true);
  assert.equal(isGpaEnabled({ programId: 'cuet-cse' }, []), true);
  assert.equal(isGpaEnabled({}, [{ name: 'Math', grade: 'A' }]), true);
  assert.equal(isGpaEnabled({}, [{ name: 'Math', gradePoint: 3.5 }]), true);
});

test('forgetProgram clears program fields without deleting modules or salat settings', async () => {
  await save('profile', {
    id: PROFILE_ID,
    modules: ['study', 'salat', 'tuition'],
    salat: { city: 'chattogram', madhab: 'hanafi' },
    programId: 'cuet-cse',
    currentTerm: 'L1T1',
    trackGpa: true,
  });
  await forgetProgram();
  const after = await getProfile();
  assert.ok(after);
  assert.deepEqual(after.modules, ['study', 'salat', 'tuition']);
  assert.equal(after.salat.city, 'chattogram');
  assert.equal(after.programId, null);
  assert.equal(after.currentTerm, null);
});

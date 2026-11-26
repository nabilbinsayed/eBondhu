import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gpaOf, gradeForPercent, letterToGp, neededFor, byTerm } from './grades.js';
import { validateProgram, coverage, topicId } from './program.js';
import cuet from '../data/programs/cuet-cse.js';

test('Bangladesh scale letters and percentages', () => {
  assert.equal(letterToGp('bd-ugc', 'A+'), 4);
  assert.equal(letterToGp('bd-ugc', 'B-'), 2.75);
  assert.equal(gradeForPercent('bd-ugc', 79.9).letter, 'A');
  assert.equal(gradeForPercent('bd-ugc', 39).letter, 'F');
});

test('GPA is credit weighted and F earns no credits', () => {
  const g = gpaOf([
    { credits: 3, grade: 'A+' }, { credits: 1.5, grade: 'B' }, { credits: 3, grade: 'F' }, { credits: 3 },
  ], 'bd-ugc');
  assert.equal(Math.round(g.value * 100) / 100, 2.2);
  assert.equal(g.credits, 7.5);
  assert.equal(g.earned, 4.5);
  assert.equal(gpaOf([{ credits: 3, gradePoint: 3.5 }], 'points').value, 3.5);
});

test('terms are grouped in program order', () => {
  const t = byTerm([{ termKey: 'L1T2', term: 'L1 T2', termOrder: 1, credits: 3, grade: 'A' }, { termKey: 'L1T1', term: 'L1 T1', termOrder: 0, credits: 3 }], 'bd-ugc');
  assert.deepEqual(t.map((x) => x.key), ['L1T1', 'L1T2']);
  assert.equal(t[1].gpa.value, 3.75);
});

test('target planner', () => {
  // 60 credits at 3.40, 100 left, aiming for 3.60 overall
  assert.equal(Math.round(neededFor(3.6, { value: 3.4, credits: 60 }, 100) * 100) / 100, 3.72);
  assert.equal(neededFor(3.6, null, 0), null);
});

test('bundled CUET program is valid and adds up', () => {
  assert.equal(validateProgram(cuet), true);
  assert.equal(cuet.terms.length, 8);
  assert.equal(cuet.totalCredits, 158);
  assert.equal(cuet.terms[0].courses.find((c) => c.code === 'CSE-141').topics.length, 6);
  assert.ok(cuet.electives.cse2.courses.length >= 20);
  assert.equal(validateProgram({ format: 'nope' }), false);
});

test('syllabus coverage: studied counts half, revised counts full', () => {
  const s = { id: 's', topics: ['A', 'B', 'C', 'D'] };
  const m = new Map([[topicId('s', 'A'), 'revised'], [topicId('s', 'b'), 'studied']]);
  assert.deepEqual(coverage(s, m), { total: 4, studied: 2, revised: 1, pct: 0.375 });
});

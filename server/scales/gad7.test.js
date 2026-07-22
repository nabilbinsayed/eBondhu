// Unit tests for the GAD-7 clinical scale.

const test = require('node:test');
const assert = require('node:assert/strict');

const gad7 = require('./gad7');

test('GAD-7 exports 7 questions and a KEY', () => {
  assert.equal(gad7.QUESTIONS.length, 7);
  assert.equal(gad7.KEY, 'GAD7');
});

test('GAD-7 scoring covers all severity bands', () => {
  const cases = [
    { answers: [0, 0, 0, 0, 0, 0, 0], total: 0, severity: 'minimal' },
    { answers: [1, 1, 1, 1, 1, 0, 0], total: 5, severity: 'mild' },
    { answers: [2, 1, 1, 2, 1, 1, 2], total: 10, severity: 'moderate' },
    { answers: [3, 3, 1, 2, 2, 2, 2], total: 15, severity: 'severe' },
    { answers: [3, 3, 3, 3, 3, 3, 3], total: 21, severity: 'severe' }
  ];
  for (const c of cases) {
    const r = gad7.score(c.answers);
    assert.equal(r.total, c.total);
    assert.equal(r.severity, c.severity);
  }
});

test('GAD-7 returns invalid for wrong-length answers', () => {
  const r = gad7.score([0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(r.severity, 'invalid');
  assert.equal(r.total, null);
});

test('GAD-7 ignores non-numeric values when summing', () => {
  const r = gad7.score([1, 'x', 2, null, 0, 1, 0]);
  assert.equal(r.total, 4);
});

test('GAD-7 has no isCrisis export (it is informational only)', () => {
  assert.equal(typeof gad7.isCrisis, 'undefined');
});

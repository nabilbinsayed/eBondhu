// Unit tests for the PHQ-9 clinical scale.

const test = require('node:test');
const assert = require('node:assert/strict');

const phq9 = require('./phq9');

test('PHQ-9 exports 9 questions and a KEY', () => {
  assert.equal(phq9.QUESTIONS.length, 9);
  assert.equal(phq9.KEY, 'PHQ9');
});

test('PHQ-9 scoring covers all severity bands', () => {
  const cases = [
    { answers: [0, 0, 0, 0, 0, 0, 0, 0, 0], total: 0, severity: 'minimal' },
    { answers: [1, 1, 1, 1, 1, 0, 0, 0, 0], total: 5, severity: 'mild' },
    { answers: [2, 1, 1, 2, 1, 1, 1, 1, 0], total: 10, severity: 'moderate' },
    { answers: [3, 3, 1, 1, 2, 1, 1, 2, 1], total: 15, severity: 'moderately_severe' },
    { answers: [3, 3, 3, 2, 2, 2, 2, 2, 1], total: 20, severity: 'severe' }
  ];
  for (const c of cases) {
    const r = phq9.score(c.answers);
    assert.equal(r.total, c.total, `total for ${JSON.stringify(c.answers)}`);
    assert.equal(r.severity, c.severity);
  }
});

test('PHQ-9 max score is 27 and the band label is "Severe depression"', () => {
  const r = phq9.score([3, 3, 3, 3, 3, 3, 3, 3, 3]);
  assert.equal(r.total, 27);
  assert.equal(r.severity, 'severe');
  assert.equal(r.label, 'Severe depression');
});

test('PHQ-9 returns invalid for wrong-length answers', () => {
  const r = phq9.score([0, 0, 0]);
  assert.equal(r.severity, 'invalid');
});

test('PHQ-9 ignores non-numeric values when summing', () => {
  const r = phq9.score([1, 'x', 2, null, 0, 1, 2, 0, 0]);
  assert.equal(r.total, 6);
});

test('PHQ-9 isCrisis triggers at total >= 20', () => {
  assert.equal(phq9.isCrisis(20), true);
  assert.equal(phq9.isCrisis(19), false);
  assert.equal(phq9.isCrisis(null), false);
  assert.equal(phq9.isCrisis(NaN), false);
});

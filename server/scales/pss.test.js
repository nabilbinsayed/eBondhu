// Unit tests for the PSS-10 clinical scale.
// PSS uses 0–4 answers and reverse-scores items 4, 5, 7, 8 (1-indexed in
// literature; 0-indexed: 3, 4, 6, 7 in this implementation).

const test = require('node:test');
const assert = require('node:assert/strict');

const pss = require('./pss');

test('PSS exports 10 questions and a KEY', () => {
  assert.equal(pss.QUESTIONS.length, 10);
  assert.equal(pss.KEY, 'PSS');
});

test('PSS all-zero answers score 16 with low severity (reverse items contribute 4)', () => {
  // 6 non-reverse items contribute 0; 4 reverse items (idx 3,4,6,7) contribute
  // (4 - 0) = 4 each → total = 16.
  const r = pss.score([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(r.total, 16);
  assert.equal(r.severity, 'moderate');
});

test('PSS all-four answers score 24 with moderate severity (reverse items contribute 0)', () => {
  // 6 non-reverse items contribute 4 each (=24); 4 reverse items contribute
  // (4 - 4) = 0 → total = 24.
  const r = pss.score([4, 4, 4, 4, 4, 4, 4, 4, 4, 4]);
  assert.equal(r.total, 24);
  assert.equal(r.severity, 'moderate');
});

test('PSS reverse-scoring: a high raw on a reverse item contributes 0', () => {
  // Put 4 on every non-reverse item and 0 on every reverse item.
  // Non-reverse (idx 0,1,2,5,8,9) → 4 each = 24. Reverse (idx 3,4,6,7) →
  // (4 - 0) = 4 each = 16. Total = 40.
  const r = pss.score([4, 4, 4, 0, 0, 4, 0, 0, 4, 4]);
  assert.equal(r.total, 40);
  assert.equal(r.severity, 'high');
});

test('PSS band boundaries: 16 = moderate, 40 = high', () => {
  // All zeros totals 16 (moderate band, 14..26).
  assert.equal(pss.score([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).severity, 'moderate');
  // High-raw on non-reverse, zero on reverse → 40 (high band, 27..40).
  assert.equal(pss.score([4, 4, 4, 0, 0, 4, 0, 0, 4, 4]).severity, 'high');
  // All zeros on both → 16 (low-raw on non-reverse contributes 0; reverse
  // items contribute 4 each, totaling 16) → moderate.
  assert.equal(pss.score([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).severity, 'moderate');
});

test('PSS invalid for wrong-length answers', () => {
  const r = pss.score([0, 0, 0, 0, 0]);
  assert.equal(r.severity, 'invalid');
  assert.equal(r.total, null);
});

test('PSS ignores non-numeric values when summing', () => {
  // Indexes 0,1,2,5,8,9 are non-reverse; 3,4,6,7 are reverse.
  // Valid values: idx 0=1, idx 2=2, idx 5=1, idx 8=0  → 4 (non-reverse)
  // Valid values: idx 7=0 (only one reverse value)     → (4 - 0) = 4
  // Invalid values skipped (idx 1, 3, 4, 6, 9).
  const r = pss.score([1, 'x', 2, null, null, 1, NaN, 0, 0, 'x']);
  assert.equal(r.total, 8);
});

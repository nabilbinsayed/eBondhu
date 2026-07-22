// PSS-10 (Perceived Stress Scale) — 10 items, scored 0–40.
//
// "In the last month, how often have you…"
// Answers 0–4:
//   0 = Never
//   1 = Almost never
//   2 = Sometimes
//   3 = Fairly often
//   4 = Very often
//
// Reverse-scored items: 4, 5, 7, 8. Reverse = 4 - raw.
//
// Severity bands (Cohen, 1983; community norms):
//   0–13 = low stress
//   14–26 = moderate stress
//   27–40 = high stress

const QUESTIONS = [
  'Been upset because of something that happened unexpectedly?',
  'Felt that you were unable to control the important things in your life?',
  'Felt nervous and stressed?',
  'Felt confident about your ability to handle your personal problems?', // reverse
  'Felt that things were going your way?',                              // reverse
  'Found that you could not cope with all the things you had to do?',
  'Been able to control irritations in your life?',                     // reverse
  'Felt that you were on top of things?',                               // reverse
  'Been angered because of things that happened that were outside of your control?',
  'Felt difficulties were piling up so high that you could not overcome them?'
];

const REVERSE_INDICES = new Set([3, 4, 6, 7]);

const BANDS = [
  { max: 13, severity: 'low',      label: 'Low perceived stress' },
  { max: 26, severity: 'moderate', label: 'Moderate perceived stress' },
  { max: 40, severity: 'high',     label: 'High perceived stress' }
];

function score(answers) {
  if (!Array.isArray(answers) || answers.length !== QUESTIONS.length) {
    return { total: null, severity: 'invalid', label: 'Invalid PSS submission' };
  }
  let total = 0;
  answers.forEach((v, i) => {
    if (!Number.isFinite(v)) return;
    total += REVERSE_INDICES.has(i) ? (4 - v) : v;
  });
  const band = BANDS.find(b => total <= b.max) || BANDS[BANDS.length - 1];
  return { total, severity: band.severity, label: band.label };
}

module.exports = { QUESTIONS, score, KEY: 'PSS' };
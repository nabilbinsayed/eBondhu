// GAD-7 (Generalized Anxiety Disorder) — 7 items, scored 0–21.
//
// "Over the last 2 weeks, how often have you been bothered by…"
// Same 0–3 scale as PHQ-9.
//
// Severity bands (Spitzer, Kroenke, Williams & Löwe, 2006):
//   0–4  = minimal
//   5–9  = mild
//   10–14 = moderate
//   15–21 = severe

const QUESTIONS = [
  'Feeling nervous, anxious, or on edge',
  'Not being able to stop or control worrying',
  'Worrying too much about different things',
  'Trouble relaxing',
  'Being so restless that it is hard to sit still',
  'Becoming easily annoyed or irritable',
  'Feeling afraid as if something awful might happen'
];

const BANDS = [
  { max: 4,  severity: 'minimal',  label: 'Minimal anxiety' },
  { max: 9,  severity: 'mild',     label: 'Mild anxiety' },
  { max: 14, severity: 'moderate', label: 'Moderate anxiety' },
  { max: 21, severity: 'severe',   label: 'Severe anxiety' }
];

function score(answers) {
  if (!Array.isArray(answers) || answers.length !== QUESTIONS.length) {
    return { total: null, severity: 'invalid', label: 'Invalid GAD-7 submission' };
  }
  const total = answers.reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0);
  const band = BANDS.find(b => total <= b.max) || BANDS[BANDS.length - 1];
  return { total, severity: band.severity, label: band.label };
}

module.exports = { QUESTIONS, score, KEY: 'GAD7' };
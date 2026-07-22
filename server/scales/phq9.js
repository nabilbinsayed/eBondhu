// PHQ-9 (Patient Health Questionnaire) — 9 items, scored 0–27.
//
// Each item: "Over the last 2 weeks, how often have you been bothered by…"
// Answers 0–3:
//   0 = Not at all
//   1 = Several days
//   2 = More than half the days
//   3 = Nearly every day
//
// Severity bands (Kroenke, Spitzer & Williams, 2001):
//   0–4  = minimal
//   5–9  = mild
//   10–14 = moderate
//   15–19 = moderately severe
//   20–27 = severe

const QUESTIONS = [
  'Little interest or pleasure in doing things',
  'Feeling down, depressed, or hopeless',
  'Trouble falling/staying asleep, or sleeping too much',
  'Feeling tired or having little energy',
  'Poor appetite or overeating',
  'Feeling bad about yourself — or that you are a failure',
  'Trouble concentrating on things',
  'Moving or speaking slowly — or being fidgety/restless',
  'Thoughts that you would be better off dead, or of hurting yourself'
];

const BANDS = [
  { max: 4,  severity: 'minimal',           label: 'Minimal depression' },
  { max: 9,  severity: 'mild',              label: 'Mild depression' },
  { max: 14, severity: 'moderate',          label: 'Moderate depression' },
  { max: 19, severity: 'moderately_severe', label: 'Moderately severe depression' },
  { max: 27, severity: 'severe',            label: 'Severe depression' }
];

function score(answers) {
  if (!Array.isArray(answers) || answers.length !== QUESTIONS.length) {
    return { total: null, severity: 'invalid', label: 'Invalid PHQ-9 submission' };
  }
  const total = answers.reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0);
  const band = BANDS.find(b => total <= b.max) || BANDS[BANDS.length - 1];
  return { total, severity: band.severity, label: band.label };
}

function isCrisis(total) {
  return Number.isFinite(total) && total >= 20;
}

module.exports = { QUESTIONS, score, isCrisis, KEY: 'PHQ9' };
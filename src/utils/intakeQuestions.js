// Shared list of intake domains. Mirrored on the server in
// server/questionEngine.js. Keep DOMAINS in the same order so client labels
// align with server-side band math.

export const INTAKE_DOMAINS = [
  {
    key: 'sleep_quality',
    short: 'sleep',
    question: 'How would you rate your sleep quality lately?',
    help: 'Restful nights and waking up refreshed.',
    low: 'Poor',
    high: 'Restful'
  },
  {
    key: 'stress_baseline',
    short: 'stress',
    question: 'How manageable is your baseline stress level?',
    help: 'Your usual day-to-day workload and emotional weight.',
    low: 'Heavy',
    high: 'Manageable'
  },
  {
    key: 'focus',
    short: 'focus',
    question: 'How steady is your daily ability to focus?',
    help: 'Sustaining attention on your main priorities.',
    low: 'Scattered',
    high: 'Steady'
  },
  {
    key: 'energy',
    short: 'energy',
    question: 'How is your energy level on most days?',
    help: 'Physical and mental energy to accomplish your goals.',
    low: 'Depleted',
    high: 'Energised'
  }
];

export const INTAKE_SCALE = [
  { val: 0, label: 'Very low' },
  { val: 1, label: 'Low' },
  { val: 2, label: 'Okay' },
  { val: 3, label: 'Good' },
  { val: 4, label: 'Strong' }
];

// Map a domain key (snake_case) to its short label used by charts and the
// server's question engine.
export function shortLabelFor(key) {
  const found = INTAKE_DOMAINS.find(d => d.key === key);
  return found ? found.short : key;
}
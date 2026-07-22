// Shared list of intake domains. Mirrored on the server in
// server/questionEngine.js. Keep DOMAINS in the same order so client labels
// align with server-side band math.

export const INTAKE_DOMAINS = [
  {
    key: 'sleep_quality',
    short: 'sleep',
    question: 'How would you rate your sleep quality lately?',
    help: 'Restful nights, waking up refreshed — not hours in bed.',
    low: 'Rough',
    high: 'Restful'
  },
  {
    key: 'motivation',
    short: 'motivation',
    question: 'How motivated do you feel to tackle the things that matter?',
    help: 'Drive to start and follow through on meaningful tasks.',
    low: 'Stuck',
    high: 'Driven'
  },
  {
    key: 'stress_baseline',
    short: 'stress',
    question: 'How manageable is your baseline stress?',
    help: 'Day-to-day load — not a single bad day, but the usual weight.',
    low: 'Heavy',
    high: 'Manageable'
  },
  {
    key: 'social_connection',
    short: 'connection',
    question: 'How connected do you feel to the people around you?',
    help: 'A sense of belonging, not necessarily how many friends.',
    low: 'Isolated',
    high: 'Connected'
  },
  {
    key: 'focus',
    short: 'focus',
    question: 'How steady is your ability to focus?',
    help: 'Sustaining attention on what you choose to work on.',
    low: 'Scattered',
    high: 'Steady'
  },
  {
    key: 'energy',
    short: 'energy',
    question: 'How is your energy on most days?',
    help: 'Physical and mental energy to do what matters.',
    low: 'Depleted',
    high: 'Energised'
  },
  {
    key: 'habits',
    short: 'habits',
    question: 'How consistent are you with the small daily habits you want to keep?',
    help: 'Sleep time, movement, hydration, screen boundaries — whatever you have committed to.',
    low: 'Inconsistent',
    high: 'Consistent'
  },
  {
    key: 'support_system',
    short: 'support',
    question: 'How strong is your support system when things get hard?',
    help: 'People you can call, lean on, or simply talk to.',
    low: 'Thin',
    high: 'Strong'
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
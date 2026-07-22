// Question engine: rule-based, pure, server-side.
//
// Given a user's profile, recent assessments, and today's check-in history,
// `pickNextQuestion` returns either a question to ask or `{ done: true,
// recommendation }` after the daily cap. The recommendation map (`ACTIONS`)
// points the client at a specific feature route so the suggested action is
// always actionable, never just a platitude.
//
// Keeping this module free of DB / network calls makes it cheap to unit test
// and easy to swap for an LLM-backed orchestrator later (the route handler is
// the only integration point).

// Eight wellbeing domains. Mirror these on the client in
// src/utils/intakeQuestions.js so labels stay in sync.
const DOMAINS = [
  'sleep',
  'motivation',
  'stress',
  'connection',
  'focus',
  'energy',
  'habits',
  'mood'
];

// Curated question banks. Each question carries a `severity` so we can start
// soft ("how is X?") and only drill into heavy questions when the user has
// flagged a domain via the intake or an earlier low answer today.
const QUESTION_BANK = {
  sleep: [
    { id: 'sleep.light',  severity: 'light', text: 'How rested do you feel today?' },
    { id: 'sleep.medium', severity: 'medium', text: 'Roughly how many hours did you sleep last night?' },
    { id: 'sleep.deep',   severity: 'deep', text: 'Did you struggle to fall asleep or stay asleep?' }
  ],
  motivation: [
    { id: 'motivation.light',  severity: 'light',  text: 'How motivated do you feel about today?' },
    { id: 'motivation.medium', severity: 'medium', text: 'Is there one task you keep putting off?' },
    { id: 'motivation.deep',   severity: 'deep',   text: 'When you imagine doing that task, what stops you most?' }
  ],
  stress: [
    { id: 'stress.light',  severity: 'light',  text: 'How manageable does today feel?' },
    { id: 'stress.medium', severity: 'medium', text: 'Is there one thing weighing on you right now?' },
    { id: 'stress.deep',   severity: 'deep',   text: 'How long has that been weighing on you?' }
  ],
  connection: [
    { id: 'connection.light',  severity: 'light',  text: 'How connected do you feel to others today?' },
    { id: 'connection.medium', severity: 'medium', text: 'Have you spoken to someone you trust this week?' },
    { id: 'connection.deep',   severity: 'deep',   text: "What's making it hard to reach out?" }
  ],
  focus: [
    { id: 'focus.light',  severity: 'light',  text: 'How steady has your focus been today?' },
    { id: 'focus.medium', severity: 'medium', text: 'Are you getting pulled into your phone or notifications?' },
    { id: 'focus.deep',   severity: 'deep',   text: 'What environment would help you concentrate most right now?' }
  ],
  energy: [
    { id: 'energy.light',  severity: 'light',  text: 'How is your energy right now?' },
    { id: 'energy.medium', severity: 'medium', text: 'Have you eaten, hydrated, or moved today?' },
    { id: 'energy.deep',   severity: 'deep',   text: "What's draining you the most right now?" }
  ],
  habits: [
    { id: 'habits.light',  severity: 'light',  text: 'Did you stick to any of your habits today?' },
    { id: 'habits.medium', severity: 'medium', text: 'Which habit felt hardest to keep up?' },
    { id: 'habits.deep',   severity: 'deep',   text: 'What usually gets in the way of that habit?' }
  ],
  mood: [
    { id: 'mood.light',  severity: 'light',  text: 'How is your overall mood right now?' },
    { id: 'mood.medium', severity: 'medium', text: 'Is there a small win from today you can name?' },
    { id: 'mood.deep',   severity: 'deep',   text: "If today were a chapter title, what would it be?" }
  ]
};

// Map (domain, score band) → a concrete feature suggestion. The `route` is
// what the client navigates to; `copy` is what the Mascot / card displays.
const ACTIONS = {
  sleep: {
    low:    { route: '/meditation', copy: 'A short body-scan could help you wind down tonight.' },
    medium: { route: '/meditation', copy: 'Try a 5-minute breath focus before bed.' },
    high:   { route: '/gratitude',  copy: 'Your sleep has been solid — a quick gratitude note keeps the rhythm.' }
  },
  motivation: {
    low:    { route: '/goals',     copy: "Pick one small goal and start a 10-minute Pomodoro — momentum beats motivation." },
    medium: { route: '/pomodoro',  copy: 'A short Pomodoro on the task you keep avoiding is usually enough.' },
    high:   { route: '/goals',     copy: 'Channel today into your weekly goal — a Pomodoro would lock it in.' }
  },
  stress: {
    low:    { route: '/crisis',    copy: "Stress sounds high. Consider the Crisis resources or talking to someone you trust." },
    medium: { route: '/meditation', copy: 'A 3-minute grounding meditation would help reset your stress.' },
    high:   { route: '/journal',   copy: 'Naming the weight in a journal entry often loosens its grip.' }
  },
  connection: {
    low:    { route: '/journal',  copy: 'Try writing down one person you could text today — even a small "hi" counts.' },
    medium: { route: '/gratitude', copy: 'A short gratitude note to someone you appreciate can lift the day.' },
    high:   { route: '/journal',  copy: 'Your connection is strong — keep it warm with a short journal reflection.' }
  },
  focus: {
    low:    { route: '/pomodoro', copy: 'A 25-minute Pomodoro with notifications off could break the fog.' },
    medium: { route: '/pomodoro', copy: 'Try a 15-minute focus block and see if it pulls you back in.' },
    high:   { route: '/goals',    copy: 'Focus is sharp — pour it into your most important goal today.' }
  },
  energy: {
    low:    { route: '/meditation', copy: 'A glass of water, a short walk, then a 3-minute breath — that stack usually helps.' },
    medium: { route: '/meditation', copy: 'A short grounding meditation can quietly lift your energy.' },
    high:   { route: '/goals',      copy: 'Energy is high — ride it into a meaningful Pomodoro.' }
  },
  habits: {
    low:    { route: '/goals',     copy: 'Pick the smallest version of the habit and do it for 2 minutes.' },
    medium: { route: '/pomodoro',  copy: 'A 10-minute Pomodoro on the habit is usually enough to restart the chain.' },
    high:   { route: '/gratitude', copy: "Habits are clicking — log a quick gratitude to anchor today's win." }
  },
  mood: {
    low:    { route: '/journal',  copy: 'Write a short journal entry — even three sentences helps release pressure.' },
    medium: { route: '/gratitude', copy: 'A gratitude note right now could nudge your day upward.' },
    high:   { route: '/journal',  copy: 'Mood is bright — capture it in a journal entry while it lasts.' }
  }
};

// Daily check-in cap. Four is "not too insistive" (per the brief) while still
// leaving room for one drilldown chain per session.
const DAILY_CAP = 4;

// Treat values 0–1 as a flag for the domain — i.e. the user is signalling a
// real problem worth a follow-up question.
const LOW_VALUE_THRESHOLD = 1;

// Score bands for the recommendation map. 0–1 = low, 2 = medium, 3–4 = high.
function scoreBand(value) {
  if (value <= LOW_VALUE_THRESHOLD) return 'low';
  if (value <= 2) return 'medium';
  return 'high';
}

// Score the worst-domain priority from the intake profile. Lower = worse.
// Returns a sorted list: worst domain first.
function profilePriority(profile) {
  if (!profile) return DOMAINS.map(d => ({ domain: d, score: 2 }));
  return DOMAINS
    .map(d => ({ domain: d, score: profile[d] ?? 2 }))
    .sort((a, b) => a.score - b.score);
}

// Pull the worst-domain signal from the most recent assessment. The 7
// questions in src/utils/assessment.js map onto the first 7 domains in order;
// mood rides along separately so we still cover it.
function recentAssessmentDomains(recentAssessments) {
  if (!recentAssessments || recentAssessments.length === 0) return [];
  const latest = recentAssessments[0];
  let answers = [];
  try { answers = JSON.parse(latest.answers || '[]'); } catch { answers = []; }
  const labels = ['sleep', 'motivation', 'stress', 'connection', 'focus', 'energy', 'habits'];
  const pairs = [];
  labels.forEach((d, i) => {
    const v = answers[i];
    if (typeof v === 'number') pairs.push({ domain: d, score: v });
  });
  if (typeof latest.score === 'number') {
    pairs.push({ domain: 'mood', score: Math.min(4, Math.round((latest.score / 20) * 4)) });
  }
  return pairs.sort((a, b) => a.score - b.score);
}

// Pick the next question. `todayCheckins` should be the array of rows already
// stored today for the user. Returns either a question payload or
// `{ done: true, recommendation }`.
function pickNextQuestion({
  profile,
  recentAssessments = [],
  todayCheckins = [],
  // `now` is part of the public API for deterministic testing — reserved for
  // future date-aware heuristics (e.g. skip questions after a quiet window).
  // eslint-disable-next-line no-unused-vars
  now = new Date()
} = {}) {
  const askedToday = todayCheckins.length;
  if (askedToday >= DAILY_CAP) {
    const last = todayCheckins[todayCheckins.length - 1];
    return { done: true, recommendation: recommendForDomain(last.domain, last.value) };
  }

  // 1. Drilldown: if the user just answered low on a domain today, follow up
  //    with the next-severity question in that domain.
  const lastAnswer = todayCheckins[askedToday - 1];
  if (lastAnswer && lastAnswer.value <= LOW_VALUE_THRESHOLD) {
    const next = nextSeverityQuestion(lastAnswer.domain, lastAnswer.questionId);
    if (next) {
      return {
        question: { id: next.id, domain: lastAnswer.domain, text: next.text, severity: next.severity },
        asked: askedToday + 1,
        remaining: DAILY_CAP - (askedToday + 1)
      };
    }
  }

  // 2. Cold start (no intake yet): rotate through domains gently.
  // 3. With intake + recent data: combine the worst-from-profile and
  //    worst-from-recent-assessment to pick the highest-priority domain.
  const priority = [
    ...profilePriority(profile),
    ...recentAssessmentDomains(recentAssessments)
  ];
  const askedDomains = new Set(todayCheckins.map(c => c.domain));
  const candidate = priority.find(p => !askedDomains.has(p.domain)) || priority[0];

  const askedIds = new Set(todayCheckins.map(c => c.questionId));
  const question = pickSeverityFor(candidate.domain, candidate.score, askedIds);

  return {
    question: { id: question.id, domain: candidate.domain, text: question.text, severity: question.severity },
    asked: askedToday + 1,
    remaining: DAILY_CAP - (askedToday + 1)
  };
}

// Pick the lightest question whose severity fits the user's signal. We never
// jump straight to "deep" without at least one prior answer in that domain.
function pickSeverityFor(domain, score, askedIds) {
  const bank = QUESTION_BANK[domain] || [];
  if (score <= LOW_VALUE_THRESHOLD) {
    return bank.find(q => q.severity === 'light' && !askedIds.has(q.id)) || bank[0];
  }
  if (score <= 2) {
    return bank.find(q => q.severity === 'light' && !askedIds.has(q.id)) || bank[0];
  }
  return bank.find(q => q.severity === 'light' && !askedIds.has(q.id)) || bank[0];
}

// Given the question we just asked and the prior one in the same domain,
// return the next-severity follow-up or null if we've exhausted the bank.
function nextSeverityQuestion(domain, lastQuestionId) {
  const bank = QUESTION_BANK[domain] || [];
  const idx = bank.findIndex(q => q.id === lastQuestionId);
  if (idx === -1 || idx === bank.length - 1) return null;
  return bank[idx + 1];
}

// Build the { route, copy } recommendation for a single domain/value.
function recommendForDomain(domain, value) {
  const band = scoreBand(value ?? 2);
  return (ACTIONS[domain] && ACTIONS[domain][band]) || {
    route: '/dashboard',
    copy: "Here's a gentle nudge for tomorrow."
  };
}

// Public surface.
module.exports = {
  DOMAINS,
  QUESTION_BANK,
  ACTIONS,
  DAILY_CAP,
  pickNextQuestion,
  recommendForDomain,
  scoreBand
};

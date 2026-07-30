// Progressive profiling queue.
//
// Goal: surface the *one* most useful missing profile question after a user
// completes a core loop (Pomodoro, task, meditation, journal). Keeps Day-1
// onboarding lightweight while building a fuller profile over the first
// week.
//
// Rules:
//   - Picked deterministically from `profile_questions` minus what the user
//     has already answered (intake + queue answers).
//   - Avoids repeating the same domain within 3 days.
//   - Once per core-loop trigger (caller passes the event type).
//   - Returns null when everything relevant has been answered so the client
//     can silently skip the modal.

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

// The intake already covers these — included here so the queue treats them
// as "answered" once `user_profile` has them filled.
const INTAKE_KEYS = new Set([
  'sleep_quality', 'motivation', 'stress_baseline', 'social_connection',
  'focus', 'energy', 'habits', 'support_system'
]);

// Pick the next question to ask.
//
// Arguments:
//   profile           — the `user_profile` row (intake answers) or null.
//   existingAnswers   — list of { q_key, answered_at } rows for the user.
//   questions         — list of `profile_questions` rows (ordered).
//   now               — Date for deterministic tests.
//
// Returns: { key, label, kind, helper, choices, prompt } | null
function pickNextMissing({ profile, existingAnswers = [], questions = [], now = new Date() } = {}) {
  if (!questions || questions.length === 0) return null;

  // Build the answered-key set. Intake answers live on `user_profile`; queue
  // answers live on `profile_answers`. We respect both so a re-prompt of a
  // previously skipped question doesn't fire right away.
  const answered = new Set();
  if (profile) {
    INTAKE_KEYS.forEach(k => {
      if (Number.isFinite(profile[k]) && profile[k] >= 0) answered.add(k);
    });
  }
  existingAnswers.forEach(a => { if (a && a.q_key) answered.add(a.q_key); });

  // Recently asked within the last 3 days — give the user a break.
  const recently = new Set(
    existingAnswers
      .filter(a => a && a.answered_at && (now - new Date(a.answered_at).getTime()) < THREE_DAYS_MS)
      .map(a => a.q_key)
  );

  // Walk the curated list in display order. Prefer questions that are
  // *unanswered AND not recently asked*; fall back to *unanswered*; finally
  // fall back to *not recently asked* so the queue can still drive
  // re-confirmation after a meaningful change (e.g. chronotype).
  const unanswered = questions.filter(q => !answered.has(q.key));
  const candidate =
    unanswered.find(q => !recently.has(q.key)) ||
    unanswered[0] ||
    questions.find(q => !recently.has(q.key));

  if (!candidate) return null;

  const choices = candidate.choices_json
    ? safeParseArray(candidate.choices_json)
    : null;

  return {
    key: candidate.key,
    label: candidate.label,
    kind: candidate.kind,
    helper: candidate.helper,
    choices,
    prompt: buildPrompt(candidate)
  };
}

const QUESTION_PROMPTS = {
  sleep_quality: 'How would you rate your sleep quality lately?',
  motivation: 'How motivated do you feel right now?',
  stress_baseline: 'How high is your baseline stress level?',
  social_connection: 'How strong is your sense of social connection?',
  focus: 'How steady has your focus been recently?',
  energy: 'How would you rate your daily energy level?',
  habits: 'How consistent are your healthy daily habits?',
  support_system: 'How strong is your personal support system?',
  chronotype: 'When do you feel most alert and productive?',
  screen_time: 'Roughly how many hours of recreational screen time do you get per day?',
  caffeine: 'How many caffeinated drinks do you consume per day?',
  exercise: 'How often do you engage in physical exercise?'
};

// Build a friendly prompt string for the question. Keeps the modal copy
// tight so it fits a 1-tap UI.
function buildPrompt(q) {
  if (q.key && QUESTION_PROMPTS[q.key]) {
    return QUESTION_PROMPTS[q.key];
  }
  if (q.label && q.label.includes('?')) {
    return q.label;
  }
  return q.label ? `How would you rate your ${q.label.toLowerCase()}?` : 'Quick Check-in';
}

// Decode the choices JSON safely. Bad rows in the seed shouldn't crash the
// request — we just return no choices and the client renders a 0–4 slider.
function safeParseArray(json) {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

// Pick the scale key (rotation = PHQ9 → GAD7 → PSS → PHQ9 → …) for a given
// week. Used by /api/scales/this-week so the user sees exactly one clinical
// scale per week.
const SCALE_ROTATION = ['PHQ9', 'GAD7', 'PSS'];
function pickScaleForWeek({ now = new Date() } = {}) {
  // ISO week number keeps the rotation stable regardless of timezone shifts
  // — week 1 of the year is PHQ-9, week 2 is GAD-7, etc.
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const weekNum = Math.floor((now - startOfYear) / (7 * 24 * 60 * 60 * 1000));
  return SCALE_ROTATION[weekNum % SCALE_ROTATION.length];
}

// ISO week start (Monday) — used as the `week_start` key on weekly_scales so
// the same calendar week always maps to the same row.
function isoWeekStart(now = new Date()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay() || 7; // Sunday = 7
  if (day !== 1) d.setDate(d.getDate() - (day - 1));
  return d.toISOString().slice(0, 10);
}

module.exports = {
  pickNextMissing,
  pickScaleForWeek,
  isoWeekStart,
  SCALE_ROTATION
};

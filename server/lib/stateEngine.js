// State inference engine.
//
// Combines explicit clinical signal (latest PHQ-9/GAD-7/PSS), the user's
// own profile, EMA micro-answers, and behavioral metrics (focus minutes,
// tasks completed, journal/gratitude presence) into a single 0–100 wellness
// score. Maps that score onto a discrete state and emits a list of triggers
// the client can act on.
//
// Deterministic: same inputs → same output. No randomness, no LLM. Pure
// function so the route handler stays a thin wrapper.

const STATES = ['optimal', 'coasting', 'at_risk', 'burnout_risk'];

// Thresholds for the score band. The array is sorted ASCENDING by `max` so
// the first band whose `max` is >= the score wins — i.e. a low score lands
// in burnout_risk, a high score lands in optimal.
const SCORE_BANDS = [
  { max: 34,  state: 'burnout_risk', label: 'Burnout risk' },
  { max: 54,  state: 'at_risk',      label: 'At risk' },
  { max: 74,  state: 'coasting',     label: 'Coasting' },
  { max: 100, state: 'optimal',      label: 'Optimal' }
];

// Hard overrides — clinical signal trumps the composite score. If any of
// these are true, we force the state.
const HARD_OVERRIDES = [
  { test: ({ latestPhq9 }) => Number.isFinite(latestPhq9) && latestPhq9 >= 15, state: 'burnout_risk', reason: 'PHQ-9 ≥ 15 (moderately severe or worse)' },
  { test: ({ latestPss })  => Number.isFinite(latestPss)  && latestPss  >= 27, state: 'burnout_risk', reason: 'PSS ≥ 27 (high perceived stress)' }
];

// Build the 0–100 wellness score from the input bundle. Each signal has a
// weight; missing signals are skipped (their weight is redistributed to the
// remaining ones so the score stays 0–100).
const WEIGHTS = {
  profileAvg:    25,   // intake domains average (0–4 → scaled to 0–100)
  recentEma:     15,   // mean EMA value over the past 3 days (0–4)
  clinical:      20,   // inverse of latest clinical-scale severity
  engagement:    20,   // tasks completed + journals + gratitude + focus (rolling 7d)
  consistency:   10,   // % of days with any tracked signal in the past 7 days
  momentum:      10    // improvement vs the prior 7 days
};

// inferState — the pure function the route handler calls.
//
// `bundle` shape:
//   {
//     profile: { sleep_quality, motivation, ... } | null,
//     recentEma: [{ value }, ...]          (last 3 days, not skipped),
//     latestScales: { PHQ9, GAD7, PSS }   (each is { total, severity } | null),
//     last7: { tasksCompleted, focusMinutes, journalsWritten, gratitudeWritten, emaCount, activeDays },
//     prev7: same shape — for the momentum signal,
//     latestPhq9, latestPss                (shortcuts for hard overrides)
//   }
//
// Returns:
//   { score: 0..100, state, label, drivers: [{label, weight, detail}], triggers: [...], reasons: [...] }
function inferState(bundle = {}) {
  const reasons = [];
  const drivers = [];

  // 1. Profile average (intake domains 0–4 → 0–100).
  const profileAvg = avgProfile(bundle.profile);
  if (profileAvg !== null) {
    drivers.push({ label: 'Intake profile', weight: WEIGHTS.profileAvg, score: Math.round(profileAvg * 25) });
  }

  // 2. EMA mean over the last 3 days.
  const emaMean = mean(bundle.recentEma, 'value');
  if (emaMean !== null) {
    drivers.push({ label: 'Recent EMA', weight: WEIGHTS.recentEma, score: Math.round((emaMean / 4) * 100) });
  }

  // 3. Clinical signal — average severity of the latest of each scale,
  //    inverted so higher = healthier. 0 (minimal) → 100, 1 (mild) → 75, …,
  //    4 (severe) → 0.
  const clinicalScore = clinicalInverse(bundle.latestScales);
  if (clinicalScore !== null) {
    drivers.push({ label: 'Clinical scales', weight: WEIGHTS.clinical, score: clinicalScore });
  }

  // 4. Engagement (rolling 7 days). Caps: 12 tasks, 600 focus minutes, 7
  //    journals, 7 gratitude entries. Each component weighted equally.
  const engagement = engagementScore(bundle.last7);
  drivers.push({ label: 'Weekly engagement', weight: WEIGHTS.engagement, score: engagement });

  // 5. Consistency — % of the last 7 days with any tracked signal.
  const consistency = clamp01(((bundle.last7 && bundle.last7.activeDays) || 0) / 7) * 100;
  drivers.push({ label: 'Daily consistency', weight: WEIGHTS.consistency, score: Math.round(consistency) });

  // 6. Momentum — improvement vs the prior 7 days on the same engagement
  //    score. ±20 point swing mapped onto 50 ± clamp(swing*5, 0, 50).
  const momentum = momentumScore(bundle.last7, bundle.prev7);
  drivers.push({ label: 'Trend momentum', weight: WEIGHTS.momentum, score: momentum });

  // Sum the weighted drivers, but only over the weights that actually
  // contributed (so a brand-new user without EMA still gets a 0–100 score).
  const totalWeight = drivers.reduce((s, d) => s + d.weight, 0) || 1;
  const composite = drivers.reduce((s, d) => s + d.score * d.weight, 0) / totalWeight;
  const score = Math.max(0, Math.min(100, Math.round(composite)));

  // Apply hard overrides first.
  let finalState = pickBand(score).state;
  let finalLabel = pickBand(score).label;
  for (const o of HARD_OVERRIDES) {
    if (o.test(bundle)) {
      finalState = o.state;
      finalLabel = 'Burnout risk';
      reasons.push(o.reason);
      break;
    }
  }

  // Build the trigger list — the actionable client-side suggestions.
  const triggers = buildTriggers({
    state: finalState,
    bundle,
    score,
    drivers
  });

  return {
    score,
    state: finalState,
    label: finalLabel,
    drivers: drivers.map(d => ({ ...d })),
    triggers,
    reasons
  };
}

// Helpers ------------------------------------------------------------------

function avgProfile(profile) {
  if (!profile) return null;
  const keys = ['sleep_quality', 'motivation', 'stress_baseline', 'social_connection', 'focus', 'energy', 'habits', 'support_system'];
  const vals = keys.map(k => profile[k]).filter(v => Number.isFinite(v) && v >= 0);
  if (vals.length === 0) return null;
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

function mean(arr, key) {
  if (!Array.isArray(arr) || arr.length === 0) return null;
  const vals = arr.map(x => x && x[key]).filter(v => Number.isFinite(v));
  if (vals.length === 0) return null;
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

function clinicalInverse(latestScales) {
  if (!latestScales) return null;
  const vals = [];
  const sevMap = { minimal: 0, mild: 1, moderate: 2, moderately_severe: 3, severe: 4, low: 0, moderate_2: 1, high: 3 };
  // Allow either { severity } or { total } — total is the canonical input
  // (matches the scored scale output).
  Object.values(latestScales).forEach(s => {
    if (!s) return;
    if (typeof s.total === 'number') {
      // Normalize PHQ-9 (0–27) to 0–4, GAD-7 (0–21) to 0–4, PSS (0–40) to 0–4.
      let severityRank;
      if (s.severity === 'minimal' || s.severity === 'low') severityRank = 0;
      else if (s.severity === 'mild') severityRank = 1;
      else if (s.severity === 'moderate') severityRank = 2;
      else if (s.severity === 'moderately_severe') severityRank = 3;
      else if (s.severity === 'severe' || s.severity === 'high') severityRank = 4;
      else if (typeof s.total === 'number') {
        // Fall back: convert the raw total via the same band logic the
        // scale modules use, mapped onto 0–4.
        severityRank = rawToRank(s.total);
      } else return;
      vals.push(4 - severityRank);
    } else if (sevMap[s.severity] != null) {
      vals.push(4 - sevMap[s.severity]);
    }
  });
  if (vals.length === 0) return null;
  return Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 25);
}

function rawToRank(total) {
  // Conservative band mapping when only the raw total is known.
  if (total <= 4) return 0;
  if (total <= 9) return 1;
  if (total <= 14) return 2;
  if (total <= 19) return 3;
  return 4;
}

function engagementScore(last7) {
  if (!last7) return 0;
  // Each component is clamped to its cap so one giant day can't dominate.
  const tasks = clamp01((last7.tasksCompleted || 0) / 12) * 25;
  const focus = clamp01((last7.focusMinutes || 0) / 600) * 25;
  const journals = clamp01((last7.journalsWritten || 0) / 7) * 25;
  const gratitude = clamp01((last7.gratitudeWritten || 0) / 7) * 25;
  return Math.round(tasks + focus + journals + gratitude);
}

function momentumScore(last7, prev7) {
  const delta = (engagementScore(last7) - engagementScore(prev7)) / 100;
  const mapped = 50 + clamp(delta * 5, -50, 50);
  return Math.round(clamp(mapped, 0, 100));
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}
function clamp01(n) {
  return clamp(n || 0, 0, 1);
}

function pickBand(score) {
  return SCORE_BANDS.find(b => score <= b.max) || SCORE_BANDS[SCORE_BANDS.length - 1];
}

// Build the trigger list. Each trigger is an explicit client hint with a
// stable `type` the UI knows how to act on.
function buildTriggers({ state, bundle, score, drivers }) {
  const triggers = [];

  if (state === 'burnout_risk') {
    triggers.push({ type: 'pause_heavy_reminders', copy: 'We have paused heavy task reminders while you regroup.' });
    triggers.push({ type: 'suggest_meditation',    copy: 'A 3-minute grounding meditation could help right now.' });
    triggers.push({ type: 'open_crisis_resources', copy: 'Please consider talking to someone — helplines are one tap away.' });
    return triggers;
  }

  if (state === 'at_risk') {
    triggers.push({ type: 'soften_pace',           copy: 'Consider softening today\'s goals to one or two wins.' });
    triggers.push({ type: 'suggest_meditation',    copy: 'A short breath or body-scan would help reset the day.' });
    return triggers;
  }

  if (state === 'coasting') {
    // Coasting: gentle nudge, not a heavy course correction.
    const lowDriver = [...drivers].sort((a, b) => a.score - b.score)[0];
    if (lowDriver && lowDriver.label === 'Weekly engagement') {
      triggers.push({ type: 'suggest_pomodoro', copy: 'A short Pomodoro would lift the engagement signal today.' });
    } else if (lowDriver && lowDriver.label === 'Recent EMA') {
      triggers.push({ type: 'suggest_journal', copy: 'A quick journal note could help you name what is on your mind.' });
    } else {
      triggers.push({ type: 'suggest_gratitude', copy: 'A single gratitude line would be a kind reset today.' });
    }
    return triggers;
  }

  // Optimal — pay it forward.
  triggers.push({ type: 'suggest_kindness', copy: 'You are in a steady place. Consider sending a kind message to someone you appreciate.' });
  return triggers;
}

// Build the bundle that `inferState` expects. Pulled out as its own function
// so route handlers stay readable.
function buildBundle({ profile, recentEma, latestScales, dailyRecords = [] }) {
  const last7 = aggregate(dailyRecords.slice(-7));
  const prev7 = aggregate(dailyRecords.slice(-14, -7));

  const latestPhq9 = latestScales && latestScales.PHQ9 ? latestScales.PHQ9.total : null;
  const latestPss  = latestScales && latestScales.PSS  ? latestScales.PSS.total  : null;

  return {
    profile,
    recentEma,
    latestScales,
    last7,
    prev7,
    latestPhq9,
    latestPss
  };
}

function aggregate(records) {
  if (!records || records.length === 0) {
    return { tasksCompleted: 0, focusMinutes: 0, meditationMinutes: 0, journalsWritten: 0, gratitudeWritten: 0, emaCount: 0, activeDays: 0 };
  }
  const sum = (k) => records.reduce((s, r) => s + (Number(r[k]) ? Number(r[k]) : 0), 0);
  const activeDays = records.filter(r =>
    (Number(r.mood_avg) > 0) ||
    (Number(r.tasks_completed) > 0) ||
    (Number(r.focus_minutes) > 0) ||
    (Number(r.meditation_minutes) > 0) ||
    r.journal_written ||
    r.gratitude_written
  ).length;
  return {
    tasksCompleted: sum('tasks_completed'),
    focusMinutes: sum('focus_minutes'),
    meditationMinutes: sum('meditation_minutes'),
    journalsWritten: sum('journal_written'),
    gratitudeWritten: sum('gratitude_written'),
    emaCount: sum('ema_count'),
    activeDays
  };
}

module.exports = {
  STATES,
  SCORE_BANDS,
  WEIGHTS,
  inferState,
  buildBundle
};

// EMA (Ecological Momentary Assessment) — event-contingent micro-prompts.
//
// We never want to badger the user. The rules below keep the cadence gentle
// and the prompts tight (one tap, can skip):
//   - At most DAILY_CAP EMAs per day.
//   - Fire only on qualifying "core loop" events (pomodoro_complete,
//     meditation_complete, goal_complete, journal_create).
//   - Cooldown of COOLDOWN_MIN minutes between EMAs.
//   - Skip if the latest user state is already in a critical band — the
//     CrisisModal owns that moment, not an EMA.

const DAILY_CAP = 3;
const COOLDOWN_MIN = 45;

// Event types that may trigger an EMA. Keep this list explicit so we never
// accidentally spam on page navigation.
const TRIGGER_EVENTS = new Set([
  'pomodoro_complete',
  'meditation_complete',
  'goal_complete',
  'journal_create'
]);

// One prompt per trigger event. Each is a single 0–4 scale (Very low → Strong)
// so the user can answer in one tap.
const PROMPT_BY_TRIGGER = {
  pomodoro_complete: 'How is your energy right now, after that focus block?',
  meditation_complete: 'How calm do you feel after that session?',
  goal_complete: 'How satisfied do you feel after finishing that task?',
  journal_create: 'How much lighter do you feel after writing that down?'
};

// Decide whether to fire an EMA prompt for `triggerEvent`.
//
// `ctx` is:
//   { triggerEventType, recentEmaCount, minutesSinceLastEma, currentState }
//
// Returns: { shouldFire: true, prompt } | { shouldFire: false, reason }
function shouldFireEMA({ triggerEventType, recentEmaCount = 0, minutesSinceLastEma = Infinity, currentState = null } = {}) {
  if (!triggerEventType || !TRIGGER_EVENTS.has(triggerEventType)) {
    return { shouldFire: false, reason: 'non_trigger_event' };
  }
  if (recentEmaCount >= DAILY_CAP) {
    return { shouldFire: false, reason: 'daily_cap_reached' };
  }
  if (minutesSinceLastEma < COOLDOWN_MIN) {
    return { shouldFire: false, reason: 'cooldown_active' };
  }
  if (currentState === 'burnout_risk' || currentState === 'crisis') {
    return { shouldFire: false, reason: 'crisis_path' };
  }
  return {
    shouldFire: true,
    prompt: PROMPT_BY_TRIGGER[triggerEventType] || 'How are you feeling right now?'
  };
}

// Roll the EMA counts into the day's aggregate (used by the roll-up job).
function countEmaByDay(emaRows) {
  const byDay = {};
  emaRows.forEach(r => {
    const day = (r.created_at || '').slice(0, 10);
    if (!day) return;
    if (!byDay[day]) byDay[day] = { count: 0, skipped: 0, avg_value: null, sum: 0, n: 0 };
    byDay[day].count += 1;
    if (r.skipped) byDay[day].skipped += 1;
    if (Number.isFinite(r.value)) {
      byDay[day].sum += r.value;
      byDay[day].n += 1;
    }
  });
  Object.values(byDay).forEach(v => {
    v.avg_value = v.n ? Math.round((v.sum / v.n) * 100) / 100 : null;
  });
  return byDay;
}

module.exports = {
  DAILY_CAP,
  COOLDOWN_MIN,
  TRIGGER_EVENTS,
  PROMPT_BY_TRIGGER,
  shouldFireEMA,
  countEmaByDay
};

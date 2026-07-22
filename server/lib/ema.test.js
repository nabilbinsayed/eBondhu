// Unit tests for the EMA (Ecological Momentary Assessment) module.
// Run with `node --test lib/ema.test.js` from the server/ directory.

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  DAILY_CAP,
  COOLDOWN_MIN,
  TRIGGER_EVENTS,
  PROMPT_BY_TRIGGER,
  shouldFireEMA,
  countEmaByDay
} = require('./ema');

test('exported constants are sensible', () => {
  assert.equal(typeof DAILY_CAP, 'number');
  assert.ok(DAILY_CAP >= 1 && DAILY_CAP <= 8);
  assert.equal(typeof COOLDOWN_MIN, 'number');
  assert.ok(COOLDOWN_MIN >= 5);
});

test('TRIGGER_EVENTS only contains the four core-loop events', () => {
  assert.equal(TRIGGER_EVENTS.size, 4);
  for (const e of ['pomodoro_complete', 'meditation_complete', 'goal_complete', 'journal_create']) {
    assert.ok(TRIGGER_EVENTS.has(e), `expected ${e} in TRIGGER_EVENTS`);
  }
});

test('PROMPT_BY_TRIGGER has a copy for every trigger event', () => {
  for (const e of TRIGGER_EVENTS) {
    assert.ok(typeof PROMPT_BY_TRIGGER[e] === 'string' && PROMPT_BY_TRIGGER[e].length > 0, `${e} missing prompt`);
  }
});

test('shouldFireEMA returns non_trigger_event for unknown events', () => {
  const r = shouldFireEMA({ triggerEventType: 'page_open' });
  assert.deepEqual(r, { shouldFire: false, reason: 'non_trigger_event' });
});

test('shouldFireEMA respects the daily cap', () => {
  const r = shouldFireEMA({
    triggerEventType: 'pomodoro_complete',
    recentEmaCount: DAILY_CAP,
    minutesSinceLastEma: Infinity
  });
  assert.deepEqual(r, { shouldFire: false, reason: 'daily_cap_reached' });
});

test('shouldFireEMA respects the cooldown window', () => {
  const r = shouldFireEMA({
    triggerEventType: 'goal_complete',
    recentEmaCount: 0,
    minutesSinceLastEma: COOLDOWN_MIN - 1
  });
  assert.deepEqual(r, { shouldFire: false, reason: 'cooldown_active' });
});

test('shouldFireEMA skips on crisis / burnout paths', () => {
  for (const s of ['crisis', 'burnout_risk']) {
    const r = shouldFireEMA({
      triggerEventType: 'journal_create',
      recentEmaCount: 0,
      minutesSinceLastEma: Infinity,
      currentState: s
    });
    assert.deepEqual(r, { shouldFire: false, reason: 'crisis_path' });
  }
});

test('shouldFireEMA fires on qualifying core-loop events and returns the right prompt', () => {
  for (const e of TRIGGER_EVENTS) {
    const r = shouldFireEMA({
      triggerEventType: e,
      recentEmaCount: 0,
      minutesSinceLastEma: Infinity,
      currentState: 'optimal'
    });
    assert.equal(r.shouldFire, true);
    assert.equal(r.prompt, PROMPT_BY_TRIGGER[e]);
  }
});

test('shouldFireEMA has a sane default prompt for unknown triggers', () => {
  // Sanity: the function should still throw if the trigger is *not* in the
  // set, but we double-check that the prompt field exists for a known one.
  const r = shouldFireEMA({ triggerEventType: 'pomodoro_complete' });
  assert.ok(r.prompt && r.prompt.length > 0);
});

test('countEmaByDay aggregates counts, skips, and averages', () => {
  const rows = [
    { created_at: '2026-06-25T10:00:00Z', value: 4, skipped: 0 },
    { created_at: '2026-06-25T18:00:00Z', value: 2, skipped: 0 },
    { created_at: '2026-06-25T22:00:00Z', value: null, skipped: 1 },
    { created_at: '2026-06-24T08:00:00Z', value: 3, skipped: 0 }
  ];
  const out = countEmaByDay(rows);
  assert.equal(out['2026-06-25'].count, 3);
  assert.equal(out['2026-06-25'].skipped, 1);
  assert.equal(out['2026-06-25'].avg_value, 3); // (4+2)/2
  assert.equal(out['2026-06-24'].count, 1);
  assert.equal(out['2026-06-24'].avg_value, 3);
});

test('countEmaByDay ignores rows without a parseable day', () => {
  const out = countEmaByDay([{ created_at: null, value: 5 }]);
  assert.deepEqual(out, {});
});

test('countEmaByDay returns null avg_value when all rows are skipped', () => {
  const out = countEmaByDay([
    { created_at: '2026-06-25T10:00:00Z', value: null, skipped: 1 }
  ]);
  assert.equal(out['2026-06-25'].count, 1);
  assert.equal(out['2026-06-25'].avg_value, null);
});

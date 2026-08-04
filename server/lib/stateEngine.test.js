// Unit tests for the state inference engine.
// The engine is a pure function: same bundle → same state. No DB or HTTP.

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  STATES,
  SCORE_BANDS,
  WEIGHTS,
  inferState,
  buildBundle
} = require('./stateEngine');

const perfectProfile = {
  sleep_quality: 4, motivation: 4, stress_baseline: 4, social_connection: 4,
  focus: 4, energy: 4, habits: 4, support_system: 4
};

const brokenProfile = {
  sleep_quality: 0, motivation: 0, stress_baseline: 0, social_connection: 0,
  focus: 0, energy: 0, habits: 0, support_system: 0
};

test('STATES and SCORE_BANDS cover the four wellness states', () => {
  assert.deepEqual([...STATES], ['optimal', 'coasting', 'at_risk', 'burnout_risk']);
  // SCORE_BANDS is sorted ascending by `max` so `find` resolves the right
  // band: lowest score → burnout_risk first, highest → optimal last.
  const labels = SCORE_BANDS.map(b => b.state);
  assert.deepEqual(labels, ['burnout_risk', 'at_risk', 'coasting', 'optimal']);
  // Max thresholds must be monotonic.
  const maxes = SCORE_BANDS.map(b => b.max);
  for (let i = 1; i < maxes.length; i++) {
    assert.ok(maxes[i] > maxes[i - 1], `band ${i} max should be > previous`);
  }
});

test('WEIGHTS sum to 100', () => {
  const total = Object.values(WEIGHTS).reduce((s, w) => s + w, 0);
  assert.equal(total, 100);
});

test('inferState returns a sane shape for an empty bundle', () => {
  const r = inferState({});
  assert.equal(typeof r.score, 'number');
  assert.ok(r.score >= 0 && r.score <= 100);
  assert.ok(STATES.includes(r.state));
  assert.equal(typeof r.label, 'string');
  assert.ok(Array.isArray(r.drivers));
  assert.ok(Array.isArray(r.triggers));
  assert.ok(Array.isArray(r.reasons));
});

test('inferState scores a high-engagement, healthy user as optimal', () => {
  const r = inferState({
    profile: perfectProfile,
    recentEma: [{ value: 4 }, { value: 4 }, { value: 4 }],
    latestScales: {
      PHQ9: { total: 1,  severity: 'minimal' },
      GAD7: { total: 2,  severity: 'minimal' },
      PSS:  { total: 4,  severity: 'low' }
    },
    last7: { tasksCompleted: 12, focusMinutes: 600, journalsWritten: 7, gratitudeWritten: 7, activeDays: 7 },
    prev7: { tasksCompleted: 4, focusMinutes: 120, journalsWritten: 1, gratitudeWritten: 1, activeDays: 3 }
  });
  assert.equal(r.state, 'optimal');
  assert.ok(r.score >= 75, `expected high score, got ${r.score}`);
});

test('inferState scores a disengaged user as at_risk or worse', () => {
  const r = inferState({
    profile: brokenProfile,
    recentEma: [{ value: 0 }, { value: 0 }, { value: 0 }],
    latestScales: {
      PHQ9: { total: 16, severity: 'moderately_severe' },
      GAD7: { total: 14, severity: 'moderate' }
    },
    latestPhq9: 16,
    last7: { tasksCompleted: 0, focusMinutes: 0, journalsWritten: 0, gratitudeWritten: 0, activeDays: 0 }
  });
  assert.ok(['at_risk', 'burnout_risk'].includes(r.state), `state was ${r.state}`);
});

test('inferState calculates consistency score proportionally (1 active day = 14%)', () => {
  const r = inferState({
    last7: { tasksCompleted: 0, focusMinutes: 0, journalsWritten: 0, gratitudeWritten: 0, activeDays: 1 }
  });
  const driver = r.drivers.find(d => d.label === 'Daily consistency');
  assert.ok(driver, 'Daily consistency driver present');
  assert.equal(driver.score, 14, `Expected 14% consistency for 1/7 days, got ${driver.score}`);
});

test('inferState hard-overrides to burnout_risk on PHQ-9 >= 15', () => {
  // Hard override reads latestPhq9 from the top-level bundle, not from
  // latestScales. Pass both so the helper sees what the route layer passes.
  const r = inferState({
    profile: perfectProfile,
    latestScales: { PHQ9: { total: 18, severity: 'moderately_severe' } },
    latestPhq9: 18,
    last7: { tasksCompleted: 10, focusMinutes: 300, journalsWritten: 5, gratitudeWritten: 5, activeDays: 7 }
  });
  assert.equal(r.state, 'burnout_risk');
  assert.ok(r.reasons.some(reason => reason.includes('PHQ-9')));
});

test('inferState hard-overrides to burnout_risk on PSS >= 27', () => {
  const r = inferState({
    profile: perfectProfile,
    latestScales: { PSS: { total: 35, severity: 'high' } },
    latestPss: 35,
    last7: { tasksCompleted: 10, focusMinutes: 300, journalsWritten: 5, gratitudeWritten: 5, activeDays: 7 }
  });
  assert.equal(r.state, 'burnout_risk');
  assert.ok(r.reasons.some(reason => reason.includes('PSS')));
});

test('inferState builds appropriate triggers per state', () => {
  const burnout = inferState({
    latestScales: { PHQ9: { total: 22, severity: 'severe' } },
    latestPhq9: 22
  });
  assert.equal(burnout.state, 'burnout_risk');
  const types = burnout.triggers.map(t => t.type);
  assert.ok(types.includes('open_crisis_resources'));

  // At-risk: use a bundle that lands in the at_risk band but doesn't trip
  // the PHQ-9 >= 15 hard override. With activeDays=0 the consistency
  // signal is 0, engagement is 0, and clinical moderate keeps us out of
  // burnout. The composite lands in at_risk.
  const atRisk = inferState({
    profile: { sleep_quality: 2, motivation: 2, stress_baseline: 2, social_connection: 2, focus: 2, energy: 2, habits: 2, support_system: 2 },
    recentEma: [{ value: 2 }, { value: 2 }, { value: 2 }],
    latestScales: { PHQ9: { total: 11, severity: 'moderate' } },
    latestPhq9: 11,
    last7: { tasksCompleted: 4, focusMinutes: 120, journalsWritten: 2, gratitudeWritten: 1, activeDays: 4 }
  });
  assert.equal(atRisk.state, 'at_risk', `expected at_risk, got ${atRisk.state}`);
  const atTypes = atRisk.triggers.map(t => t.type);
  assert.ok(atTypes.includes('soften_pace') || atTypes.includes('suggest_meditation'));

  const optimal = inferState({
    profile: perfectProfile,
    last7: { tasksCompleted: 12, focusMinutes: 600, journalsWritten: 7, gratitudeWritten: 7, activeDays: 7 }
  });
  assert.equal(optimal.state, 'optimal');
  const optTypes = optimal.triggers.map(t => t.type);
  assert.ok(optTypes.includes('suggest_kindness'));
});

test('inferState drivers sum back to a 0–100 composite', () => {
  const r = inferState({
    profile: perfectProfile,
    recentEma: [{ value: 3 }, { value: 3 }],
    latestScales: { PHQ9: { total: 5, severity: 'mild' } },
    last7: { tasksCompleted: 6, focusMinutes: 200, journalsWritten: 3, gratitudeWritten: 3, activeDays: 5 }
  });
  const totalWeight = r.drivers.reduce((s, d) => s + d.weight, 0);
  const composite = r.drivers.reduce((s, d) => s + d.score * d.weight, 0) / totalWeight;
  assert.ok(Math.abs(composite - r.score) < 1, `composite ${composite} should match score ${r.score}`);
});

test('inferState is deterministic', () => {
  const bundle = {
    profile: perfectProfile,
    recentEma: [{ value: 3 }],
    latestScales: { PHQ9: { total: 6, severity: 'mild' } },
    last7: { tasksCompleted: 4, focusMinutes: 120, journalsWritten: 2, gratitudeWritten: 2, activeDays: 4 },
    prev7: { tasksCompleted: 2, focusMinutes: 60, journalsWritten: 1, gratitudeWritten: 1, activeDays: 2 }
  };
  const a = inferState(bundle);
  const b = inferState(bundle);
  assert.deepEqual(a, b);
});

test('buildBundle pulls the right windows and shortcuts', () => {
  // 14 fake days of records, none with any signal.
  const records = Array.from({ length: 14 }, (_, i) => ({
    day: `2026-06-${String(i + 1).padStart(2, '0')}`,
    mood_avg: 0, tasks_completed: 0, focus_minutes: 0,
    meditation_minutes: 0, journal_written: 0, gratitude_written: 0, ema_count: 0
  }));
  const b = buildBundle({ profile: null, recentEma: [], latestScales: { PHQ9: { total: 5, severity: 'mild' } }, dailyRecords: records });
  assert.equal(b.last7.activeDays, 0);
  assert.equal(b.latestPhq9, 5);
  assert.equal(b.latestPss, null);
});

test('buildBundle counts active days from any non-zero signal', () => {
  const records = [
    { day: '2026-06-19', mood_avg: 0, tasks_completed: 1 },           // active
    { day: '2026-06-20', mood_avg: 1, tasks_completed: 0 },           // active
    { day: '2026-06-21', mood_avg: 0, tasks_completed: 0, journal_written: 1 }, // active
    { day: '2026-06-22', mood_avg: 0, tasks_completed: 0 }            // inactive
  ];
  const b = buildBundle({ profile: null, recentEma: [], latestScales: null, dailyRecords: records });
  assert.equal(b.last7.activeDays, 3);
  assert.equal(b.last7.tasksCompleted, 1);
  assert.equal(b.last7.journalsWritten, 1);
});

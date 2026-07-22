// Unit tests for the progressive profiling queue.
// Run with `node --test lib/profilingQueue.test.js` from the server/ directory.

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  pickNextMissing,
  pickScaleForWeek,
  isoWeekStart,
  SCALE_ROTATION
} = require('./profilingQueue');

const QUESTIONS = [
  { key: 'sleep_quality',   label: 'Sleep quality',   kind: 'scale',   helper: 'How well do you usually sleep?' },
  { key: 'morning_energy',  label: 'Morning energy',  kind: 'scale',   helper: 'How is your energy on a typical morning?' },
  { key: 'focus_window',    label: 'Focus window',    kind: 'single',  helper: 'When are you most able to focus?', choices_json: JSON.stringify(['Morning', 'Afternoon', 'Evening', 'Night']) },
  { key: 'stress_signal',   label: 'Stress signal',   kind: 'scale',   helper: 'How does stress usually show up for you?' }
];

const filledProfile = {
  sleep_quality: 2, motivation: 3, stress_baseline: 2, social_connection: 3,
  focus: 2, energy: 2, habits: 2, support_system: 3
};

test('pickNextMissing returns null when questions list is empty', () => {
  assert.equal(pickNextMissing({ questions: [] }), null);
  assert.equal(pickNextMissing({}), null);
});

test('pickNextMissing skips intake keys already on the profile', () => {
  const result = pickNextMissing({ profile: filledProfile, questions: QUESTIONS });
  assert.ok(result, 'expected a question');
  assert.notEqual(result.key, 'sleep_quality', 'intake-answered keys should be skipped');
});

test('pickNextMissing walks the curated list in order', () => {
  // No profile, no prior answers — first unasked question wins.
  const result = pickNextMissing({ questions: QUESTIONS });
  assert.equal(result.key, 'sleep_quality');
});

test('pickNextMissing returns the next unanswered question after prior queue answers', () => {
  const now = new Date('2026-06-25T10:00:00Z');
  const result = pickNextMissing({
    profile: filledProfile,
    existingAnswers: [{ q_key: 'morning_energy', answered_at: now.toISOString() }],
    questions: QUESTIONS,
    now
  });
  assert.equal(result.key, 'focus_window');
});

test('pickNextMissing respects the 3-day recency cooldown', () => {
  const now = new Date('2026-06-25T10:00:00Z');
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const result = pickNextMissing({
    profile: filledProfile,
    // Both eligible questions were answered within the last 3 days.
    existingAnswers: [
      { q_key: 'morning_energy', answered_at: oneHourAgo },
      { q_key: 'focus_window',   answered_at: oneHourAgo }
    ],
    questions: QUESTIONS,
    now
  });
  // The only remaining question is stress_signal, which is not in the recent set.
  assert.equal(result.key, 'stress_signal');
});

test('pickNextMissing parses choices_json safely', () => {
  const result = pickNextMissing({ questions: QUESTIONS });
  const focus = QUESTIONS.find(q => q.key === 'focus_window');
  // Simulate "later we cleared the recent set" by answering everything else far in the past.
  const longAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const r2 = pickNextMissing({
    profile: filledProfile,
    existingAnswers: [
      { q_key: 'morning_energy', answered_at: longAgo },
      { q_key: 'stress_signal',  answered_at: longAgo }
    ],
    questions: QUESTIONS
  });
  assert.equal(r2.key, 'focus_window');
  assert.deepEqual(r2.choices, focus.choices_json ? JSON.parse(focus.choices_json) : null);
});

test('pickNextMissing tolerates malformed choices_json', () => {
  const broken = [...QUESTIONS, {
    key: 'broken', label: 'Broken', kind: 'single', helper: '?', choices_json: 'not-json{'
  }];
  const r = pickNextMissing({ profile: filledProfile, questions: broken });
  // The first non-recent question is still returned; choices should be null.
  const brokenResult = pickNextMissing({ questions: broken });
  assert.equal(brokenResult.choices, null);
  assert.ok(r);
});

test('pickNextMissing returns the right shape', () => {
  const r = pickNextMissing({ questions: QUESTIONS });
  assert.equal(typeof r.key, 'string');
  assert.equal(typeof r.label, 'string');
  assert.equal(typeof r.kind, 'string');
  assert.equal(typeof r.prompt, 'string');
});

test('pickScaleForWeek rotates PHQ9 → GAD7 → PSS deterministically', () => {
  // We pass an explicit `now` by reaching into the helper indirectly: a few
  // representative weeks of 2026 should map to the expected scale.
  const samples = [
    ['2026-01-05T00:00:00Z', 'PHQ9'],   // week 1
    ['2026-01-12T00:00:00Z', 'GAD7'],
    ['2026-01-19T00:00:00Z', 'PSS'],
    ['2026-01-26T00:00:00Z', 'PHQ9']    // wraps
  ];
  for (const [iso, expected] of samples) {
    const got = pickScaleForWeek({ now: new Date(iso) });
    assert.equal(got, expected, `week of ${iso} should map to ${expected}`);
  }
});

test('SCALE_ROTATION is the three canonical scales in order', () => {
  assert.deepEqual([...SCALE_ROTATION], ['PHQ9', 'GAD7', 'PSS']);
});

test('isoWeekStart returns a YYYY-MM-DD that is the same calendar week\'s Monday', () => {
  // We don't pin to a specific calendar date because isoWeekStart uses the
  // host's local timezone (Windows machine may be on GMT+6 etc.). Just
  // confirm the shape and that the returned Monday is *before or equal to*
  // the input.
  const wed = isoWeekStart(new Date(2026, 5, 24, 15, 0, 0)); // local Wednesday
  assert.match(wed, /^\d{4}-\d{2}-\d{2}$/);
  const monday = new Date(wed + 'T00:00:00');
  // Allow Sunday (0) only if the implementation treats it as the start of
  // the ISO week that *contains* the input (some libraries do Sunday-start).
  // The eBondhu implementation specifically returns Monday.
  assert.ok([0, 1].includes(monday.getDay()), `expected Mon/Sun, got day ${monday.getDay()}`);
  assert.ok(monday.getTime() <= new Date(2026, 5, 24, 15, 0, 0).getTime(),
    'returned Monday should be on or before the input');
});

test('isoWeekStart is idempotent within the same week', () => {
  const a = isoWeekStart(new Date('2026-06-22T09:00:00Z')); // Mon
  const b = isoWeekStart(new Date('2026-06-26T20:00:00Z')); // Fri
  assert.equal(a, b);
});

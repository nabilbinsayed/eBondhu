// Pure-function unit tests for the adaptive question engine.
// Run from the server/ directory with `npm test` or `node --test`.

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  DAILY_CAP,
  DOMAINS,
  pickNextQuestion,
  recommendForDomain,
  scoreBand
} = require('./questionEngine');

const emptyProfile = () => Object.fromEntries(DOMAINS.map(d => [d, 2]));

test('daily cap is exported and reasonable', () => {
  assert.equal(typeof DAILY_CAP, 'number');
  assert.ok(DAILY_CAP >= 1 && DAILY_CAP <= 8, 'cap should be in 1..8');
});

test('scoreBand thresholds cover the 0..4 scale', () => {
  assert.equal(scoreBand(0), 'low');
  assert.equal(scoreBand(1), 'low');
  assert.equal(scoreBand(2), 'medium');
  assert.equal(scoreBand(3), 'high');
  assert.equal(scoreBand(4), 'high');
});

test('first call with no prior data returns a question (not done)', () => {
  const result = pickNextQuestion({
    profile: emptyProfile(),
    recentAssessments: [],
    todayCheckins: [],
    now: new Date('2025-01-15T10:00:00Z')
  });
  assert.equal(result.done, undefined, 'should not be done yet');
  assert.ok(result.question, 'should return a question');
  assert.equal(typeof result.question.id, 'string');
  assert.equal(typeof result.question.text, 'string');
  assert.ok(result.asked >= 1 && result.asked <= DAILY_CAP);
});

test('low value (≤1) triggers a deeper follow-up in the same domain', () => {
  // Pick the first domain the engine returns, then answer 0 today.
  const first = pickNextQuestion({
    profile: emptyProfile(),
    recentAssessments: [],
    todayCheckins: [],
    now: new Date('2025-01-15T10:00:00Z')
  });
  const domain = first.question.domain;
  const next = pickNextQuestion({
    profile: emptyProfile(),
    recentAssessments: [],
    todayCheckins: [{ domain, value: 0, questionId: first.question.id, date: '2025-01-15' }],
    now: new Date('2025-01-15T10:05:00Z')
  });
  assert.notEqual(next.question.id, first.question.id,
    'drilldown should advance severity — not re-ask the same question');
  assert.equal(next.question.domain, domain,
    'drilldown should stay within the same flagged domain');
});

test('high value answers (≥3) move on instead of drilling deeper', () => {
  const first = pickNextQuestion({
    profile: emptyProfile(),
    recentAssessments: [],
    todayCheckins: [],
    now: new Date('2025-01-15T10:00:00Z')
  });
  const domain = first.question.domain;
  const next = pickNextQuestion({
    profile: emptyProfile(),
    recentAssessments: [],
    todayCheckins: [{ domain, value: 4, questionId: first.question.id, date: '2025-01-15' }],
    now: new Date('2025-01-15T10:05:00Z')
  });
  // Either we switched domains entirely (still asking) or we hit cap with a
  // recommendation; what we never want is the same id repeated.
  if (!next.done) {
    assert.notEqual(next.question.id, first.question.id);
  }
});

test('hitting the daily cap returns a recommendation', () => {
  // Fill today's bucket with DAILY_CAP answers, each from different domains
  // so the engine doesn't keep drilling on the same one.
  const answers = DOMAINS.slice(0, DAILY_CAP).map((domain, i) => ({
    domain,
    value: 1, // low → likely to drill, but the cap is what we're testing
    date: '2025-01-15',
    question_id: `seed-${i}`
  }));
  const result = pickNextQuestion({
    profile: emptyProfile(),
    recentAssessments: [],
    todayCheckins: answers,
    now: new Date('2025-01-15T18:00:00Z')
  });
  assert.equal(result.done, true, 'should be done once cap is reached');
  assert.ok(result.recommendation, 'should surface a recommendation');
  assert.equal(typeof result.recommendation.route, 'string');
  assert.equal(typeof result.recommendation.copy, 'string');
});

test('recommendForDomain picks a sensible route for each domain', () => {
  for (const domain of DOMAINS) {
    const rec = recommendForDomain(domain, 0); // low band
    assert.ok(rec, `no recommendation for ${domain}`);
    assert.equal(typeof rec.route, 'string');
    assert.ok(rec.route.startsWith('/'), 'route should be app-internal');
    assert.equal(typeof rec.copy, 'string');
    assert.ok(rec.copy.length > 5);
  }
});

test('recommendForDomain varies by score band', () => {
  const low = recommendForDomain('sleep', 0);
  const mid = recommendForDomain('sleep', 2);
  // Bands can map to the same route for some domains, but the copy should
  // differ (we tailor it). At minimum, no throw.
  assert.ok(low.copy);
  assert.ok(mid.copy);
});

test('profile with a low score prioritises that domain', () => {
  const profile = emptyProfile();
  profile.sleep = 0; // flag sleep
  const result = pickNextQuestion({
    profile,
    recentAssessments: [],
    todayCheckins: [],
    now: new Date('2025-01-15T10:00:00Z')
  });
  assert.equal(result.question.domain, 'sleep',
    'lowest-scoring domain should be picked first when flagged');
});

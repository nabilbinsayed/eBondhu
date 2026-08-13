// Insight templates — turn the analytics summary into 3-4 short,
// encouraging strings the Insights page can show as cards.
//
// Each card has a `tone` ("celebrate", "encourage", "tip") so the client can
// pick a colour. Cards are skipped silently when the underlying signal isn't
// present (e.g. no journal data yet) so a brand-new user never sees
// "0% consistency" — instead they see fewer cards.

const DOMAIN_LABELS = {
  sleep:        'sleep',
  motivation:   'motivation',
  stress:       'stress',
  connection:   'connection',
  focus:        'focus',
  energy:       'energy',
  habits:       'habits',
  mood:         'mood'
};

function pct(n) {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

function trendDelta(history, days = 14) {
  if (!Array.isArray(history) || history.length < 2) return 0;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const recent = history
    .filter(h => new Date(h.date).getTime() >= cutoff)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  if (recent.length < 2) return 0;
  const half = Math.floor(recent.length / 2);
  const older = recent.slice(0, half);
  const newer = recent.slice(half);
  const avg = (arr) => arr.reduce((s, x) => s + (x.score || 0), 0) / arr.length;
  return avg(newer) - avg(older);
}

// Build the insight cards. `summary` follows the shape returned by
// GET /api/insights/summary. `profile` is the user_profile row or null.
function computeInsightCards(summary, profile, history) {
  const cards = [];

  // 1. Stress trend — celebrate improvement, encourage when worsening.
  const delta = trendDelta(history, 14);
  if (delta <= -2) {
    cards.push({
      tone: 'celebrate',
      icon: '🌱',
      title: 'Your stress is easing',
      body: `Your mood score has improved about ${Math.abs(Math.round(delta))} points over the last two weeks — that's real progress. Keep stacking the small habits that made it happen.`
    });
  } else if (delta >= 2) {
    cards.push({
      tone: 'encourage',
      icon: '🌧️',
      title: 'A heavier stretch lately',
      body: `Your mood score has dipped about ${Math.round(delta)} points recently. One small win today — a glass of water, a 3-minute breath, a kind message — is enough to bend the curve.`
    });
  }

  // 2. Goal fulfilment momentum.
  const goalRate = pct((summary.goals && summary.goals.completionRate) || 0);
  if ((summary.goals && summary.goals.completed) >= 3) {
    cards.push({
      tone: 'celebrate',
      icon: '🎯',
      title: `${goalRate}% of your goals complete`,
      body: `You've closed ${summary.goals.completed} goals already. Each one is proof the system works for you — what's the next one you'd like to call done?`
    });
  } else if (summary.goals && summary.goals.active > 0) {
    cards.push({
      tone: 'tip',
      icon: '🪜',
      title: 'One goal at a time wins',
      body: `You have ${summary.goals.active} active goal${summary.goals.active === 1 ? '' : 's'}. Pick the one with the smallest first step and do only that today.`
    });
  }

  // 3. Gratitude consistency — celebrate streaks.
  if (summary.gratitude && summary.gratitude.streakDays >= 3) {
    cards.push({
      tone: 'celebrate',
      icon: '✨',
      title: `${summary.gratitude.streakDays}-day gratitude streak`,
      body: "Notice how the practice has stuck — that's the kind of quiet consistency that compounds. Today's entry can be a single line; that counts."
    });
  } else if (summary.journal && summary.journal.total >= 5) {
    cards.push({
      tone: 'tip',
      icon: '📓',
      title: 'Your journal is alive',
      body: `${summary.journal.total} entries and counting. On days you write, your mood score tends to be steadier — that pattern is worth trusting.`
    });
  }

  // 4. Sleep × profile nudge.
  if (profile && typeof profile.sleep_quality === 'number' && profile.sleep_quality <= 1) {
    cards.push({
      tone: 'tip',
      icon: '🌙',
      title: 'Sleep is your foundation',
      body: 'You flagged sleep as a struggle. A consistent lights-out time this week will likely do more than any other single change — try a 5-minute wind-down before bed.'
    });
  }

  // 5. Connection nudge.
  if (profile && typeof profile.social_connection === 'number' && profile.social_connection <= 1) {
    cards.push({
      tone: 'encourage',
      icon: '🤝',
      title: 'Reach out, even briefly',
      body: "A 10-second text to someone you trust today is enough to break the isolation loop. You don't need a long conversation — just a signal that you're there."
    });
  }

  // Always include a soft default so the section never feels empty.
  if (cards.length === 0) {
    cards.push({
      tone: 'tip',
      icon: '🌿',
      title: 'A small daily practice beats a big plan',
      body: "Pick one tiny habit — a 3-minute breath, one gratitude line, a single goal step — and protect it for seven days. Trends start small."
    });
  }

  return cards.slice(0, 4);
}

module.exports = {
  computeInsightCards,
  trendDelta,
  DOMAIN_LABELS
};
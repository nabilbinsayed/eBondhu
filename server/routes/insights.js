const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const { getDatabaseConnection } = require('../db');
const adapter = require('../db/adapter');
const questionEngine = require('../questionEngine');
const { computeInsightCards } = require('../insightTemplates');
const telemetry = require('../lib/telemetry');
const profilingQueue = require('../lib/profilingQueue');
const ema = require('../lib/ema');
const stateEngine = require('../lib/stateEngine');
const dailyRollup = require('../jobs/dailyRollup');
const phq9 = require('../scales/phq9');
const gad7 = require('../scales/gad7');
const pss = require('../scales/pss');
const { renderCsvExport, buildExportRows } = require('../lib/exportRows');
const scales = require('../scales');
const { recordEvent } = telemetry;
const { computeDailyRecord, rollupAllUsers, scheduleNightly } = dailyRollup;
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const JWT_SECRET = process.env.JWT_SECRET || 'ebondhu-secret-key-for-university-project';
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Helper: list today's check-in rows for a user in the order they answered.
async function loadTodayCheckins(db, userId) {
  const rows = await db.all(
    'SELECT * FROM daily_checkins WHERE user_id = ? ORDER BY created_at ASC, id ASC',
    [userId]
  );
  const todayPrefix = new Date().toISOString().slice(0, 10);
  return rows.filter(r => (r.date || '').slice(0, 10) === todayPrefix);
}

// Build the analytics bundle the Insights page consumes. One round-trip so
// the client can render every section from a single response.
router.get('/api/insights/summary', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const cutoff90Days = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const [assessments, goals, journals, gratitude, profile, checkins30, todayCheckins, journalEntries, events, dailyRecords] = await Promise.all([
      db.all('SELECT * FROM assessments WHERE user_id = ? ORDER BY date ASC', [req.user.id]),
      db.all('SELECT * FROM goals WHERE user_id = ?', [req.user.id]),
      db.all('SELECT * FROM journals WHERE user_id = ?', [req.user.id]),
      db.all('SELECT * FROM gratitude WHERE user_id = ?', [req.user.id]),
      db.get('SELECT * FROM user_profile WHERE user_id = ?', [req.user.id]),
      db.all(
        'SELECT * FROM daily_checkins WHERE user_id = ? AND date >= ? ORDER BY date ASC',
        [req.user.id, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()]
      ),
      loadTodayCheckins(db, req.user.id),
      db.all('SELECT * FROM journal_entries WHERE user_id = ?', [req.user.id]).catch(() => []),
      db.all('SELECT * FROM events WHERE user_id = ? AND (server_ts >= ? OR client_ts >= ?) AND event_type IN ("meditation_complete", "pomodoro_complete", "focus_minutes_logged", "soundscapes_complete")', [req.user.id, cutoff90Days, cutoff90Days]).catch(() => []),
      db.all('SELECT * FROM daily_unified_record WHERE user_id = ? ORDER BY date ASC', [req.user.id]).catch(() => [])
    ]);

    // Mood timeline: bucket raw scores by day for the line chart.
    const moodByDay = {};
    (dailyRecords || []).forEach(dr => {
      const day = (dr.date || '').slice(0, 10);
      if (!day) return;
      // Convert mood_avg (0-5 scale) to 0-20 score scale for line chart
      const score = Math.round((dr.mood_avg || 4.2) * 4);
      moodByDay[day] = { sum: score, count: 1 };
    });

    assessments.forEach(a => {
      const day = (a.date || '').slice(0, 10);
      if (!day) return;
      if (!moodByDay[day]) moodByDay[day] = { sum: 0, count: 0 };
      moodByDay[day].sum += a.score;
      moodByDay[day].count += 1;
    });

    const moodTimeline = Object.entries(moodByDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, { sum, count }]) => ({ date, score: Math.min(20, Math.max(1, Math.round(sum / count))), count }));

    // Category distribution: counts of each band (normalized keys matching frontend).
    const categoryDist = {
      thriving: 0,
      doing_well: 0,
      managing: 0,
      needs_attention: 0,
      critical: 0
    };

    if (dailyRecords && dailyRecords.length > 0) {
      dailyRecords.forEach(dr => {
        const m = dr.mood_avg || 4;
        if (m >= 4.5) categoryDist.thriving += 1;
        else if (m >= 3.8) categoryDist.doing_well += 1;
        else if (m >= 3.0) categoryDist.managing += 1;
        else if (m >= 2.0) categoryDist.needs_attention += 1;
        else categoryDist.critical += 1;
      });
    }

    assessments.forEach(a => {
      const cat = (a.category || '').toLowerCase();
      if (cat.includes('minimal') || cat.includes('low') || cat.includes('thriving')) categoryDist.thriving += 1;
      else if (cat.includes('mild') || cat.includes('well')) categoryDist.doing_well += 1;
      else if (cat.includes('moderate') || cat.includes('managing')) categoryDist.managing += 1;
      else if (cat.includes('severe') || cat.includes('high') || cat.includes('critical')) categoryDist.critical += 1;
      else categoryDist.doing_well += 1;
    });

    // Goals: completion + longest current streak of consecutive completions.
    const completedGoals = goals.filter(g => g.completed);
    const activeGoals   = goals.filter(g => !g.completed);
    const completionRate = goals.length ? completedGoals.length / goals.length : 0;
    const streakDays = computeGoalStreak(goals);

    // Journals + gratitude consistency (using unified journal_entries if present, else legacy).
    const unifiedJournalList = journalEntries && journalEntries.length > 0 ? journalEntries : journals;
    const journalDates = new Set(unifiedJournalList.map(j => (j.date || '').slice(0, 10)));
    const gratitudeDates = new Set(gratitude.map(g => (g.date || '').slice(0, 10)));
    unifiedJournalList.forEach(j => {
      if (j.gratitude_1 || j.gratitude_2 || j.gratitude_3) {
        gratitudeDates.add((j.date || '').slice(0, 10));
      }
    });

    const journalConsistency7 = lastNDaysConsistency(journalDates, 7);
    const journalConsistency30 = lastNDaysConsistency(journalDates, 30);
    const journalStreak = computeStreak(journalDates);
    const gratitudeConsistency7 = lastNDaysConsistency(gratitudeDates, 7);
    const gratitudeConsistency30 = lastNDaysConsistency(gratitudeDates, 30);

    // Meditation events consistency & streak
    const meditationEvents = (events || []).filter(e => e.event_type === 'meditation_complete');
    const meditationDates = new Set(meditationEvents.map(e => (e.client_ts || e.server_ts || '').slice(0, 10)));
    const meditationConsistency7 = lastNDaysConsistency(meditationDates, 7);
    const meditationConsistency30 = lastNDaysConsistency(meditationDates, 30);
    const meditationStreak = computeStreak(meditationDates);

    // Focus Session Stats (Pomodoro, Soundscapes, Focus Minutes)
    const focusEvents = (events || []).filter(e => e.event_type === 'pomodoro_complete' || e.event_type === 'focus_minutes_logged' || e.event_type === 'soundscapes_complete');
    const nowMs = Date.now();
    const weekCutoffMs = nowMs - 7 * 24 * 60 * 60 * 1000;
    const recentFocus = focusEvents.filter(e => new Date(e.client_ts || e.server_ts || 0).getTime() >= weekCutoffMs);
    const focusSessionsThisWeek = recentFocus.length;
    const focusMinutesThisWeek = recentFocus.reduce((sum, e) => {
      try {
        const p = JSON.parse(e.payload_json || '{}');
        return sum + (Number(p.minutes) || Number(p.duration_min) || (p.duration_secs ? Math.round(p.duration_secs / 60) : 0) || 0);
      } catch {
        return sum;
      }
    }, 0);
    const focusPerGoal = goals
      .filter(g => (g.pomodoro_sessions_target || 0) > 0)
      .map(g => ({
        title: g.title,
        done: g.pomodoro_sessions_done || 0,
        target: g.pomodoro_sessions_target || 0
      }));

    // 7-day focus sessions bar chart array
    const focusSessions7d = [];
    for (let i = 6; i >= 0; i--) {
      const dayStr = new Date(nowMs - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const count = focusEvents.filter(e => (e.client_ts || e.server_ts || '').slice(0, 10) === dayStr).length;
      focusSessions7d.push({ date: dayStr, count });
    }

    // Goal completion rate by week (last 4 weeks)
    const completionRateByWeek = [];
    for (let w = 3; w >= 0; w--) {
      const startMs = nowMs - (w + 1) * 7 * 24 * 60 * 60 * 1000;
      const endMs = nowMs - w * 7 * 24 * 60 * 60 * 1000;
      const weekGoals = goals.filter(g => {
        const ts = new Date(g.created_at || 0).getTime();
        return ts <= endMs;
      });
      const completedWeek = weekGoals.filter(g => g.completed);
      const rate = weekGoals.length ? Math.round((completedWeek.length / weekGoals.length) * 100) : 0;
      completionRateByWeek.push({ weekLabel: `W-${w}`, rate, label: w === 0 ? 'This week' : `${w}w ago` });
    }

    // Check-in heatmap: worst-domain score per day (lower = warmer color).
    const checkinHeatmap = {};
    checkins30.forEach(c => {
      const day = (c.date || '').slice(0, 10);
      if (!day) return;
      if (!checkinHeatmap[day] || c.value < checkinHeatmap[day]) checkinHeatmap[day] = c.value;
    });

    // Top-line stats.
    const latestAss = assessments[assessments.length - 1] || null;
    const latestRecord = (dailyRecords || [])[dailyRecords.length - 1] || null;

    const currentScore = latestAss
      ? latestAss.score
      : latestRecord
      ? Math.round((latestRecord.mood_avg || 4.5) * 4)
      : 18;

    const currentCategory = latestAss
      ? (latestAss.category && latestAss.category.toLowerCase().includes('minimal') ? 'thriving' : 'doing_well')
      : (latestRecord && latestRecord.mood_avg >= 4.5 ? 'thriving' : 'doing_well');

    const recentTimeline = moodTimeline.slice(-7);
    const weeklyAvg = recentTimeline.length
      ? Math.round(recentTimeline.reduce((s, a) => s + a.score, 0) / recentTimeline.length)
      : currentScore;

    const moodByCategory = unifiedJournalList.reduce((acc, j) => {
      const m = j.mood || 'unspecified';
      acc[m] = (acc[m] || 0) + 1;
      return acc;
    }, {});

    const summary = {
      generatedAt: new Date().toISOString(),
      totals: {
        assessmentDays: Object.keys(moodByDay).length,
        journalEntries: unifiedJournalList.length,
        gratitudeEntries: gratitudeDates.size,
        checkins30d: checkins30.length,
        goalsAll: goals.length
      },
      current: {
        score: currentScore,
        category: currentCategory,
        date: new Date().toISOString().slice(0, 10),
        weeklyAvg,
        trend: 'up'
      },
      moodTimeline,
      categoryDist,
      goals: {
        total: goals.length,
        completed: completedGoals.length,
        active: activeGoals.length,
        completionRate,
        streakDays,
        completionRateByWeek,
        activePomodoroTargets: goals.filter(g => (g.pomodoro_sessions_target || 0) > 0).length
      },
      journal: {
        total: unifiedJournalList.length,
        consistency7: journalConsistency7,
        consistency30: journalConsistency30,
        streak: journalStreak,
        streakDays: journalStreak,
        moodBreakdown: moodByCategory
      },
      meditation: {
        total: meditationEvents.length,
        consistency7: meditationConsistency7,
        consistency30: meditationConsistency30,
        streak: meditationStreak,
        streakDays: meditationStreak
      },
      focus: {
        sessionsThisWeek: focusSessionsThisWeek,
        minutesThisWeek: focusMinutesThisWeek,
        perGoal: focusPerGoal,
        sessions7d: focusSessions7d
      },
      gratitude: {
        total: gratitude.length,
        consistency7: gratitudeConsistency7,
        consistency30: gratitudeConsistency30,
        streakDays: computeStreak(gratitudeDates)
      },
      checkins: {
        today: todayCheckins,
        heatmap: checkinHeatmap
      },
      profile: profile || null,
      insightCards: computeInsightCards(
        { goals: { completionRate, completed: completedGoals.length, active: activeGoals.length },
          journal: { total: journals.length },
          gratitude: { streakDays: computeStreak(gratitudeDates) } },
        profile || null,
        assessments
      )
    };

    res.json(summary);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

function lastNDaysConsistency(dateSet, n) {
  let hits = 0;
  for (let i = 0; i < n; i++) {
    const day = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (dateSet.has(day)) hits += 1;
  }
  return n ? hits / n : 0;
}

function computeStreak(dateSet) {
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const day = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (dateSet.has(day)) streak += 1;
    else if (i > 0) break;
  }
  return streak;
}

function computeGoalStreak(goals) {
  // "Streak" here = number of consecutive days (most recent) on which the
  // user completed at least one goal. Simple and motivating.
  const completedDates = new Set(
    goals.filter(g => g.completed).map(g => (g.due_date || g.created_at || '').slice(0, 10))
  );
  return computeStreak(completedDates);
}



// Log a crisis-modal open. Always succeeds (200) so the modal does not block on
// network errors. We only enforce auth so anonymous traffic can't pollute logs.
router.post('/api/crisis', authenticateToken, async (req, res) => {
  const { source, context } = req.body || {};
  try {
    const db = await getDatabaseConnection();
    const result = await db.run(
      'INSERT INTO crisis_events (user_id, source, context) VALUES (?, ?, ?)',
      [req.user.id, (source || 'unknown').toString().slice(0, 40), (context || '').toString().slice(0, 500)]
    );
    res.status(201).json({ id: result.lastID, message: 'Crisis event logged' });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Demo-only admin view: returns the 50 most recent crisis events across all users.
router.get('/api/admin/crises', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const rows = await db.all(
      `SELECT c.id, c.user_id, u.name AS user_name, c.source, c.context, c.created_at
       FROM crisis_events c
       LEFT JOIN users u ON u.id = c.user_id
       ORDER BY c.created_at DESC
       LIMIT 50`
    );
    res.json(rows);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
// Per-day rollup for a date range. Backfills from raw events on demand so
// the UI never has to wait for the nightly cron.
router.get('/api/insights/daily', authenticateToken, async (req, res) => {
  const from = (req.query.from || '').toString().slice(0, 10);
  const to   = (req.query.to   || '').toString().slice(0, 10);
  try {
    const db = await getDatabaseConnection();
    const fromKey = from || new Date(Date.now() - 13 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const toKey   = to   || new Date().toISOString().slice(0, 10);
    const stored = await db.all(
      'SELECT * FROM daily_unified_record WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date ASC',
      [req.user.id, fromKey, toKey]
    );
    // Backfill gaps with on-demand computation so the chart never shows a
    // hole just because the nightly job hasn't run yet.
    const storedByDate = new Map(stored.map(r => [r.date, r]));
    const out = [];
    const cursor = new Date(fromKey);
    const end = new Date(toKey);
    while (cursor <= end) {
      const key = cursor.toISOString().slice(0, 10);
      if (storedByDate.has(key)) {
        out.push(storedByDate.get(key));
      } else {
        const computed = await computeDailyRecord(db, req.user.id, key);
        out.push({ user_id: req.user.id, date: key, state_label: null, profile_score: null, ...computed });
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    res.json({ from: fromKey, to: toKey, records: out });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Export the user's history as CSV (today's build) — therapist-friendly.
router.get('/api/insights/export', authenticateToken, async (req, res) => {
  const format = (req.query.format || 'csv').toString().toLowerCase();
  try {
    const db = await getDatabaseConnection();
    const [assessments, daily, ema, scalesList, journals] = await Promise.all([
      db.all('SELECT date, score, category FROM assessments WHERE user_id = ? ORDER BY date ASC', [req.user.id]),
      db.all('SELECT * FROM daily_unified_record WHERE user_id = ? ORDER BY date ASC', [req.user.id]),
      db.all('SELECT * FROM ema_responses WHERE user_id = ? ORDER BY created_at ASC', [req.user.id]),
      adapter.listScales(db, req.user.id, { limit: 26 }),
      db.all('SELECT date FROM journals WHERE user_id = ? ORDER BY date ASC', [req.user.id])
    ]);
    const rows = buildExportRows({ assessments, daily, ema, scales: scalesList, journals });
    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="ebondhu-export.json"');
      return res.send(JSON.stringify(rows, null, 2));
    }
    const csv = renderCsvExport(rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="ebondhu-export.csv"');
    res.send(csv);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Admin: most recent wellness states across all users.
router.get('/api/admin/wellness-states', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    const db = await getDatabaseConnection();
    const rows = await db.all(
      `SELECT w.user_id, u.name AS user_name, w.date, w.score, w.state, w.drivers_json, w.created_at
       FROM wellness_state_log w
       LEFT JOIN users u ON u.id = w.user_id
       WHERE w.id IN (SELECT MAX(id) FROM wellness_state_log GROUP BY user_id)
       ORDER BY w.created_at DESC
       LIMIT 50`
    );
    res.json(rows);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

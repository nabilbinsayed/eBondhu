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

// Get the next question to ask. Returns either `{ question, asked, remaining }`
// or `{ done: true, recommendation }` once the daily cap is reached.
router.get('/api/checkins/next', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const [profile, recent, today] = await Promise.all([
      db.get('SELECT * FROM user_profile WHERE user_id = ?', [req.user.id]),
      db.all('SELECT * FROM assessments WHERE user_id = ? ORDER BY date DESC LIMIT 7', [req.user.id]),
      loadTodayCheckins(db, req.user.id)
    ]);
    const next = questionEngine.pickNextQuestion({
      profile: profile || {},
      recentAssessments: recent || [],
      todayCheckins: today || []
    });
    res.json(next);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Record an answer. Body: { questionId, domain, value, clientDate? }.
// Returns either another follow-up question or the day's recommendation.
router.post('/api/checkins', authenticateToken, async (req, res) => {
  const { questionId, domain, value, clientDate } = req.body || {};
  if (!questionId || !domain || !Number.isFinite(value)) {
    return res.status(400).json({ error: 'questionId, domain, and numeric value are required' });
  }
  try {
    const db = await getDatabaseConnection();
    const dateStr = clientDate || new Date().toISOString();
    await db.run(
      'INSERT INTO daily_checkins (user_id, date, question_id, domain, value) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, dateStr, String(questionId).slice(0, 64), String(domain).slice(0, 32), Math.max(0, Math.min(4, Math.round(value)))]
    );

    const [profile, recent, today] = await Promise.all([
      db.get('SELECT * FROM user_profile WHERE user_id = ?', [req.user.id]),
      db.all('SELECT * FROM assessments WHERE user_id = ? ORDER BY date DESC LIMIT 7', [req.user.id]),
      loadTodayCheckins(db, req.user.id)
    ]);
    const next = questionEngine.pickNextQuestion({
      profile: profile || {},
      recentAssessments: recent || [],
      todayCheckins: today || []
    });
    res.status(201).json({ recorded: true, next });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// History of today's check-ins — powers the small "today" strip on Insights.
router.get('/api/checkins/today', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const rows = await loadTodayCheckins(db, req.user.id);
    res.json(rows);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

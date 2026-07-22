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

// Surface the next question to ask. Called by the client after a core loop
// (Pomodoro, meditation, goal complete, journal write). Returns `null` when
// the profile is already complete so the client silently skips the modal.
router.get('/api/profile/queue', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const [profile, questions, answers] = await Promise.all([
      adapter.getIntakeProfile(db, req.user.id),
      adapter.listProfileQuestions(db),
      adapter.listProfileAnswers(db, req.user.id)
    ]);
    const next = profilingQueue.pickNextMissing({
      profile: profile || {},
      existingAnswers: answers || [],
      questions: questions || []
    });
    res.json({ question: next, totalAnswered: (answers || []).length, totalAvailable: (questions || []).length });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Persist an answer to a queued question. The intake profile (user_profile)
// is also updated when the key matches an intake domain so the question
// engine sees the latest signal without needing a separate refresh.
router.post('/api/profile/queue/answer', authenticateToken, async (req, res) => {
  const { qKey, value } = req.body || {};
  if (!qKey || value == null) {
    return res.status(400).json({ error: 'qKey and value are required' });
  }
  try {
    const db = await getDatabaseConnection();
    await adapter.recordProfileAnswer(db, { userId: req.user.id, qKey, value });
    // Mirror into user_profile for intake domains.
    const INTAKE_KEYS = ['sleep_quality', 'motivation', 'stress_baseline', 'social_connection', 'focus', 'energy', 'habits', 'support_system'];
    if (INTAKE_KEYS.includes(qKey) && Number.isFinite(Number(value))) {
      const numeric = Math.max(0, Math.min(4, Math.round(Number(value))));
      const existing = await db.get('SELECT user_id FROM user_profile WHERE user_id = ?', [req.user.id]);
      if (existing) {
        await db.run(`UPDATE user_profile SET ${qKey} = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`, [numeric, req.user.id]);
      } else {
        await db.run(`INSERT INTO user_profile (user_id, ${qKey}, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)`, [req.user.id, numeric]);
      }
    }
    // Telemetry: log the answer too so the state engine can correlate.
    await recordEvent(db, req.user.id, 'profile_queue_answer', { qKey, value: String(value).slice(0, 32) });
    res.status(201).json({ recorded: true });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

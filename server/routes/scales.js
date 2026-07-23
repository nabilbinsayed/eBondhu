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

// Which scale is up for *this* week, and whether the user has already
// submitted it. The client renders the "Weekly Wind-down" ritual off this.
router.get('/api/scales/this-week', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const weekStart = profilingQueue.isoWeekStart(new Date());
    const scaleKey = profilingQueue.pickScaleForWeek({ now: new Date() });
    const def = scales.getScale(scaleKey);

    const completedList = await db.all(
      'SELECT * FROM weekly_scales WHERE user_id = ? AND week_start = ?',
      [req.user.id, weekStart]
    );

    const answeredByScale = {};
    if (completedList && completedList.length > 0) {
      for (const item of completedList) {
        answeredByScale[item.scale_key.toLowerCase()] = {
          total: item.total,
          severity: item.severity,
          answers: JSON.parse(item.answers_json || '[]')
        };
      }
    }

    const existing = answeredByScale[scaleKey.toLowerCase()] || null;

    res.json({
      weekStart,
      scaleKey,
      questions: def ? def.QUESTIONS : [],
      answered: existing,
      answeredByScale
    });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Submit answers for the weekly scale.
router.post('/api/scales/answer', authenticateToken, async (req, res) => {
  const { scaleKey, answers, weekStart } = req.body || {};
  if (!scaleKey || !Array.isArray(answers)) {
    return res.status(400).json({ error: 'scaleKey and answers[] are required' });
  }
  const def = scales.getScale(scaleKey);
  if (!def) return res.status(400).json({ error: 'Unknown scale: ' + scaleKey });
  const result = def.score(answers);
  const week = weekStart || profilingQueue.isoWeekStart(new Date());
  try {
    const db = await getDatabaseConnection();
    const id = await adapter.recordScale(db, {
      userId: req.user.id,
      weekStart: week,
      scaleKey,
      answers,
      total: result.total,
      severity: result.severity
    });
    await recordEvent(db, req.user.id, 'weekly_scale_submit', { scaleKey, total: result.total, severity: result.severity });
    res.status(201).json({ id, ...result });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// List of supported scales (for onboarding copy / about screens).
router.get('/api/scales', authenticateToken, (_req, res) => {
  res.json(scales.listScales());
});

module.exports = router;

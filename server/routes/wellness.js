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

// Compute (and log) the user's current wellness state. The Dashboard
// calls this on mount; MentalStateContext keeps a cached copy.
router.get('/api/state', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const [profile, daily, recentEma, scalesList] = await Promise.all([
      adapter.getIntakeProfile(db, req.user.id),
      adapter.getDailyRecords(db, req.user.id, { from: null, to: null }),
      db.all('SELECT value FROM ema_responses WHERE user_id = ? AND skipped = 0 ORDER BY created_at DESC LIMIT 50', [req.user.id]),
      adapter.listScales(db, req.user.id, { limit: 6 })
    ]);
    const latestByKey = {};
    scalesList.forEach(s => {
      // Newest row per scale key.
      if (!latestByKey[s.scale_key]) latestByKey[s.scale_key] = { total: s.total, severity: s.severity };
    });
    const bundle = stateEngine.buildBundle({
      profile: profile || {},
      recentEma: recentEma || [],
      latestScales: latestByKey,
      dailyRecords: daily || []
    });
    const inferred = stateEngine.inferState(bundle);
    const today = new Date().toISOString().slice(0, 10);
    await adapter.logState(db, {
      userId: req.user.id,
      date: today,
      score: inferred.score,
      state: inferred.state,
      drivers: inferred.drivers
    });
    // Persist a short summary back to today's daily_unified_record.
    await db.run(
      `UPDATE daily_unified_record
       SET state_label = ?, profile_score = ?
       WHERE user_id = ? AND date = ?`,
      [inferred.state, inferred.score, req.user.id, today]
    );
    res.json({ ...inferred, date: today });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

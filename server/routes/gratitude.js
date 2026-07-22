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

// Get All Gratitude logs
router.get('/api/gratitude', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const entries = await db.all(
      'SELECT * FROM gratitude WHERE user_id = ? ORDER BY date DESC',
      [req.user.id]
    );
    res.json(entries);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create/Update Gratitude Entry
router.post('/api/gratitude', authenticateToken, async (req, res) => {
  const { id, date, item1, item2, item3 } = req.body;
  if (!id || !date || !item1) {
    return res.status(400).json({ error: 'Gratitude id, date, and at least item1 are required' });
  }

  try {
    const db = await getDatabaseConnection();
    const existing = await db.get('SELECT id FROM gratitude WHERE id = ? AND user_id = ?', [id, req.user.id]);

    if (existing) {
      await db.run(
        'UPDATE gratitude SET item1 = ?, item2 = ?, item3 = ? WHERE id = ? AND user_id = ?',
        [item1, item2 || '', item3 || '', id, req.user.id]
      );
      res.json({ message: 'Gratitude entry updated', gratitude: { id, user_id: req.user.id, date, item1, item2, item3 } });
    } else {
      await db.run(
        'INSERT INTO gratitude (id, user_id, date, item1, item2, item3) VALUES (?, ?, ?, ?, ?, ?)',
        [id, req.user.id, date, item1, item2 || '', item3 || '']
      );
      res.status(201).json({ id, user_id: req.user.id, date, item1, item2, item3 });
    }
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

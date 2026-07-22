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

// Get All Journals for User
router.get('/api/journals', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const journals = await db.all(
      'SELECT * FROM journals WHERE user_id = ? ORDER BY date DESC',
      [req.user.id]
    );
    res.json(journals);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create/Update Journal Entry
router.post('/api/journals', authenticateToken, async (req, res) => {
  const { id, date, content, mood } = req.body;
  if (!id || !date || content === undefined || !mood) {
    return res.status(400).json({ error: 'Journal id, date, content, and mood are required' });
  }

  try {
    const db = await getDatabaseConnection();
    const existing = await db.get('SELECT id FROM journals WHERE id = ? AND user_id = ?', [id, req.user.id]);

    if (existing) {
      // Update
      await db.run(
        'UPDATE journals SET content = ?, mood = ? WHERE id = ? AND user_id = ?',
        [content, mood, id, req.user.id]
      );
      res.json({ message: 'Journal updated', journal: { id, user_id: req.user.id, date, content, mood } });
    } else {
      // Insert
      await db.run(
        'INSERT INTO journals (id, user_id, date, content, mood) VALUES (?, ?, ?, ?, ?)',
        [id, req.user.id, date, content, mood]
      );
      res.status(201).json({ id, user_id: req.user.id, date, content, mood });
    }
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete Journal Entry
router.delete('/api/journals/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const db = await getDatabaseConnection();
    const result = await db.run('DELETE FROM journals WHERE id = ? AND user_id = ?', [id, req.user.id]);
    if (result.changes === 0) return res.status(404).json({ error: 'Journal entry not found' });
    res.json({ message: 'Journal deleted successfully' });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

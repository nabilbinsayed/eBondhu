const express = require('express');
const router = express.Router();
const { getDatabaseConnection } = require('../db');
const { rollupAllUsers } = require('../jobs/dailyRollup');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// One-shot roll-up trigger (manual). Useful for the demo admin and for
// backfilling a few days of missed runs.
router.post('/api/admin/rollup', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const forDate = req.body && req.body.forDate ? new Date(req.body.forDate) : new Date(Date.now() - 24 * 60 * 60 * 1000);
    const summary = await rollupAllUsers(db, { forDate });
    res.json(summary);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

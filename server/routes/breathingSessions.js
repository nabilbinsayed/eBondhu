const express = require('express');
const router = express.Router();
const { getDatabaseConnection } = require('../db');
const { authenticateToken } = require('../middleware/auth');

// POST log a completed breathing session
router.post('/api/breathing-sessions', authenticateToken, async (req, res) => {
  const { pattern = '4-7-8', duration_secs = 60 } = req.body;

  try {
    const db = await getDatabaseConnection();
    const result = await db.run(
      'INSERT INTO breathing_sessions (user_id, pattern, duration_secs) VALUES (?, ?, ?)',
      [req.user.id, pattern, Number(duration_secs) || 60]
    );

    res.status(201).json({
      id: result.lastID,
      user_id: req.user.id,
      pattern,
      duration_secs: Number(duration_secs) || 60,
      completed_at: new Date().toISOString()
    });
  } catch (error) {
    console.error('Server error saving breathing session:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET breathing sessions stats for current user
router.get('/api/breathing-sessions/stats', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();

    // Total count
    const totalRow = await db.get(
      'SELECT COUNT(*) as count FROM breathing_sessions WHERE user_id = ?',
      [req.user.id]
    );
    const total = totalRow ? totalRow.count : 0;

    // This week count (last 7 days)
    const cutoffDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const weekRow = await db.get(
      'SELECT COUNT(*) as count FROM breathing_sessions WHERE user_id = ? AND completed_at >= ?',
      [req.user.id, cutoffDate]
    );
    const thisWeek = weekRow ? weekRow.count : 0;

    // Most used pattern
    const patternRow = await db.get(
      `SELECT pattern, COUNT(*) as count 
       FROM breathing_sessions 
       WHERE user_id = ? 
       GROUP BY pattern 
       ORDER BY count DESC 
       LIMIT 1`,
      [req.user.id]
    );
    const mostUsedPattern = patternRow ? patternRow.pattern : '4-7-8';

    res.json({ total, thisWeek, mostUsedPattern });
  } catch (error) {
    console.error('Server error fetching breathing stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

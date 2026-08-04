const express = require('express');
const router = express.Router();
const { getDatabaseConnection } = require('../db');
const { authenticateToken } = require('../middleware/auth');

// Fetch User Assessment History
router.get('/api/assessments', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const hasPagination = req.query.limit !== undefined || req.query.offset !== undefined;
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 50);
    const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);

    if (hasPagination) {
      const countRow = await db.get('SELECT COUNT(*) as total FROM assessments WHERE user_id = ?', [req.user.id]);
      const assessments = await db.all(
        'SELECT * FROM assessments WHERE user_id = ? ORDER BY date DESC LIMIT ? OFFSET ?',
        [req.user.id, limit, offset]
      );
      res.json({ data: assessments, total: countRow ? countRow.total : 0, limit, offset });
    } else {
      const assessments = await db.all(
        'SELECT * FROM assessments WHERE user_id = ? ORDER BY date DESC',
        [req.user.id]
      );
      res.json(assessments);
    }
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Post New Assessment
router.post('/api/assessments', authenticateToken, async (req, res) => {
  const { score, category, answers } = req.body;
  if (score === undefined || !category) {
    return res.status(400).json({ error: 'Score and category are required' });
  }

  try {
    const db = await getDatabaseConnection();
    const dateStr = new Date().toISOString();
    const answersStr = JSON.stringify(answers || []);

    const result = await db.run(
      'INSERT INTO assessments (user_id, date, score, category, answers) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, dateStr, score, category, answersStr]
    );

    res.status(201).json({
      id: result.lastID,
      user_id: req.user.id,
      date: dateStr,
      score,
      category,
      answers: answersStr
    });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

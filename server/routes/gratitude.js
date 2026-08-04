const express = require('express');
const router = express.Router();
const { getDatabaseConnection } = require('../db');
const { authenticateToken } = require('../middleware/auth');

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

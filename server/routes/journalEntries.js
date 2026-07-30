const express = require('express');
const router = express.Router();
const { getDatabaseConnection } = require('../db');
const { authenticateToken } = require('../middleware/auth');

// Helper to check if string dates match the same calendar day
function isSameDay(d1, d2) {
  try {
    return new Date(d1).toDateString() === new Date(d2).toDateString();
  } catch {
    return false;
  }
}

// GET all journal entries for current user (with migration fallback)
router.get('/api/journal-entries', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    let entries = await db.all(
      'SELECT * FROM journal_entries WHERE user_id = ? ORDER BY date DESC',
      [req.user.id]
    );

    // Automatic migration on first load if empty
    if (entries.length === 0) {
      const oldJournals = await db.all(
        'SELECT * FROM journals WHERE user_id = ? ORDER BY date DESC',
        [req.user.id]
      );
      const oldGratitude = await db.all(
        'SELECT * FROM gratitude WHERE user_id = ? ORDER BY date DESC',
        [req.user.id]
      );

      if (oldJournals.length > 0 || oldGratitude.length > 0) {
        const migratedMap = new Map();

        // Add journals first
        for (const j of oldJournals) {
          const dayKey = new Date(j.date || Date.now()).toDateString();
          migratedMap.set(dayKey, {
            id: j.id || ('jentry-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5)),
            user_id: req.user.id,
            date: j.date || new Date().toISOString(),
            gratitude_1: '',
            gratitude_2: '',
            gratitude_3: '',
            content: j.content || '',
            mood: j.mood || 'Neutral'
          });
        }

        // Add or merge gratitude
        for (const g of oldGratitude) {
          const dayKey = new Date(g.date || Date.now()).toDateString();
          if (migratedMap.has(dayKey)) {
            const item = migratedMap.get(dayKey);
            item.gratitude_1 = g.item1 || '';
            item.gratitude_2 = g.item2 || '';
            item.gratitude_3 = g.item3 || '';
          } else {
            migratedMap.set(dayKey, {
              id: g.id || ('jentry-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5)),
              user_id: req.user.id,
              date: g.date || new Date().toISOString(),
              gratitude_1: g.item1 || '',
              gratitude_2: g.item2 || '',
              gratitude_3: g.item3 || '',
              content: '',
              mood: 'Neutral'
            });
          }
        }

        for (const entry of migratedMap.values()) {
          await db.run(
            `INSERT INTO journal_entries 
             (id, user_id, date, gratitude_1, gratitude_2, gratitude_3, content, mood) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              entry.id,
              entry.user_id,
              entry.date,
              entry.gratitude_1,
              entry.gratitude_2,
              entry.gratitude_3,
              entry.content,
              entry.mood
            ]
          );
        }

        entries = await db.all(
          'SELECT * FROM journal_entries WHERE user_id = ? ORDER BY date DESC',
          [req.user.id]
        );
      }
    }

    res.json(entries);
  } catch (error) {
    console.error('Server error fetching journal entries:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST create or update unified journal entry
router.post('/api/journal-entries', authenticateToken, async (req, res) => {
  const {
    id,
    date,
    gratitude_1 = '',
    gratitude_2 = '',
    gratitude_3 = '',
    content = '',
    mood = 'Neutral'
  } = req.body;

  if (!id || !date) {
    return res.status(400).json({ error: 'id and date are required' });
  }

  try {
    const db = await getDatabaseConnection();
    const existing = await db.get(
      'SELECT id FROM journal_entries WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );

    if (existing) {
      await db.run(
        `UPDATE journal_entries 
         SET gratitude_1 = ?, gratitude_2 = ?, gratitude_3 = ?, content = ?, mood = ?, date = ?
         WHERE id = ? AND user_id = ?`,
        [gratitude_1, gratitude_2, gratitude_3, content, mood, date, id, req.user.id]
      );
      res.json({
        message: 'Journal entry updated',
        entry: {
          id,
          user_id: req.user.id,
          date,
          gratitude_1,
          gratitude_2,
          gratitude_3,
          content,
          mood
        }
      });
    } else {
      await db.run(
        `INSERT INTO journal_entries 
         (id, user_id, date, gratitude_1, gratitude_2, gratitude_3, content, mood) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, req.user.id, date, gratitude_1, gratitude_2, gratitude_3, content, mood]
      );
      res.status(201).json({
        id,
        user_id: req.user.id,
        date,
        gratitude_1,
        gratitude_2,
        gratitude_3,
        content,
        mood
      });
    }
  } catch (error) {
    console.error('Server error saving journal entry:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE journal entry
router.delete('/api/journal-entries/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const db = await getDatabaseConnection();
    const result = await db.run(
      'DELETE FROM journal_entries WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Journal entry not found' });
    }
    res.json({ message: 'Journal entry deleted successfully' });
  } catch (error) {
    console.error('Server error deleting journal entry:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

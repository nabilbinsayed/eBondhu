const express = require('express');
const router = express.Router();
const { getDatabaseConnection } = require('../db');
const { authenticateToken } = require('../middleware/auth');

// Fetch the broad intake profile written by the post-onboarding step.
// Returns `{}` (not 404) when the user hasn't completed the intake yet so the
// client can render a friendly "complete your profile" prompt.
router.get('/api/profile', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const row = await db.get('SELECT * FROM user_profile WHERE user_id = ?', [req.user.id]);
    res.json(row || {});
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Upsert the intake profile. Accepts any subset of the 8 domain fields;
// unknown keys are ignored so the client can send a partial draft.
router.put('/api/profile', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const allowed = [
      'sleep_quality', 'motivation', 'stress_baseline', 'social_connection',
      'focus', 'energy', 'habits', 'support_system'
    ];
    const incoming = req.body || {};
    const fields = allowed.filter(k => Number.isFinite(incoming[k]));
    if (fields.length === 0) {
      return res.status(400).json({ error: 'No valid profile fields supplied' });
    }
    const placeholders = fields.map(() => '?').join(', ');
    const values = fields.map(k => incoming[k]);
    const updateClause = fields.map(k => `${k} = ?`).join(', ');

    const existing = await db.get('SELECT user_id FROM user_profile WHERE user_id = ?', [req.user.id]);
    if (existing) {
      await db.run(
        `UPDATE user_profile SET ${updateClause}, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`,
        [...values, req.user.id]
      );
    } else {
      await db.run(
        `INSERT INTO user_profile (user_id, ${fields.join(', ')}) VALUES (?, ${placeholders})`,
        [req.user.id, ...values]
      );
    }

    const row = await db.get('SELECT * FROM user_profile WHERE user_id = ?', [req.user.id]);
    res.json({ message: 'Profile updated', profile: row });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

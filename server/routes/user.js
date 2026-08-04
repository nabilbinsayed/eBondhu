const express = require('express');
const router = express.Router();
const { getDatabaseConnection } = require('../db');
const { authenticateToken } = require('../middleware/auth');

// Update User Profile
router.put('/api/user/profile', authenticateToken, async (req, res) => {
  const { name, theme, onboarding_complete } = req.body;
  try {
    const db = await getDatabaseConnection();
    const user = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const newName = name !== undefined ? name : user.name;
    const newTheme = theme !== undefined ? theme : user.theme;
    const newOnboarding = onboarding_complete !== undefined ? onboarding_complete : user.onboarding_complete;

    await db.run(
      'UPDATE users SET name = ?, theme = ?, onboarding_complete = ? WHERE id = ?',
      [newName, newTheme, newOnboarding, req.user.id]
    );

    res.json({ message: 'Profile updated successfully', user: { ...user, name: newName, theme: newTheme, onboarding_complete: newOnboarding } });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

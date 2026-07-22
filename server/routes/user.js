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

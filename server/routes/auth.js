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

// Google Login Endpoint
router.post('/api/auth/google', async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: 'Google OAuth token is required' });

  try {
    let payload;
    const clientId = process.env.GOOGLE_CLIENT_ID;

    if (clientId && clientId !== 'YOUR_GOOGLE_CLIENT_ID') {
      const ticket = await googleClient.verifyIdToken({
        idToken: token,
        audience: clientId,
      });
      payload = ticket.getPayload();
    } else {
      // Simulate/Bypass mode when Client ID is missing, but Client has sent a token
      if (token.startsWith('simulated-google-')) {
        const email = token.replace('simulated-google-', '');
        payload = {
          sub: 'google-' + email.split('@')[0],
          email: email,
          name: email.split('@')[0].toUpperCase(),
          picture: ''
        };
      } else {
        return res.status(400).json({ 
          error: 'Google OAuth Client ID is not configured on the server. Please use Developer Login or configure GOOGLE_CLIENT_ID.' 
        });
      }
    }

    const { sub: googleId, email, name, picture } = payload;
    const db = await getDatabaseConnection();

    let user = await db.get('SELECT * FROM users WHERE id = ?', [googleId]);
    if (!user) {
      await db.run(
        'INSERT INTO users (id, email, name, picture, theme, onboarding_complete) VALUES (?, ?, ?, ?, ?, ?)',
        [googleId, email, name, picture, 'light', 0] // light mode as default
      );
      user = { id: googleId, email, name, picture, theme: 'light', onboarding_complete: 0 };
    }

    const jwtToken = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token: jwtToken, user });
  } catch (error) {
    console.error('Google Auth Error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
});

// Developer/Guest Login Endpoint
router.post('/api/auth/developer', async (req, res) => {
  const { name, email } = req.body;
  if (!name || !email) {
    return res.status(400).json({ error: 'Name and email are required for developer sign-in' });
  }

  try {
    const db = await getDatabaseConnection();
    const devId = 'dev-' + email.split('@')[0];

    let user = await db.get('SELECT * FROM users WHERE id = ?', [devId]);
    if (!user) {
      await db.run(
        'INSERT INTO users (id, email, name, picture, theme, onboarding_complete) VALUES (?, ?, ?, ?, ?, ?)',
        [devId, email, name, '', 'light', 0] // Default to light mode
      );
      user = { id: devId, email, name, picture: '', theme: 'light', onboarding_complete: 0 };
    }

    const jwtToken = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token: jwtToken, user });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get Logged In User Profile
router.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const user = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

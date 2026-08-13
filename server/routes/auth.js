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
const crypto = require('crypto');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const IS_PROD = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || (!IS_PROD ? 'ebondhu-secret-key-for-university-project' : null);
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// ponytail: pbkdf2 with 1000 iterations via stdlib crypto. Upgrade to scrypt/argon2 if targeted by high-volume auth attacks.
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHash] = storedHash.split(':');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return hash === originalHash;
}

// User Registration Endpoint
router.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  try {
    const db = await getDatabaseConnection();
    const cleanEmail = email.toLowerCase().trim();

    const existing = await db.get('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (existing) {
      return res.status(400).json({ error: 'An account with this email already exists' });
    }

    const userId = 'usr-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
    const passwordHash = hashPassword(password);
    const cleanName = name.trim();

    await db.run(
      'INSERT INTO users (id, email, name, password_hash, picture, theme, onboarding_complete) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [userId, cleanEmail, cleanName, passwordHash, '', 'light', 0]
    );

    const user = { id: userId, email: cleanEmail, name: cleanName, picture: '', theme: 'light', onboarding_complete: 0 };
    const jwtToken = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token: jwtToken, user });
  } catch (error) {
    console.error('Registration Error:', error);
    res.status(500).json({ error: 'Failed to create user account' });
  }
});

// User Login Endpoint
router.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    const db = await getDatabaseConnection();
    const cleanEmail = email.toLowerCase().trim();
    const user = await db.get('SELECT * FROM users WHERE email = ?', [cleanEmail]);

    if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    delete user.password_hash;
    const jwtToken = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token: jwtToken, user });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
});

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
    const cleanEmail = email ? email.toLowerCase().trim() : '';
    const db = await getDatabaseConnection();

    // Check if user exists by Google ID OR by email
    let user = await db.get('SELECT * FROM users WHERE id = ? OR email = ?', [googleId, cleanEmail]);

    if (!user) {
      await db.run(
        'INSERT INTO users (id, email, name, picture, theme, onboarding_complete) VALUES (?, ?, ?, ?, ?, ?)',
        [googleId, cleanEmail, name || cleanEmail.split('@')[0], picture || '', 'light', 0]
      );
      user = { id: googleId, email: cleanEmail, name: name || cleanEmail.split('@')[0], picture: picture || '', theme: 'light', onboarding_complete: 0 };
    } else {
      // Update picture or name if not already set
      if (!user.picture && picture) {
        await db.run('UPDATE users SET picture = ? WHERE id = ?', [picture, user.id]);
        user.picture = picture;
      }
      delete user.password_hash;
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
  if (IS_PROD && !process.env.ALLOW_DEV_LOGIN) {
    return res.status(403).json({ error: 'Developer login is disabled in production' });
  }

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

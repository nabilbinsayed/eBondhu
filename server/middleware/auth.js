const jwt = require('jsonwebtoken');
const IS_PROD = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || (!IS_PROD ? 'ebondhu-secret-key-for-university-project' : null);

if (IS_PROD && !process.env.JWT_SECRET) {
  console.error('CRITICAL SECURITY ERROR: JWT_SECRET environment variable must be set in production mode.');
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) return res.status(401).json({ error: 'Access token missing' });

  if (!JWT_SECRET) {
    return res.status(500).json({ error: 'Server authentication configuration error' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
}

const { getDatabaseConnection } = require('../db');

async function requireAdmin(req, res, next) {
  if (!req.user || !req.user.id) {
    return res.status(401).json({ error: 'Access token missing or invalid' });
  }

  try {
    const db = await getDatabaseConnection();
    const user = await db.get('SELECT is_admin FROM users WHERE id = ?', [req.user.id]);
    if (!user || !user.is_admin) {
      return res.status(403).json({ error: 'Forbidden: Admin privileges required' });
    }
    next();
  } catch (error) {
    console.error('Error verifying admin privileges:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

module.exports = { authenticateToken, requireAdmin };


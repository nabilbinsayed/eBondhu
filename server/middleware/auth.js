const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'ebondhu-secret-key-for-university-project';

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) return res.status(401).json({ error: 'Access token missing' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
}

function requireAdmin(req, res, next) {
  // If we had admin roles, check them here. For now just pass.
  next();
}

module.exports = { authenticateToken, requireAdmin };

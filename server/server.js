require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { getDatabaseConnection } = require('./db');
const dailyRollup = require('./jobs/dailyRollup');
const { scheduleNightly } = dailyRollup;

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// Static asset serving in production (when dist directory exists)
const distPath = path.resolve(__dirname, '../dist');
const hasDist = fs.existsSync(distPath);

if (hasDist) {
  app.use(express.static(distPath));
} else {
  // Fallback root endpoint when dist is not built (standalone server dev mode)
  app.get('/', (_req, res) => {
    res.json({
      name: 'eBondhu API',
      status: 'ok',
      docs: 'All endpoints are under /api — see README.md',
      example: '/api/auth/me'
    });
  });
}

// Mount Routes
app.use(require('./routes/auth'));
app.use(require('./routes/user'));
app.use(require('./routes/assessments'));
app.use(require('./routes/goals'));
app.use(require('./routes/journals'));
app.use(require('./routes/gratitude'));
app.use(require('./routes/journalEntries'));
app.use(require('./routes/breathingSessions'));
app.use(require('./routes/profile'));
app.use(require('./routes/checkins'));
app.use(require('./routes/insights'));
app.use(require('./routes/telemetry'));
app.use(require('./routes/profiling'));
app.use(require('./routes/ema'));
app.use(require('./routes/scales'));
app.use(require('./routes/wellness'));
app.use(require('./routes/admin'));

// Fallback to index.html for SPA client-side routes (if dist exists)
if (hasDist) {
  app.use((req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ error: 'API route not found' });
    }
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Database trigger and connection verification on startup
async function startServer() {
  try {
    const db = await getDatabaseConnection();
    // Schedule the nightly roll-up at 23:59 server time. Skip in tests so
    // the timer doesn't keep the process alive.
    if (process.env.NODE_ENV !== 'test') {
      scheduleNightly(db);
    }
    app.listen(PORT, () => {
      console.log("[eBondhu Server] Running on http://localhost:" + PORT);
    });
  } catch (err) {
    console.error('Database connection failed on server start:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;

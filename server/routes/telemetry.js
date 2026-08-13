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

// Append a client event. Never blocks the user (fire-and-forget) — telemetry
// is a best-effort companion write. Always returns 201 if the payload is
// well-formed so the client doesn't retry on slow networks.
router.post('/api/events', authenticateToken, async (req, res) => {
  // Accept both shapes: server-canonical ({type, payload, clientTs}) and the
  // client telemetry shape ({eventType, ...payload}). Anything left in the
  // body after stripping known metadata keys becomes the event payload.
  const body = req.body || {};
  const type = body.type || body.eventType;
  const source = body.source || 'web';
  let payload = body.payload;
  if (!payload || typeof payload !== 'object') {
    payload = { ...body };
    delete payload.type;
    delete payload.eventType;
    delete payload.source;
  }
  if (payload.client_ts && !payload.clientTs) payload.clientTs = payload.client_ts;
  if (!type) return res.status(400).json({ error: 'type is required' });
  try {
    const id = await recordEvent(
      await getDatabaseConnection(),
      req.user.id,
      String(type).slice(0, 48),
      payload,
      source
    );
    res.status(201).json({ id, recorded: id != null });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Admin: per-event-type counts for the last N days.
router.get('/api/events/stats', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const since = Math.max(1, Math.min(365, parseInt(req.query.days, 10) || 30));
    const db = await getDatabaseConnection();
    const stats = await adapter.eventStats(db, { sinceDays: since });
    res.json({ sinceDays: since, stats });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Today's pomodoro stats — sessions count and total focus minutes.
router.get('/api/pomodoro/stats', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const today = new Date().toISOString().replace('T', ' ').slice(0, 10);
    const startTs = today + ' 00:00:00';
    const endTs = today + ' 23:59:59';
    
    const rows = await db.all(
      "SELECT payload_json, client_ts, server_ts FROM events WHERE user_id = ? AND event_type = 'pomodoro_complete' AND server_ts >= ? AND server_ts <= ? ORDER BY id ASC",
      [req.user.id, startTs, endTs]
    );
    
    // Deduplicate rapid duplicate events fired within 2000ms of each other
    const dedupedRows = [];
    let lastTs = 0;
    for (const row of rows) {
      let ts = 0;
      try {
        const p = typeof row.payload_json === 'string' ? JSON.parse(row.payload_json) : (row.payload_json || {});
        ts = new Date(p.client_ts || p.clientTs || row.server_ts || row.client_ts).getTime();
      } catch {
        ts = new Date(row.server_ts || 0).getTime();
      }
      if (ts - lastTs >= 2000) {
        dedupedRows.push(row);
        lastTs = ts;
      }
    }

    let sessionsToday = dedupedRows.length;
    let focusMinutesToday = 0;
    for (const row of dedupedRows) {
      try {
        const p = typeof row.payload_json === 'string' ? JSON.parse(row.payload_json) : (row.payload_json || {});
        focusMinutesToday += Number(p.duration_min) || Number(p.minutes) || 25;
      } catch {
        focusMinutesToday += 25;
      }
    }
    
    res.json({ sessionsToday, focusMinutesToday });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const { getDatabaseConnection } = require('../db');
const adapter = require('../db/adapter');
const telemetry = require('../lib/telemetry');
const ema = require('../lib/ema');
const { recordEvent } = telemetry;
const { authenticateToken } = require('../middleware/auth');

// Record an EMA response. The client posts the prompt + value (0–4) after
// the modal collects an answer (or a skip). Returns the EMA id.
router.post('/api/ema', authenticateToken, async (req, res) => {
  const { triggerEventType, triggerEventId, prompt, value, skipped } = req.body || {};
  if (!prompt) return res.status(400).json({ error: 'prompt is required' });
  try {
    const db = await getDatabaseConnection();
    const id = await adapter.recordEmaResponse(db, {
      userId: req.user.id,
      triggerEventType: triggerEventType || null,
      triggerEventId: triggerEventId || null,
      prompt,
      value: value == null ? null : Number(value),
      skipped: !!skipped
    });
    await recordEvent(db, req.user.id, 'ema_response', { triggerEventType: triggerEventType || null, value: value == null ? null : Number(value), skipped: !!skipped });
    res.status(201).json({ id });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Decide whether an EMA should fire for a trigger event. The client calls
// this after a core-loop action; if `shouldFire: true`, it shows the
// bottom-sheet modal. Server-side cap + cooldown so the user is never
// badgered even if the client is buggy.
router.post('/api/ema/should-fire', authenticateToken, async (req, res) => {
  const { triggerEventType } = req.body || {};
  try {
    const db = await getDatabaseConnection();
    const recentCount = await adapter.countEmaToday(db, req.user.id);
    const recent = await adapter.listEmaRecent(db, req.user.id, { limit: 1 });
    const lastEmaTs = recent && recent[0] && recent[0].created_at ? new Date(recent[0].created_at).getTime() : null;
    const minutesSinceLastEma = lastEmaTs ? Math.floor((Date.now() - lastEmaTs) / 60000) : Infinity;
    const latest = await adapter.latestState(db, req.user.id);
    const verdict = ema.shouldFireEMA({
      triggerEventType,
      recentEmaCount: recentCount,
      minutesSinceLastEma,
      currentState: latest ? latest.state : null
    });
    res.json(verdict);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

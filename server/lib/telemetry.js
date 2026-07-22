// Telemetry helper — wraps adapter.insertEvent with safe defaults so call
// sites stay short. Never throws; telemetry is best-effort so a failed
// write can never break the user-facing flow that triggered it.

const adapter = require('../db/adapter');

async function recordEvent(db, userId, eventType, payload, source) {
  if (!db || !userId || !eventType) return null;
  try {
    return await adapter.insertEvent(db, {
      userId,
      eventType: String(eventType).slice(0, 48),
      source,
      payload,
      clientTs: payload && payload.client_ts ? payload.client_ts : adapter.nowIso()
    });
  } catch (err) {
    // Telemetry is best-effort. Log and move on.
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[telemetry] recordEvent failed:', err.message);
    }
    return null;
  }
}

module.exports = { recordEvent };
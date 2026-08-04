// Thin data-access layer. Centralizes every SQL the server runs so that the
// rest of the codebase imports named functions instead of string SQL. When
// we eventually move to Postgres, only this file changes.
//
// Rules of the road:
//   1. Every public function takes the `db` connection as its first arg so
//      the caller controls transaction scope.
//   2. No business logic lives here — pure data shaping only.
//   3. Keep return shapes stable; the rest of the app depends on them.

const { getDatabaseConnection } = require('../db');

function toSqliteTs(date) {
  return (date instanceof Date ? date : new Date(date)).toISOString().replace('T', ' ').slice(0, 19);
}

function nowIso() {
  return toSqliteTs(new Date());
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

// ==========================================
// USERS / PROFILE
// ==========================================

async function getUser(db, userId) {
  return db.get('SELECT * FROM users WHERE id = ?', [userId]);
}

async function getIntakeProfile(db, userId) {
  return db.get('SELECT * FROM user_profile WHERE user_id = ?', [userId]);
}

// ==========================================
// EVENTS (telemetry log)
// ==========================================

async function insertEvent(db, { userId, eventType, source, payload, clientTs }) {
  const safePayload = payload == null ? null : JSON.stringify(payload);
  const result = await db.run(
    'INSERT INTO events (user_id, event_type, source, payload_json, client_ts) VALUES (?, ?, ?, ?, ?)',
    [userId, eventType, (source || 'client').toString().slice(0, 32), safePayload, clientTs || nowIso()]
  );
  return result.lastID;
}

async function recentEvents(db, userId, { sinceDays = 7, types = null, limit = 500 } = {}) {
  const since = toSqliteTs(new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000));
  if (Array.isArray(types) && types.length) {
    const placeholders = types.map(() => '?').join(',');
    return db.all(
      `SELECT * FROM events
       WHERE user_id = ? AND server_ts >= ? AND event_type IN (${placeholders})
       ORDER BY server_ts DESC LIMIT ?`,
      [userId, since, ...types, limit]
    );
  }
  return db.all(
    'SELECT * FROM events WHERE user_id = ? AND server_ts >= ? ORDER BY server_ts DESC LIMIT ?',
    [userId, since, limit]
  );
}

async function eventStats(db, { sinceDays = 30 } = {}) {
  const since = toSqliteTs(new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000));
  return db.all(
    'SELECT event_type, COUNT(*) AS count FROM events WHERE server_ts >= ? GROUP BY event_type ORDER BY count DESC',
    [since]
  );
}

async function archiveOldEvents(db, { olderThanDays = 180 } = {}) {
  const cutoff = toSqliteTs(new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000));
  return db.run('DELETE FROM events WHERE server_ts < ?', [cutoff]);
}

// ==========================================
// DAILY UNIFIED RECORD
// ==========================================

async function upsertDailyRecord(db, row) {
  const fields = [
    'mood_avg', 'tasks_completed', 'focus_minutes', 'meditation_minutes',
    'journal_written', 'gratitude_written', 'checkin_count', 'ema_count',
    'profile_score', 'state_label'
  ];
  const values = fields.map(f => row[f] ?? null);
  const placeholders = fields.map(() => '?').join(', ');
  const updateClause = fields.map(f => `${f} = COALESCE(excluded.${f}, ${f})`).join(', ');

  await db.run(
    `INSERT INTO daily_unified_record (user_id, date, ${fields.join(', ')}, updated_at)
     VALUES (?, ?, ${placeholders}, CURRENT_TIMESTAMP)
     ON CONFLICT(user_id, date) DO UPDATE SET
       ${updateClause},
       updated_at = CURRENT_TIMESTAMP`,
    [row.userId, row.date, ...values]
  );
}

async function getDailyRecords(db, userId, { from, to } = {}) {
  const fromKey = from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const toKey = to || todayKey();
  return db.all(
    'SELECT * FROM daily_unified_record WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date ASC',
    [userId, fromKey, toKey]
  );
}

// ==========================================
// PROFILE / PROGRESSIVE PROFILING
// ==========================================

async function listProfileQuestions(db) {
  return db.all('SELECT * FROM profile_questions ORDER BY display_order ASC');
}

async function listProfileAnswers(db, userId) {
  return db.all('SELECT * FROM profile_answers WHERE user_id = ? ORDER BY answered_at DESC', [userId]);
}

async function recordProfileAnswer(db, { userId, qKey, value }) {
  const result = await db.run(
    'INSERT INTO profile_answers (user_id, q_key, value) VALUES (?, ?, ?)',
    [userId, qKey, String(value).slice(0, 64)]
  );
  return result.lastID;
}

// ==========================================
// EMA RESPONSES
// ==========================================

async function recordEmaResponse(db, { userId, triggerEventType, triggerEventId, prompt, value, skipped = false }) {
  const result = await db.run(
    'INSERT INTO ema_responses (user_id, trigger_event_type, trigger_event_id, prompt, value, skipped) VALUES (?, ?, ?, ?, ?, ?)',
    [userId, triggerEventType || null, triggerEventId || null, (prompt || '').slice(0, 200), value == null ? null : Math.max(0, Math.min(4, Math.round(value))), skipped ? 1 : 0]
  );
  return result.lastID;
}

async function countEmaToday(db, userId) {
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
  const row = await db.get(
    'SELECT COUNT(*) AS n FROM ema_responses WHERE user_id = ? AND created_at >= ?',
    [userId, dayStart.toISOString()]
  );
  return row ? row.n : 0;
}

async function listEmaRecent(db, userId, { limit = 20 } = {}) {
  return db.all(
    'SELECT * FROM ema_responses WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
    [userId, limit]
  );
}

// ==========================================
// WEEKLY CLINICAL SCALES
// ==========================================

async function recordScale(db, { userId, weekStart, scaleKey, answers, total, severity }) {
  const result = await db.run(
    'INSERT INTO weekly_scales (user_id, week_start, scale_key, answers_json, total, severity) VALUES (?, ?, ?, ?, ?, ?)',
    [userId, weekStart, scaleKey, JSON.stringify(answers || []), total, severity]
  );
  return result.lastID;
}

async function getScaleForWeek(db, userId, weekStart, scaleKey) {
  return db.get(
    'SELECT * FROM weekly_scales WHERE user_id = ? AND week_start = ? AND scale_key = ?',
    [userId, weekStart, scaleKey]
  );
}

async function listScales(db, userId, { limit = 12 } = {}) {
  return db.all(
    'SELECT * FROM weekly_scales WHERE user_id = ? ORDER BY week_start DESC, id DESC LIMIT ?',
    [userId, limit]
  );
}

// ==========================================
// WELLNESS STATE LOG
// ==========================================

async function logState(db, { userId, date, score, state, drivers }) {
  const result = await db.run(
    'INSERT INTO wellness_state_log (user_id, date, score, state, drivers_json) VALUES (?, ?, ?, ?, ?)',
    [userId, date, score, state, JSON.stringify(drivers || [])]
  );
  return result.lastID;
}

async function latestState(db, userId) {
  return db.get(
    'SELECT * FROM wellness_state_log WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
    [userId]
  );
}

async function stateHistory(db, userId, { limit = 30 } = {}) {
  return db.all(
    'SELECT * FROM wellness_state_log WHERE user_id = ? ORDER BY date DESC LIMIT ?',
    [userId, limit]
  );
}

// ==========================================
// EXPORTS
// ==========================================

module.exports = {
  // base
  getDatabaseConnection,
  toSqliteTs,
  nowIso,
  todayKey,
  // users
  getUser,
  getIntakeProfile,
  // events
  insertEvent,
  recentEvents,
  eventStats,
  archiveOldEvents,
  // daily record
  upsertDailyRecord,
  getDailyRecords,
  // profile
  listProfileQuestions,
  listProfileAnswers,
  recordProfileAnswer,
  // ema
  recordEmaResponse,
  countEmaToday,
  listEmaRecent,
  // scales
  recordScale,
  getScaleForWeek,
  listScales,
  // state
  logState,
  latestState,
  stateHistory
};

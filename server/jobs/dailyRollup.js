// Daily roll-up job.
//
// Reads the day's raw events (pomodoro minutes, meditation minutes, journal,
// gratitude, EMA responses, daily check-ins) for each user and writes one
// row to `daily_unified_record`. This is the single dense timeline the
// state engine and Insights page read from.
//
// Designed to be run from a setInterval in production. The brief mentioned
// a nightly cron at 11:59 PM; this function does the same work and is
// trivial to wire to cron, node-cron, or a platform scheduler.

// Helper: turn a date into the YYYY-MM-DD key SQLite stores.
function dayKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

// Aggregate raw rows into a roll-up payload matching `upsertDailyRecord`.
function aggregateForDay({ day, events = [], checkins = [], journals = [], gratitude = [], assessments = [], ema = [] }) {
  // Tasks completed — count explicit unique `goal_complete` events by goal ID.
  const tasksCompleted = new Set(
    events
      .filter(e => e.event_type === 'goal_complete')
      .map(e => { try { return JSON.parse(e.payload_json || '{}').id; } catch { return e.id; } })
      .filter(Boolean)
  ).size;

  // Focus minutes — sum payload.minutes across pomodoro_complete, focus_minutes_logged, and soundscapes_complete events.
  const focusEvents = events
    .filter(e => e.event_type === 'pomodoro_complete' || e.event_type === 'focus_minutes_logged' || e.event_type === 'soundscapes_complete')
    .sort((a, b) => new Date(a.client_ts || a.server_ts || 0) - new Date(b.client_ts || b.server_ts || 0));

  const dedupedFocusEvents = [];
  let lastPomodoroTs = 0;
  for (const e of focusEvents) {
    if (e.event_type === 'pomodoro_complete') {
      const ts = new Date(e.client_ts || e.server_ts || 0).getTime();
      if (ts - lastPomodoroTs < 2000) continue;
      lastPomodoroTs = ts;
    }
    dedupedFocusEvents.push(e);
  }

  const focusMinutes = dedupedFocusEvents.reduce((s, e) => {
    const p = safeJson(e.payload_json) || {};
    const m = Number(p.minutes) || Number(p.duration_min) || (p.duration_secs ? Math.round(p.duration_secs / 60) : 0) || 0;
    return s + m;
  }, 0);

  // Meditation minutes — sum across meditation_minutes_logged events.
  const meditationMinutes = events
    .filter(e => e.event_type === 'meditation_minutes_logged')
    .reduce((s, e) => {
      const p = safeJson(e.payload_json) || {};
      return s + (Number(p.minutes) || 0);
    }, 0);

  // Journal / gratitude — at least one entry per day counts as 1.
  const journalWritten = journals.length > 0 ? 1 : 0;
  const gratitudeWritten = gratitude.length > 0 ? 1 : 0;

  // Check-in count for the day.
  const checkinCount = checkins.length;

  // EMA — count of non-skipped EMA responses (skipped ones still count for
  // cap accounting but not for "engagement").
  const emaCount = ema.filter(r => !r.skipped).length;

  // Mood average from any assessments written today.
  const moodAvg = assessments.length
    ? Math.round((assessments.reduce((s, a) => s + (Number(a.score) || 0), 0) / assessments.length) * 100) / 100
    : null;

  return {
    mood_avg: moodAvg,
    tasks_completed: tasksCompleted,
    focus_minutes: Math.round(focusMinutes),
    meditation_minutes: Math.round(meditationMinutes),
    journal_written: journalWritten,
    gratitude_written: gratitudeWritten,
    checkin_count: checkinCount,
    ema_count: emaCount,
    profile_score: null,   // written by the state-engine caller when it has the profile
    state_label: null      // ditto
  };
}

function safeJson(s) {
  if (!s) return null;
  try { return JSON.parse(s); } catch { return null; }
}

// Compute (don't persist) the rollup for a single user + day. Used by the
// `/api/insights/daily` route for on-demand backfill so the UI never has to
// wait for the nightly job.
async function computeDailyRecord(db, userId, day) {
  const key = dayKey(day);
  const startTs = key + ' 00:00:00';
  const endTs   = new Date(new Date(key + 'T00:00:00Z').getTime() + 24 * 60 * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19);

  const [events, checkins, journals, gratitude, assessments, ema] = await Promise.all([
    db.all(
      'SELECT * FROM events WHERE user_id = ? AND server_ts >= ? AND server_ts < ?',
      [userId, startTs, endTs]
    ),
    db.all(
      'SELECT * FROM daily_checkins WHERE user_id = ? AND date >= ? AND date < ?',
      [userId, startTs, endTs]
    ),
    db.all(
      'SELECT * FROM journals WHERE user_id = ? AND date >= ? AND date < ?',
      [userId, startTs, endTs]
    ),
    db.all(
      'SELECT * FROM gratitude WHERE user_id = ? AND date >= ? AND date < ?',
      [userId, startTs, endTs]
    ),
    db.all(
      'SELECT * FROM assessments WHERE user_id = ? AND date >= ? AND date < ?',
      [userId, startTs, endTs]
    ),
    db.all(
      'SELECT * FROM ema_responses WHERE user_id = ? AND created_at >= ? AND created_at < ?',
      [userId, startTs, endTs]
    )
  ]);

  return aggregateForDay({ day: key, events, checkins, journals, gratitude, assessments, ema });
}

// Roll up *all* users for the prior day. Safe to call multiple times — the
// upsert is idempotent.
async function rollupAllUsers(db, { forDate = new Date(Date.now() - 24 * 60 * 60 * 1000) } = {}) {
  const users = await db.all('SELECT id FROM users');
  const key = dayKey(forDate);
  const summary = { date: key, users: 0, records: 0 };
  for (const u of users) {
    summary.users += 1;
    const payload = await computeDailyRecord(db, u.id, key);
    await db.run(
      `INSERT INTO daily_unified_record (user_id, date, mood_avg, tasks_completed, focus_minutes, meditation_minutes, journal_written, gratitude_written, checkin_count, ema_count, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id, date) DO UPDATE SET
         mood_avg = excluded.mood_avg,
         tasks_completed = excluded.tasks_completed,
         focus_minutes = excluded.focus_minutes,
         meditation_minutes = excluded.meditation_minutes,
         journal_written = excluded.journal_written,
         gratitude_written = excluded.gratitude_written,
         checkin_count = excluded.checkin_count,
         ema_count = excluded.ema_count,
         updated_at = CURRENT_TIMESTAMP`,
      [
        u.id, key,
        payload.mood_avg, payload.tasks_completed, payload.focus_minutes, payload.meditation_minutes,
        payload.journal_written, payload.gratitude_written, payload.checkin_count, payload.ema_count
      ]
    );
    summary.records += 1;
  }
  return summary;
}

// Schedule a nightly roll-up at 23:59 local server time. Returns the timer
// handle so tests can clear it.
function scheduleNightly(db, { hour = 23, minute = 59, logger = console } = {}) {
  function tick() {
    rollupAllUsers(db).then(s => logger.log('[daily-rollup]', s)).catch(err => logger.error('[daily-rollup] failed:', err));
  }
  function msUntilNext() {
    const now = new Date();
    const next = new Date(now);
    next.setHours(hour, minute, 0, 0);
    if (next <= now) next.setDate(next.getDate() + 1);
    return next - now;
  }
  function schedule() {
    return setTimeout(() => { tick(); schedule(); }, msUntilNext());
  }
  return schedule();
}


async function batchComputeDailyRecords(db, userId, fromDay, toDay) {
  const startKey = dayKey(fromDay);
  const endKey = dayKey(toDay);
  
  const startTs = startKey + ' 00:00:00';
  const endTs   = new Date(new Date(endKey + 'T00:00:00Z').getTime() + 24 * 60 * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19);

  const [events, checkins, journals, gratitude, assessments, ema] = await Promise.all([
    db.all('SELECT * FROM events WHERE user_id = ? AND server_ts >= ? AND server_ts < ?', [userId, startTs, endTs]),
    db.all('SELECT * FROM daily_checkins WHERE user_id = ? AND date >= ? AND date < ?', [userId, startTs, endTs]),
    db.all('SELECT * FROM journals WHERE user_id = ? AND date >= ? AND date < ?', [userId, startTs, endTs]),
    db.all('SELECT * FROM gratitude WHERE user_id = ? AND date >= ? AND date < ?', [userId, startTs, endTs]),
    db.all('SELECT * FROM assessments WHERE user_id = ? AND date >= ? AND date < ?', [userId, startTs, endTs]),
    db.all('SELECT * FROM ema_responses WHERE user_id = ? AND created_at >= ? AND created_at < ?', [userId, startTs, endTs])
  ]);

  const groupByDay = (arr, dateField) => {
    return arr.reduce((acc, row) => {
      const day = new Date(row[dateField]).toISOString().slice(0, 10);
      if (!acc[day]) acc[day] = [];
      acc[day].push(row);
      return acc;
    }, {});
  };

  const groupedEvents = groupByDay(events, 'server_ts');
  const groupedCheckins = groupByDay(checkins, 'date');
  const groupedJournals = groupByDay(journals, 'date');
  const groupedGratitude = groupByDay(gratitude, 'date');
  const groupedAssessments = groupByDay(assessments, 'date');
  const groupedEma = groupByDay(ema, 'created_at');

  const computed = new Map();
  const cursor = new Date(startKey);
  const end = new Date(endKey);
  while (cursor <= end) {
    const key = dayKey(cursor);
    computed.set(key, aggregateForDay({
      day: key,
      events: groupedEvents[key] || [],
      checkins: groupedCheckins[key] || [],
      journals: groupedJournals[key] || [],
      gratitude: groupedGratitude[key] || [],
      assessments: groupedAssessments[key] || [],
      ema: groupedEma[key] || []
    }));
    cursor.setDate(cursor.getDate() + 1);
  }
  return computed;
}

module.exports = {
  batchComputeDailyRecords,
  dayKey,
  aggregateForDay,
  computeDailyRecord,
  rollupAllUsers,
  scheduleNightly
};

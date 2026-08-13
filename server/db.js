const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');

let db = null;

async function getDatabaseConnection() {
  if (db) return db;

  const dbPath = process.env.DB_PATH || path.resolve(__dirname, 'database.db');
  
  db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  // Enable foreign key support
  await db.run('PRAGMA foreign_keys = ON');

  // Initialize Tables
  await initTables(db);

  return db;
}

async function initTables(dbConnection) {
  // 1. Users table
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      name TEXT,
      picture TEXT,
      theme TEXT DEFAULT 'light',
      onboarding_complete INTEGER DEFAULT 0,
      is_admin INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 2. Assessments table
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS assessments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      date TEXT,
      score INTEGER,
      category TEXT,
      answers TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 3. Goals table
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      title TEXT,
      type TEXT CHECK(type IN ('life', 'weekly', 'daily')),
      parent_id TEXT,
      completed INTEGER DEFAULT 0,
      due_date TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_id) REFERENCES goals(id) ON DELETE CASCADE
    )
  `);

  // 4. Journals table
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS journals (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      date TEXT,
      content TEXT,
      mood TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 5. Gratitude table
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS gratitude (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      date TEXT,
      item1 TEXT,
      item2 TEXT,
      item3 TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 5a. Unified Journal Entries table (merging journal and gratitude)
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS journal_entries (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      date TEXT,
      gratitude_1 TEXT,
      gratitude_2 TEXT,
      gratitude_3 TEXT,
      content TEXT,
      mood TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 5b. Breathing Sessions table
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS breathing_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      pattern TEXT,
      duration_secs INTEGER,
      completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 6. Goals table — add remind_at, pomodoro_sessions_target, pomodoro_sessions_done columns if missing
  try {
    await dbConnection.run('ALTER TABLE goals ADD COLUMN remind_at TEXT');
  } catch {
    // Column already exists; ignore.
  }
  try {
    await dbConnection.run('ALTER TABLE goals ADD COLUMN pomodoro_sessions_target INTEGER DEFAULT 0');
  } catch {}
  try {
    await dbConnection.run('ALTER TABLE goals ADD COLUMN pomodoro_sessions_done INTEGER DEFAULT 0');
  } catch {}

  // 6a. Users table — add dob, gender columns if missing
  try {
    await dbConnection.run('ALTER TABLE users ADD COLUMN dob TEXT');
  } catch {}
  try {
    await dbConnection.run('ALTER TABLE users ADD COLUMN gender TEXT');
  } catch {}

  // 7. Crisis events table — logs whenever the CrisisModal is opened
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS crisis_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      source TEXT,
      context TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 8. User profile — one row per user, written by the post-onboarding intake.
  //    Stores the broad self-report across 8 wellbeing domains (0–4 scale).
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS user_profile (
      user_id TEXT PRIMARY KEY,
      sleep_quality INTEGER,
      motivation INTEGER,
      stress_baseline INTEGER,
      social_connection INTEGER,
      focus INTEGER,
      energy INTEGER,
      habits INTEGER,
      support_system INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 9. Daily check-ins — adaptive micro-questions answered throughout the day.
  //    `question_id` references a stable id from server/questionEngine.js.
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS daily_checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      date TEXT,
      question_id TEXT,
      domain TEXT,
      value INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 10. Events — telemetry log. Every meaningful client action (pomodoro
  //     start/end, journal write, EMA response, app open, …) is appended
  //     here so the nightly roll-up job and the state engine can correlate
  //     behavior over time. `payload_json` keeps the row open-ended.
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      event_type TEXT,
      source TEXT,
      payload_json TEXT,
      client_ts TEXT,
      server_ts DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 11. Daily unified record — one row per user per day, built by the
  //     nightly roll-up job. Stores the day's aggregates so the Insights
  //     page and the state engine can read a single, dense timeline.
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS daily_unified_record (
      user_id TEXT,
      date TEXT,
      mood_avg REAL,
      tasks_completed INTEGER,
      focus_minutes INTEGER,
      meditation_minutes INTEGER,
      journal_written INTEGER,
      gratitude_written INTEGER,
      checkin_count INTEGER,
      ema_count INTEGER,
      profile_score REAL,
      state_label TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, date),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 12. Profile questions — progressive profiling queue (Phase 2 of the
  //     onboarding plan). `kind` is 'scale' (0–4) or 'single' (free choice).
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS profile_questions (
      key TEXT PRIMARY KEY,
      label TEXT,
      kind TEXT,
      helper TEXT,
      choices_json TEXT,
      display_order INTEGER DEFAULT 0
    )
  `);

  // 13. Profile answers — written either during onboarding (intake) or via
  //     the progressive profiling queue.
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS profile_answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      q_key TEXT,
      value TEXT,
      answered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (q_key) REFERENCES profile_questions(key) ON DELETE CASCADE
    )
  `);

  // 14. EMA responses — Ecological Momentary Assessment micro-prompts fired
  //     event-contingently after a Pomodoro, task completion, or meditation.
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS ema_responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      trigger_event_type TEXT,
      trigger_event_id INTEGER,
      prompt TEXT,
      value INTEGER,
      skipped INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 15. Weekly clinical scales — PHQ-9, GAD-7, PSS. One row per scale per
  //     week; rotated so the user is never asked all three in one sitting.
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS weekly_scales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      week_start TEXT,
      scale_key TEXT,
      answers_json TEXT,
      total INTEGER,
      severity TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 16. Wellness state log — one row per inference run. The most recent row
  //     is the current state; history powers the trend overlay on Insights.
  await dbConnection.exec(`
    CREATE TABLE IF NOT EXISTS wellness_state_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      date TEXT,
      score REAL,
      state TEXT,
      drivers_json TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Indexes for the question engine's hot lookups ("what did we ask today?",
  // "what's the recent trend for this user?"). Safe to re-run.
  await dbConnection.run(
    'CREATE INDEX IF NOT EXISTS idx_daily_checkins_user_date ON daily_checkins(user_id, date)'
  );
  await dbConnection.run(
    'CREATE INDEX IF NOT EXISTS idx_assessments_user_date ON assessments(user_id, date)'
  );
  await dbConnection.run(
    'CREATE INDEX IF NOT EXISTS idx_events_user_ts ON events(user_id, server_ts)'
  );
  await dbConnection.run(
    'CREATE INDEX IF NOT EXISTS idx_events_user_type ON events(user_id, event_type)'
  );
  await dbConnection.run(
    'CREATE INDEX IF NOT EXISTS idx_ema_user_date ON ema_responses(user_id, created_at)'
  );
  await dbConnection.run(
    'CREATE INDEX IF NOT EXISTS idx_scales_user_week ON weekly_scales(user_id, week_start)'
  );
  await dbConnection.run(
    'CREATE INDEX IF NOT EXISTS idx_state_user_date ON wellness_state_log(user_id, date)'
  );
  await dbConnection.run(
    'CREATE INDEX IF NOT EXISTS idx_profile_answers_user ON profile_answers(user_id, q_key)'
  );
  await dbConnection.run(
    'CREATE INDEX IF NOT EXISTS idx_journal_entries_user_date ON journal_entries(user_id, date)'
  );
  await dbConnection.run(
    'CREATE INDEX IF NOT EXISTS idx_breathing_sessions_user ON breathing_sessions(user_id, completed_at)'
  );

  // Safe column adds for pre-existing DBs that pre-date the new schema.
  // Pattern mirrors the existing `goals.remind_at` migration above.
  const userProfileColumns = [
    'sleep_quality', 'motivation', 'stress_baseline', 'social_connection',
    'focus', 'energy', 'habits', 'support_system'
  ];
  for (const col of userProfileColumns) {
    try {
      await dbConnection.run(`ALTER TABLE user_profile ADD COLUMN ${col} INTEGER`);
    } catch {
      // Column already exists; ignore.
    }
  }

  // Add mascot_name to the users table (companion identity — not an intake domain).
  try {
    await dbConnection.run(`ALTER TABLE users ADD COLUMN mascot_name TEXT DEFAULT 'Bondhu'`);
  } catch {
    // Column already exists; ignore.
  }

  // Add password_hash to the users table for standard email/password authentication.
  try {
    await dbConnection.run(`ALTER TABLE users ADD COLUMN password_hash TEXT`);
  } catch {
    // Column already exists; ignore.
  }

  // Seed the progressive profiling queue. `key` is a stable id used by the
  // queue picker; `choices_json` lists options for `single` kind questions.
  await seedProfileQuestions(dbConnection);

  console.log('SQLite Database and Tables initialized successfully.');
}

// Seed the curated progressive-profiling questions. Mirrors the eight intake
// domains (so they don't re-appear in the queue) and adds four extras the
// intake doesn't cover (chronotype, screen-time, caffeine, exercise).
async function seedProfileQuestions(dbConnection) {
  const seeds = [
    // Intake domains — kept here so the queue can also surface them as
    // follow-ups if a user only partially completes onboarding.
    { key: 'sleep_quality',   label: 'How would you rate your sleep quality lately?',   kind: 'scale', helper: 'Restful nights, waking refreshed.',                    choices_json: null, display_order: 10 },
    { key: 'motivation',      label: 'How motivated do you feel right now?',             kind: 'scale', helper: 'Drive to start and finish meaningful tasks.',            choices_json: null, display_order: 20 },
    { key: 'stress_baseline', label: 'How high is your baseline stress level?',          kind: 'scale', helper: 'Day-to-day load, not a single bad day.',                choices_json: null, display_order: 30 },
    { key: 'social_connection', label: 'How strong is your sense of social connection?', kind: 'scale', helper: 'Belonging, not friend count.',                         choices_json: null, display_order: 40 },
    { key: 'focus',           label: 'How steady has your focus been recently?',          kind: 'scale', helper: 'Sustaining attention on what you choose.',              choices_json: null, display_order: 50 },
    { key: 'energy',          label: 'How would you rate your daily energy level?',       kind: 'scale', helper: 'Physical and mental energy.',                          choices_json: null, display_order: 60 },
    { key: 'habits',          label: 'How consistent are your healthy daily habits?',     kind: 'scale', helper: 'Sleep, movement, hydration, screen boundaries.',        choices_json: null, display_order: 70 },
    { key: 'support_system',  label: 'How strong is your personal support system?',      kind: 'scale', helper: 'People you can call or lean on.',                        choices_json: null, display_order: 80 },
    // Extras not in the intake — the queue surfaces these after onboarding.
    { key: 'chronotype', label: 'When do you feel most alert and productive?', kind: 'single', helper: 'Helps us suggest the right time for deep work.', choices_json: JSON.stringify(['Morning (Early bird)', 'Afternoon', 'Evening (Night owl)', 'Varies / In-between']), display_order: 90 },
    { key: 'screen_time', label: 'Roughly how many hours of recreational screen time do you get per day?', kind: 'single', helper: 'Phones, social, streaming — outside work.', choices_json: JSON.stringify(['Under 1 hour', '1–3 hours', '3–5 hours', '5+ hours']), display_order: 100 },
    { key: 'caffeine', label: 'How many caffeinated drinks do you consume per day?', kind: 'single', helper: 'Coffee, tea, energy drinks — total.', choices_json: JSON.stringify(['None', '1 drink', '2 drinks', '3 drinks', '4+ drinks']), display_order: 110 },
    { key: 'exercise', label: 'How often do you engage in physical exercise?', kind: 'single', helper: 'Walking counts. Regularity is what matters.', choices_json: JSON.stringify(['Rarely / Never', '1–2 times a week', '3–4 times a week', '5+ times a week']), display_order: 120 }
  ];

  for (const q of seeds) {
    try {
      await dbConnection.run(
        'INSERT INTO profile_questions (key, label, kind, helper, choices_json, display_order) VALUES (?, ?, ?, ?, ?, ?)',
        [q.key, q.label, q.kind, q.helper, q.choices_json, q.display_order]
      );
    } catch {
      await dbConnection.run(
        'UPDATE profile_questions SET label = ?, kind = ?, helper = ?, choices_json = ?, display_order = ? WHERE key = ?',
        [q.label, q.kind, q.helper, q.choices_json, q.display_order, q.key]
      );
    }
  }

  // Performance indexes on user_id for frequently queried tables
  await dbConnection.exec(`
    CREATE INDEX IF NOT EXISTS idx_goals_user ON goals(user_id);
    CREATE INDEX IF NOT EXISTS idx_journals_user ON journals(user_id);
    CREATE INDEX IF NOT EXISTS idx_gratitude_user ON gratitude(user_id);
    CREATE INDEX IF NOT EXISTS idx_journal_entries_user ON journal_entries(user_id);
    CREATE INDEX IF NOT EXISTS idx_assessments_user ON assessments(user_id);
    CREATE INDEX IF NOT EXISTS idx_daily_checkins_user ON daily_checkins(user_id);
    CREATE INDEX IF NOT EXISTS idx_events_user_type ON events(user_id, event_type);
    CREATE INDEX IF NOT EXISTS idx_events_user_ts ON events(user_id, server_ts);
    CREATE INDEX IF NOT EXISTS idx_breathing_sessions_user ON breathing_sessions(user_id);
  `);
}

module.exports = {
  getDatabaseConnection
};

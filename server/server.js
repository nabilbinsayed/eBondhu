require('dotenv').config();
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { getDatabaseConnection, closeDatabase } = require('./db');
const dailyRollup = require('./jobs/dailyRollup');
const { scheduleNightly } = dailyRollup;

const app = express();
const PORT = process.env.PORT || 5000;

// CORS configuration
const allowedOrigins = ['http://localhost:5173', process.env.FRONTEND_URL].filter(Boolean);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, true);
    }
  }
}));

app.use(express.json());

// Rate Limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', apiLimiter);

// Root + health check
app.get('/', (_req, res) => {
  res.json({
    name: 'eBondhu API',
    status: 'ok',
    docs: 'All endpoints are under /api — see README.md',
    example: '/api/auth/me'
  });
});

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// Mount Routes
app.use(require('./routes/auth'));
app.use(require('./routes/user'));
app.use(require('./routes/assessments'));
app.use(require('./routes/goals'));
app.use(require('./routes/journals'));
app.use(require('./routes/gratitude'));
app.use(require('./routes/profile'));
app.use(require('./routes/checkins'));
app.use(require('./routes/insights'));
app.use(require('./routes/telemetry'));
app.use(require('./routes/profiling'));
app.use(require('./routes/ema'));
app.use(require('./routes/scales'));
app.use(require('./routes/wellness'));
app.use(require('./routes/admin'));

// Graceful shutdown
async function gracefulShutdown(signal) {
  console.log(`[eBondhu Server] Received ${signal}. Closing database connection...`);
  await closeDatabase();
  process.exit(0);
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// Database connection & startup
async function startServer() {
  try {
    const db = await getDatabaseConnection();
    if (process.env.NODE_ENV !== 'test') {
      scheduleNightly(db);
    }
    if (require.main === module) {
      app.listen(PORT, () => {
        console.log(`[eBondhu Server] Running on http://localhost:${PORT}`);
      });
    }
  } catch (err) {
    console.error('Database connection failed on server start:', err);
    process.exit(1);
  }
}

startServer();

module.exports = app;

// Middleware
app.use(cors());
app.use(express.json());

// Root + health check (so hitting the server URL doesn't 404)
app.get('/', (_req, res) => {
  res.json({
    name: 'eBondhu API',
    status: 'ok',
    docs: 'All endpoints are under /api — see README.md',
    example: '/api/auth/me'
  });
});

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

<<<<<<< HEAD
// Auth Middleware


const requireAdmin = async (req, res, next) => {
  try {
    const db = await getDatabaseConnection();
    const user = await db.get('SELECT is_admin FROM users WHERE id = ?', [req.user.id]);
    if (!user || !user.is_admin) {
      return res.status(403).json({ error: 'Admin privileges required' });
    }
    next();
  } catch (_err) {
    res.status(500).json({ error: 'Failed to authorize admin' });
  }
};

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

// ==========================================
// AUTHENTICATION ENDPOINTS
// ==========================================

// Google Login Endpoint
app.post('/api/auth/google', async (req, res) => {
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
    const db = await getDatabaseConnection();

    let user = await db.get('SELECT * FROM users WHERE id = ?', [googleId]);
    if (!user) {
      await db.run(
        'INSERT INTO users (id, email, name, picture, theme, onboarding_complete) VALUES (?, ?, ?, ?, ?, ?)',
        [googleId, email, name, picture, 'light', 0] // light mode as default
      );
      user = { id: googleId, email, name, picture, theme: 'light', onboarding_complete: 0 };
    }

    const jwtToken = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token: jwtToken, user });
  } catch (error) {
    console.error('Google Auth Error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
});

// Developer/Guest Login Endpoint
app.post('/api/auth/developer', async (req, res) => {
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
app.get('/api/auth/me', authenticateToken, async (req, res) => {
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

// ==========================================
// USER SETTINGS ENDPOINTS
// ==========================================

// Update User Profile
app.put('/api/user/profile', authenticateToken, async (req, res) => {
  const { name, theme, onboarding_complete } = req.body;
  try {
    const db = await getDatabaseConnection();
    const user = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const newName = name !== undefined ? name : user.name;
    const newTheme = theme !== undefined ? theme : user.theme;
    const newOnboarding = onboarding_complete !== undefined ? onboarding_complete : user.onboarding_complete;

    await db.run(
      'UPDATE users SET name = ?, theme = ?, onboarding_complete = ? WHERE id = ?',
      [newName, newTheme, newOnboarding, req.user.id]
    );

    res.json({ message: 'Profile updated successfully', user: { ...user, name: newName, theme: newTheme, onboarding_complete: newOnboarding } });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// ASSESSMENT ENDPOINTS
// ==========================================

// Fetch User Assessment History
app.get('/api/assessments', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const assessments = await db.all(
      'SELECT * FROM assessments WHERE user_id = ? ORDER BY date DESC',
      [req.user.id]
    );
    res.json(assessments);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Post New Assessment
app.post('/api/assessments', authenticateToken, async (req, res) => {
  const { score, category, answers } = req.body;
  if (score === undefined || !category) {
    return res.status(400).json({ error: 'Score and category are required' });
  }

  try {
    const db = await getDatabaseConnection();
    const dateStr = new Date().toISOString();
    const answersStr = JSON.stringify(answers || []);

    const result = await db.run(
      'INSERT INTO assessments (user_id, date, score, category, answers) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, dateStr, score, category, answersStr]
    );

    res.status(201).json({
      id: result.lastID,
      user_id: req.user.id,
      date: dateStr,
      score,
      category,
      answers: answersStr
    });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// GOALS & TASKS ENDPOINTS
// ==========================================

// Get All Goals for User
app.get('/api/goals', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const goals = await db.all(
      'SELECT * FROM goals WHERE user_id = ? ORDER BY created_at ASC',
      [req.user.id]
    );
    res.json(goals);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create A Goal/Task
app.post('/api/goals', authenticateToken, async (req, res) => {
  const { id, title, type, parent_id, due_date, remind_at } = req.body;
  if (!id || !title || !type) {
    return res.status(400).json({ error: 'Goal id, title and type are required' });
  }

  try {
    const db = await getDatabaseConnection();
    await db.run(
      'INSERT INTO goals (id, user_id, title, type, parent_id, completed, due_date, remind_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
      [id, req.user.id, title, type, parent_id || null, due_date || null, remind_at || null]
    );

    res.status(201).json({ id, user_id: req.user.id, title, type, parent_id, completed: 0, due_date, remind_at: remind_at || null });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update Goal Status / Title
app.put('/api/goals/:id', authenticateToken, async (req, res) => {
  const { completed, title, due_date, remind_at } = req.body;
  const { id } = req.params;

  try {
    const db = await getDatabaseConnection();
    const goal = await db.get('SELECT * FROM goals WHERE id = ? AND user_id = ?', [id, req.user.id]);
    if (!goal) return res.status(404).json({ error: 'Goal not found' });

    const newCompleted = completed !== undefined ? completed : goal.completed;
    const newTitle = title !== undefined ? title : goal.title;
    const newDueDate = due_date !== undefined ? due_date : goal.due_date;
    const newRemindAt = remind_at !== undefined ? remind_at : goal.remind_at;

    await db.run(
      'UPDATE goals SET completed = ?, title = ?, due_date = ?, remind_at = ? WHERE id = ?',
      [newCompleted, newTitle, newDueDate, newRemindAt, id]
    );

    res.json({ message: 'Goal updated successfully', goal: { ...goal, completed: newCompleted, title: newTitle, due_date: newDueDate, remind_at: newRemindAt } });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete A Goal (Cascade deletes child goals automatically due to schema setup)
app.delete('/api/goals/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const db = await getDatabaseConnection();
    const result = await db.run('DELETE FROM goals WHERE id = ? AND user_id = ?', [id, req.user.id]);
    if (result.changes === 0) return res.status(404).json({ error: 'Goal not found' });
    res.json({ message: 'Goal deleted successfully' });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// JOURNAL ENDPOINTS
// ==========================================

// Get All Journals for User
app.get('/api/journals', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const journals = await db.all(
      'SELECT * FROM journals WHERE user_id = ? ORDER BY date DESC',
      [req.user.id]
    );
    res.json(journals);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create/Update Journal Entry
app.post('/api/journals', authenticateToken, async (req, res) => {
  const { id, date, content, mood } = req.body;
  if (!id || !date || content === undefined || !mood) {
    return res.status(400).json({ error: 'Journal id, date, content, and mood are required' });
  }

  try {
    const db = await getDatabaseConnection();
    const existing = await db.get('SELECT id FROM journals WHERE id = ? AND user_id = ?', [id, req.user.id]);

    if (existing) {
      // Update
      await db.run(
        'UPDATE journals SET content = ?, mood = ? WHERE id = ? AND user_id = ?',
        [content, mood, id, req.user.id]
      );
      res.json({ message: 'Journal updated', journal: { id, user_id: req.user.id, date, content, mood } });
    } else {
      // Insert
      await db.run(
        'INSERT INTO journals (id, user_id, date, content, mood) VALUES (?, ?, ?, ?, ?)',
        [id, req.user.id, date, content, mood]
      );
      res.status(201).json({ id, user_id: req.user.id, date, content, mood });
    }
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete Journal Entry
app.delete('/api/journals/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const db = await getDatabaseConnection();
    const result = await db.run('DELETE FROM journals WHERE id = ? AND user_id = ?', [id, req.user.id]);
    if (result.changes === 0) return res.status(404).json({ error: 'Journal entry not found' });
    res.json({ message: 'Journal deleted successfully' });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// GRATITUDE BOARD ENDPOINTS
// ==========================================

// Get All Gratitude logs
app.get('/api/gratitude', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const entries = await db.all(
      'SELECT * FROM gratitude WHERE user_id = ? ORDER BY date DESC',
      [req.user.id]
    );
    res.json(entries);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create/Update Gratitude Entry
app.post('/api/gratitude', authenticateToken, async (req, res) => {
  const { id, date, item1, item2, item3 } = req.body;
  if (!id || !date || !item1) {
    return res.status(400).json({ error: 'Gratitude id, date, and at least item1 are required' });
  }

  try {
    const db = await getDatabaseConnection();
    const existing = await db.get('SELECT id FROM gratitude WHERE id = ? AND user_id = ?', [id, req.user.id]);

    if (existing) {
      await db.run(
        'UPDATE gratitude SET item1 = ?, item2 = ?, item3 = ? WHERE id = ? AND user_id = ?',
        [item1, item2 || '', item3 || '', id, req.user.id]
      );
      res.json({ message: 'Gratitude entry updated', gratitude: { id, user_id: req.user.id, date, item1, item2, item3 } });
    } else {
      await db.run(
        'INSERT INTO gratitude (id, user_id, date, item1, item2, item3) VALUES (?, ?, ?, ?, ?, ?)',
        [id, req.user.id, date, item1, item2 || '', item3 || '']
      );
      res.status(201).json({ id, user_id: req.user.id, date, item1, item2, item3 });
    }
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// USER PROFILE + INTAKE ENDPOINTS
// ==========================================

// Fetch the broad intake profile written by the post-onboarding step.
// Returns `{}` (not 404) when the user hasn't completed the intake yet so the
// client can render a friendly "complete your profile" prompt.
app.get('/api/profile', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const row = await db.get('SELECT * FROM user_profile WHERE user_id = ?', [req.user.id]);
    res.json(row || {});
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Upsert the intake profile. Accepts any subset of the 8 domain fields;
// unknown keys are ignored so the client can send a partial draft.
app.put('/api/profile', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const allowed = [
      'sleep_quality', 'motivation', 'stress_baseline', 'social_connection',
      'focus', 'energy', 'habits', 'support_system'
    ];
    const incoming = req.body || {};
    const fields = allowed.filter(k => Number.isFinite(incoming[k]));
    if (fields.length === 0) {
      return res.status(400).json({ error: 'No valid profile fields supplied' });
    }
    const placeholders = fields.map(() => '?').join(', ');
    const values = fields.map(k => incoming[k]);
    const updateClause = fields.map(k => `${k} = ?`).join(', ');

    const existing = await db.get('SELECT user_id FROM user_profile WHERE user_id = ?', [req.user.id]);
    if (existing) {
      await db.run(
        `UPDATE user_profile SET ${updateClause}, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`,
        [...values, req.user.id]
      );
    } else {
      await db.run(
        `INSERT INTO user_profile (user_id, ${fields.join(', ')}) VALUES (?, ${placeholders})`,
        [req.user.id, ...values]
      );
    }

    const row = await db.get('SELECT * FROM user_profile WHERE user_id = ?', [req.user.id]);
    res.json({ message: 'Profile updated', profile: row });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// DAILY CHECK-IN (ADAPTIVE) ENDPOINTS
// ==========================================

// Helper: list today's check-in rows for a user in the order they answered.
async function loadTodayCheckins(db, userId) {
  const rows = await db.all(
    'SELECT * FROM daily_checkins WHERE user_id = ? ORDER BY created_at ASC, id ASC',
    [userId]
  );
  const todayPrefix = new Date().toISOString().slice(0, 10);
  return rows.filter(r => (r.date || '').slice(0, 10) === todayPrefix);
}

// Get the next question to ask. Returns either `{ question, asked, remaining }`
// or `{ done: true, recommendation }` once the daily cap is reached.
app.get('/api/checkins/next', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const [profile, recent, today] = await Promise.all([
      db.get('SELECT * FROM user_profile WHERE user_id = ?', [req.user.id]),
      db.all('SELECT * FROM assessments WHERE user_id = ? ORDER BY date DESC LIMIT 7', [req.user.id]),
      loadTodayCheckins(db, req.user.id)
    ]);
    const next = questionEngine.pickNextQuestion({
      profile: profile || {},
      recentAssessments: recent || [],
      todayCheckins: today || []
    });
    res.json(next);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Record an answer. Body: { questionId, domain, value, clientDate? }.
// Returns either another follow-up question or the day's recommendation.
app.post('/api/checkins', authenticateToken, async (req, res) => {
  const { questionId, domain, value, clientDate } = req.body || {};
  if (!questionId || !domain || !Number.isFinite(value)) {
    return res.status(400).json({ error: 'questionId, domain, and numeric value are required' });
  }
  try {
    const db = await getDatabaseConnection();
    const dateStr = clientDate || new Date().toISOString();
    await db.run(
      'INSERT INTO daily_checkins (user_id, date, question_id, domain, value) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, dateStr, String(questionId).slice(0, 64), String(domain).slice(0, 32), Math.max(0, Math.min(4, Math.round(value)))]
    );

    const [profile, recent, today] = await Promise.all([
      db.get('SELECT * FROM user_profile WHERE user_id = ?', [req.user.id]),
      db.all('SELECT * FROM assessments WHERE user_id = ? ORDER BY date DESC LIMIT 7', [req.user.id]),
      loadTodayCheckins(db, req.user.id)
    ]);
    const next = questionEngine.pickNextQuestion({
      profile: profile || {},
      recentAssessments: recent || [],
      todayCheckins: today || []
    });
    res.status(201).json({ recorded: true, next });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// History of today's check-ins — powers the small "today" strip on Insights.
app.get('/api/checkins/today', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const rows = await loadTodayCheckins(db, req.user.id);
    res.json(rows);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// INSIGHTS / TRENDS SUMMARY
// ==========================================

// Build the analytics bundle the Insights page consumes. One round-trip so
// the client can render every section from a single response.
app.get('/api/insights/summary', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const [assessments, goals, journals, gratitude, profile, checkins30, todayCheckins] = await Promise.all([
      db.all('SELECT * FROM assessments WHERE user_id = ? ORDER BY date ASC', [req.user.id]),
      db.all('SELECT * FROM goals WHERE user_id = ?', [req.user.id]),
      db.all('SELECT * FROM journals WHERE user_id = ?', [req.user.id]),
      db.all('SELECT * FROM gratitude WHERE user_id = ?', [req.user.id]),
      db.get('SELECT * FROM user_profile WHERE user_id = ?', [req.user.id]),
      db.all(
        'SELECT * FROM daily_checkins WHERE user_id = ? AND date >= ? ORDER BY date ASC',
        [req.user.id, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()]
      ),
      loadTodayCheckins(db, req.user.id)
    ]);

    // Mood timeline: bucket raw scores by day for the line chart.
    const moodByDay = {};
    assessments.forEach(a => {
      const day = (a.date || '').slice(0, 10);
      if (!day) return;
      if (!moodByDay[day]) moodByDay[day] = { sum: 0, count: 0 };
      moodByDay[day].sum += a.score;
      moodByDay[day].count += 1;
    });
    const moodTimeline = Object.entries(moodByDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, { sum, count }]) => ({ date, score: Math.round(sum / count), count }));

    // Category distribution: counts of each band.
    const categoryDist = ['Thriving', 'Doing Well', 'Managing', 'Needs Attention', 'Critical']
      .reduce((acc, c) => ({ ...acc, [c]: 0 }), {});
    assessments.forEach(a => { if (a.category in categoryDist) categoryDist[a.category] += 1; });

    // Goals: completion + longest current streak of consecutive completions.
    const completedGoals = goals.filter(g => g.completed);
    const activeGoals   = goals.filter(g => !g.completed);
    const completionRate = goals.length ? completedGoals.length / goals.length : 0;
    const streakDays = computeGoalStreak(goals);

    // Journals + gratitude consistency.
    const journalDates = new Set(journals.map(j => (j.date || '').slice(0, 10)));
    const gratitudeDates = new Set(gratitude.map(g => (g.date || '').slice(0, 10)));
    const journalConsistency7 = lastNDaysConsistency(journalDates, 7);
    const journalConsistency30 = lastNDaysConsistency(journalDates, 30);
    const gratitudeConsistency7 = lastNDaysConsistency(gratitudeDates, 7);
    const gratitudeConsistency30 = lastNDaysConsistency(gratitudeDates, 30);

    // Check-in heatmap: worst-domain score per day (lower = warmer color).
    const checkinHeatmap = {};
    checkins30.forEach(c => {
      const day = (c.date || '').slice(0, 10);
      if (!day) return;
      if (!checkinHeatmap[day] || c.value < checkinHeatmap[day]) checkinHeatmap[day] = c.value;
    });

    // Top-line stats.
    const latest = assessments[assessments.length - 1] || null;
    const weekCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recentWeek = assessments.filter(a => new Date(a.date).getTime() >= weekCutoff);
    const weeklyAvg = recentWeek.length
      ? Math.round(recentWeek.reduce((s, a) => s + a.score, 0) / recentWeek.length)
      : null;

    const moodByCategory = journals.reduce((acc, j) => {
      const m = j.mood || 'unspecified';
      acc[m] = (acc[m] || 0) + 1;
      return acc;
    }, {});

    const summary = {
      generatedAt: new Date().toISOString(),
      totals: {
        assessmentDays: Object.keys(moodByDay).length,
        journalEntries: journals.length,
        gratitudeEntries: gratitude.length,
        checkins30d: checkins30.length,
        goalsAll: goals.length
      },
      current: {
        score: latest ? latest.score : null,
        category: latest ? latest.category : null,
        date: latest ? latest.date : null,
        weeklyAvg
      },
      moodTimeline,
      categoryDist,
      goals: {
        total: goals.length,
        completed: completedGoals.length,
        active: activeGoals.length,
        completionRate,
        streakDays
      },
      journal: {
        total: journals.length,
        consistency7: journalConsistency7,
        consistency30: journalConsistency30,
        moodBreakdown: moodByCategory
      },
      gratitude: {
        total: gratitude.length,
        consistency7: gratitudeConsistency7,
        consistency30: gratitudeConsistency30,
        streakDays: computeStreak(gratitudeDates)
      },
      checkins: {
        today: todayCheckins,
        heatmap: checkinHeatmap
      },
      profile: profile || null,
      insightCards: computeInsightCards(
        { goals: { completionRate, completed: completedGoals.length, active: activeGoals.length },
          journal: { total: journals.length },
          gratitude: { streakDays: computeStreak(gratitudeDates) } },
        profile || null,
        assessments
      )
    };

    res.json(summary);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

function lastNDaysConsistency(dateSet, n) {
  let hits = 0;
  for (let i = 0; i < n; i++) {
    const day = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (dateSet.has(day)) hits += 1;
  }
  return n ? hits / n : 0;
}

function computeStreak(dateSet) {
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const day = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (dateSet.has(day)) streak += 1;
    else if (i > 0) break;
  }
  return streak;
}

function computeGoalStreak(goals) {
  // "Streak" here = number of consecutive days (most recent) on which the
  // user completed at least one goal. Simple and motivating.
  const completedDates = new Set(
    goals.filter(g => g.completed).map(g => (g.due_date || g.created_at || '').slice(0, 10))
  );
  return computeStreak(completedDates);
}



// Log a crisis-modal open. Always succeeds (200) so the modal does not block on
// network errors. We only enforce auth so anonymous traffic can't pollute logs.
app.post('/api/crisis', authenticateToken, async (req, res) => {
  const { source, context } = req.body || {};
  try {
    const db = await getDatabaseConnection();
    const result = await db.run(
      'INSERT INTO crisis_events (user_id, source, context) VALUES (?, ?, ?)',
      [req.user.id, (source || 'unknown').toString().slice(0, 40), (context || '').toString().slice(0, 500)]
    );
    res.status(201).json({ id: result.lastID, message: 'Crisis event logged' });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Demo-only admin view: returns the 50 most recent crisis events across all users.
app.get('/api/admin/crises', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const rows = await db.all(
      `SELECT c.id, c.user_id, u.name AS user_name, c.source, c.context, c.created_at
       FROM crisis_events c
       LEFT JOIN users u ON u.id = c.user_id
       ORDER BY c.created_at DESC
       LIMIT 50`
    );
    res.json(rows);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// TELEMETRY / EVENTS
// ==========================================

// Append a client event. Never blocks the user (fire-and-forget) — telemetry
// is a best-effort companion write. Always returns 201 if the payload is
// well-formed so the client doesn't retry on slow networks.
app.post('/api/events', authenticateToken, async (req, res) => {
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
app.get('/api/events/stats', authenticateToken, async (req, res) => {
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

// ==========================================
// PROGRESSIVE PROFILING QUEUE
// ==========================================

// Surface the next question to ask. Called by the client after a core loop
// (Pomodoro, meditation, goal complete, journal write). Returns `null` when
// the profile is already complete so the client silently skips the modal.
app.get('/api/profile/queue', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const [profile, questions, answers] = await Promise.all([
      adapter.getIntakeProfile(db, req.user.id),
      adapter.listProfileQuestions(db),
      adapter.listProfileAnswers(db, req.user.id)
    ]);
    const next = profilingQueue.pickNextMissing({
      profile: profile || {},
      existingAnswers: answers || [],
      questions: questions || []
    });
    res.json({ question: next, totalAnswered: (answers || []).length, totalAvailable: (questions || []).length });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Persist an answer to a queued question. The intake profile (user_profile)
// is also updated when the key matches an intake domain so the question
// engine sees the latest signal without needing a separate refresh.
app.post('/api/profile/queue/answer', authenticateToken, async (req, res) => {
  const { qKey, value } = req.body || {};
  if (!qKey || value == null) {
    return res.status(400).json({ error: 'qKey and value are required' });
  }
  try {
    const db = await getDatabaseConnection();
    await adapter.recordProfileAnswer(db, { userId: req.user.id, qKey, value });
    // Mirror into user_profile for intake domains.
    const INTAKE_KEYS = ['sleep_quality', 'motivation', 'stress_baseline', 'social_connection', 'focus', 'energy', 'habits', 'support_system'];
    if (INTAKE_KEYS.includes(qKey) && Number.isFinite(Number(value))) {
      const numeric = Math.max(0, Math.min(4, Math.round(Number(value))));
      const existing = await db.get('SELECT user_id FROM user_profile WHERE user_id = ?', [req.user.id]);
      if (existing) {
        await db.run(`UPDATE user_profile SET ${qKey} = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`, [numeric, req.user.id]);
      } else {
        await db.run(`INSERT INTO user_profile (user_id, ${qKey}, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)`, [req.user.id, numeric]);
      }
    }
    // Telemetry: log the answer too so the state engine can correlate.
    await recordEvent(db, req.user.id, 'profile_queue_answer', { qKey, value: String(value).slice(0, 32) });
    res.status(201).json({ recorded: true });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// EMA (EVENT-CONTINGENT MICRO-PROMPTS)
// ==========================================

// Record an EMA response. The client posts the prompt + value (0–4) after
// the modal collects an answer (or a skip). Returns the EMA id.
app.post('/api/ema', authenticateToken, async (req, res) => {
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
app.post('/api/ema/should-fire', authenticateToken, async (req, res) => {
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

// ==========================================
// WEEKLY CLINICAL SCALES (PHQ-9 / GAD-7 / PSS)
// ==========================================

// Which scale is up for *this* week, and whether the user has already
// submitted it. The client renders the "Weekly Wind-down" ritual off this.
app.get('/api/scales/this-week', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const weekStart = profilingQueue.isoWeekStart(new Date());
    const scaleKey = profilingQueue.pickScaleForWeek({ now: new Date() });
    const def = scales.getScale(scaleKey);
    const existing = await adapter.getScaleForWeek(db, req.user.id, weekStart, scaleKey);
    res.json({
      weekStart,
      scaleKey,
      questions: def ? def.QUESTIONS : [],
      answered: existing ? { total: existing.total, severity: existing.severity, answers: JSON.parse(existing.answers_json || '[]') } : null
    });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Submit answers for the weekly scale.
app.post('/api/scales/answer', authenticateToken, async (req, res) => {
  const { scaleKey, answers, weekStart } = req.body || {};
  if (!scaleKey || !Array.isArray(answers)) {
    return res.status(400).json({ error: 'scaleKey and answers[] are required' });
  }
  const def = scales.getScale(scaleKey);
  if (!def) return res.status(400).json({ error: 'Unknown scale: ' + scaleKey });
  const result = def.score(answers);
  const week = weekStart || profilingQueue.isoWeekStart(new Date());
  try {
    const db = await getDatabaseConnection();
    const id = await adapter.recordScale(db, {
      userId: req.user.id,
      weekStart: week,
      scaleKey,
      answers,
      total: result.total,
      severity: result.severity
    });
    await recordEvent(db, req.user.id, 'weekly_scale_submit', { scaleKey, total: result.total, severity: result.severity });
    res.status(201).json({ id, ...result });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// List of supported scales (for onboarding copy / about screens).
app.get('/api/scales', authenticateToken, (_req, res) => {
  res.json(scales.listScales());
});

// ==========================================
// WELLNESS STATE ENGINE
// ==========================================

// Compute (and log) the user's current wellness state. The Dashboard
// calls this on mount; MentalStateContext keeps a cached copy.
app.get('/api/state', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const [profile, daily, recentEma, scalesList] = await Promise.all([
      adapter.getIntakeProfile(db, req.user.id),
      adapter.getDailyRecords(db, req.user.id, { from: null, to: null }),
      db.all('SELECT value FROM ema_responses WHERE user_id = ? AND skipped = 0 ORDER BY created_at DESC LIMIT 50', [req.user.id]),
      adapter.listScales(db, req.user.id, { limit: 6 })
    ]);
    const latestByKey = {};
    scalesList.forEach(s => {
      // Newest row per scale key.
      if (!latestByKey[s.scale_key]) latestByKey[s.scale_key] = { total: s.total, severity: s.severity };
    });
    const bundle = stateEngine.buildBundle({
      profile: profile || {},
      recentEma: recentEma || [],
      latestScales: latestByKey,
      dailyRecords: daily || []
    });
    const inferred = stateEngine.inferState(bundle);
    const today = new Date().toISOString().slice(0, 10);
    await adapter.logState(db, {
      userId: req.user.id,
      date: today,
      score: inferred.score,
      state: inferred.state,
      drivers: inferred.drivers
    });
    // Persist a short summary back to today's daily_unified_record.
    await db.run(
      `UPDATE daily_unified_record
       SET state_label = ?, profile_score = ?
       WHERE user_id = ? AND date = ?`,
      [inferred.state, inferred.score, req.user.id, today]
    );
    res.json({ ...inferred, date: today });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// INSIGHTS — DAILY + EXPORT
// ==========================================

// Per-day rollup for a date range. Backfills from raw events on demand so
// the UI never has to wait for the nightly cron.
app.get('/api/insights/daily', authenticateToken, async (req, res) => {
  const from = (req.query.from || '').toString().slice(0, 10);
  const to   = (req.query.to   || '').toString().slice(0, 10);
  try {
    const db = await getDatabaseConnection();
    const fromKey = from || new Date(Date.now() - 13 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const toKey   = to   || new Date().toISOString().slice(0, 10);
    const stored = await db.all(
      'SELECT * FROM daily_unified_record WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date ASC',
      [req.user.id, fromKey, toKey]
    );
    // Backfill gaps with on-demand computation so the chart never shows a
    // hole just because the nightly job hasn't run yet.
    const storedByDate = new Map(stored.map(r => [r.date, r]));
    const out = [];
    const cursor = new Date(fromKey);
    const end = new Date(toKey);
    while (cursor <= end) {
      const key = cursor.toISOString().slice(0, 10);
      if (storedByDate.has(key)) {
        out.push(storedByDate.get(key));
      } else {
        const computed = await computeDailyRecord(db, req.user.id, key);
        out.push({ user_id: req.user.id, date: key, state_label: null, profile_score: null, ...computed });
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    res.json({ from: fromKey, to: toKey, records: out });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Export the user's history as CSV (today's build) — therapist-friendly.
app.get('/api/insights/export', authenticateToken, async (req, res) => {
  const format = (req.query.format || 'csv').toString().toLowerCase();
  try {
    const db = await getDatabaseConnection();
    const [assessments, daily, ema, scalesList, journals] = await Promise.all([
      db.all('SELECT date, score, category FROM assessments WHERE user_id = ? ORDER BY date ASC', [req.user.id]),
      db.all('SELECT * FROM daily_unified_record WHERE user_id = ? ORDER BY date ASC', [req.user.id]),
      db.all('SELECT * FROM ema_responses WHERE user_id = ? ORDER BY created_at ASC', [req.user.id]),
      adapter.listScales(db, req.user.id, { limit: 26 }),
      db.all('SELECT date FROM journals WHERE user_id = ? ORDER BY date ASC', [req.user.id])
    ]);
    const rows = buildExportRows({ assessments, daily, ema, scales: scalesList, journals });
    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="ebondhu-export.json"');
      return res.send(JSON.stringify(rows, null, 2));
    }
    const csv = renderCsvExport(rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="ebondhu-export.csv"');
    res.send(csv);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Admin: most recent wellness states across all users.
app.get('/api/admin/wellness-states', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    const db = await getDatabaseConnection();
    const rows = await db.all(
      `SELECT w.user_id, u.name AS user_name, w.date, w.score, w.state, w.drivers_json, w.created_at
       FROM wellness_state_log w
       LEFT JOIN users u ON u.id = w.user_id
       WHERE w.id IN (SELECT MAX(id) FROM wellness_state_log GROUP BY user_id)
       ORDER BY w.created_at DESC
       LIMIT 50`
    );
    res.json(rows);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// MAINTENANCE
// ==========================================

// One-shot roll-up trigger (manual). Useful for the demo admin and for
// backfilling a few days of missed runs.
app.post('/api/admin/rollup', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const forDate = req.body && req.body.forDate ? new Date(req.body.forDate) : new Date(Date.now() - 24 * 60 * 60 * 1000);
    const summary = await rollupAllUsers(db, { forDate });
    res.json(summary);
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
=======
// Mount Routes
app.use(require('./routes/auth'));
app.use(require('./routes/user'));
app.use(require('./routes/assessments'));
app.use(require('./routes/goals'));
app.use(require('./routes/journals'));
app.use(require('./routes/gratitude'));
app.use(require('./routes/profile'));
app.use(require('./routes/checkins'));
app.use(require('./routes/insights'));
app.use(require('./routes/telemetry'));
app.use(require('./routes/profiling'));
app.use(require('./routes/ema'));
app.use(require('./routes/scales'));
app.use(require('./routes/wellness'));
app.use(require('./routes/admin'));
>>>>>>> advisor/005-split-server-monolith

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

startServer();

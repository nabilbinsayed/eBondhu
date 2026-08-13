const crypto = require('crypto');
const path = require('path');
const { getDatabaseConnection } = require('../server/db');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

async function seedDemoUser() {
  console.log('[Seed] Connecting to database...');
  const db = await getDatabaseConnection();

  const demoId = 'demo-user-presentation';
  const email = 'demo@ebondhu.com';
  const name = 'Arafat Rahman';
  const password = 'demo1234password';
  const passwordHash = hashPassword(password);

  await db.exec('BEGIN TRANSACTION');

  try {
    // 1. Upsert User
    await db.run(
      `INSERT INTO users (id, email, name, password_hash, picture, theme, onboarding_complete, is_admin, mascot_name, dob, gender)
       VALUES (?, ?, ?, ?, ?, ?, 1, 1, 'Bondhu', '1999-04-12', 'Male')
       ON CONFLICT(id) DO UPDATE SET
         email = excluded.email,
         name = excluded.name,
         password_hash = excluded.password_hash,
         onboarding_complete = 1,
         mascot_name = 'Bondhu'`,
      [demoId, email, name, passwordHash, '']
    );

    // 2. User Profile (intake scores out of 4)
    await db.run(
      `INSERT INTO user_profile (user_id, sleep_quality, motivation, stress_baseline, social_connection, focus, energy, habits, support_system, updated_at)
       VALUES (?, 4, 4, 1, 4, 4, 4, 4, 4, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id) DO UPDATE SET
         sleep_quality = 4, motivation = 4, stress_baseline = 1, social_connection = 4,
         focus = 4, energy = 4, habits = 4, support_system = 4`,
      [demoId]
    );

    // 2b. Profile Answers (Progressive Profiling Queue)
    await db.run('DELETE FROM profile_answers WHERE user_id = ?', [demoId]);
    const profileAns = [
      { key: 'chronotype', value: 'Morning (Early bird)' },
      { key: 'screen_time', value: '1–3 hours' },
      { key: 'caffeine', value: '1 drink' },
      { key: 'exercise', value: '3–4 times a week' }
    ];
    for (const pa of profileAns) {
      await db.run(
        `INSERT INTO profile_answers (user_id, q_key, value) VALUES (?, ?, ?)`,
        [demoId, pa.key, pa.value]
      );
    }

    // 3. Clear & re-seed Goal Hierarchy (Long Term Goals -> Weekly Targets -> Daily Focus Tasks)
    await db.run('DELETE FROM goals WHERE user_id = ?', [demoId]);

    // Long Term Goals
    const longTermGoals = [
      { id: 'lg-1', title: 'Master Full-Stack Engineering & AI Architecture', type: 'life', completed: 0 },
      { id: 'lg-2', title: 'Optimize Mental & Physical Wellness Routine', type: 'life', completed: 0 },
      { id: 'lg-3', title: 'Publish University Research Paper on Cognitive AI', type: 'life', completed: 0 },
      { id: 'lg-4', title: 'Achieve Financial Independence & Investment Discipline', type: 'life', completed: 0 }
    ];

    for (const lg of longTermGoals) {
      await db.run(
        `INSERT INTO goals (id, user_id, title, type, completed, created_at) VALUES (?, ?, ?, 'life', ?, CURRENT_TIMESTAMP)`,
        [lg.id, demoId, lg.title, lg.completed]
      );
    }

    // Weekly Targets
    const weeklyTargets = [
      { id: 'wt-1', parent_id: 'lg-1', title: 'Build & Optimize React 19 Frontend Components', type: 'weekly', completed: 1 },
      { id: 'wt-2', parent_id: 'lg-1', title: 'Implement Node.js Backend API & SQLite Database Indexing', type: 'weekly', completed: 1 },
      { id: 'wt-3', parent_id: 'lg-2', title: 'Maintain 8 Hours Sleep & Daily 30 Min Exercise', type: 'weekly', completed: 1 },
      { id: 'wt-4', parent_id: 'lg-2', title: 'Practice Mindfulness & Box Breathing Daily', type: 'weekly', completed: 1 },
      { id: 'wt-5', parent_id: 'lg-3', title: 'Complete Literature Review & Methodology Section', type: 'weekly', completed: 1 },
      { id: 'wt-6', parent_id: 'lg-3', title: 'Conduct Experimental Benchmark Trials & Analysis', type: 'weekly', completed: 0 },
      { id: 'wt-7', parent_id: 'lg-4', title: 'Track Monthly Budget & 25% Savings Allocation', type: 'weekly', completed: 1 },
      { id: 'wt-8', parent_id: 'lg-4', title: 'Read 2 Chapters of Financial Literature Weekly', type: 'weekly', completed: 0 }
    ];

    for (const wt of weeklyTargets) {
      await db.run(
        `INSERT INTO goals (id, user_id, parent_id, title, type, completed, created_at) VALUES (?, ?, ?, ?, 'weekly', ?, CURRENT_TIMESTAMP)`,
        [wt.id, demoId, wt.parent_id, wt.title, wt.completed]
      );
    }

    // Daily Tasks
    const dailyTasks = [
      { id: 'dt-1', parent_id: 'wt-1', title: 'Refactor Auth Context and State Management', completed: 1, pomodoro_sessions_target: 50, pomodoro_sessions_done: 50, remind_at: '09:00' },
      { id: 'dt-2', parent_id: 'wt-1', title: 'Design Responsive Dashboard Analytics Cards', completed: 1, pomodoro_sessions_target: 75, pomodoro_sessions_done: 75, remind_at: '11:00' },
      { id: 'dt-3', parent_id: 'wt-2', title: 'Write SQLite Unit Tests for User Profile Engine', completed: 1, pomodoro_sessions_target: 50, pomodoro_sessions_done: 50, remind_at: '14:30' },
      { id: 'dt-4', parent_id: 'wt-2', title: 'Audit Express Middleware & Error Log Format', completed: 0, pomodoro_sessions_target: 25, pomodoro_sessions_done: 0, remind_at: '16:00' },

      { id: 'dt-5', parent_id: 'wt-3', title: '30-Minute Outdoor Cardio Workout & Stretch', completed: 1, pomodoro_sessions_target: 30, pomodoro_sessions_done: 30, remind_at: '07:00' },
      { id: 'dt-6', parent_id: 'wt-3', title: 'Drink 3L Hydration & Nightly Digital Detox at 9 PM', completed: 1, pomodoro_sessions_target: 0, pomodoro_sessions_done: 0, remind_at: '21:00' },
      { id: 'dt-7', parent_id: 'wt-4', title: '10-Minute Morning Box Breathing Session', completed: 1, pomodoro_sessions_target: 10, pomodoro_sessions_done: 10, remind_at: '08:00' },
      { id: 'dt-8', parent_id: 'wt-4', title: 'Evening Reflection & Gratitude Log with Bondhu', completed: 1, pomodoro_sessions_target: 15, pomodoro_sessions_done: 15, remind_at: '21:30' },

      { id: 'dt-9', parent_id: 'wt-5', title: 'Summarize 5 Peer-Reviewed Papers on EMA Systems', completed: 1, pomodoro_sessions_target: 100, pomodoro_sessions_done: 100, remind_at: '10:00' },
      { id: 'dt-10', parent_id: 'wt-5', title: 'Draft Background Section for Conference Paper', completed: 1, pomodoro_sessions_target: 75, pomodoro_sessions_done: 75, remind_at: '15:00' },
      { id: 'dt-11', parent_id: 'wt-6', title: 'Run Automated Telemetry Benchmark Suite', completed: 0, pomodoro_sessions_target: 50, pomodoro_sessions_done: 0, remind_at: '17:00' },

      { id: 'dt-12', parent_id: 'wt-7', title: 'Log Weekly Expense Items & Categorize Receipts', completed: 1, pomodoro_sessions_target: 20, pomodoro_sessions_done: 20, remind_at: '19:00' },
      { id: 'dt-13', parent_id: 'wt-8', title: 'Read 25 Pages of Investment Analysis Book', completed: 0, pomodoro_sessions_target: 30, pomodoro_sessions_done: 0, remind_at: '20:30' }
    ];

    for (const dt of dailyTasks) {
      await db.run(
        `INSERT INTO goals (id, user_id, parent_id, title, type, completed, pomodoro_sessions_target, pomodoro_sessions_done, remind_at, created_at)
         VALUES (?, ?, ?, ?, 'daily', ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [dt.id, demoId, dt.parent_id, dt.title, dt.completed, dt.pomodoro_sessions_target, dt.pomodoro_sessions_done, dt.remind_at]
      );
    }

    // 4. Clear & re-seed Journal & Gratitude Entries (Last 10 Days)
    await db.run('DELETE FROM journal_entries WHERE user_id = ?', [demoId]);
    const today = new Date();
    const getPastDateStr = (daysAgo) => {
      const d = new Date(today);
      d.setDate(d.getDate() - daysAgo);
      return d.toISOString().split('T')[0];
    };

    const journals = [
      {
        daysAgo: 0,
        mood: 'Calm & Focused',
        g1: 'Productive deep work morning session with Bondhu',
        g2: 'A refreshing evening walk in the park',
        g3: 'Great collaboration with project team members',
        content: 'Felt very clear-headed and present today. Taking short breathing breaks between study blocks really helped reduce stress levels and maintain peak focus.'
      },
      {
        daysAgo: 1,
        mood: 'Energetic & Driven',
        g1: 'Good news on academic feedback',
        g2: 'Nutritious home-cooked dinner',
        g3: 'Consistent sleep schedule',
        content: 'Woke up naturally with plenty of energy. Maintained great focus during 4 consecutive Pomodoro blocks while building the new dashboard modules.'
      },
      {
        daysAgo: 2,
        mood: 'Deep Reflection',
        g1: 'Quiet evening uninterrupted reading time',
        g2: 'Supportive friends checking in',
        g3: 'Completed all weekly wellness goals',
        content: 'Took time to reflect on my long-term goals for this year. Personal growth takes steady discipline, but I am proud of the routine established.'
      },
      {
        daysAgo: 3,
        mood: 'Grateful & Happy',
        g1: 'Shared a warm meal with family',
        g2: 'Achieved 100% daily check-in streak',
        g3: 'Warm sunny morning weather',
        content: 'Today was filled with joyful micro-moments. Appreciated how Bondhu gently reminded me to pause and take a mindful breath when my schedule got hectic.'
      },
      {
        daysAgo: 4,
        mood: 'Resilient',
        g1: 'Overcame complex coding bug',
        g2: 'Fresh morning coffee',
        g3: 'Positive team standup',
        content: 'Faced a challenging technical hurdle earlier, but staying calm and stepping away for 10 minutes allowed me to find the clean solution.'
      },
      {
        daysAgo: 5,
        mood: 'Peaceful Evening',
        g1: 'Finished reading chapter on financial independence',
        g2: 'Hydration milestone achieved',
        g3: 'Clear starry night view',
        content: 'Unwound with a 5-minute deep breathing session before bed. Sleeping early has dramatically improved my daytime clarity.'
      },
      {
        daysAgo: 6,
        mood: 'High Energy',
        g1: 'Pushed major software update to staging',
        g2: '30-minute cardio workout completed',
        g3: 'Encouraging mentor conversation',
        content: 'Strong momentum throughout the day! Balanced intensive cognitive tasks with proper physical activity.'
      }
    ];

    for (const j of journals) {
      const dateStr = getPastDateStr(j.daysAgo);
      await db.run(
        `INSERT INTO journal_entries (id, user_id, date, gratitude_1, gratitude_2, gratitude_3, content, mood)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [`je-${j.daysAgo}`, demoId, dateStr, j.g1, j.g2, j.g3, j.content, j.mood]
      );
    }

    // 5. Breathing Sessions (Past 14 Days)
    await db.run('DELETE FROM breathing_sessions WHERE user_id = ?', [demoId]);
    const breathingSessions = [
      { pattern: 'Box Breathing (4-4-4-4)', duration: 300, daysAgo: 0 },
      { pattern: '4-7-8 Relaxing Breath', duration: 240, daysAgo: 1 },
      { pattern: 'Deep Calm (5-5)', duration: 300, daysAgo: 2 },
      { pattern: 'Box Breathing (4-4-4-4)', duration: 300, daysAgo: 3 },
      { pattern: '4-7-8 Relaxing Breath', duration: 240, daysAgo: 5 },
      { pattern: 'Deep Calm (5-5)', duration: 300, daysAgo: 7 },
      { pattern: 'Box Breathing (4-4-4-4)', duration: 300, daysAgo: 9 }
    ];
    for (const b of breathingSessions) {
      const completedAt = new Date(today);
      completedAt.setDate(completedAt.getDate() - b.daysAgo);
      await db.run(
        `INSERT INTO breathing_sessions (user_id, pattern, duration_secs, completed_at) VALUES (?, ?, ?, ?)`,
        [demoId, b.pattern, b.duration, completedAt.toISOString()]
      );
    }

    // 6. Clinical Assessment Scores & Weekly Scales
    await db.run('DELETE FROM assessments WHERE user_id = ?', [demoId]);
    await db.run('DELETE FROM weekly_scales WHERE user_id = ?', [demoId]);

    const assessments = [
      { date: getPastDateStr(21), score: 2, category: 'PHQ-9 Minimal Depression', answers: JSON.stringify([0,0,1,0,0,0,0,0,1]) },
      { date: getPastDateStr(14), score: 1, category: 'GAD-7 Minimal Anxiety',    answers: JSON.stringify([0,0,0,0,0,1,0]) },
      { date: getPastDateStr(7),  score: 6, category: 'PSS Low Stress',          answers: JSON.stringify([1,0,0,1,0,1,1,0,1,1]) },
      { date: getPastDateStr(0),  score: 1, category: 'PHQ-9 Minimal Depression', answers: JSON.stringify([0,0,0,0,0,0,0,0,1]) }
    ];

    for (const a of assessments) {
      await db.run(
        `INSERT INTO assessments (user_id, date, score, category, answers) VALUES (?, ?, ?, ?, ?)`,
        [demoId, a.date, a.score, a.category, a.answers]
      );
    }

    // 7. Daily Check-ins (30 Days continuous)
    await db.run('DELETE FROM daily_checkins WHERE user_id = ?', [demoId]);
    const domains = ['sleep_quality', 'motivation', 'stress_baseline', 'social_connection', 'focus', 'energy', 'habits', 'support_system'];
    for (let i = 0; i < 30; i++) {
      const dateStr = getPastDateStr(i);
      for (const domain of domains) {
        const val = domain === 'stress_baseline' ? Math.floor(Math.random() * 2) : Math.floor(Math.random() * 2) + 3;
        await db.run(
          `INSERT INTO daily_checkins (user_id, date, question_id, domain, value) VALUES (?, ?, ?, ?, ?)`,
          [demoId, dateStr, `q-${domain}`, domain, val]
        );
      }
    }

    // 8. Daily Unified Record (30 Days continuous)
    await db.run('DELETE FROM daily_unified_record WHERE user_id = ?', [demoId]);
    for (let i = 0; i < 30; i++) {
      const dateStr = getPastDateStr(i);
      const moodAvg = Number((4.3 + (Math.sin(i) * 0.3) + (Math.random() * 0.3)).toFixed(1));
      const tasksCompleted = Math.floor(Math.random() * 4) + 4;
      const focusMins = Math.floor(Math.random() * 60) + 90;
      const medMins = Math.floor(Math.random() * 15) + 15;

      await db.run(
        `INSERT INTO daily_unified_record
         (user_id, date, mood_avg, tasks_completed, focus_minutes, meditation_minutes, journal_written, gratitude_written, checkin_count, ema_count, profile_score, state_label, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, 1, 8, 4, 91.5, 'optimal', CURRENT_TIMESTAMP)`,
        [demoId, dateStr, moodAvg, tasksCompleted, focusMins, medMins]
      );
    }

    // 9. Wellness State Log (30 Days continuous)
    await db.run('DELETE FROM wellness_state_log WHERE user_id = ?', [demoId]);
    for (let i = 0; i < 30; i++) {
      const dateStr = getPastDateStr(i);
      const score = Number((86.0 + (i * 0.25) + (Math.sin(i) * 1.2)).toFixed(1));
      await db.run(
        `INSERT INTO wellness_state_log (user_id, date, score, state, drivers_json) VALUES (?, ?, ?, 'optimal', ?)`,
        [
          demoId,
          dateStr,
          score,
          JSON.stringify({
            engagement: 92,
            habits: 90,
            clinical_safety: 98,
            checkin_positivity: 91
          })
        ]
      );
    }

    await db.exec('COMMIT');
    console.log('[Seed] Fast transactional seed completed!');
    console.log(`--------------------------------------------------`);
    console.log(`Name:     ${name}`);
    console.log(`Email:    ${email}`);
    console.log(`Password: ${password}`);
    console.log(`--------------------------------------------------`);
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
  }
}

seedDemoUser()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[Seed Error]', err);
    process.exit(1);
  });

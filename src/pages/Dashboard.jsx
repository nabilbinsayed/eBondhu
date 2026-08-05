import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useMentalState } from '../context/MentalStateContext';
import { api } from '../services/api';
import { isCrisisCategory } from '../utils/assessment';
import {
  Sparkles,
  CheckSquare,
  Smile,
  Award,
  Activity,
  Heart,
  TrendingUp,
  Calendar,
  Flame,
  Target,
  Clock,
  ArrowRight,
  PlusCircle,
  Frown,
  Angry,
  Meh,
  Laugh
} from 'lucide-react';
import { useCompanion } from '../context/CompanionContext';
import { CompanionAvatar } from '../components/CompanionAvatar';
import { CompanionMessage } from '../components/CompanionMessage';
import DailyCheckin from '../components/DailyCheckin';
import WeeklySync from '../components/WeeklySync';

function parseRemindAt(value) {
  if (!value || typeof value !== 'string') return null;
  const m = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  if (Number.isNaN(h) || Number.isNaN(min) || h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

const DAILY_QUOTES = [
  { text: "You are the author of your own story.", author: "Inspiring Thought" },
  { text: "Wellbeing is not a destination, it is a daily way of traveling.", author: "Anonymous" },
  { text: "The greatest wealth is mental peace.", author: "Virgil" },
  { text: "Happiness is when what you think, what you say, and what you do are in harmony.", author: "Mahatma Gandhi" },
  { text: "Act as if what you do makes a difference. It does.", author: "William James" },
  { text: "Your present circumstances don't determine where you can go; they merely determine where you start.", author: "Nido Qubein" }
];

const MOOD_OPTIONS = [
  { score: 2,  label: 'Sad',      icon: <Frown size={22} strokeWidth={1.75} />, cat: 'Critical',        tone: 'critical' },
  { score: 6,  label: 'Stressed', icon: <Angry size={22} strokeWidth={1.75} />, cat: 'Needs Attention',  tone: 'low'      },
  { score: 10, label: 'Neutral',  icon: <Meh   size={22} strokeWidth={1.75} />, cat: 'Managing',         tone: 'neutral'  },
  { score: 14, label: 'Content',  icon: <Smile size={22} strokeWidth={1.75} />, cat: 'Doing Well',       tone: 'good'     },
  { score: 19, label: 'Happy',    icon: <Laugh size={22} strokeWidth={1.75} />, cat: 'Thriving',         tone: 'great'    }
];

function formatGreeting(hour) {
  if (hour < 5) return 'Still up';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 21) return 'Good evening';
  return 'Good night';
}

function formatToday() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });
}

export function Dashboard() {
  const { user, token } = useAuth();
  const mental = useMentalState();
  const companion = useCompanion();
  const [celebrating, setCelebrating] = useState(false);
  const [quote, setQuote] = useState(DAILY_QUOTES[0]);
  const [todayTasks, setTodayTasks] = useState([]);
  const [tasksError, setTasksError] = useState(false);
  const [assessments, setAssessments] = useState([]);
  const [selectedMood, setSelectedMood] = useState(null);
  const [streak, setStreak] = useState(0);
  const [quickMoodOpen, setQuickMoodOpen] = useState(false);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    if (!quickMoodOpen) return;
    const handler = (e) => { if (e.key === 'Escape') setQuickMoodOpen(false); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [quickMoodOpen]);

  // Update "now" once per minute so the date label stays fresh.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Calculate login check-in streak
  const calculateStreak = useCallback((history) => {
    if (!Array.isArray(history) || history.length === 0) {
      setStreak(0);
      return;
    }
    let currentStreak = 0;
    let checkDate = new Date();

    const loggedDates = new Set(history.map(a => new Date(a.date).toDateString()));

    while (true) {
      if (loggedDates.has(checkDate.toDateString())) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        if (currentStreak === 0) {
          checkDate.setDate(checkDate.getDate() - 1);
          if (loggedDates.has(checkDate.toDateString())) {
            currentStreak++;
            checkDate.setDate(checkDate.getDate() - 1);
            continue;
          }
        }
        break;
      }
    }
    setStreak(currentStreak);
  }, []);

  // Fetch initial dashboard data
  useEffect(() => {
    const dailyQuote = DAILY_QUOTES[new Date().getDate() % DAILY_QUOTES.length];
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuote(dailyQuote);

    async function fetchTasks() {
      if (!token) return;
      try {
        setTasksError(false);
        const data = await api.get('/api/goals');
        const safeData = Array.isArray(data) ? data : [];
        const dailyTasks = safeData.filter(g => g.type === 'daily' && g.completed === 0);
        setTodayTasks(dailyTasks.slice(0, 4));
      } catch (err) {
        console.error('Failed to load dashboard tasks:', err);
        setTasksError(true);
      }
    }

    async function fetchAssessments() {
      if (!token) return;
      try {
        const data = await api.get('/api/assessments');
        const safeData = Array.isArray(data) ? data : [];
        setAssessments(safeData);
        calculateStreak(safeData);

        const todayStr = new Date().toDateString();
        const checkToday = safeData.find(a => new Date(a.date).toDateString() === todayStr);
        if (checkToday) {
          setSelectedMood(checkToday.score);
        }
      } catch (err) {
        console.error('Failed to load assessment history:', err);
        setAssessments([]);
      }
    }

    fetchTasks();
    fetchAssessments();
  }, [token, calculateStreak]);

  // Log mood from dashboard quick check-in
  const handleMoodSelect = async (score, category) => {
    setSelectedMood(score);
    try {
      const newAssessment = await api.post('/api/assessments', {
        score,
        category,
        answers: [score]
      });
      const nextAssessments = [newAssessment, ...assessments];
      setAssessments(nextAssessments);
      calculateStreak(nextAssessments);
      mental.refresh();

      // Trigger celebration if user logged 'Happy' or 'Thriving'
      if (score >= 14) {
        setCelebrating(true);
        setTimeout(() => setCelebrating(false), 1000);
      }

      if (isCrisisCategory(category) || score <= 4) {
        window.dispatchEvent(new CustomEvent('ebondhu-trigger-crisis', { detail: { source: 'assessment' } }));
        api.post('/api/crisis', { source: 'assessment', context: `score=${score} cat=${category}` }).catch(err => {
            console.error('Failed to log crisis:', err);
        });
      }
    } catch (err) {
      console.error('Quick check-in submission failed:', err);
    }
  };

  // Complete a task from dashboard
  const handleCompleteTask = async (taskId) => {
    try {
      await api.put(`/api/goals/${taskId}`, { completed: 1 });
      setTodayTasks(prev => prev.filter(t => t.id !== taskId));
    } catch (err) {
      console.error('Failed to complete task from dashboard:', err);
    }
  };

  const nextReminder = useMemo(() => {
    const reminders = todayTasks
      .filter(t => t.remind_at)
      .map(t => ({ ...t, _minutes: parseRemindAt(t.remind_at) }))
      .filter(t => t._minutes !== null)
      .sort((a, b) => a._minutes - b._minutes);
    return reminders[0] || null;
  }, [todayTasks]);

  const chartDays = useMemo(() => {
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      last7Days.push({
        dateStr: d.toDateString(),
        dayLabel: d.toLocaleDateString('en-US', { weekday: 'short' })[0],
        score: null,
        isToday: i === 0
      });
    }

    assessments.forEach(a => {
      const dateStr = new Date(a.date).toDateString();
      const match = last7Days.find(day => day.dateStr === dateStr);
      if (match && match.score === null) {
        match.score = a.score;
      }
    });

    return last7Days;
  }, [assessments]);

  const tasksCompletedToday = useMemo(() => {
    const todayStr = new Date().toDateString();
    return assessments.filter(a => new Date(a.date).toDateString() === todayStr).length;
  }, [assessments]);

  const weeklyAverage = mental.weeklyAvg !== null
    ? mental.weeklyAvg.toFixed(1)
    : (assessments.length > 0 ? '—' : '—');

  return (
    <div className="fade-in-up dashboard">
      {/* ── Hero greeting ────────────────────────────────────── */}
      <section className="dashboard-hero">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1.1rem', flex: 1 }}>
          {/* Companion hero avatar */}
          <CompanionAvatar
            size="hero"
            mood={companion.mood}
            animation={celebrating ? 'celebrate' : companion.idleAnim?.replace('companion-anim-', '') || 'breathe'}
            glow={true}
            style={{ '--companion-accent-color': companion.accentColor, flexShrink: 0, marginTop: '0.25rem' }}
          />
          <div className="dashboard-hero-greeting">
            <span className="dashboard-hero-date">
              <Calendar size={13} />
              <span>{formatToday()}</span>
            </span>
            <h1 className="dashboard-hero-title">
              {formatGreeting(now.getHours())}, {user ? user.name : 'Friend'}
            </h1>
            <p className="dashboard-hero-subtitle">
              {companion.greeting}
            </p>
          </div>
        </div>

        <div className="dashboard-hero-actions">
          <div className="hero-stat" data-tone="accent">
            <div className="hero-stat-icon">
              <Flame size={18} />
            </div>
            <div className="hero-stat-body">
              <span className="hero-stat-value">{streak}</span>
              <span className="hero-stat-label">Day streak</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary dashboard-cta"
            onClick={() => setQuickMoodOpen(true)}
          >
            <Heart size={16} />
            <span>Quick check-in</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </section>

      {/* ── Metric strip ──────────────────────────────────────── */}
      <section className="dashboard-metrics" aria-label="Daily wellbeing metrics">
        <div className="metric-card">
          <div className="metric-card-icon" data-tone="primary">
            <TrendingUp size={18} />
          </div>
          <div className="metric-card-body">
            <span className="metric-card-value">{weeklyAverage}</span>
            <span className="metric-card-label">7-day mood average</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-card-icon" data-tone="tasks">
            <Target size={18} />
          </div>
          <div className="metric-card-body">
            <span className="metric-card-value">{todayTasks.length}</span>
            <span className="metric-card-label">Open daily tasks</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-card-icon" data-tone="checkins">
            <CheckSquare size={18} />
          </div>
          <div className="metric-card-body">
            <span className="metric-card-value">{tasksCompletedToday}</span>
            <span className="metric-card-label">Check-ins today</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-card-icon" data-tone="streak">
            <Award size={18} />
          </div>
          <div className="metric-card-body">
            <span className="metric-card-value">{streak}</span>
            <span className="metric-card-label">Consistency streak</span>
          </div>
        </div>
      </section>

      {/* ── Main grid ─────────────────────────────────────────── */}
      <section className="dashboard-grid">
        {/* Left Column */}
        <div className="dashboard-col">
          {/* Quote card */}
          <article className="dashboard-card quote-card">
            <header className="dashboard-card-header">
              <div className="dashboard-card-icon" data-tone="primary">
                <Sparkles size={16} />
              </div>
              <div>
                <h3 className="dashboard-card-title">Today's reflection</h3>
                <p className="dashboard-card-subtitle">A small thought to carry with you.</p>
              </div>
            </header>
            <blockquote className="quote-card-body">
              <p className="quote-text">&ldquo;{quote.text}&rdquo;</p>
              <footer className="quote-author">— {quote.author}</footer>
            </blockquote>
          </article>

          {/* Quick Mood Log */}
          <article className="dashboard-card">
            <header className="dashboard-card-header">
              <div className="dashboard-card-icon" data-tone="accent">
                <Smile size={16} />
              </div>
              <div>
                <h3 className="dashboard-card-title">How are you feeling right now?</h3>
                <p className="dashboard-card-subtitle">Tap to log a moment of self-awareness.</p>
              </div>
            </header>
            <div className="mood-grid">
              {MOOD_OPTIONS.map((m) => (
                <button
                  key={m.score}
                  className={`mood-tile tone-${m.tone} ${selectedMood === m.score ? 'is-selected' : ''}`}
                  onClick={() => handleMoodSelect(m.score, m.cat)}
                  type="button"
                  aria-label={`${m.label} — ${m.cat}`}
                  aria-pressed={selectedMood === m.score}
                >
                  <span className="mood-tile-emoji" aria-hidden="true">{m.icon}</span>
                  <span className="mood-tile-label">{m.label}</span>
                </button>
              ))}
            </div>
          </article>

          {/* 7-Day Mood History Chart */}
          <article className="dashboard-card">
            <header className="dashboard-card-header">
              <div className="dashboard-card-icon" data-tone="primary">
                <Activity size={16} />
              </div>
              <div>
                <h3 className="dashboard-card-title">Weekly mood tracker</h3>
                <p className="dashboard-card-subtitle">Heights reflect your daily emotional scores.</p>
              </div>
            </header>

            <div className="mood-chart">
              <div className="mood-chart-bars">
                {chartDays.map((day, idx) => {
                  const pct = day.score !== null ? (day.score / 20) * 100 : 0;
                  return (
                    <div key={idx} className="mood-chart-col">
                      <div className="mood-chart-value">
                        {day.score !== null ? day.score : ''}
                      </div>
                      <div className="mood-chart-track">
                        <div
                          className={`mood-chart-bar ${day.isToday ? 'is-today' : ''}`}
                          style={{
                            height: day.score !== null ? `${Math.max(pct, 8)}%` : '6px',
                            opacity: day.score !== null ? 1 : 0.25
                          }}
                          title={day.score !== null ? `Score: ${day.score}/20` : 'No check-in'}
                        />
                      </div>
                      <span className={`mood-chart-label ${day.isToday ? 'is-today' : ''}`}>
                        {day.dayLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="mood-chart-scale" aria-hidden="true">
                <span>0</span>
                <span>10</span>
                <span>20</span>
              </div>
            </div>
          </article>
        </div>

        {/* Right Column */}
        <div className="dashboard-col">
          {/* Companion note card (mental-state suggestion with avatar) */}
          {mental.suggestion && (
            <article className="dashboard-card mental-state-card" data-trend={mental.trend}>
              <header className="dashboard-card-header">
                <CompanionAvatar
                  size="md"
                  mood={companion.mood}
                  animation={celebrating ? 'celebrate' : companion.idleAnim?.replace('companion-anim-', '') || 'breathe'}
                  glow={false}
                  style={{ '--companion-accent-color': companion.accentColor }}
                />
                <div>
                  <h3 className="dashboard-card-title">{companion.name}&rsquo;s note</h3>
                  {mental.trend && (
                    <span className={`trend-pill trend-${mental.trend}`}>{mental.trend}</span>
                  )}
                </div>
              </header>
              <p className="mental-state-text">{mental.suggestion}</p>
              {mental.weeklyAvg !== null && (
                <p className="mental-state-meta">
                  7-day average: <strong>{mental.weeklyAvg.toFixed(1)} / 20</strong>
                </p>
              )}
            </article>
          )}

          {/* Adaptive daily micro-check-in (server-driven questions). */}
          <DailyCheckin />

          {/* Weekly clinical-scale sync (PHQ-9 / GAD-7 / PSS rotated). */}
          <WeeklySync />

          {/* Next reminder pill */}
          {nextReminder && (
            <div className="reminder-pill">
              <Clock size={14} />
              <span>
                Next: <strong>{nextReminder.title}</strong> at {nextReminder.remind_at}
              </span>
            </div>
          )}

          {/* Today's Pending Tasks */}
          <article className="dashboard-card">
            <header className="dashboard-card-header">
              <div className="dashboard-card-icon" data-tone="accent">
                <CheckSquare size={16} />
              </div>
              <div>
                <h3 className="dashboard-card-title">Today's tasks</h3>
                <p className="dashboard-card-subtitle">
                  {todayTasks.length > 0
                    ? `${todayTasks.length} pending — you've got this.`
                    : "You're all caught up."}
                </p>
              </div>
            </header>

            {tasksError ? (
              <div className="task-empty" style={{ border: '1px solid var(--danger-500)' }}>
                <p style={{ color: 'var(--danger-500)', fontWeight: 600 }}>Failed to load tasks.</p>
                <button type="button" className="btn btn-primary" onClick={() => window.location.reload()} style={{ marginTop: '1rem' }}>Retry</button>
              </div>
            ) : todayTasks.length > 0 ? (
              <ul className="task-list">
                {todayTasks.map((task) => (
                  <li key={task.id}>
                    <label className="task-checkbox-item">
                      <input
                        type="checkbox"
                        className="task-checkbox"
                        onChange={() => handleCompleteTask(task.id)}
                      />
                      <span className="task-checkbox-label">{task.title}</span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="task-empty">
                <CheckSquare size={26} />
                <p>No pending tasks for today!</p>
                <button
                  type="button"
                  className="task-empty-link"
                  onClick={() => (window.location.hash = '#/goals')}
                >
                  <PlusCircle size={14} />
                  <span>Add a goal</span>
                </button>
              </div>
            )}
          </article>
        </div>
      </section>

      {/* Quick-mood modal */}
      {quickMoodOpen && (
        <div 
          className="modal-overlay" 
          onClick={() => setQuickMoodOpen(false)}
          role="button"
          tabIndex={-1}
          aria-label="Close mood check-in"
          onKeyDown={(e) => e.key === 'Escape' && setQuickMoodOpen(false)}
        >
          <div
            className="glass-card modal-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-checkin-title"
          >
            <header className="modal-header">
              <div className="dashboard-card-icon" data-tone="primary">
                <Smile size={16} />
              </div>
              <div>
                <h3 id="quick-checkin-title" className="modal-title">Quick check-in</h3>
                <p className="modal-subtitle">One tap. How is this moment landing for you?</p>
              </div>
            </header>
            <div className="mood-grid">
              {MOOD_OPTIONS.map((m) => (
                <button
                  key={m.score}
                  className={`mood-tile tone-${m.tone} ${selectedMood === m.score ? 'is-selected' : ''}`}
                  onClick={async () => {
                    await handleMoodSelect(m.score, m.cat);
                    setQuickMoodOpen(false);
                  }}
                  type="button"
                  aria-label={`${m.label} — ${m.cat}`}
                  aria-pressed={selectedMood === m.score}
                >
                  <span className="mood-tile-emoji" aria-hidden="true">{m.icon}</span>
                  <span className="mood-tile-label">{m.label}</span>
                </button>
              ))}
            </div>
            <button
              className="btn btn-ghost modal-cancel"
              onClick={() => setQuickMoodOpen(false)}
              type="button"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;

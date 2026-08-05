import { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, SkipForward, Settings, Volume2, Target, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { trackEvent } from '../services/telemetry';
import { usePostCoreAction } from '../hooks/usePostCoreAction';
import { ProfilingPrompt } from '../components/ProfilingPrompt';
import { EmaPrompt } from '../components/EmaPrompt';
import Toast from '../components/Toast';
import { api } from '../services/api';
import { useCompanion } from '../context/CompanionContext';
import { CompanionMessage } from '../components/CompanionMessage';
import { getPageContext } from '../utils/companionDialogue';

export function Pomodoro() {
  const companion = useCompanion();
  const [searchParams] = useSearchParams();
  const urlGoalId = searchParams.get('goalId');

  const [mode, setMode] = useState('work'); // work, short, long
  const [workTime, setWorkTime] = useState(() => {
    const saved = localStorage.getItem('pomodoro_workTime');
    return saved ? Math.max(1, parseInt(saved, 10) || 25) : 25;
  });
  const [shortBreakTime, setShortBreakTime] = useState(() => {
    const saved = localStorage.getItem('pomodoro_shortBreakTime');
    return saved ? Math.max(1, parseInt(saved, 10) || 5) : 5;
  });
  const [longBreakTime, setLongBreakTime] = useState(() => {
    const saved = localStorage.getItem('pomodoro_longBreakTime');
    return saved ? Math.max(1, parseInt(saved, 10) || 15) : 15;
  });

  const [timeLeft, setTimeLeft] = useState(workTime * 60);
  const [isActive, setIsActive] = useState(false);
  const [sessionsToday, setSessionsToday] = useState(0);
  const [focusMinutesToday, setFocusMinutesToday] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState(null);

  // Focus Mode Goal linking
  const [dailyTasks, setDailyTasks] = useState([]);
  const [selectedGoalId, setSelectedGoalId] = useState('');

  const timerRef = useRef(null);
  const post = usePostCoreAction();

  useEffect(() => {
    localStorage.setItem('pomodoro_workTime', workTime);
    localStorage.setItem('pomodoro_shortBreakTime', shortBreakTime);
    localStorage.setItem('pomodoro_longBreakTime', longBreakTime);
  }, [workTime, shortBreakTime, longBreakTime]);

  useEffect(() => {
    api.get('/api/pomodoro/stats')
      .then(data => {
        if (data) {
          setSessionsToday(data.sessionsToday || 0);
          setFocusMinutesToday(data.focusMinutesToday || 0);
        }
      })
      .catch(() => {});
  }, []);

  const fetchGoals = useCallback(async () => {
    try {
      const data = await api.get('/api/goals');
      const daily = (Array.isArray(data) ? data : []).filter(g => g.type === 'daily' && !g.completed);
      setDailyTasks(daily);
      if (urlGoalId && daily.some(g => g.id === urlGoalId)) {
        setSelectedGoalId(urlGoalId);
      } else if (daily.length > 0) {
        setSelectedGoalId(prev => prev || daily[0].id);
      }
    } catch (err) {
      console.warn('Could not load daily tasks:', err);
    }
  }, [urlGoalId]);

  useEffect(() => {
    fetchGoals();
  }, [fetchGoals]);

  const resetTimer = () => {
    setIsActive(false);
    clearInterval(timerRef.current);
    if (mode === 'work') setTimeLeft(workTime * 60);
    else if (mode === 'short') setTimeLeft(shortBreakTime * 60);
    else if (mode === 'long') setTimeLeft(longBreakTime * 60);
  };

  const playCompletionSound = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

      const osc1 = audioCtx.createOscillator();
      const gain1 = audioCtx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
      gain1.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc1.connect(gain1);
      gain1.connect(audioCtx.destination);
      osc1.start();
      osc1.stop(audioCtx.currentTime + 0.4);

      setTimeout(() => {
        const osc2 = audioCtx.createOscillator();
        const gain2 = audioCtx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(659.25, audioCtx.currentTime); // E5
        gain2.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gain2.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.6);
        osc2.connect(gain2);
        gain2.connect(audioCtx.destination);
        osc2.start();
        osc2.stop(audioCtx.currentTime + 0.6);
      }, 200);

    } catch (err) {
      console.error("Audio Context failed to play beep:", err);
    }
  };

  const handleTimerComplete = () => {
    if (mode === 'work') {
      const currentWorkTime = workTime;
      setSessionsToday(prev => prev + 1);
      setFocusMinutesToday(prev => prev + currentWorkTime);

      trackEvent('pomodoro_complete', { duration_min: currentWorkTime, minutes: currentWorkTime, mode: 'work', goal_id: selectedGoalId || null });

      // Increment target in goal tree if goal selected (by actual minutes completed)
      if (selectedGoalId) {
        api.put(`/api/goals/${selectedGoalId}`, { increment_pomodoro_done: currentWorkTime }).then(() => {
          setDailyTasks(prev => prev.map(t => t.id === selectedGoalId ? {
            ...t,
            pomodoro_sessions_done: (t.pomodoro_sessions_done || 0) + currentWorkTime
          } : t));
        }).catch(err => console.warn('Pomodoro increment failed:', err));
      }

      post.onActionComplete('pomodoro_complete');
      setMode('short');
      setToast({ text: 'Great focus! Time for a short break.', tone: 'info' });
    } else {
      trackEvent('pomodoro_break_complete', { mode });
      setMode('work');
      setToast({ text: 'Break is over. Ready to focus again?', tone: 'warning' });
    }
  };

  const handleTimerCompleteRef = useRef(handleTimerComplete);
  const playCompletionSoundRef = useRef(playCompletionSound);

  useEffect(() => {
    handleTimerCompleteRef.current = handleTimerComplete;
    playCompletionSoundRef.current = playCompletionSound;
  });

  useEffect(() => {
    resetTimer();
  }, [mode, workTime, shortBreakTime, longBreakTime]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => (prev <= 1 ? 0 : prev - 1));
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }

    return () => clearInterval(timerRef.current);
  }, [isActive]);

  useEffect(() => {
    if (isActive && timeLeft === 0) {
      clearInterval(timerRef.current);
      setIsActive(false);
      playCompletionSoundRef.current();
      handleTimerCompleteRef.current();
    }
  }, [isActive, timeLeft]);

  const getModeTotalSeconds = () => {
    if (mode === 'work') return workTime * 60;
    if (mode === 'short') return shortBreakTime * 60;
    return longBreakTime * 60;
  };

  const totalSeconds = getModeTotalSeconds();
  const percentage = totalSeconds > 0 ? (timeLeft / totalSeconds) : 0;
  const radius = 110;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - percentage * circumference;

  const formatTime = (seconds) => {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const selectedGoal = dailyTasks.find(t => t.id === selectedGoalId);

  return (
    <div className="fade-in-up page-shell">
      {/* Header */}
      <div className="page-header-row">
        <div className="page-header-block">
          <Link to="/tools" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-600)', fontSize: '0.85rem', fontWeight: 600, textDecoration: 'none', marginBottom: '0.5rem' }}>
            <ArrowLeft size={16} /> Back to Tools Hub
          </Link>
          <h1 className="page-title">Pomodoro Focus Clock</h1>
          <p className="page-subtitle">
            Enhance productivity by alternating focused work sprints with short breaks. Link sessions directly to your daily goals.
          </p>
        </div>
      </div>

      {/* Companion Message — hidden during active work focus to avoid distraction */}
      {!(isActive && mode === 'work') && (
        <div style={{ marginBottom: '1.25rem' }}>
          <CompanionMessage
            text={getPageContext(
              companion.name,
              'pomodoro',
              companion.mood,
              { phase: mode === 'work' ? 'ready' : 'break' }
            )}
            type={mode === 'work' ? 'tip' : 'celebration'}
            autoDismiss={0}
          />
        </div>
      )}

      {/* Focus Mode Goal Selector Bar */}
      {dailyTasks.length > 0 && (
        <div className="glass-card" style={{ padding: '0.85rem 1.25rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', background: 'var(--bg-surface)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Target size={18} color="var(--primary-500)" />
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>Focus Mode Goal:</span>
            <select
              className="form-input"
              value={selectedGoalId}
              onChange={(e) => setSelectedGoalId(e.target.value)}
              style={{ fontSize: '0.85rem', padding: '0.35rem 0.75rem', minWidth: '220px' }}
            >
              {dailyTasks.map(t => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          {selectedGoal && (() => {
            const done = selectedGoal.pomodoro_sessions_done || 0;
            const rawTarget = selectedGoal.pomodoro_sessions_target || 0;
            const target = rawTarget > 0 && rawTarget < 10 ? rawTarget * 25 : (rawTarget || 50);
            const isDone = done >= target && target > 0;
            return (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', fontWeight: 600, color: isDone ? 'var(--primary-600)' : 'var(--text-secondary)', background: isDone ? 'var(--primary-100)' : 'var(--glass-light)', padding: '0.35rem 0.85rem', borderRadius: 'var(--radius-full)' }}>
                <CheckCircle2 size={16} />
                <span>
                  {done} / {target} min focus completed
                </span>
              </div>
            );
          })()}
        </div>
      )}

      <div className="page-split-grid">
        {/* LEFT COLUMN: Main Timer Card */}
        <div className="glass-card timer-widget">
          {/* Mode Selector Tabs */}
          <div className="timer-mode-tabs">
            {[
              { id: 'work', label: 'Work Focus' },
              { id: 'short', label: 'Short Break' },
              { id: 'long', label: 'Long Break' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`timer-mode-tab ${mode === tab.id ? 'is-active' : ''}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Circular SVG Ring Countdown */}
          <div className="timer-circle-container">
            <svg className="timer-svg" viewBox="0 0 240 240">
              <circle className="timer-bg-circle" cx="120" cy="120" r={radius} />
              <circle 
                className="timer-progress-circle" 
                cx="120" 
                cy="120" 
                r={radius} 
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{ stroke: mode === 'work' ? 'var(--primary-500)' : 'var(--accent-500)' }}
              />
            </svg>
            <div className="timer-display">
              {formatTime(timeLeft)}
            </div>
          </div>

          {/* Controls */}
          <div className="timer-controls">
            <button 
              className="btn btn-secondary btn-icon" 
              onClick={resetTimer}
              title="Reset Timer"
              aria-label="Reset Timer"
            >
              <RotateCcw size={20} />
            </button>

            <button
              className="btn btn-primary"
              onClick={() => {
                trackEvent(isActive ? 'pomodoro_pause' : 'pomodoro_start', { mode });
                setIsActive(!isActive);
              }}
              style={{ padding: '0.75rem 2rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}
            >
              {isActive ? (
                <>
                  <Pause size={18} />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play size={18} />
                  <span>Start</span>
                </>
              )}
            </button>

            <button
              className="btn btn-secondary btn-icon"
              onClick={() => setShowSettings(!showSettings)}
              title="Timer Settings"
              aria-label="Timer Settings"
            >
              <Settings size={20} />
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Settings and Stats Panel */}
        <div className="glass-card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '0.5rem' }}>Focus Overview</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Every completed 25-minute sprint helps build your academic momentum and check-in streak.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '1rem', background: 'var(--bg-surface)', padding: '1rem', borderRadius: 'var(--radius-lg)' }}>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--primary-500)' }}>{sessionsToday}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Sessions Today</div>
            </div>
            <div style={{ flex: 1, textAlign: 'center', borderLeft: '1px solid var(--glass-border)' }}>
              <div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--accent-400)' }}>{focusMinutesToday}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Focus Minutes</div>
            </div>
          </div>

          {showSettings && (
            <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '1.5rem' }}>
              <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1rem' }}>Customize Durations (Minutes)</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="work-duration-input" style={{ fontSize: '0.9rem' }}>Work Focus</label>
                  <input
                    id="work-duration-input"
                    type="number"
                    value={workTime}
                    onChange={(e) => setWorkTime(Math.max(1, parseInt(e.target.value) || 25))}
                    className="form-input"
                    style={{ width: '80px', padding: '0.4rem' }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="short-break-input" style={{ fontSize: '0.9rem' }}>Short Break</label>
                  <input
                    id="short-break-input"
                    type="number"
                    value={shortBreakTime}
                    onChange={(e) => setShortBreakTime(Math.max(1, parseInt(e.target.value) || 5))}
                    className="form-input"
                    style={{ width: '80px', padding: '0.4rem' }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="long-break-input" style={{ fontSize: '0.9rem' }}>Long Break</label>
                  <input
                    id="long-break-input"
                    type="number"
                    value={longBreakTime}
                    onChange={(e) => setLongBreakTime(Math.max(1, parseInt(e.target.value) || 15))}
                    className="form-input"
                    style={{ width: '80px', padding: '0.4rem' }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {toast && <Toast message={toast.text} type={toast.tone} onClose={() => setToast(null)} />}

      <ProfilingPrompt
        question={post.profileQuestion}
        meta={post.profileMeta}
        onSubmit={post.submitProfileAnswer}
        onClose={post.closeProfile}
      />
      <EmaPrompt
        prompt={post.emaPrompt && post.emaPrompt.prompt}
        triggerEventType={post.emaPrompt && post.emaPrompt.triggerEventType}
        onSubmit={post.submitEma}
        onClose={post.closeEma}
      />
    </div>
  );
}
export default Pomodoro;

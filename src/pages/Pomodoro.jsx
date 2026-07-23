import { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, SkipForward, Settings, Volume2 } from 'lucide-react';
import { trackEvent } from '../services/telemetry';
import { usePostCoreAction } from '../hooks/usePostCoreAction';
import { ProfilingPrompt } from '../components/ProfilingPrompt';
import { EmaPrompt } from '../components/EmaPrompt';
import Toast from '../components/Toast';

export function Pomodoro() {
  const [mode, setMode] = useState('work'); // work, short, long
  const [workTime, setWorkTime] = useState(25);
  const [shortBreakTime, setShortBreakTime] = useState(5);
  const [longBreakTime, setLongBreakTime] = useState(15);

  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const [sessionsCompleted, setSessionsCompleted] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState(null);


  const timerRef = useRef(null);
  const post = usePostCoreAction();

  const resetTimer = () => {
    setIsActive(false);
    clearInterval(timerRef.current);
    if (mode === 'work') setTimeLeft(workTime * 60);
    else if (mode === 'short') setTimeLeft(shortBreakTime * 60);
    else if (mode === 'long') setTimeLeft(longBreakTime * 60);
  };

  // Play Beep Sound using Web Audio API (zero-file-dependency synth beep)
  const playCompletionSound = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

      // Tone 1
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

      // Tone 2 (a bit later)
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
      setSessionsCompleted(prev => prev + 1);
      trackEvent('pomodoro_complete', { duration_min: workTime, mode: 'work' });
      trackEvent('focus_minutes_logged', { minutes: workTime, source: 'pomodoro' });
      // Surface profiling / EMA prompts now that the focus block is done.
      post.onActionComplete('pomodoro_complete');
      // Auto-toggle to short break
      setMode('short');
      setToast({ text: 'Great focus! Time for a short break.', tone: 'info' });
    } else {
      trackEvent('pomodoro_break_complete', { mode });
      setMode('work');
      setToast({ text: 'Break is over. Ready to focus again?', tone: 'warning' });
    }
  };

  // Set initial time when mode or settings change
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    resetTimer();
  }, [mode, workTime, shortBreakTime, longBreakTime]); // eslint-disable-line react-hooks/exhaustive-deps

  // Timer countdown hook
  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setIsActive(false);
            playCompletionSound();
            handleTimerComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }

    return () => clearInterval(timerRef.current);
  }, [isActive]); // eslint-disable-line react-hooks/exhaustive-deps


  const getModeTotalSeconds = () => {
    if (mode === 'work') return workTime * 60;
    if (mode === 'short') return shortBreakTime * 60;
    return longBreakTime * 60;
  };

  // Calculations for SVG circle progress mapping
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

  return (
    <div className="fade-in-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: 'var(--fs-h1)' }}>Pomodoro Clock</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Enhance your productivity by alternating focused work sessions with short breaks.
        </p>
      </div>

      <div className="page-split-grid">
        
        {/* LEFT COLUMN: Main Timer Card */}
        <div className="glass-card timer-widget" style={{ padding: '2.5rem 2rem 2rem' }}>
          {/* Mode Selector Tabs */}
          <div className="timer-mode-tabs" style={{ display: 'flex', gap: '0.4rem', background: 'var(--bg-surface)', padding: '0.35rem', borderRadius: 'var(--radius-full)', border: '1px solid var(--glass-border)' }}>
            {[
              { id: 'work', label: 'Work Focus' },
              { id: 'short', label: 'Short Break' },
              { id: 'long', label: 'Long Break' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setMode(tab.id)}
                className="btn btn-secondary"
                style={{ 
                  padding: '0.4rem 1.2rem', 
                  fontSize: '0.85rem', 
                  borderRadius: 'var(--radius-full)', 
                  border: 'none',
                  background: mode === tab.id ? 'var(--primary-gradient)' : 'transparent',
                  color: mode === tab.id ? 'var(--text-inverse)' : 'var(--text-secondary)'
                }}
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
              className="btn btn-secondary" 
              style={{ padding: '0.75rem', borderRadius: '50%' }}
              onClick={resetTimer}
              title="Reset Timer"
            >
              <RotateCcw size={20} />
            </button>

            <button
              className="btn btn-primary"
              style={{ padding: '0.75rem 2rem', gap: '0.5rem' }}
              onClick={() => {
                trackEvent(isActive ? 'pomodoro_pause' : 'pomodoro_start', { mode });
                setIsActive(!isActive);
              }}
            >
              {isActive ? <Pause size={20} /> : <Play size={20} />}
              <span>{isActive ? 'Pause' : 'Start'}</span>
            </button>

            <button
              className="btn btn-secondary"
              style={{ padding: '0.75rem', borderRadius: '50%' }}
              onClick={() => {
                trackEvent('pomodoro_skip', { mode });
                handleTimerComplete();
              }}
              title="Skip Session"
            >
              <SkipForward size={20} />
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Settings & Stats */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Focus Helper</h2>

          {/* Quick Stats */}
          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <h4 style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Volume2 size={16} style={{ color: 'var(--primary-400)' }} />
              <span>Today's Focus Status</span>
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Completed Work Blocks</span>
                <strong>{sessionsCompleted} sessions</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Total Focus Time</span>
                <strong>{sessionsCompleted * workTime} mins</strong>
              </div>
            </div>
          </div>

          {/* Timer Settings Form */}
          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <h4 style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }} onClick={() => setShowSettings(!showSettings)}>
              <Settings size={16} style={{ color: 'var(--primary-400)' }} />
              <span>Configure Intervals</span>
            </h4>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Work Focus (mins)</label>
                <input 
                  type="number" 
                  className="form-input" 
                  min="1" 
                  max="120"
                  value={workTime}
                  onChange={(e) => setWorkTime(Math.max(1, parseInt(e.target.value) || 25))}
                  style={{ fontSize: '0.9rem', padding: '0.5rem' }}
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Short Break (mins)</label>
                <input 
                  type="number" 
                  className="form-input" 
                  min="1" 
                  max="60"
                  value={shortBreakTime}
                  onChange={(e) => setShortBreakTime(Math.max(1, parseInt(e.target.value) || 5))}
                  style={{ fontSize: '0.9rem', padding: '0.5rem' }}
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Long Break (mins)</label>
                <input 
                  type="number" 
                  className="form-input" 
                  min="1" 
                  max="60"
                  value={longBreakTime}
                  onChange={(e) => setLongBreakTime(Math.max(1, parseInt(e.target.value) || 15))}
                  style={{ fontSize: '0.9rem', padding: '0.5rem' }}
                />
              </div>
            </div>
          </div>
        </div>

      </div>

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
      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
}
export default Pomodoro;

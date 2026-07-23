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
    <div className="fade-in-up page-shell">
      {/* Header */}
      <div className="page-header-block">
        <h1 className="page-title">Pomodoro Clock</h1>
        <p className="page-subtitle">
          Enhance your productivity by alternating focused work sessions with short breaks.
        </p>
      </div>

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
            >
              {isActive ? <Pause size={20} /> : <Play size={20} />}
              <span>{isActive ? 'Pause' : 'Start'}</span>
            </button>

            <button
              className="btn btn-secondary btn-icon"
              onClick={() => {
                trackEvent('pomodoro_skip', { mode });
                handleTimerComplete();
              }}
              title="Skip Session"
              aria-label="Skip Session"
            >
              <SkipForward size={20} />
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Settings & Stats */}
        <div className="pomodoro-sidebar">
          <h2 className="pomodoro-sidebar-title">Focus Helper</h2>

          {/* Quick Stats */}
          <div className="glass-card pomodoro-stat-card">
            <h4 className="pomodoro-card-heading">
              <Volume2 size={16} style={{ color: 'var(--primary-400)' }} />
              <span>Today's Focus Status</span>
            </h4>
            <div className="pomodoro-stat-rows">
              <div className="pomodoro-stat-row">
                <span>Completed Work Blocks</span>
                <strong>{sessionsCompleted} sessions</strong>
              </div>
              <div className="pomodoro-stat-row">
                <span>Total Focus Time</span>
                <strong>{sessionsCompleted * workTime} mins</strong>
              </div>
            </div>
          </div>

          {/* Timer Settings Form */}
          <div className="glass-card pomodoro-settings-card">
            <h4 className="pomodoro-card-heading" style={{ cursor: 'pointer' }} onClick={() => setShowSettings(!showSettings)}>
              <Settings size={16} style={{ color: 'var(--primary-400)' }} />
              <span>Configure Intervals</span>
            </h4>
            
            <div className="pomodoro-settings-rows">
              <div className="form-group">
                <label className="form-label">Work Focus (mins)</label>
                <input 
                  type="number" 
                  className="form-input" 
                  min="1" 
                  max="120"
                  value={workTime}
                  onChange={(e) => setWorkTime(Math.max(1, parseInt(e.target.value) || 25))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Short Break (mins)</label>
                <input 
                  type="number" 
                  className="form-input" 
                  min="1" 
                  max="60"
                  value={shortBreakTime}
                  onChange={(e) => setShortBreakTime(Math.max(1, parseInt(e.target.value) || 5))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Long Break (mins)</label>
                <input 
                  type="number" 
                  className="form-input" 
                  min="1" 
                  max="60"
                  value={longBreakTime}
                  onChange={(e) => setLongBreakTime(Math.max(1, parseInt(e.target.value) || 15))}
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

import { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../services/api';
import { Play, Pause, RotateCcw, Award, Clock, Wind, ArrowLeft, Sparkles, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCompanion } from '../context/CompanionContext';
import { CompanionMessage } from '../components/CompanionMessage';
import { getPageContext } from '../utils/companionDialogue';

const PATTERNS = {
  '4-7-8': {
    name: '4-7-8 Relaxing Breath',
    desc: '4s Inhale · 7s Hold · 8s Exhale — Calms anxiety & prepares for restful sleep.',
    phases: [
      { name: 'Inhale', duration: 4, scale: 1.35, color: '#10b981', label: 'Breathe In Deeply' },
      { name: 'Hold', duration: 7, scale: 1.35, color: '#f59e0b', label: 'Hold Your Breath' },
      { name: 'Exhale', duration: 8, scale: 1.0, color: '#3b82f6', label: 'Slowly Exhale Out' },
    ]
  },
  'box': {
    name: 'Box Breathing',
    desc: '4s Inhale · 4s Hold · 4s Exhale · 4s Hold — Resets nervous system & boosts focus.',
    phases: [
      { name: 'Inhale', duration: 4, scale: 1.35, color: '#10b981', label: 'Breathe In Slowly' },
      { name: 'Hold In', duration: 4, scale: 1.35, color: '#f59e0b', label: 'Hold Full' },
      { name: 'Exhale', duration: 4, scale: 1.0, color: '#3b82f6', label: 'Exhale Gently' },
      { name: 'Hold Out', duration: 4, scale: 1.0, color: '#8b5cf6', label: 'Hold Empty' },
    ]
  },
  'belly': {
    name: 'Gentle Belly Breathing',
    desc: '4s Inhale · 6s Exhale — Natural diaphragmatic breathing for quick relaxation.',
    phases: [
      { name: 'Inhale', duration: 4, scale: 1.3, color: '#10b981', label: 'Inhale into Belly' },
      { name: 'Exhale', duration: 6, scale: 1.0, color: '#3b82f6', label: 'Exhale Completely' },
    ]
  }
};

export function Breathing() {
  const companion = useCompanion();
  const [patternKey, setPatternKey] = useState('4-7-8');
  const [active, setActive] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [phaseSecondsLeft, setPhaseSecondsLeft] = useState(4);
  const [cyclesCompleted, setCyclesCompleted] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [stats, setStats] = useState({ total_sessions: 0, total_minutes: 0 });
  const [savedMessage, setSavedMessage] = useState('');

  const pattern = PATTERNS[patternKey];
  const currentPhase = pattern.phases[phaseIdx];

  const fetchStats = useCallback(async () => {
    try {
      const data = await api.get('/api/breathing-sessions/stats');
      setStats(data || { total_sessions: 0, total_minutes: 0 });
    } catch (err) {
      console.warn('Could not load breathing stats:', err);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const resetExercise = useCallback(() => {
    setActive(false);
    setPhaseIdx(0);
    setPhaseSecondsLeft(pattern.phases[0].duration);
    setCyclesCompleted(0);
    setTotalSeconds(0);
  }, [pattern]);

  // When pattern changes, reset
  useEffect(() => {
    resetExercise();
  }, [patternKey, resetExercise]);

  const saveSession = useCallback(async (seconds, cycles) => {
    if (seconds < 5) return; // ignore accidental short taps
    try {
      await api.post('/api/breathing-sessions', {
        pattern: patternKey,
        duration_seconds: seconds,
        cycles_completed: cycles
      });
      setSavedMessage(`Session logged: ${cycles} cycles (${Math.round(seconds)}s)`);
      setTimeout(() => setSavedMessage(''), 4000);
      fetchStats();
    } catch (err) {
      console.warn('Could not save breathing session:', err);
    }
  }, [patternKey, fetchStats]);

  const handleTogglePlay = () => {
    if (active) {
      // Pause and save session progress
      setActive(false);
      if (totalSeconds >= 5) {
        saveSession(totalSeconds, cyclesCompleted);
      }
    } else {
      setActive(true);
      setSavedMessage('');
    }
  };

  const handleReset = () => {
    if (totalSeconds >= 5) {
      saveSession(totalSeconds, cyclesCompleted);
    }
    resetExercise();
  };

  // Timer interval for breathing phases
  useEffect(() => {
    if (!active) return;

    const timer = setInterval(() => {
      setTotalSeconds(prev => prev + 1);
      setPhaseSecondsLeft(prev => {
        if (prev <= 1) {
          // Transition to next phase
          const nextIdx = (phaseIdx + 1) % pattern.phases.length;
          setPhaseIdx(nextIdx);
          if (nextIdx === 0) {
            setCyclesCompleted(c => c + 1);
          }
          return pattern.phases[nextIdx].duration;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [active, phaseIdx, pattern]);

  return (
    <div className="fade-in-up page-shell">
      {/* Top Breadcrumb & Title */}
      <div className="page-header-row">
        <div className="page-header-block">
          <Link to="/tools" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-600)', fontSize: '0.85rem', fontWeight: 600, textDecoration: 'none', marginBottom: '0.5rem' }}>
            <ArrowLeft size={16} /> Back to Tools Hub
          </Link>
          <h1 className="page-title">Guided Breathing Exercises</h1>
          <p className="page-subtitle">
            Synchronize your breath to regulate your autonomic nervous system, decrease stress hormones, and regain calm focus.
          </p>
        </div>
      </div>

      {/* Companion Message — hidden during active breathing */}
      {!active && (
        <div style={{ marginBlock: '1rem' }}>
          <CompanionMessage
            text={getPageContext(
              companion.name,
              'breathing',
              companion.mood,
              {}
            )}
            type="tip"
            autoDismiss={0}
          />
        </div>
      )}

      {/* Pattern Selector Pills */}
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBlock: '1.25rem' }}>
        {Object.entries(PATTERNS).map(([key, pat]) => (
          <button
            key={key}
            type="button"
            className={`btn ${patternKey === key ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setPatternKey(key)}
            style={{ fontSize: '0.9rem', padding: '0.5rem 1rem' }}
          >
            <span>{pat.name}</span>
          </button>
        ))}
      </div>

      <div className="glass-card" style={{ padding: '2rem 1.5rem', textAlign: 'center', maxWidth: '680px', marginInline: 'auto' }}>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '2rem' }}>
          {pattern.desc}
        </p>

        {/* Breathing Animated Circle */}
        <div style={{ 
          height: '280px', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          position: 'relative',
          marginBlock: '1rem' 
        }}>
          {/* Background pulse halo */}
          <div 
            style={{
              position: 'absolute',
              width: '180px',
              height: '180px',
              borderRadius: '50%',
              backgroundColor: currentPhase.color,
              opacity: 0.15,
              transform: `scale(${currentPhase.scale * 1.15})`,
              transition: `transform ${currentPhase.duration}s ease-in-out, background-color 1s ease`
            }}
          />

          {/* Primary animated circle */}
          <div
            style={{
              width: '180px',
              height: '180px',
              borderRadius: '50%',
              backgroundColor: currentPhase.color,
              boxShadow: `0 0 40px ${currentPhase.color}66`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              transform: `scale(${currentPhase.scale})`,
              transition: `transform ${currentPhase.duration}s ease-in-out, background-color 1s ease`,
              cursor: 'pointer'
            }}
            onClick={handleTogglePlay}
          >
            <span style={{ fontSize: '1.2rem', fontWeight: 800, letterSpacing: '0.05em', textShadow: '0 1px 3px rgba(0,0,0,0.3)' }}>
              {currentPhase.name.toUpperCase()}
            </span>
            <span style={{ fontSize: '2.5rem', fontWeight: 900, textShadow: '0 1px 3px rgba(0,0,0,0.3)' }}>
              {phaseSecondsLeft}s
            </span>
            <span style={{ fontSize: '0.75rem', opacity: 0.9, marginTop: '0.2rem', fontWeight: 600 }}>
              {currentPhase.label}
            </span>
          </div>
        </div>

        {/* Saved feedback message */}
        {savedMessage && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-600)', background: 'var(--primary-100)', padding: '0.4rem 0.9rem', borderRadius: 'var(--radius-full)', fontSize: '0.85rem', fontWeight: 700, marginBottom: '1rem' }}>
            <CheckCircle size={16} />
            <span>{savedMessage}</span>
          </div>
        )}

        {/* Counters Row */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '2.5rem', marginBlock: '1.5rem', borderTop: '1px solid var(--glass-border)', borderBottom: '1px solid var(--glass-border)', paddingBlock: '1rem' }}>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Cycles</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>{cyclesCompleted}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Duration</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {Math.floor(totalSeconds / 60)}:{String(totalSeconds % 60).padStart(2, '0')}
            </div>
          </div>
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem' }}>
          <button 
            className={`btn ${active ? 'btn-secondary' : 'btn-primary'}`} 
            onClick={handleTogglePlay}
            style={{ minWidth: '140px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
          >
            {active ? (
              <>
                <Pause size={18} />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play size={18} />
                <span>{totalSeconds > 0 ? 'Resume' : 'Start'}</span>
              </>
            )}
          </button>

          <button 
            className="btn btn-secondary" 
            onClick={handleReset}
            disabled={totalSeconds === 0}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <RotateCcw size={16} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* User Stats Card */}
      <div className="glass-card" style={{ maxWidth: '680px', marginInline: 'auto', marginTop: '1.5rem', padding: '1.25rem 1.5rem', display: 'flex', justifyContent: 'space-around', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Award size={24} style={{ color: 'var(--primary-500)' }} />
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Breathing Sessions</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>{stats.total_sessions} sessions</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Clock size={24} style={{ color: 'var(--accent-400)' }} />
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Calm Minutes</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>{stats.total_minutes} minutes</div>
          </div>
        </div>
      </div>
    </div>
  );
}
export default Breathing;

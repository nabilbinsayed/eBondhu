import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Play, Pause, RotateCcw, Compass, Sparkles, BookOpen, ArrowLeft } from 'lucide-react';
import { MEDITATION_SCRIPTS, getScriptById, scriptTotalSeconds } from '../utils/meditationScripts.js';
import { trackEvent } from '../services/telemetry';
import { usePostCoreAction } from '../hooks/usePostCoreAction';
import { ProfilingPrompt } from '../components/ProfilingPrompt';
import { EmaPrompt } from '../components/EmaPrompt';
import Toast from '../components/Toast';
import { useCompanion } from '../context/CompanionContext';
import { CompanionMessage } from '../components/CompanionMessage';
import { getPageContext } from '../utils/companionDialogue';

const BREATH_PHASE_SECONDS = 4;

export function Meditation() {
  const companion = useCompanion();
  const [selectedScriptId, setSelectedScriptId] = useState(MEDITATION_SCRIPTS[0].id);
  const [freeDuration, setFreeDuration] = useState(5); // 5, 10, 15 mins
  const [timeLeft, setTimeLeft] = useState(scriptTotalSeconds(MEDITATION_SCRIPTS[0]));
  const [isActive, setIsActive] = useState(false);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [toast, setToast] = useState(null);


  // Breathing box states
  const [breathPhase, setBreathPhase] = useState('Calm'); // Calm, Inhale, Hold, Exhale
  const [breathSeconds, setBreathSeconds] = useState(0);

  const countdownRef = useRef(null);
  const breathingRef = useRef(null);
  const post = usePostCoreAction();

  const currentScript = getScriptById(selectedScriptId);
  const totalSeconds = scriptTotalSeconds(currentScript);
  const elapsed = totalSeconds - timeLeft;
  const currentPhrase = currentScript.phrases[phraseIndex] || currentScript.phrases[0];

  const resetMeditation = useCallback(() => {
    setIsActive(false);
    clearInterval(countdownRef.current);
    clearInterval(breathingRef.current);
    setTimeLeft(totalSeconds);
    setBreathPhase('Calm');
    setBreathSeconds(0);
    setPhraseIndex(0);
  }, [totalSeconds]);

  // Reset when the script changes
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    resetMeditation();
  }, [selectedScriptId, resetMeditation]);

  // Main countdown + phrase ticker
  useEffect(() => {
    if (!isActive) {
      clearInterval(countdownRef.current);
      clearInterval(breathingRef.current);
      return undefined;
    }

    // Start Box Breathing: Inhale -> Hold -> Exhale
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBreathPhase('Inhale');
    setBreathSeconds(BREATH_PHASE_SECONDS);

    let phase = 'inhale';
    let sec = BREATH_PHASE_SECONDS;

    breathingRef.current = setInterval(() => {
      sec -= 1;
      if (sec <= 0) {
        if (phase === 'inhale') {
          phase = 'hold';
          setBreathPhase('Hold');
        } else if (phase === 'hold') {
          phase = 'exhale';
          setBreathPhase('Exhale');
        } else {
          phase = 'inhale';
          setBreathPhase('Inhale');
        }
        sec = BREATH_PHASE_SECONDS;
      }
      setBreathSeconds(sec);
    }, 1000);

    // Track per-phrase elapsed time so we know when to advance
    countdownRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(countdownRef.current);
          clearInterval(breathingRef.current);
          setIsActive(false);
          setBreathPhase('Calm');
          setBreathSeconds(0);
          setPhraseIndex(0);
          trackEvent('meditation_complete', {
            script_id: currentScript.id,
            minutes: Math.round(totalSeconds / 60)
          });
          trackEvent('meditation_minutes_logged', { minutes: Math.round(totalSeconds / 60) });
          post.onActionComplete('meditation_complete');
          setToast({ text: 'Meditation complete. Peace is inside you.', tone: 'success' });
          return 0;
        }
        
        const nextTime = prev - 1;
        const elapsedTotal = totalSeconds - nextTime;
        
        setPhraseIndex((prevIdx) => {
          let idx = prevIdx;
          let consumed = scriptTotalSeconds({ phrases: currentScript.phrases.slice(0, idx) });
          const target = consumed + currentScript.phrases[idx].seconds;
          if (elapsedTotal >= target) {
            idx = Math.min(idx + 1, currentScript.phrases.length - 1);
          }
          return idx;
        });

        return nextTime;
      });
    }, 1000);

    return () => {
      clearInterval(countdownRef.current);
      clearInterval(breathingRef.current);
    };
  }, [isActive, currentScript]);

  const getBreathingScale = () => {
    if (!isActive) return 1.0;
    if (breathPhase === 'Inhale') {
      const progress = (BREATH_PHASE_SECONDS - breathSeconds) / BREATH_PHASE_SECONDS;
      return 1.0 + progress * 0.8;
    }
    if (breathPhase === 'Hold') return 1.8;
    if (breathPhase === 'Exhale') {
      const progress = (BREATH_PHASE_SECONDS - breathSeconds) / BREATH_PHASE_SECONDS;
      return 1.8 - progress * 0.8;
    }
    return 1.0;
  };

  const formatTime = (seconds) => {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const phraseProgress = currentPhrase
    ? Math.min(elapsed / currentPhrase.seconds, 1)
    : 0;

  return (
    <div className="fade-in-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <div>
        <Link to="/tools" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-600)', fontSize: '0.85rem', fontWeight: 600, textDecoration: 'none', marginBottom: '0.5rem' }}>
          <ArrowLeft size={16} /> Back to Tools Hub
        </Link>
        <h1 style={{ fontSize: 'var(--fs-h1)' }}>Guided Meditation</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Choose a guided script and follow along. The breathing circle stays with you while phrases rotate on screen.
        </p>
      </div>

      {/* Companion Message — hidden during active meditation */}
      {!isActive && (
        <CompanionMessage
          text={getPageContext(
            companion.name,
            'meditation',
            companion.mood,
            { phase: timeLeft === 0 ? 'after' : 'before' }
          )}
          type="tip"
          autoDismiss={0}
        />
      )}

      {/* Script selector */}
      <div className="glass-card" style={{ padding: '2rem 2.25rem' }}>
        <div style={{ marginBottom: '1.25rem' }}>
          <h4 style={{ fontWeight: 700, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <BookOpen size={18} style={{ color: 'var(--primary-400)' }} />
            <span>Guided Sessions</span>
          </h4>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Select a mindfulness script below to begin your guided meditation.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
          {MEDITATION_SCRIPTS.map((s) => {
            const active = s.id === selectedScriptId;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedScriptId(s.id)}
                disabled={isActive}
                className={`glass-card ${active ? 'is-active-script' : ''}`}
                style={{
                  textAlign: 'left',
                  padding: '1.35rem 1.5rem',
                  cursor: isActive ? 'not-allowed' : 'pointer',
                  border: active ? '1.5px solid var(--primary-400)' : '1px solid var(--glass-border)',
                  background: active ? 'rgba(13, 148, 136, 0.08)' : 'var(--glass-light)',
                  color: 'var(--text-primary)',
                  opacity: isActive ? 0.6 : 1,
                  transition: 'all 0.2s ease',
                  boxShadow: active ? '0 4px 20px rgba(13, 148, 136, 0.12)' : 'none'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                  <strong style={{ fontSize: '1rem', fontWeight: 700 }}>{s.title}</strong>
                  <span 
                    style={{ 
                      fontSize: '0.75rem', 
                      fontWeight: 600, 
                      padding: '0.2rem 0.6rem', 
                      borderRadius: 'var(--radius-full)', 
                      background: active ? 'rgba(13, 148, 136, 0.15)' : 'var(--glass-border)',
                      color: active ? 'var(--primary-400)' : 'var(--text-secondary)',
                      flexShrink: 0
                    }}
                  >
                    {s.durationLabel}
                  </span>
                </div>
                <p style={{ fontSize: '0.875rem', marginTop: '0.6rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  {s.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="page-split-grid">

        {/* LEFT COLUMN: Breathing Widget + Phrase Ticker */}
        <div className="glass-card breathing-widget">
          {/* Phrase ticker */}
          <div className="meditation-phrase" aria-live="polite">
            <span className="meditation-phrase-text">
              {isActive ? currentPhrase.text : `Press Start to begin — ${currentScript.title}.`}
            </span>
            {isActive && (
              <div className="meditation-phrase-bar">
                <div
                  className="meditation-phrase-bar-fill"
                  style={{ width: `${Math.round(phraseProgress * 100)}%` }}
                />
              </div>
            )}
          </div>

          <div className="breathing-circle-outer">
            <div
              className="breathing-circle-inner flex-center"
              style={{
                transform: `scale(${getBreathingScale()})`,
                transition: isActive ? 'transform 1s linear' : 'transform 0.5s ease'
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem' }}>
                <span style={{ fontSize: '1.25rem', fontWeight: 800, letterSpacing: '0.04em' }}>{breathPhase}</span>
                {isActive && <span style={{ fontSize: '0.85rem', opacity: 0.85 }}>{breathSeconds}s</span>}
              </div>
            </div>
          </div>

          <div className="meditation-time">
            {formatTime(timeLeft)}
          </div>

          {/* Controls */}
          <div className="meditation-controls">
            <button
              className="btn btn-secondary"
              style={{ padding: '0.75rem', borderRadius: '50%' }}
              onClick={resetMeditation}
            >
              <RotateCcw size={20} />
            </button>

            <button
              className="btn btn-primary"
              style={{ padding: '0.75rem 2.5rem', gap: '0.5rem' }}
              onClick={() => setIsActive((a) => !a)}
            >
              {isActive ? <Pause size={20} /> : <Play size={20} />}
              <span>{isActive ? 'Pause Guide' : 'Start Guide'}</span>
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Free Mode + Tips */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Mindfulness Helper</h2>

          {/* Free-mode duration selector */}
          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <h4 style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Compass size={16} style={{ color: 'var(--primary-400)' }} />
              <span>Free Mode Duration</span>
            </h4>
            <div style={{ display: 'flex', gap: '0.5rem', background: 'var(--bg-surface)', padding: '0.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
              {[5, 10, 15].map((m) => (
                <button
                  key={m}
                  onClick={() => setFreeDuration(m)}
                  className="btn btn-secondary"
                  style={{
                    flex: 1,
                    padding: '0.35rem',
                    fontSize: '0.85rem',
                    borderRadius: 'var(--radius-md)',
                    border: freeDuration === m ? '1px solid rgba(13, 148, 136, 0.3)' : 'none',
                    background: freeDuration === m ? 'rgba(13, 148, 136, 0.12)' : 'transparent',
                    color: freeDuration === m ? 'var(--primary-400)' : 'var(--text-secondary)',
                    fontWeight: freeDuration === m ? 700 : 500
                  }}
                  disabled={isActive}
                >
                  {m} Min
                </button>
              ))}
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>
              Free mode runs a silent timer at {freeDuration} minutes. Use a guided script above for a structured sit.
            </p>
          </div>

          {/* Tips card */}
          <div className="glass-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h4 style={{ fontWeight: 700, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sparkles size={16} style={{ color: 'var(--accent-400)' }} />
              <span>Breathing Guide Instructions</span>
            </h4>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', paddingLeft: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              <li style={{ listStyleType: 'decimal', marginLeft: '1rem' }}>Find a comfortable seated posture, hands relaxed on knees.</li>
              <li style={{ listStyleType: 'decimal', marginLeft: '1rem' }}>Inhale through your nose as the circle expands.</li>
              <li style={{ listStyleType: 'decimal', marginLeft: '1rem' }}>Hold your breath quietly as the circle remains steady.</li>
              <li style={{ listStyleType: 'decimal', marginLeft: '1rem' }}>Exhale slowly as the circle contracts. Repeat.</li>
            </ul>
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

export default Meditation;

// EmaPrompt — a bottom-sheet style micro-prompt that appears right after a
// core loop finishes (Pomodoro complete, meditation complete, etc.). The
// user can answer (0–4) or skip. Server enforces the daily cap and the
// 45-minute cooldown; the client just renders.

import { X, Activity } from 'lucide-react';

export function EmaPrompt({ prompt, triggerEventType, onSubmit, onClose }) {
  if (!prompt) return null;
  const SCALE = [
    { n: 0, emoji: '😶' },
    { n: 1, emoji: '🙂' },
    { n: 2, emoji: '😊' },
    { n: 3, emoji: '😄' },
    { n: 4, emoji: '🤩' }
  ];
  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="glass-card modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '420px', width: '92%', padding: '1.25rem' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <Activity size={16} style={{ color: 'var(--primary-400)' }} />
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            After {triggerEventType?.replace(/_/g, ' ')}
          </span>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Dismiss" style={{ marginLeft: 'auto', padding: '0.25rem' }}>
            <X size={16} />
          </button>
        </div>
        <p style={{ fontSize: '0.95rem', fontWeight: 600, margin: '0.5rem 0 1rem' }}>
          {prompt}
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.5rem' }}>
          {SCALE.map(opt => (
            <button
              key={opt.n}
              type="button"
              className="mood-btn"
              onClick={() => onSubmit({ value: opt.n, skipped: false })}
              aria-label={`Score ${opt.n}`}
            >
              <span style={{ fontSize: '1.5rem' }}>{opt.emoji}</span>
            </button>
          ))}
        </div>
        <button className="btn btn-ghost" style={{ width: '100%', marginTop: '0.75rem' }} onClick={() => onSubmit({ value: null, skipped: true })}>
          Skip
        </button>
      </div>
    </div>
  );
}

// ProfilingPrompt — one-question micro-survey that the queue picker surfaces
// after a core-loop action. The user can answer quickly (0–4 scale buttons)
// or dismiss. We always submit so the queue remembers they saw it; the
// server stores the answer regardless.

import { useEffect, useState } from 'react';
import { X, Sparkles } from 'lucide-react';

export function ProfilingPrompt({ question, meta, onSubmit, onClose }) {
  const [value, setValue] = useState(null);

  // If the question changes (rare — the hook reloads after answer), reset.
  useEffect(() => { setValue(null); }, [question && question.q_key]);

  if (!question) return null;

  const SCALE = [
    { n: 0, label: 'Not at all' },
    { n: 1, label: 'A little' },
    { n: 2, label: 'Moderate' },
    { n: 3, label: 'Quite a bit' },
    { n: 4, label: 'A lot' }
  ];

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="glass-card modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '420px', width: '92%', padding: '1.5rem' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <Sparkles size={16} style={{ color: 'var(--accent-400)' }} />
          <h3 style={{ fontWeight: 700, fontSize: '1rem', flex: 1 }}>
            Quick check-in ({meta?.totalAnswered || 0}/{meta?.totalAvailable || '?'})
          </h3>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Dismiss" style={{ padding: '0.25rem' }}>
            <X size={16} />
          </button>
        </div>
        <p style={{ fontSize: '0.95rem', fontWeight: 600, margin: '0.5rem 0 1rem' }}>
          {question.text}
        </p>
        {question.subtext && (
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0 0 1rem' }}>
            {question.subtext}
          </p>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.4rem' }}>
          {SCALE.map(opt => (
            <button
              key={opt.n}
              type="button"
              className={`btn ${value === opt.n ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '0.5rem 0.25rem', fontSize: '0.8rem', flexDirection: 'column', gap: '0.15rem' }}
              onClick={() => setValue(opt.n)}
              aria-pressed={value === opt.n}
            >
              <span style={{ fontWeight: 700 }}>{opt.n}</span>
              <span style={{ fontSize: '0.65rem', opacity: 0.85 }}>{opt.label}</span>
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
          <button className="btn btn-ghost" style={{ flex: 1 }} onClick={onClose}>
            Later
          </button>
          <button
            className="btn btn-primary"
            style={{ flex: 1 }}
            disabled={value == null}
            onClick={() => onSubmit(question.q_key, value)}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

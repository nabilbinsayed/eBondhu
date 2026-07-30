import { useEffect, useState } from 'react';
import { X, Sparkles, CheckCircle2 } from 'lucide-react';

export function ProfilingPrompt({ question, meta, onSubmit, onClose }) {
  const [value, setValue] = useState(null);

  const qKey = question?.key || question?.q_key;

  // Always derive the displayed question from `label` (the short topic name)
  // and `prompt` (the server-built question sentence). `helper` is strictly
  // the muted hint line — it must NEVER appear as the bold title, which
  // would make both lines show identical text.
  const topicLabel = question?.label || null;   // e.g. "Habit consistency"
  const questionTitle =                          // e.g. "How consistent are your healthy daily habits?"
    (question?.prompt && question.prompt !== question?.helper)
      ? question.prompt
      : question?.text ||
        (topicLabel
          ? topicLabel.includes('?')
            ? topicLabel
            : `How would you rate your ${topicLabel.toLowerCase()}?`
          : 'Quick Check-in');
  const questionSubtext = question?.helper || question?.subtext || null;

  useEffect(() => { setValue(null); }, [qKey]);

  if (!question) return null;

  const SCALE = [
    { n: 0, label: 'Not at all' },
    { n: 1, label: 'A little' },
    { n: 2, label: 'Moderate' },
    { n: 3, label: 'Quite a bit' },
    { n: 4, label: 'A lot' }
  ];

  const totalAnswered = meta?.totalAnswered || 0;
  const totalAvailable = meta?.totalAvailable || 12;
  const progressPercent = Math.min(100, Math.round((totalAnswered / (totalAvailable || 1)) * 100));

  return (
    <div 
      className="modal-overlay" 
      role="dialog" 
      aria-modal="true" 
      onClick={onClose} 
      style={{ backdropFilter: 'blur(6px)', background: 'rgba(0, 0, 0, 0.45)' }}
    >
      <div
        className="glass-card modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '480px',
          width: '92%',
          padding: '1.75rem',
          borderRadius: 'var(--radius-xl)',
          boxShadow: '0 24px 48px rgba(0, 0, 0, 0.2)',
          border: '1px solid var(--glass-border)',
          background: 'var(--bg-elevated)',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        {/* Progress Bar Top Indicator */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '4px', background: 'var(--glass-border)' }}>
          <div style={{ height: '100%', width: `${progressPercent}%`, background: 'var(--primary-500)' }} />
        </div>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{ padding: '0.4rem', borderRadius: 'var(--radius-md)', background: 'var(--primary-100)', color: 'var(--primary-600)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Sparkles size={16} />
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary-600)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Quick Check-in
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Question {totalAnswered + 1} of {totalAvailable}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Dismiss"
            style={{ borderRadius: '50%', width: '32px', height: '32px', padding: 0 }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Question Text */}
        <div style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.45, margin: 0 }}>
            {questionTitle}
          </h3>
          {questionSubtext && (
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.35rem', margin: 0, lineHeight: 1.4 }}>
              {questionSubtext}
            </p>
          )}
        </div>

        {/* 5 Rating Option Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.5rem', marginBottom: '1.5rem' }}>
          {SCALE.map(opt => {
            const isSelected = value === opt.n;
            return (
              <button
                key={opt.n}
                type="button"
                onClick={() => setValue(opt.n)}
                aria-pressed={isSelected}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0.75rem 0.25rem',
                  borderRadius: 'var(--radius-lg)',
                  border: isSelected ? '2px solid var(--primary-500)' : '1px solid var(--glass-border)',
                  background: isSelected ? 'var(--primary-100)' : 'var(--bg-surface)',
                  color: isSelected ? 'var(--primary-700)' : 'var(--text-primary)',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  boxShadow: isSelected ? '0 4px 12px rgba(13, 148, 136, 0.18)' : 'none',
                  transform: isSelected ? 'translateY(-2px)' : 'none'
                }}
              >
                <span style={{ fontSize: '1.15rem', fontWeight: 800, lineHeight: 1, marginBottom: '0.35rem' }}>
                  {opt.n}
                </span>
                <span style={{ fontSize: '0.68rem', fontWeight: isSelected ? 700 : 500, lineHeight: 1.2, textAlign: 'center', opacity: isSelected ? 1 : 0.85 }}>
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Footer Action Buttons */}
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flex: 1, padding: '0.65rem 1rem', fontSize: '0.88rem', fontWeight: 600 }}
            onClick={onClose}
          >
            Later
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{
              flex: 1.5,
              padding: '0.65rem 1rem',
              fontSize: '0.88rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem'
            }}
            disabled={value == null}
            onClick={() => onSubmit(qKey, value)}
          >
            <CheckCircle2 size={16} />
            <span>Save Answer</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProfilingPrompt;

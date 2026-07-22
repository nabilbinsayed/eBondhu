// WeeklySync — shows the current week's clinical scale (PHQ-9 / GAD-7 / PSS
// in rotation). The user submits a short form once a week; the data feeds
// the state engine and the export report. This component lives on the
// Dashboard so it's never more than one click away, but it only nudges the
// user when the scale hasn't been answered yet this week.

import { useEffect, useState, useCallback } from 'react';
import { ClipboardList, CheckCircle2, ChevronRight } from 'lucide-react';
import { api } from '../services/api';

const SCALE_LABELS = {
  phq9: { title: 'PHQ-9', subtitle: 'Mood & depression check', tagline: 'How often have you been bothered by the following over the last 2 weeks?' },
  gad7: { title: 'GAD-7', subtitle: 'Anxiety check', tagline: 'How often have you been bothered by the following over the last 2 weeks?' },
  pss:  { title: 'PSS-10', subtitle: 'Perceived stress', tagline: 'In the last month, how often have you felt…' }
};

const OPTIONS = [
  { n: 0, label: 'Not at all' },
  { n: 1, label: 'Several days' },
  { n: 2, label: 'More than half the days' },
  { n: 3, label: 'Nearly every day' }
];

export function WeeklySync() {
  const [week, setWeek] = useState(null); // { weekStart, scaleKey, questions, answered }
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const data = await api.get('/api/scales/this-week');
      setWeek(data);
      setAnswers({});
      setResult(null);
      setError(null);
    } catch (e) {
      setError(e.message || 'Could not load weekly check-in');
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  if (error) {
    return (
      <div className="glass-card" style={{ padding: '1rem' }}>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          Weekly check-in unavailable.
        </p>
      </div>
    );
  }
  if (!week) return null;

  const meta = SCALE_LABELS[week.scaleKey] || { title: week.scaleKey, subtitle: '', tagline: '' };
  const done = !!week.answered;

  if (done && !open) {
    return (
      <div className="glass-card" style={{ padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <CheckCircle2 size={18} style={{ color: 'var(--accent-400)' }} />
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>
            This week's {meta.title} is done
          </p>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {meta.subtitle} · total {week.answered.total} · {week.answered.severity}
          </p>
        </div>
        <button className="btn btn-ghost" onClick={() => setOpen(true)} style={{ fontSize: '0.75rem' }}>
          Review
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="glass-card" style={{ padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <ClipboardList size={18} style={{ color: 'var(--primary-400)' }} />
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>
            Weekly wind-down · {meta.title}
          </p>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {meta.subtitle} · {week.questions.length} quick questions
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setOpen(true)} style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          Start <ChevronRight size={14} />
        </button>
      </div>
    );
  }

  const submit = async () => {
    const ordered = week.questions.map((_, i) => answers[i] ?? 0);
    if (ordered.some(v => v == null)) return;
    setSubmitting(true);
    try {
      const r = await api.post('/api/scales/answer', { scaleKey: week.scaleKey, answers: ordered });
      setResult(r);
      // Refresh so the next render shows the "done" card.
      await refresh();
    } catch (e) {
      setError(e.message || 'Submit failed');
    } finally {
      setSubmitting(false);
    }
  };

  const totalAnswered = Object.keys(answers).length;
  const allAnswered = totalAnswered === week.questions.length;

  return (
    <div className="glass-card" style={{ padding: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
        <div>
          <h4 style={{ fontWeight: 700, fontSize: '1rem' }}>{meta.title} — {meta.subtitle}</h4>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{meta.tagline}</p>
        </div>
        <button className="btn btn-ghost" onClick={() => setOpen(false)} style={{ fontSize: '0.75rem' }}>
          Close
        </button>
      </div>

      {result ? (
        <div style={{ padding: '0.75rem', background: 'var(--bg-surface)', borderRadius: 'var(--radius-md)' }}>
          <p style={{ fontSize: '0.95rem', fontWeight: 600 }}>
            Thanks — total {result.total} · {result.severity}
          </p>
          {result.label && (
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{result.label}</p>
          )}
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginTop: '0.5rem' }}>
            {week.questions.map((q, i) => (
              <div key={i}>
                <p style={{ fontSize: '0.85rem', fontWeight: 500, marginBottom: '0.4rem', lineHeight: 1.35 }}>
                  {i + 1}. {typeof q === 'string' ? q : q.text}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '0.35rem' }}>
                  {OPTIONS.map(o => (
                    <button
                      key={o.n}
                      type="button"
                      className={`btn ${answers[i] === o.n ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '0.4rem 0.5rem', fontSize: '0.72rem', whiteSpace: 'normal', textAlign: 'center', lineHeight: 1.2 }}
                      onClick={() => setAnswers(prev => ({ ...prev, [i]: o.n }))}
                    >
                      <span style={{ fontWeight: 700, marginRight: '0.25rem' }}>{o.n}</span>
                      <span>{o.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
            <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setOpen(false)}>Cancel</button>
            <button
              className="btn btn-primary"
              style={{ flex: 1 }}
              disabled={!allAnswered || submitting}
              onClick={submit}
            >
              {submitting ? 'Saving…' : `Submit (${totalAnswered}/${week.questions.length})`}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default WeeklySync;

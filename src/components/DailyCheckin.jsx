// Adaptive daily check-in card.
//
// Reads the next question from /api/checkins/next (server-side engine), lets
// the user pick a 0–4 value, posts the answer, and either shows the next
// question or the day's recommendation. After posting, nudges
// MentalStateContext to refresh so the Mascot copy and dashboard update.

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMentalState } from '../context/MentalStateContext';
import { api } from '../services/api';
import { trackEvent } from '../services/telemetry';
import { Sparkles, ArrowRight, CheckCircle2, Frown, Angry, Meh, Smile, Laugh } from 'lucide-react';

const ANSWER_CHOICES = [
  { val: 0, icon: <Frown size={20} />, label: 'Very low' },
  { val: 1, icon: <Angry size={20} />, label: 'Low' },
  { val: 2, icon: <Meh size={20} />, label: 'Okay' },
  { val: 3, icon: <Smile size={20} />, label: 'Good' },
  { val: 4, icon: <Laugh size={20} />, label: 'Strong' }
];

export function DailyCheckin() {
  const mental = useMentalState();
  const navigate = useNavigate();
  const [payload, setPayload] = useState({ loading: true, error: null });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.get('/api/checkins/next');
      setPayload({ loading: false, error: null, ...data });
    } catch (err) {
      // Non-fatal: card just hides if the server is unreachable.
      setPayload({ loading: false, error: err });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function answer(value) {
    if (!payload.question || submitting) return;
    setSubmitting(true);
    try {
      const data = await api.post('/api/checkins', {
        questionId: payload.question.id,
        domain: payload.question.domain,
        value
      });
      setPayload({ loading: false, ...data.next, question: data.next.question });
      trackEvent('daily_checkin_answer', {
        questionId: payload.question.id,
        domain: payload.question.domain,
        severity: payload.question.severity,
        value
      });
      // Refresh the mascot's view of the user so the dashboard updates too.
      mental.refresh && mental.refresh();
    } catch {
      // Keep the question visible so the user can retry.
    } finally {
      setSubmitting(false);
    }
  }

  if (payload.loading) return null;
  if (payload.error) return null;

  // Daily cap reached — show a soft recommendation card instead.
  if (payload.done) {
    const rec = payload.recommendation || {};
    return (
      <div className="glass-card dashboard-card" data-tone="encourage">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <CheckCircle2 size={16} style={{ color: 'var(--accent-400)' }} />
          <h4 style={{ fontWeight: 700, fontSize: '0.95rem' }}>Today's check-ins complete</h4>
        </div>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: rec.route ? '0.75rem' : 0 }}>
          {rec.copy || "That's enough for today — see you tomorrow."}
        </p>
        {rec.route && (
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.8rem', padding: '0.4rem 0.85rem', gap: '0.35rem' }}
            onClick={() => navigate(rec.route)}
          >
            <span>Try it now</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    );
  }

  const q = payload.question;
  if (!q) return null;

  return (
    <div className="glass-card dashboard-card" data-tone="checkin">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
        <Sparkles size={16} style={{ color: 'var(--accent-400)' }} />
        <h4 style={{ fontWeight: 700, fontSize: '0.95rem' }}>Bondhu's quick check-in</h4>
        <span style={{ marginInlineStart: 'auto', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
          {payload.asked}/4 today
        </span>
      </div>
      <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '0.85rem' }}>
        {q.text}
      </p>
      <div className="mood-check-container" style={{ gap: '0.4rem' }}>
        {ANSWER_CHOICES.map((c) => (
          <button
            key={c.val}
            type="button"
            className="mood-btn"
            disabled={submitting}
            onClick={() => answer(c.val)}
            aria-label={`${c.label} — for: ${q.text}`}
            style={{ opacity: submitting ? 0.6 : 1 }}
          >
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{c.icon}</span>
            <span style={{ fontSize: '0.7rem', fontWeight: 500, marginTop: '0.15rem' }}>{c.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default DailyCheckin;
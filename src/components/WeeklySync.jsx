// WeeklySync — clean dashboard teaser card that routes directly to the dedicated /assessment page.
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, CheckCircle2, ChevronRight, ExternalLink } from 'lucide-react';
import { api } from '../services/api';

const SCALE_LABELS = {
  phq9: { title: 'PHQ-9', subtitle: 'Mood & depression screening', tagline: 'Over the last 2 weeks' },
  gad7: { title: 'GAD-7', subtitle: 'Anxiety symptom evaluation', tagline: 'Over the last 2 weeks' },
  pss:  { title: 'PSS-10', subtitle: 'Perceived stress measurement', tagline: 'In the last month' }
};

export function WeeklySync() {
  const navigate = useNavigate();
  const [week, setWeek] = useState(null);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const data = await api.get('/api/scales/this-week');
      setWeek(data);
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
          Clinical check-in currently unavailable.
        </p>
      </div>
    );
  }
  if (!week) return null;

  const scaleKey = (week.scaleKey || 'pss').toLowerCase();
  const meta = SCALE_LABELS[scaleKey] || { title: week.scaleKey, subtitle: 'Clinical evaluation', tagline: '' };
  const done = !!week.answered;

  const openAssessmentPage = () => {
    navigate(`/assessment?scale=${scaleKey}`);
  };

  if (done) {
    return (
      <div className="glass-card" style={{ padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <CheckCircle2 size={20} style={{ color: 'var(--success)' }} />
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: '0.9rem', fontWeight: 700 }}>
            This Week's Clinical Evaluation ({meta.title}) Completed
          </p>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Score: {week.answered.total} pts · Severity: <strong style={{ textTransform: 'capitalize' }}>{week.answered.severity}</strong>
          </p>
        </div>
        <button 
          type="button" 
          className="btn btn-secondary btn-sm" 
          onClick={openAssessmentPage} 
          style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
        >
          <span>View Report</span>
          <ExternalLink size={14} />
        </button>
      </div>
    );
  }

  return (
    <div className="glass-card" style={{ padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
      <ClipboardList size={20} style={{ color: 'var(--primary-400)' }} />
      <div style={{ flex: 1 }}>
        <p style={{ fontSize: '0.9rem', fontWeight: 700 }}>
          Clinical Assessment Scheduled · {meta.title}
        </p>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          {meta.subtitle} · {week.questions.length} standardized questions
        </p>
      </div>
      <button 
        type="button" 
        className="btn btn-primary btn-sm" 
        onClick={openAssessmentPage} 
        style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
      >
        <span>Start Evaluation</span>
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

export default WeeklySync;

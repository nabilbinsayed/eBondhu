import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  ClipboardList, 
  CheckCircle2, 
  ShieldCheck, 
  Activity, 
  AlertCircle, 
  HelpCircle,
  Brain,
  Sparkles,
  ArrowRight,
  RotateCcw
} from 'lucide-react';
import { api } from '../services/api';
import { trackEvent } from '../services/telemetry';
import Toast from '../components/Toast';
import CrisisSupportCard from '../components/CrisisSupportCard';

function isHighSeverity(scaleKey, total, severity) {
  if (total == null && !severity) return false;
  const sevLower = (severity || '').toLowerCase();
  if (sevLower.includes('severe') || sevLower.includes('high stress') || sevLower.includes('critical')) {
    return true;
  }
  const key = (scaleKey || '').toLowerCase();
  if (key === 'phq9' && total >= 15) return true;
  if (key === 'gad7' && total >= 15) return true;
  if (key === 'pss' && total >= 27) return true;
  return false;
}

const SCALES = {
  pss: {
    key: 'pss',
    title: 'PSS-10',
    name: 'Perceived Stress Scale',
    timeframe: 'In the last month, how often have you felt…',
    description: 'The Perceived Stress Scale (PSS-10; Cohen et al., 1983) is a classic stress assessment instrument. It measures the degree to which situations in your life are appraised as stressful.',
    maxScore: 40,
    bands: [
      { range: '0 – 13', label: 'Low Stress', tone: 'success' },
      { range: '14 – 26', label: 'Moderate Stress', tone: 'warning' },
      { range: '27 – 40', label: 'High Stress', tone: 'danger' }
    ],
    options: [
      { n: 0, label: 'Never' },
      { n: 1, label: 'Almost never' },
      { n: 2, label: 'Sometimes' },
      { n: 3, label: 'Fairly often' },
      { n: 4, label: 'Very often' }
    ],
    questions: [
      'Been upset because of something that happened unexpectedly?',
      'Felt that you were unable to control the important things in your life?',
      'Felt nervous and stressed?',
      'Felt confident about your ability to handle your personal problems?',
      'Felt that things were going your way?',
      'Found that you could not cope with all the things you had to do?',
      'Been able to control irritations in your life?',
      'Felt that you were on top of things?',
      'Been angered because of things that happened that were outside of your control?',
      'Felt difficulties were piling up so high that you could not overcome them?'
    ]
  },
  phq9: {
    key: 'phq9',
    title: 'PHQ-9',
    name: 'Patient Health Questionnaire-9',
    timeframe: 'Over the last 2 weeks, how often have you been bothered by…',
    description: 'The PHQ-9 (Kroenke et al., 2001) is a validated 9-item clinical instrument used by medical professionals to screen for and monitor depression severity.',
    maxScore: 27,
    bands: [
      { range: '0 – 4', label: 'Minimal / None', tone: 'success' },
      { range: '5 – 9', label: 'Mild Depression', tone: 'info' },
      { range: '10 – 14', label: 'Moderate Depression', tone: 'warning' },
      { range: '15 – 19', label: 'Moderately Severe', tone: 'warning' },
      { range: '20 – 27', label: 'Severe Depression', tone: 'danger' }
    ],
    options: [
      { n: 0, label: 'Not at all' },
      { n: 1, label: 'Several days' },
      { n: 2, label: 'More than half the days' },
      { n: 3, label: 'Nearly every day' }
    ],
    questions: [
      'Little interest or pleasure in doing things',
      'Feeling down, depressed, or hopeless',
      'Trouble falling/staying asleep, or sleeping too much',
      'Feeling tired or having little energy',
      'Poor appetite or overeating',
      'Feeling bad about yourself — or that you are a failure',
      'Trouble concentrating on things',
      'Moving or speaking slowly — or being fidgety/restless',
      'Thoughts that you would be better off dead, or of hurting yourself'
    ]
  },
  gad7: {
    key: 'gad7',
    title: 'GAD-7',
    name: 'Generalized Anxiety Disorder-7',
    timeframe: 'Over the last 2 weeks, how often have you been bothered by…',
    description: 'The GAD-7 (Spitzer et al., 2006) is a 7-item clinical measurement tool designed to screen for generalized anxiety disorder and assess symptom severity.',
    maxScore: 21,
    bands: [
      { range: '0 – 4', label: 'Minimal Anxiety', tone: 'success' },
      { range: '5 – 9', label: 'Mild Anxiety', tone: 'info' },
      { range: '10 – 14', label: 'Moderate Anxiety', tone: 'warning' },
      { range: '15 – 21', label: 'Severe Anxiety', tone: 'danger' }
    ],
    options: [
      { n: 0, label: 'Not at all' },
      { n: 1, label: 'Several days' },
      { n: 2, label: 'More than half the days' },
      { n: 3, label: 'Nearly every day' }
    ],
    questions: [
      'Feeling nervous, anxious, or on edge',
      'Not being able to stop or control worrying',
      'Worrying too much about different things',
      'Trouble relaxing',
      'Being so restless that it is hard to sit still',
      'Becoming easily annoyed or irritable',
      'Feeling afraid as if something awful might happen'
    ]
  }
};

export function Assessment() {
  const [searchParams, setSearchParams] = useSearchParams();
  const scaleFromUrl = (searchParams.get('scale') || '').toLowerCase();
  
  const [activeScaleKey, setActiveScaleKey] = useState(SCALES[scaleFromUrl] ? scaleFromUrl : 'pss');
  const [thisWeekData, setThisWeekData] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [resultsByScale, setResultsByScale] = useState({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const activeScale = SCALES[activeScaleKey] || SCALES.pss;
  const result = resultsByScale[activeScaleKey] || null;

  const loadWeeklyData = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.get('/api/scales/this-week');
      setThisWeekData(data);
      if (data && data.scaleKey && SCALES[data.scaleKey.toLowerCase()]) {
        if (!scaleFromUrl) {
          setActiveScaleKey(data.scaleKey.toLowerCase());
        }
      }
      if (data && data.answeredByScale) {
        setResultsByScale(data.answeredByScale);
      } else if (data && data.answered && data.scaleKey) {
        setResultsByScale(prev => ({
          ...prev,
          [data.scaleKey.toLowerCase()]: data.answered
        }));
      }
    } catch (err) {
      console.error('Failed to load weekly scale:', err);
    } finally {
      setLoading(false);
    }
  }, [scaleFromUrl]);

  useEffect(() => {
    loadWeeklyData();
  }, [loadWeeklyData]);

  // Keep activeScaleKey in sync with URL scale parameter
  useEffect(() => {
    if (scaleFromUrl && SCALES[scaleFromUrl] && scaleFromUrl !== activeScaleKey) {
      setActiveScaleKey(scaleFromUrl);
      setAnswers({});
    }
  }, [scaleFromUrl, activeScaleKey]);

  const handleSelectScale = (key) => {
    setActiveScaleKey(key);
    setAnswers({});
    setSearchParams({ scale: key });
  };

  const handleAnswerSelect = (questionIndex, value) => {
    setAnswers(prev => ({ ...prev, [questionIndex]: value }));
  };

  const handleRetake = () => {
    setResultsByScale(prev => {
      const copy = { ...prev };
      delete copy[activeScaleKey];
      return copy;
    });
    setAnswers({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ordered = activeScale.questions.map((_, i) => answers[i]);
    if (ordered.some(v => v === undefined || v === null)) {
      setToast({ text: 'Please answer all questions before submitting.', tone: 'warning' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/api/scales/answer', {
        scaleKey: activeScale.key.toUpperCase(),
        answers: ordered
      });

      setResultsByScale(prev => ({
        ...prev,
        [activeScaleKey]: res
      }));
      setAnswers({});
      trackEvent('clinical_assessment_complete', {
        scale: activeScale.key,
        total: res.total,
        severity: res.severity
      });

      if (isHighSeverity(activeScale.key, res.total, res.severity)) {
        window.dispatchEvent(new CustomEvent('ebondhu-trigger-crisis', { detail: { source: 'assessment' } }));
        setToast({ text: 'Evaluation recorded. Please review the recommended support resources below.', tone: 'warning' });
      } else {
        setToast({ text: 'Medical evaluation recorded successfully.', tone: 'success' });
      }
    } catch (err) {
      console.error('Submission failed:', err);
      setToast({ text: err.message || 'Failed to submit evaluation.', tone: 'warning' });
    } finally {
      setSubmitting(false);
    }
  };

  const completedCount = Object.keys(answers).length;
  const totalQuestions = activeScale.questions.length;
  const progressPercent = Math.round((completedCount / totalQuestions) * 100);

  return (
    <div className="fade-in-up page-shell">
      {/* Page Header */}
      <div className="page-header-row">
        <div className="page-header-block">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
            <span className="badge badge-primary">
              <ShieldCheck size={14} />
              <span>Validated Psychometric Instrument</span>
            </span>
          </div>
          <h1 className="page-title">Clinical Assessment & Medical Evaluation</h1>
          <p className="page-subtitle">
            Formal measurement protocols (PSS-10, PHQ-9, GAD-7) designed to track psychological health metrics accurately in an isolated, professional evaluation environment.
          </p>
        </div>
      </div>

      {/* Scale Selector Segmented Control Tabs */}
      <div className="scale-tabs">
        {Object.values(SCALES).map(scale => {
          const res = resultsByScale[scale.key];
          const shortCategory = scale.key === 'pss' ? 'Stress' : scale.key === 'phq9' ? 'Depression' : 'Anxiety';
          return (
            <button
              key={scale.key}
              type="button"
              className={`scale-tab-btn ${activeScaleKey === scale.key ? 'is-active' : ''}`}
              onClick={() => handleSelectScale(scale.key)}
            >
              <span>{scale.title} · {shortCategory}</span>
              {res ? (
                <span className="scale-tab-badge">
                  <CheckCircle2 size={12} /> {res.total}/{scale.maxScore}
                </span>
              ) : (
                <span className="scale-tab-badge scale-tab-badge--pending">
                  {scale.questions.length} items
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 2-Column Responsive Layout */}
      <div className="assessment-layout">
        
        {/* Main Column: Scale Form / Result State */}
        <div className="glass-card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {/* Scale Intro Header */}
          <div style={{ borderBottom: '1px solid var(--glass-border)', paddingBottom: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ flex: 1, minWidth: '240px' }}>
                <h2 className="section-title-sm">
                  <Brain size={22} style={{ color: 'var(--primary-400)' }} />
                  <span>{activeScale.title} — {activeScale.name}</span>
                </h2>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.4rem', lineHeight: 1.6 }}>
                  {activeScale.description}
                </p>
                <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--primary-400)', marginTop: '0.5rem' }}>
                  Prompt Timeframe: &ldquo;{activeScale.timeframe}&rdquo;
                </p>
              </div>

              {/* Progress indicator */}
              {!result && (
                <div style={{ textAlign: 'right', minWidth: '140px' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                    {completedCount} of {totalQuestions} Answered ({progressPercent}%)
                  </span>
                  <div className="goal-progress-bar-container" style={{ height: '6px', marginTop: '0.4rem' }}>
                    <div className="goal-progress-bar" style={{ width: `${progressPercent}%` }} />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Result or Questions Form */}
          {result ? (
            <div className="fade-in-up" style={{ padding: '1.75rem', background: 'var(--glass-light)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--glass-border)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <CheckCircle2 size={28} style={{ color: 'var(--success)' }} />
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Assessment Completed</h3>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Your scores have been securely recorded into your medical telemetry baseline.
                  </p>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginTop: '0.5rem' }}>
                <div className="glass-card" style={{ padding: '1rem', textAlign: 'center' }}>
                  <span className="insights-hero__label">Total Score</span>
                  <div className="insights-hero__value">
                    {result.total} <small>/ {activeScale.maxScore}</small>
                  </div>
                </div>

                <div className="glass-card" style={{ padding: '1rem', textAlign: 'center' }}>
                  <span className="insights-hero__label">Severity Classification</span>
                  <div className="insights-hero__value" style={{ textTransform: 'capitalize', fontSize: '1.25rem' }}>
                    {result.severity || result.label}
                  </div>
                </div>
              </div>

              {isHighSeverity(activeScaleKey, result.total, result.severity) && (
                <CrisisSupportCard 
                  severity={result.severity || result.label} 
                  score={result.total} 
                  maxScore={activeScale.maxScore} 
                  scaleTitle={activeScale.title} 
                />
              )}

              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleRetake}
                >
                  <RotateCcw size={16} />
                  <span>Retake Evaluation</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {activeScale.questions.map((q, idx) => (
                  <div 
                    key={idx} 
                    className="glass-card" 
                    style={{ 
                      padding: '1.25rem 1.5rem', 
                      borderColor: answers[idx] !== undefined ? 'var(--primary-400)' : 'var(--glass-border)',
                      transition: 'border-color 0.2s ease'
                    }}
                  >
                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', marginBottom: '1rem' }}>
                      <span 
                        style={{ 
                          display: 'inline-flex', 
                          alignItems: 'center', 
                          justifyContent: 'center', 
                          width: '1.6rem', 
                          height: '1.6rem', 
                          borderRadius: '50%', 
                          background: answers[idx] !== undefined ? 'var(--primary-400)' : 'var(--glass-border)', 
                          color: answers[idx] !== undefined ? 'white' : 'var(--text-muted)',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          flexShrink: 0
                        }}
                      >
                        {idx + 1}
                      </span>
                      <p style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.5 }}>
                        {q}
                      </p>
                    </div>

                    {/* Proportional Grid for Options */}
                    <div 
                      role="radiogroup" 
                      aria-label={`Question ${idx + 1}: ${q}`}
                      className="scale-option-grid"
                    >
                      {activeScale.options.map(opt => (
                        <button
                          key={opt.n}
                          type="button"
                          className={`btn ${answers[idx] === opt.n ? 'btn-primary' : 'btn-secondary'}`}
                          style={{
                            padding: '0.6rem 0.75rem',
                            fontSize: '0.8rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.4rem',
                            textAlign: 'center'
                          }}
                          onClick={() => handleAnswerSelect(idx, opt.n)}
                          aria-pressed={answers[idx] === opt.n}
                        >
                          <span style={{ fontWeight: 800, opacity: 0.85 }}>{opt.n}</span>
                          <span>{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Action Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  {completedCount === totalQuestions 
                    ? '✓ All items answered. Ready for evaluation.' 
                    : `Answer remaining ${totalQuestions - completedCount} items to complete.`}
                </span>

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ padding: '0.75rem 2rem' }}
                  disabled={completedCount < totalQuestions || submitting}
                >
                  <CheckCircle2 size={18} />
                  <span>{submitting ? 'Processing Medical Score…' : `Submit Evaluation (${completedCount}/${totalQuestions})`}</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Sidebar Column: Scoring Reference & Weekly Telemetry Summary */}
        <div className="scale-sidebar">
          
          {/* Scoring Reference Card */}
          <div className="glass-card scale-info-card">
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
              <HelpCircle size={16} style={{ color: 'var(--primary-400)' }} />
              <span>{activeScale.title} Scoring Standard</span>
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Standardized interpretation thresholds used for {activeScale.name}:
            </p>
            <div className="scale-band-list">
              {activeScale.bands.map((b, i) => (
                <div key={i} className="scale-band-item">
                  <span className="scale-band-range" style={{ color: b.tone === 'danger' ? 'var(--danger)' : b.tone === 'warning' ? 'var(--warning)' : 'var(--primary-400)' }}>
                    {b.range}
                  </span>
                  <span className="scale-band-label">{b.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Weekly Status Summary Card */}
          <div className="glass-card scale-info-card">
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
              <Activity size={16} style={{ color: 'var(--primary-400)' }} />
              <span>Weekly Telemetry Status</span>
            </h3>
            <div className="summary-list">
              {Object.values(SCALES).map(s => {
                const res = resultsByScale[s.key];
                const isActive = activeScaleKey === s.key;
                return (
                  <div
                    key={s.key}
                    className={`summary-item ${isActive ? 'is-active' : ''}`}
                    onClick={() => handleSelectScale(s.key)}
                  >
                    <div>
                      <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>{s.title}</span>
                      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{s.name}</p>
                    </div>
                    {res ? (
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                        <CheckCircle2 size={14} /> {res.total}/{s.maxScore}
                      </span>
                    ) : (
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                        Pending
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Privacy Note */}
          <div className="glass-card" style={{ padding: '1rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Sparkles size={16} style={{ color: 'var(--primary-400)', flexShrink: 0 }} />
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
              Medical telemetry is kept private to your account and encrypted in your local session.
            </p>
          </div>

        </div>

      </div>

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default Assessment;

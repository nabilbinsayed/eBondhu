import { useEffect, useMemo, useState } from 'react';
import { Download, FileText, FileSpreadsheet, LineChart as LineChartIcon, Flame, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { MoodLineChart, Donut, BarRow, Heatmap } from '../components/charts/charts.jsx';
import { downloadInsightsCsv, downloadInsightsPdf } from '../utils/exportReport';

const CATEGORY_LABELS = {
  thriving: 'Thriving',
  doing_well: 'Doing Well',
  managing: 'Managing',
  needs_attention: 'Needs Attention',
  critical: 'Critical'
};

const CATEGORY_COLORS = {
  thriving: '#10b981',
  doing_well: '#06b6d4',
  managing: '#3b82f6',
  needs_attention: '#f59e0b',
  critical: '#ef4444'
};

const RANGES = [
  { key: '30', label: 'Last 30 days', days: 30 },
  { key: '90', label: 'Last 90 days', days: 90 },
  { key: 'all', label: 'All time', days: Infinity }
];

export default function Insights() {
  const [summary, setSummary] = useState(null);
  const [breathingStats, setBreathingStats] = useState({ total_sessions: 0, total_minutes: 0 });
  const [range, setRange] = useState('30');
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api.get('/api/insights/summary')
      .then(data => { if (!cancelled) setSummary(data); })
      .catch(err => { if (!cancelled) setError(err.message || 'Could not load insights'); });

    api.get('/api/breathing-sessions/stats')
      .then(data => { if (!cancelled && data) setBreathingStats(data); })
      .catch(err => console.warn('Could not load breathing stats:', err));

    return () => { cancelled = true; };
  }, []);

  // Stable "now" anchor so date filtering is referentially idempotent
  // across renders within the same session — required by react-hooks/purity.
  const [nowAnchor] = useState(() => Date.now());

  const filteredTimeline = useMemo(() => {
    if (!summary?.moodTimeline) return [];
    const cfg = RANGES.find(r => r.key === range);
    if (!cfg || cfg.days === Infinity) return summary.moodTimeline;
    const cutoff = nowAnchor - cfg.days * 24 * 60 * 60 * 1000;
    return summary.moodTimeline.filter(p => new Date(p.date).getTime() >= cutoff);
  }, [summary, range, nowAnchor]);

  const heatmapValues = useMemo(() => {
    if (!summary?.checkins?.heatmap) return [];
    // Map the API's {date: minScore} into the array form Heatmap expects.
    return Object.entries(summary.checkins.heatmap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, value]) => ({ date, value }));
  }, [summary]);

  const categoryEntries = useMemo(() => {
    if (!summary?.categoryDist) return [];
    return Object.entries(summary.categoryDist).map(([key, count]) => ({
      key,
      label: CATEGORY_LABELS[key] || key,
      count
    }));
  }, [summary]);

  if (error) {
    return <div className="glass-card"><p>Couldn’t load insights: {error}</p></div>;
  }
  if (!summary) {
    return <div className="glass-card"><p>Loading your insights…</p></div>;
  }

  const { current = {}, totals = {}, goals = {}, journal = {}, gratitude = {}, insightCards = [] } = summary;

  return (
    <div className="insights-page">
      <header className="insights-header">
        <div>
          <h1 className="page-title">Your <span className="gradient-text">trends</span></h1>
          <p className="page-subtitle">A clear picture of where you’ve been — and where you’re heading.</p>
        </div>
        <div className="insights-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadInsightsCsv(summary)}>
            <FileSpreadsheet size={16} aria-hidden="true" /> CSV
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadInsightsPdf(summary)}>
            <Download size={16} aria-hidden="true" /> PDF
          </button>
        </div>
      </header>

      {/* Hero strip */}
      <section className="insights-hero glass-card">
        <div className="insights-hero__stat">
          <span className="insights-hero__label">Current score</span>
          <span className="insights-hero__value">{current.score ?? '—'} <small>/ 20</small></span>
          <span className="insights-hero__sub">{current.category ? CATEGORY_LABELS[current.category] : '—'}</span>
        </div>
        <div className="insights-hero__stat">
          <span className="insights-hero__label">7-day average</span>
          <span className="insights-hero__value">{current.weeklyAvg ?? '—'}</span>
          <span className="insights-hero__sub">{current.trend === 'up' ? '↗ trending up' : current.trend === 'down' ? '↘ trending down' : '→ steady'}</span>
        </div>
        <div className="insights-hero__stat">
          <span className="insights-hero__label">Check-in days</span>
          <span className="insights-hero__value">{totals.assessmentDays ?? 0}</span>
          <span className="insights-hero__sub">since you joined</span>
        </div>
      </section>

      {/* Mood over time */}
      <section className="glass-card insights-section">
        <div className="insights-section__head">
          <h2 className="section-title-sm"><LineChartIcon size={18} aria-hidden="true" /> Mood over time</h2>
          <div className="range-toggle" role="tablist" aria-label="Date range">
            {RANGES.map(r => (
              <button
                key={r.key}
                type="button"
                role="tab"
                aria-selected={range === r.key}
                className={`range-toggle__btn ${range === r.key ? 'is-active' : ''}`}
                onClick={() => setRange(r.key)}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <MoodLineChart data={filteredTimeline} />
      </section>

      {/* Category distribution + Goals */}
      <section className="insights-grid-2">
        <div className="glass-card insights-section">
          <h2 className="section-title-sm">Category distribution</h2>
          {categoryEntries.length === 0 ? (
            <p className="muted">Check in a few times to see how your week breaks down.</p>
          ) : (
            <div className="bar-list">
              {categoryEntries.map(c => (
                <BarRow
                  key={c.key}
                  label={c.label}
                  value={c.count}
                  max={Math.max(1, ...categoryEntries.map(x => x.count))}
                  color={CATEGORY_COLORS[c.key]}
                />
              ))}
            </div>
          )}
        </div>

        <div className="glass-card insights-section">
          <h2 className="section-title-sm">Goals fulfilment</h2>
          <div className="goals-donut">
            <Donut value={goals.completed ?? 0} total={goals.total ?? 0} label="completed" />
            <div className="goals-donut__meta">
              <p><strong>{goals.completed ?? 0}</strong> of {goals.total ?? 0} active goals completed</p>
              {goals.streakDays > 0 && (
                <p className="muted"><Flame size={14} aria-hidden="true" /> {goals.streakDays}-day completion streak</p>
              )}
              <p className="muted">This week: {goals.completedThisWeek ?? 0} check-ins</p>
            </div>
          </div>
        </div>
      </section>

      {/* Journal + Gratitude */}
      <section className="insights-grid-2">
        <div className="glass-card insights-section">
          <h2 className="section-title-sm">Journal consistency</h2>
          <div className="bar-list">
            <BarRow label="Last 7 days" value={journal.consistency7 ?? 0} max={7} />
            <BarRow label="Last 30 days" value={journal.consistency30 ?? 0} max={30} opacity="0.8" />
          </div>
          {journal.moodBreakdown && Object.keys(journal.moodBreakdown).length > 0 && (
            <p className="muted small" style={{ marginTop: 'var(--space-md)' }}>
              Avg. mood of journal days: {Object.entries(journal.moodBreakdown)
              .map(([k, v]) => `${CATEGORY_LABELS[k] || k}: ${v}`)
              .join(' · ')}
            </p>
          )}
        </div>
        <div className="glass-card insights-section">
          <h2 className="section-title-sm">Gratitude streak</h2>
          <div className="goals-donut">
            <Donut value={gratitude.streakDays ?? 0} total={Math.max(gratitude.streakDays ?? 0, 7)} label="day streak" />
            <div className="goals-donut__meta">
              <p><strong>{gratitude.streakDays ?? 0}</strong>-day current streak</p>
              <p className="muted">{gratitude.consistency ?? 0} entries in the last 30 days</p>
            </div>
          </div>
        </div>
      </section>

      {/* Focus & Regulation Studio Insights */}
      <section className="insights-grid-2">
        <div className="glass-card insights-section">
          <h2 className="section-title-sm">Nervous System & Calm</h2>
          <div className="goals-donut">
            <Donut value={breathingStats.total_sessions || 0} total={Math.max(10, breathingStats.total_sessions || 0)} label="sessions" />
            <div className="goals-donut__meta">
              <p><strong>{breathingStats.total_sessions || 0}</strong> breathing & calm sessions logged</p>
              <p className="muted"><strong>{breathingStats.total_minutes || 0}</strong> minutes of intentional nervous system regulation</p>
            </div>
          </div>
        </div>

        <div className="glass-card insights-section">
          <h2 className="section-title-sm">Academic Focus Sprints</h2>
          <div className="bar-list">
            <BarRow label="Daily Focus Alignment" value={goals.completedThisWeek || 0} max={Math.max(10, goals.completedThisWeek || 0)} color="#10b981" />
            <BarRow label="Pomodoro Momentum" value={Math.min((goals.completed || 0) * 2, 20)} max={20} color="#f59e0b" />
          </div>
          <p className="muted small" style={{ marginTop: 'var(--space-md)' }}>
            Using the Pomodoro Focus Clock directly strengthens your academic resilience and daily goal achievement.
          </p>
        </div>
      </section>

      {/* Daily check-in heatmap */}
      <section className="glass-card insights-section">
        <h2 className="section-title-sm">Daily check-ins</h2>
        {heatmapValues.length === 0 ? (
          <p className="muted">Complete a few daily check-ins and your activity will appear here.</p>
        ) : (
          <>
            <Heatmap days={heatmapValues} />
            <p className="muted small">Each square is a day. Brighter = better check-in.</p>
          </>
        )}
      </section>

      {/* Insight cards */}
      {insightCards.length > 0 && (
        <section className="insights-cards">
          {insightCards.map((card, idx) => (
            <article key={idx} className={`glass-card insight-card insight-card--${card.tone || 'tip'}`}>
              <div className="insight-card__icon" aria-hidden="true">
                {card.icon ? card.icon : <Sparkles size={16} />}
              </div>
              <div>
                <h3 className="insight-card__title">{card.title}</h3>
                <p className="insight-card__body">{card.body}</p>
              </div>
            </article>
          ))}
        </section>
      )}

      <p className="muted small insights-footer">
        <FileText size={14} aria-hidden="true" /> Data is private to your account. Exports are generated in your browser.
      </p>
    </div>
  );
}
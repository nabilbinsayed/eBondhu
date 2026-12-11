import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { addDays, diffDays, today } from '../lib/dates.js';
import { dayScores, entryMap, streakInfo, goalProgress, avg } from '../lib/stats.js';
import { gpaOf } from '../lib/grades.js';
import { PROFILE_ID, findProgram, coverage, topicMap } from '../lib/program.js';
import { rangeFor, daySeries, summarize, trend, byWeekday, splitBy, trackerStats, deadlineStats, firstDate } from '../lib/insights.js';
import { tuitionOverview } from '../lib/tuition.js';
import { WAQTS, salatSummary, waqtLabel } from '../lib/salat.js';
import { workoutPeriodStats } from '../lib/workout.js';
import { useEnabledModules } from '../modules/registry.jsx';
import { PageHeader, Seg, Stat, Empty, Bar, useRows } from '../components/ui.jsx';
import { DayChart, Ledger, Rank } from '../components/charts.jsx';
import { Bondhu } from '../components/Bondhu.jsx';

const round1 = (x) => (x == null ? null : Math.round(x * 10) / 10);

function Section({ title, meta, children }) {
  return (
    <section className="dash-section">
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 className="dash-h">{title}</h2>
        {meta && <span className="xs muted">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

function Pair({ label, value, sub }) {
  return (
    <div className="row between" style={{ padding: '10px 0', borderTop: '1px solid var(--line)', alignItems: 'baseline' }}>
      <span className="small sub">{label}</span>
      <span className="num" style={{ textAlign: 'right' }}>{value}{sub && <span className="xs muted" style={{ marginLeft: 6 }}>{sub}</span>}</span>
    </div>
  );
}

export default function Dashboard() {
  const { t, n, n2, date, mins, locale } = usePrefs();
  const { has } = useEnabledModules();
  const [kind, setKind] = useState('week');
  const [offset, setOffset] = useState(0);
  const [metric, setMetric] = useState('focus');
  const [dayField, setDayField] = useState('completion');

  const trackers = useRows('trackers');
  const entries = useRows('entries');
  const checkins = useRows('checkins');
  const sessions = useRows('sessions');
  const tasks = useRows('tasks');
  const subjects = useRows('subjects');
  const marks = useRows('marks');
  const goals = useRows('goals');
  const journal = useRows('journal');
  const topicRows = useRows('topics');
  const profiles = useRows('profile');
  const tuitionBatches = useRows('tuition_batches');
  const tuitionClasses = useRows('tuition_classes');
  const tuitionPayments = useRows('tuition_payments');
  const salatLogs = useRows('salat_logs');
  const workoutLogs = useRows('workout_logs');

  const ready = trackers && entries && checkins && sessions && tasks && subjects && marks && goals && journal && topicRows && profiles && tuitionBatches && tuitionClasses && tuitionPayments && salatLogs && workoutLogs;

  const data = useMemo(() => {
    if (!ready) return null;
    const emap = entryMap(entries);
    const extraActiveDays = [
      ...tuitionClasses.map((c) => c.date),
      ...salatLogs.filter((l) => l.waqts && Object.values(l.waqts).some(Boolean)).map((l) => l.date || l.id),
      ...workoutLogs.map((w) => w.date),
    ];
    const ctx = { trackers, entries, checkins, sessions, journal, emap, extraActiveDays };
    const first = firstDate(entries, checkins, sessions, journal, trackers, tuitionClasses, salatLogs, workoutLogs);
    const r = rangeFor(kind, offset, first);
    const rows = daySeries(r.from, r.end, ctx);
    const prevRows = r.prev ? daySeries(r.prev.from, r.prev.to, ctx) : null;
    const tstats = trackers.filter((x) => !x.archived).map((tr) => ({
      tr,
      now: trackerStats(tr, emap, r.from, r.end),
      before: r.prev ? trackerStats(tr, emap, r.prev.from, r.prev.to) : null,
      streak: streakInfo(tr, emap),
    }));
    return {
      r, rows, emap, tstats,
      cur: summarize(rows),
      prev: prevRows && summarize(prevRows),
      ledger: dayScores(addDays(today(), -53 * 7), today(), ctx),
    };
  }, [ready, trackers, entries, checkins, sessions, journal, tuitionClasses, salatLogs, workoutLogs, kind, offset]);

  if (!data) return <div className="page" />;
  const { r, rows, cur: c, prev: p, tstats } = data;
  const hasAny = entries.length || checkins.length || sessions.length || journal.length || tuitionClasses.length || salatLogs.length || workoutLogs.length;
  const d = (a, b) => (a == null || b == null ? null : a - b);
  const weekdayName = (dow) => new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(new Date(2026, 10, 15 + dow));
  const weekdayShort = (dow) => new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(2026, 10, 15 + dow));

  const rangeOptions = [
    { value: 'week', label: t('Week') }, { value: 'month', label: t('Month') },
    { value: 'quarter', label: t('90 days') }, { value: 'year', label: t('Year') }, { value: 'all', label: t('All time') },
  ];
  const title = kind === 'week' ? `${date(r.from, { day: 'numeric', month: 'short' })} – ${date(r.to, { day: 'numeric', month: 'short' })}`
    : kind === 'month' ? date(r.from, { month: 'long', year: 'numeric' })
    : kind === 'quarter' ? t('Last 90 days')
    : kind === 'year' ? t('Last 12 months')
    : t('Since {d}', { d: date(r.from, { day: 'numeric', month: 'short', year: 'numeric' }) });
  const eyebrow = kind === 'week' && offset === 0 ? t('This week') : kind === 'month' && offset === 0 ? t('This month') : t('Dashboard');
  const vs = !r.prev ? null : r.running ? t('vs the same days before') : t('vs the period before');

  const metrics = [
    { value: 'focus', label: t('Focus') }, { value: 'completion', label: t('Trackers') },
    { value: 'mood', label: t('Mood') }, { value: 'energy', label: t('Energy') }, { value: 'sleep', label: t('Sleep') },
  ];
  const series = trend(rows, metric, r.bucket);
  const prevSeries = p && r.bucket === 'day' && metric !== 'focus' && r.prev ? trend(daySeries(r.prev.from, r.prev.to, { trackers, entries, checkins, sessions, journal, emap: data.emap }), metric, 'day') : null;
  const future = r.bucket === 'day' && r.running ? Array.from({ length: Math.max(0, diffDays(r.to, r.end)) }, (_, i) => ({ key: addDays(r.end, i + 1), value: null })) : [];
  const chartData = [...series, ...future].map((pt, i) => ({ ...pt, prev: prevSeries?.[i]?.value ?? undefined }));
  const bucketLabel = r.bucket === 'month' ? (k) => date(k, { month: 'short' }) : undefined;
  const unitNote = {
    focus: r.bucket === 'day' ? t('Minutes per day') : r.bucket === 'week' ? t('Hours per week') : t('Hours per month'),
    completion: t('Percent of scheduled trackers done'),
    mood: t('Average check-in mood, 1 to 5'), energy: t('Average check-in energy, 1 to 5'), sleep: t('Average hours slept'),
  }[metric];

  const notes = [];
  const wk = byWeekday(rows, 'completion').filter((x) => x.n >= 2 && x.value != null);
  if (rows.length >= 14 && wk.length >= 4) {
    const best = wk.reduce((a, b) => (b.value > a.value ? b : a));
    const worst = wk.reduce((a, b) => (b.value < a.value ? b : a));
    if (best.value - worst.value >= 0.15) notes.push(t('{best} is your strongest day ({a}% done). {worst} is the hardest ({b}%).', { best: weekdayName(best.day), worst: weekdayName(worst.day), a: Math.round(best.value * 100), b: Math.round(worst.value * 100) }));
  }
  const steady = tstats.filter((x) => x.now.dueDays >= 5 && x.now.rate >= 0.6).sort((a, b) => b.now.rate - a.now.rate)[0];
  if (steady) notes.push(t('{name} is your steadiest habit: done on {p}% of its days.', { name: steady.tr.name, p: Math.round(steady.now.rate * 100) }));
  const slipping = tstats.filter((x) => x.before?.rate != null && x.now.rate != null && x.now.dueDays >= 3 && x.before.rate - x.now.rate >= 0.2).sort((a, b) => (b.before.rate - b.now.rate) - (a.before.rate - a.now.rate))[0];
  if (slipping) notes.push(t('{name} has slipped from {a}% to {b}%. Maybe make it smaller for a while.', { name: slipping.tr.name, a: Math.round(slipping.before.rate * 100), b: Math.round(slipping.now.rate * 100) }));
  const sleepMood = splitBy(rows, (x) => x.sleep != null && x.sleep >= 7, 'mood');
  if (sleepMood && Math.abs(sleepMood.yes - sleepMood.no) >= 0.3) notes.push(t('After 7+ hours of sleep your mood averages {a}. After less, {b}.', { a: n(round1(sleepMood.yes)), b: n(round1(sleepMood.no)) }));
  if (c && p && c.focus !== p.focus && (c.focus || p.focus)) {
    const diff = (c.focus - p.focus) / 60;
    notes.push(diff > 0 ? t('{h} hours more focus than before. Nice.', { h: round1(diff) }) : t('{h} hours less focus than before.', { h: round1(-diff) }));
  }
  if (!notes.length) notes.push(t('Keep logging for a week or two and I’ll start spotting patterns for you.'));
  const buddyMood = slipping ? 'concerned' : steady || (c?.completion ?? 0) >= 0.7 ? 'happy' : 'content';

  const inRange = (k) => k >= r.from && k <= r.end;

  // Study module data
  const bySubject = Object.entries(sessions.filter((s) => inRange(s.date)).reduce((acc, s) => {
    const k = s.subjectId || '_'; acc[k] = (acc[k] || 0) + s.minutes; return acc;
  }, {})).map(([k, v]) => ({ key: k, label: k === '_' ? t('No subject') : subjects.find((s) => s.id === k)?.name || t('Deleted subject'), value: v }))
    .sort((a, b) => b.value - a.value);
  const dl = deadlineStats(tasks.filter((x) => x.kind !== 'todo'), r.from, r.end);
  const profile = profiles.find((x) => x.id === PROFILE_ID) || null;
  const program = findProgram(profile);
  const liveSubjects = subjects.filter((s) => !s.archived);
  const g = gpaOf(liveSubjects, profile?.scale || 'bd-ugc');
  const tmap = topicMap(topicRows);
  const syllabusRows = liveSubjects.filter((s) => !program || !s.termKey || s.termKey === profile.currentTerm)
    .map((s) => ({ s, c: coverage(s, tmap) })).filter((x) => x.c)
    .map(({ s, c }) => ({ key: s.id, label: s.name, value: Math.round(c.pct * 100) })).sort((a, b) => a.value - b.value);
  const markRows = subjects.map((s) => {
    const ms = marks.filter((m) => m.subjectId === s.id);
    return { key: s.id, label: s.name, value: avg(ms.map((m) => (m.score / m.outOf) * 100)), n: ms.length };
  }).filter((x) => x.value != null).sort((a, b) => b.value - a.value);

  // New module summaries
  const tuiOv = has('tuition') ? tuitionOverview(tuitionBatches, tuitionClasses, tuitionPayments, r.end) : null;
  const salSum = has('salat') ? salatSummary(salatLogs, r.from, r.end) : null;
  const woSum = has('workout') ? workoutPeriodStats(workoutLogs, r.from, r.end) : null;

  const dayPattern = byWeekday(rows, dayField).map((x) => ({
    key: String(x.day), label: weekdayShort(x.day),
    value: x.value == null ? 0 : dayField === 'completion' ? Math.round(x.value * 100) : Math.round(x.value),
  }));
  const links = [
    { label: t('7+ hours of sleep'), s: splitBy(rows, (x) => x.sleep != null && x.sleep >= 7, 'mood') },
    { label: t('An hour or more of focus'), s: splitBy(rows, (x) => x.focus >= 60, 'mood') },
    { label: t('Most trackers done'), s: splitBy(rows, (x) => x.completion != null && x.completion >= 0.75, 'mood') },
    has('journal') && { label: t('Wrote in the journal'), s: splitBy(rows, (x) => x.journal, 'mood') },
  ].filter(Boolean);

  const goalRows = goals.filter((x) => !x.done).map((x) => ({ g: x, p: goalProgress(x, { entries, sessions, trackers }) }))
    .filter((x) => x.p.pct < 1).sort((a, b) => (a.g.endDate || '').localeCompare(b.g.endDate || ''));

  const shortStreak = (sInfo) => {
    if (!sInfo?.count) return '–';
    if (sInfo.unit === 'weeks') return t('{n} w', { n: sInfo.count });
    if (sInfo.unit === 'months') return t('{n} mo', { n: sInfo.count });
    if (sInfo.unit === 'times') return `${n(sInfo.count)}×`;
    return t('{n} d', { n: sInfo.count });
  };

  return (
    <div className="page">
      <PageHeader eyebrow={eyebrow} title={title}>
        <Seg value={kind} onChange={(v) => { setKind(v); setOffset(0); }} options={rangeOptions} />
        {(kind === 'week' || kind === 'month') && <>
          <button className="btn icon" onClick={() => setOffset((o) => o - 1)} aria-label={t('Previous')}><ChevronLeft size={18} strokeWidth={1.5} /></button>
          <button className="btn icon" onClick={() => setOffset((o) => Math.min(0, o + 1))} disabled={offset === 0} aria-label={t('Next')}><ChevronRight size={18} strokeWidth={1.5} /></button>
        </>}
      </PageHeader>

      {!hasAny ? (
        <section className="card"><Empty title={t('Your dashboard fills in as you go')}>{t('Log a few days of trackers, check-ins or focus sessions and you’ll see trends, patterns and comparisons here.')}</Empty></section>
      ) : (
        <div className="stack-lg">
          <div className="grid cols-4">
            <Stat label={t('Focus time')} value={mins(c.focus)} delta={p ? round1(d(c.focus, p.focus) / 60) : null} deltaLabel={vs && `${t('h')} ${vs}`} />
            <Stat label={t('Trackers done')} value={c.completion == null ? '–' : n(Math.round(c.completion * 100))} unit={c.completion == null ? null : '%'}
              delta={p && c.completion != null && p.completion != null ? Math.round((c.completion - p.completion) * 100) : null} deltaLabel={vs && `${t('points')} ${vs}`} />
            <Stat label={t('Days logged')} value={n(c.logged)} unit={`/ ${n(c.days)}`} delta={p ? d(c.logged, p.logged) : null} deltaLabel={vs} />
            <Stat label={t('Average mood')} value={c.mood == null ? '–' : n(round1(c.mood))} unit={c.mood == null ? null : '/ 5'}
              delta={p && c.mood != null && p.mood != null ? round1(c.mood - p.mood) : null} deltaLabel={vs} />
          </div>

          <div className="grid split">
            <section className="card">
              <div className="card-h">
                <h2>{metrics.find((m) => m.value === metric).label}</h2>
                <Seg value={metric} onChange={setMetric} options={metrics} />
              </div>
              <DayChart data={chartData} type={metric === 'focus' ? 'bars' : 'line'} height={280} highlight={r.bucket === 'day' ? today() : undefined}
                max={metric === 'mood' || metric === 'energy' ? 5 : metric === 'completion' ? 100 : undefined} format={(v) => n(v)} label={bucketLabel} />
              <p className="xs muted" style={{ marginTop: 8 }}>{unitNote}{prevSeries ? ` · ${t('Dashed line is the period before')}` : ''}</p>
            </section>
            <section className="card notes">
              <div className="row" style={{ gap: 12, marginBottom: 12 }}>
                <Bondhu mood={buddyMood} size={64} key={buddyMood} />
                <h2 style={{ fontSize: 15, fontWeight: 600 }}>{t('Bondhu noticed')}</h2>
              </div>
              <ul className="notes-list">{notes.slice(0, 4).map((x, i) => <li key={i}>{x}</li>)}</ul>
              <div className="notes-pairs">
                <Pair label={t('Perfect days')} value={n(c.perfect)} sub={t('everything done')} />
                <Pair label={t('Average sleep')} value={c.sleep == null ? '–' : `${n(round1(c.sleep))} ${t('h')}`} />
                <Pair label={t('Average energy')} value={c.energy == null ? '–' : `${n(round1(c.energy))} / ${n(5)}`} />
              </div>
            </section>
          </div>

          {tstats.length > 0 && (
            <Section title={t('Trackers')} meta={t('Done on scheduled days')}>
              <section className="card flush">
                <div className="dash-table" role="table">
                  <div className="dash-tr dash-th" role="row">
                    <span role="columnheader">{t('Tracker')}</span>
                    <span role="columnheader">{t('Done')}</span>
                    <span role="columnheader" className="hide-sm">{t('Trend')}</span>
                    <span role="columnheader">{t('Streak')}</span>
                    <span role="columnheader" className="hide-sm">{t('Best run')}</span>
                    <span role="columnheader" className="hide-sm">{t('Total')}</span>
                  </div>
                  {tstats.sort((a, b) => (b.now.rate ?? -1) - (a.now.rate ?? -1)).map(({ tr, now, before, streak: st }) => {
                    const ch = now.rate != null && before?.rate != null ? Math.round((now.rate - before.rate) * 100) : null;
                    const unit = tr.kind === 'check' ? t('days') : tr.kind === 'duration' ? t('min') : tr.kind === 'rating' ? '' : tr.unit || '';
                    return (
                      <Link key={tr.id} to={`/track/${tr.id}`} className="dash-tr" role="row">
                        <span className="dash-name">{tr.name}</span>
                        <span className="dash-rate">
                          <span className="num">{now.rate == null ? '–' : `${n(Math.round(now.rate * 100))}%`}</span>
                          <Bar pct={now.rate || 0} />
                        </span>
                        <span className="num hide-sm" style={{ color: ch > 0 ? 'var(--positive)' : ch < 0 ? 'var(--negative)' : 'var(--muted)' }}>{ch == null || ch === 0 ? '–' : `${ch > 0 ? '+' : '−'}${n(Math.abs(ch))}`}</span>
                        <span className="num">{shortStreak(st)}</span>
                        <span className="num hide-sm">{now.best ? t('{n} d', { n: now.best }) : '–'}</span>
                        <span className="num hide-sm muted">{tr.kind === 'rating' ? (now.average == null ? '–' : `${n(round1(now.average))} / ${n(5)}`) : `${n(round1(now.total))} ${unit}`}</span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            </Section>
          )}

          {(has('tuition') || has('salat') || has('workout')) && (
            <div className="grid cols-3">
              {has('tuition') && tuiOv && (
                <section className="card">
                  <div className="card-h"><h2>{t('Tuition')}</h2><Link to="/tuition" className="meta" style={{ textDecoration: 'none' }}>{t('Open')}</Link></div>
                  <div className="stat-value" style={{ marginBottom: 4 }}>{n(tuiOv.monthClasses)}</div>
                  <p className="xs muted" style={{ marginBottom: 12 }}>{t('classes this month')}</p>
                  <Pair label={t('Earned this month')} value={`৳${n(tuiOv.monthEarned)}`} />
                  <Pair label={t('Pending due')} value={`৳${n(tuiOv.totalDue)}`} />
                  <Pair label={t('Active tuitions')} value={n(tuiOv.activeBatches)} />
                </section>
              )}
              {has('salat') && salSum && (
                <section className="card">
                  <div className="card-h"><h2>{t('Salat')}</h2><Link to="/salat" className="meta" style={{ textDecoration: 'none' }}>{t('Open')}</Link></div>
                  <div className="stat-value" style={{ marginBottom: 4 }}>{n(Math.round(salSum.rate * 100))}%</div>
                  <p className="xs muted" style={{ marginBottom: 12 }}>{t('{done} of {total} waqts', { done: salSum.totalDone, total: salSum.totalPossible })}</p>
                  {WAQTS.map((w) => (
                    <Pair key={w} label={waqtLabel(t, w, false)} value={`${n(Math.round(salSum.byWaqt[w].rate * 100))}%`} />
                  ))}
                </section>
              )}
              {has('workout') && woSum && (
                <section className="card">
                  <div className="card-h"><h2>{t('Workout')}</h2><Link to="/workout" className="meta" style={{ textDecoration: 'none' }}>{t('Open')}</Link></div>
                  <div className="stat-value" style={{ marginBottom: 4 }}>{n(woSum.sessions)}</div>
                  <p className="xs muted" style={{ marginBottom: 12 }}>{t('sessions in this period')}</p>
                  <Pair label={t('Active time')} value={mins(woSum.totalMin)} />
                  <Pair label={t('Sets completed')} value={n(woSum.totalSets)} />
                  <Pair label={t('Volume lifted')} value={`${n(woSum.totalWeightKg)} kg`} />
                </section>
              )}
            </div>
          )}

          {has('study') && (
            <Section title={t('Study')}>
              <div className="grid cols-3">
                <section className="card">
                  <div className="card-h"><h2>{t('Focus by subject')}</h2><span className="meta num">{mins(c.focus)}</span></div>
                  {bySubject.length ? <Rank rows={bySubject} format={mins} /> : <p className="small muted">{t('No focus sessions in this period')}</p>}
                  <Pair label={t('Days with focus')} value={`${n(c.focusDays)} / ${n(c.days)}`} />
                  <Pair label={t('Average on those days')} value={c.focusDays ? mins(Math.round(c.focus / c.focusDays)) : '–'} />
                </section>
                <section className="card">
                  <div className="card-h"><h2>{t('Deadlines')}</h2><Link to="/study" className="meta" style={{ textDecoration: 'none' }}>{t('Open')}</Link></div>
                  <div className="stat-value" style={{ marginBottom: 4 }}>{dl.finished ? `${n(Math.round((dl.onTime / dl.finished) * 100))}%` : '–'}</div>
                  <p className="xs muted" style={{ marginBottom: 12 }}>{t('finished on time')}</p>
                  <Pair label={t('Finished')} value={n(dl.finished)} />
                  <Pair label={t('Still open')} value={n(dl.open)} />
                  <Pair label={t('Overdue now')} value={<span style={{ color: dl.overdue ? 'var(--negative)' : undefined }}>{n(dl.overdue)}</span>} />
                </section>
                {syllabusRows.length ? (
                  <section className="card">
                    <div className="card-h"><h2>{t('Syllabus covered')}</h2><span className="meta">{g ? `${t('CGPA')} ${n2(g.value)}` : ''}</span></div>
                    <Rank rows={syllabusRows.slice(0, 6)} format={(v) => `${n(v)}%`} />
                    {program?.totalCredits && <Pair label={t('Credits earned')} value={`${n(g?.earned || 0)} / ${n(program.totalCredits)}`} />}
                    {markRows.length > 0 && <Pair label={t('Average mark')} value={`${n(Math.round(avg(markRows.map((x) => x.value))))}%`} />}
                  </section>
                ) : (
                  <section className="card">
                    <div className="card-h"><h2>{t('Marks')}</h2><span className="meta">{g ? `${t('CGPA')} ${n2(g.value)}` : ''}</span></div>
                    {markRows.length ? <Rank rows={markRows} format={(v) => `${n(Math.round(v))}%`} /> : <p className="small muted">{t('No marks yet')}</p>}
                    {g && <Pair label={t('Graded credits')} value={n(g.credits)} />}
                  </section>
                )}
              </div>
            </Section>
          )}

          <Section title={t('Patterns')}>
            <div className="grid cols-2">
              <section className="card">
                <div className="card-h">
                  <h2>{t('By day of the week')}</h2>
                  <Seg value={dayField} onChange={setDayField} options={[{ value: 'completion', label: t('Trackers') }, { value: 'focus', label: t('Focus') }, { value: 'mood', label: t('Mood') }]} />
                </div>
                <Rank rows={dayPattern} format={(v) => (dayField === 'completion' ? `${n(v)}%` : dayField === 'focus' ? mins(v) : `${n(v)} / ${n(5)}`)} />
              </section>
              <section className="card">
                <div className="card-h"><h2>{t('What goes with a better mood')}</h2></div>
                <p className="xs muted" style={{ marginBottom: 8 }}>{t('Average check-in mood on days with and without each thing. Patterns, not proof.')}</p>
                {links.map(({ label, s }) => (
                  <div key={label} className="link-row">
                    <span className="small">{label}</span>
                    {s ? (
                      <span className="num small">
                        <b style={{ fontWeight: 500, color: s.yes - s.no >= 0.3 ? 'var(--positive)' : s.no - s.yes >= 0.3 ? 'var(--negative)' : 'var(--text)' }}>{n(round1(s.yes))}</b>
                        <span className="muted"> {t('vs')} {n(round1(s.no))}</span>
                      </span>
                    ) : <span className="xs muted">{t('Not enough days yet')}</span>}
                  </div>
                ))}
              </section>
            </div>
          </Section>

          {(has('goals') || has('journal')) && (
            <div className="grid split" style={{ columnGap: 32 }}>
              {has('goals') && (
                <Section title={t('Goals')} meta={goalRows.length ? t('{n} in progress', { n: goalRows.length }) : null}>
                  <section className="card flush">
                    {!goalRows.length ? <p className="small muted" style={{ padding: 20 }}>{t('No goals in progress')}</p> : (
                      <div className="list">
                        {goalRows.slice(0, 6).map(({ g: goal, p: gp }) => (
                          <Link key={goal.id} to="/goals" className="li clickable" style={{ textDecoration: 'none', display: 'block', paddingTop: 14, paddingBottom: 14 }}>
                            <div className="row between" style={{ marginBottom: 8 }}>
                              <span className="li-title">{goal.title}</span>
                              <span className="xs muted num">{n(Math.round(gp.pct * 100))}%{goal.endDate ? ` · ${date(goal.endDate)}` : ''}</span>
                            </div>
                            <Bar pct={gp.pct} />
                          </Link>
                        ))}
                      </div>
                    )}
                  </section>
                </Section>
              )}
              {has('journal') && (
                <Section title={t('Journal')}>
                  <section className="card">
                    <div className="stat-value">{n(c.journalDays)}<small>{t('days written')}</small></div>
                    <Pair label={t('Entries in this period')} value={n(journal.filter((j) => inRange(j.date)).length)} />
                    <Pair label={t('Good things noted')} value={n(journal.filter((j) => inRange(j.date)).reduce((a, j) => a + (j.good || []).filter(Boolean).length, 0))} />
                    <Pair label={t('Check-ins')} value={n(rows.filter((x) => x.mood != null || x.sleep != null).length)} />
                  </section>
                </Section>
              )}
            </div>
          )}

          <Section title={t('Your record')} meta={t('Each square is a day')}>
            <section className="card"><Ledger scores={data.ledger} /></section>
          </Section>
        </div>
      )}
    </div>
  );
}

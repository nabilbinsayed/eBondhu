import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { today, addDays } from '../lib/dates.js';
import {
  entryMap, entryId, isDone, isDue, isQuotaSchedule, periodProgress, streakInfo, avg, sumBy, dayScores,
} from '../lib/stats.js';
import { trackerStats } from '../lib/insights.js';
import { PageHeader, Empty, Stat, useRows } from '../components/ui.jsx';
import { TrackerSheet, TrackerControl, kindLabel, scheduleLabel, streakText } from '../components/trackers.jsx';
import { DayChart, Ledger } from '../components/charts.jsx';

function Week({ tracker, emap }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today(), i - 6));
  const quota = isQuotaSchedule(tracker);
  return (
    <div className="dots" aria-hidden>
      {days.map((k) => {
        const v = emap.get(entryId(tracker.id, k));
        const cls = isDone(tracker, v) ? 'on' : v != null ? 'part' : (!quota && !isDue(tracker, k, emap)) ? 'off' : '';
        return <i key={k} className={cls} />;
      })}
    </div>
  );
}

function Detail({ tracker, entries, onEdit }) {
  const { t, n, date } = usePrefs();
  const emap = useMemo(() => entryMap(entries), [entries]);
  const mine = entries.filter((e) => e.trackerId === tracker.id).sort((a, b) => b.date.localeCompare(a.date));
  const last30 = Array.from({ length: 30 }, (_, i) => addDays(today(), i - 29));
  const scores = useMemo(() => dayScores(addDays(today(), -53 * 7), today(), { trackers: [tracker], entries }), [tracker, entries]);
  const stats30 = useMemo(() => trackerStats(tracker, emap, last30[0], today()), [tracker, emap, last30]);
  const sInfo = useMemo(() => streakInfo(tracker, emap), [tracker, emap]);
  const prog = useMemo(() => periodProgress(tracker, emap, today()), [tracker, emap]);
  const numeric = tracker.kind !== 'check';
  const vals30 = mine.filter((e) => e.date >= last30[0]);
  const unitLabel = sInfo.unit === 'weeks' ? t('weeks') : sInfo.unit === 'months' ? t('months') : sInfo.unit === 'times' ? t('in a row') : t('days');

  const best = (() => {
    if (isQuotaSchedule(tracker)) return Math.max(sInfo.count, stats30.best);
    let b = 0, cur = 0;
    for (let k = addDays(today(), -365); k <= today(); k = addDays(k, 1)) {
      if (!isDue(tracker, k, emap)) continue;
      if (isDone(tracker, emap.get(entryId(tracker.id, k)))) { cur++; b = Math.max(b, cur); } else cur = 0;
    }
    return b;
  })();

  const subParts = [
    scheduleLabel(t, tracker),
    tracker.target && numeric ? t('Target: {n} {unit}', { n: tracker.target, unit: tracker.unit || (tracker.kind === 'duration' ? t('min') : '') }) : null,
    prog ? (prog.period === 'week' ? t('{done} of {target} this week', prog) : t('{done} of {target} this month', prog)) : null,
  ].filter(Boolean);

  return (
    <div className="page">
      <Link to="/track" className="btn ghost sm" style={{ marginBottom: 16 }}><ArrowLeft size={16} strokeWidth={1.5} />{t('Trackers')}</Link>
      <PageHeader eyebrow={kindLabel(t, tracker.kind)} title={tracker.name} sub={subParts.join(' · ')}>
        <TrackerControl tracker={tracker} date={today()} value={emap.get(entryId(tracker.id, today()))} />
        <button className="btn" onClick={onEdit}><Pencil size={16} strokeWidth={1.5} />{t('Edit')}</button>
      </PageHeader>

      <div className="grid cols-4" style={{ marginBottom: 16 }}>
        <Stat label={t('Current streak')} value={n(sInfo.count)} unit={unitLabel} />
        <Stat label={t('Best streak')} value={n(best)} unit={unitLabel} />
        <Stat label={t('Done, last 30 days')} value={stats30.rate == null ? '–' : n(Math.round(stats30.rate * 100))} unit="%" />
        {numeric
          ? <Stat label={tracker.kind === 'rating' ? t('Average, last 30 days') : t('Total, last 30 days')} value={n(tracker.kind === 'rating' ? avg(vals30.map((e) => e.value)) : sumBy(vals30, (e) => e.value))} unit={tracker.kind === 'rating' ? '/ 5' : tracker.unit || (tracker.kind === 'duration' ? t('min') : '')} />
          : <Stat label={t('Days logged')} value={n(mine.filter((e) => Number(e.value) >= 1).length)} />}
      </div>

      {numeric && (
        <section className="card" style={{ marginBottom: 16 }}>
          <div className="card-h"><h2>{t('Last 30 days')}</h2></div>
          <DayChart type={tracker.kind === 'rating' ? 'line' : 'bars'} max={tracker.kind === 'rating' ? 5 : undefined} highlight={today()}
            data={last30.map((k) => ({ key: k, value: emap.has(entryId(tracker.id, k)) ? Number(emap.get(entryId(tracker.id, k))) : tracker.kind === 'rating' ? null : 0 }))} format={n} />
        </section>
      )}

      <div className="grid split">
        <section className="card">
          <div className="card-h"><h2>{t('Record')}</h2><span className="meta">{t('Each square is a day')}</span></div>
          <Ledger scores={scores} />
        </section>
        <section className="card flush">
          <div className="card-h" style={{ padding: '20px 20px 0', marginBottom: 8 }}><h2>{t('History')}</h2></div>
          {!mine.length ? <p className="small muted" style={{ padding: '0 20px 20px' }}>{t('Nothing logged yet')}</p> : (
            <div className="list" style={{ maxHeight: 320, overflow: 'auto' }}>
              {mine.slice(0, 60).map((e) => (
                <div key={e.id} className="li" style={{ minHeight: 40 }}>
                  <span className="grow small">{date(e.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                  <span className="num small sub">{tracker.kind === 'check' ? t('Done') : `${n(e.value)} ${tracker.unit || ''}`}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function Trackers() {
  const { t, n } = usePrefs();
  const { id } = useParams();
  const [editing, setEditing] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const trackers = useRows('trackers');
  const entries = useRows('entries');
  const emap = useMemo(() => entryMap(entries || []), [entries]);
  if (!trackers || !entries) return <div className="page" />;

  const sheet = editing && <TrackerSheet tracker={editing.id ? editing : null} onClose={() => setEditing(null)} />;

  if (id) {
    const tr = trackers.find((x) => x.id === id);
    if (!tr) return <Navigate to="/track" replace />;
    return <>{<Detail tracker={tr} entries={entries} onEdit={() => setEditing(tr)} />}{sheet}</>;
  }

  const active = trackers.filter((x) => !x.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const archived = trackers.filter((x) => x.archived);

  return (
    <div className="page narrow">
      <PageHeader title={t('Trackers')} sub={t('Anything you want to keep up with: daily, every few days, or a few times a week.')}>
        <button className="btn primary" onClick={() => setEditing({})}><Plus size={16} strokeWidth={1.5} />{t('New tracker')}</button>
      </PageHeader>

      <section className="card flush">
        {!active.length ? (
          <Empty title={t('Nothing to track yet')} action={<button className="btn primary" onClick={() => setEditing({})}>{t('Add a tracker')}</button>}>
            {t('Add anything you want to do regularly: reading, workouts, water, or your own routine.')}
          </Empty>
        ) : (
          <div className="list">
            {active.map((tr) => {
              const sInfo = streakInfo(tr, emap);
              const prog = periodProgress(tr, emap, today());
              return (
                <Link key={tr.id} to={`/track/${tr.id}`} className="li clickable" style={{ textDecoration: 'none' }}>
                  <div className="li-main">
                    <div className="li-title">{tr.name}</div>
                    <div className="li-meta">
                      {[
                        scheduleLabel(t, tr),
                        prog ? (prog.period === 'week' ? t('{done}/{target} this week', prog) : t('{done}/{target} this month', prog)) : null,
                        streakText(t, sInfo),
                      ].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <Week tracker={tr} emap={emap} />
                </Link>
              );
            })}
          </div>
        )}
      </section>
      <p className="xs muted" style={{ marginTop: 8, textAlign: 'right' }}>{t('Squares show the last 7 days')}</p>

      {archived.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <button className="btn ghost sm" onClick={() => setShowArchived((x) => !x)}>{t('Archived')} <span className="num muted">{n(archived.length)}</span></button>
          {showArchived && (
            <section className="card flush" style={{ marginTop: 8 }}>
              <div className="list">
                {archived.map((tr) => (
                  <button key={tr.id} className="li clickable" style={{ border: 0, background: 'none', width: '100%', textAlign: 'left' }} onClick={() => setEditing(tr)}>
                    <div className="li-main"><div className="li-title">{tr.name}</div></div>
                    <Pencil size={16} strokeWidth={1.5} className="muted" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      {sheet}
    </div>
  );
}

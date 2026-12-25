import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Check as CheckIcon, Users, Clock3, Play } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { save } from '../lib/db.js';
import { today } from '../lib/dates.js';
import { PROFILE_ID } from '../lib/program.js';
import { batchSummary, todaysBatches } from '../lib/tuition.js';
import { WAQTS, DEFAULT_SALAT_CFG, prayerTimesForDate, currentAndNextWaqt, waqtLabel, formatTimeShort, cycleWaqtStatus } from '../lib/salat.js';
import { todaysRoutines } from '../lib/workout.js';
import { haptic } from '../lib/android.js';
import { useRows, useToast } from '../components/ui.jsx';

export function TuitionTodayCard({ day }) {
  const { t, n } = usePrefs();
  const toast = useToast();
  const batches = useRows('tuition_batches');
  const classes = useRows('tuition_classes');
  const payments = useRows('tuition_payments');
  const list = useMemo(() => (batches && classes ? todaysBatches(batches, classes, day) : []), [batches, classes, day]);
  if (!batches || !classes || !payments) return null;
  const activeCount = batches.filter((b) => !b.archived).length;
  if (!activeCount) return null;

  const log = async (batch) => {
    await save('tuition_classes', { batchId: batch.id, date: day, topic: '', status: 'done' });
    haptic('success');
    toast(t('Logged class for {name}', { name: batch.name }));
  };

  return (
    <section className="card flush">
      <div className="card-h" style={{ padding: '20px 20px 0', marginBottom: 8 }}>
        <h2>{t('Tuition')}</h2>
        <Link className="btn ghost sm" to="/tuition">{t('All')}</Link>
      </div>
      {!list.length ? (
        <p className="small muted" style={{ padding: '4px 20px 20px' }}>{t('No tuitions scheduled for this day')}</p>
      ) : (
        <div className="list">
          {list.map(({ batch, log: doneLog }) => {
            const sum = batchSummary(batch, classes, payments, day);
            const meta = sum.billingMode === 'classes'
              ? `${n(sum.classesInCycle)}/${n(sum.classesPerCycle)} ${t('classes')}${batch.time ? ` · ${batch.time}` : ''}`
              : `${n(sum.classesInCycle)} ${t('classes')}${batch.time ? ` · ${batch.time}` : ''}`;
            return (
              <div key={batch.id} className="li">
                <div className="li-main">
                  <div className="li-title">{batch.name}</div>
                  <div className="li-meta num">{meta}</div>
                </div>
                {sum.totalDue > 0 && <span className="chip warn num">{t('Due')}</span>}
                <button
                  type="button"
                  className={`btn sm${doneLog ? '' : ' primary'}`}
                  onClick={() => log(batch)}
                >
                  <CheckIcon size={14} strokeWidth={1.5} />{doneLog ? t('Done') : t('Log')}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function SalatTodayCard({ day }) {
  const { t, n, lang } = usePrefs();
  const logs = useRows('salat_logs');
  const profiles = useRows('profile');
  const profile = useMemo(() => (profiles || []).find((p) => p.id === PROFILE_ID) || null, [profiles]);
  const cfg = useMemo(() => ({ ...DEFAULT_SALAT_CFG, ...(profile?.salat || {}) }), [profile]);
  const pt = useMemo(() => prayerTimesForDate(day, cfg), [day, cfg]);
  const nowInfo = useMemo(() => (day === today() ? currentAndNextWaqt(pt) : null), [pt, day]);
  if (!logs || !profiles) return null;

  const dayLog = logs.find((l) => (l.date || l.id) === day) || null;
  const doneCount = WAQTS.filter((w) => !!dayLog?.waqts?.[w]).length;

  return (
    <section className="card">
      <div className="card-h" style={{ marginBottom: 12 }}>
        <h2>{t('Salat')}</h2>
        <div className="row" style={{ gap: 8 }}>
          <span className="meta num">{n(doneCount)} / {n(5)}</span>
          <Link className="btn ghost sm" to="/salat">{t('Open')}</Link>
        </div>
      </div>
      <div className="salat-row compact">
        {WAQTS.map((w) => {
          const st = dayLog?.waqts?.[w] || null;
          const active = nowInfo?.current === w;
          return (
            <button
              key={w}
              type="button"
              className={`salat-pill${st ? ` st-${st}` : ''}${active ? ' current' : ''}`}
              onClick={() => cycleWaqtStatus(day, dayLog, w, cfg.trackJamaat)}
              title={waqtLabel(t, w, pt.isFriday)}
            >
              <span className="salat-name">{waqtLabel(t, w, pt.isFriday)}</span>
              {cfg.showTimes && <span className="salat-time num">{formatTimeShort(pt.times[w], lang, n)}</span>}
              <span className="salat-dot">
                {st === 'jamaat' ? <Users size={12} strokeWidth={1.75} /> : st === 'qaza' ? <Clock3 size={12} strokeWidth={1.75} /> : st === 'prayed' ? <CheckIcon size={12} strokeWidth={2.2} /> : '–'}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function WorkoutTodayCard({ day }) {
  const { t } = usePrefs();
  const routines = useRows('workout_routines');
  const logs = useRows('workout_logs');
  const list = useMemo(() => (routines && logs ? todaysRoutines(routines, logs, day) : []), [routines, logs, day]);
  if (!routines || !logs || !list.length) return null;

  return (
    <section className="card flush">
      <div className="card-h" style={{ padding: '20px 20px 0', marginBottom: 8 }}>
        <h2>{t('Workout')}</h2>
        <Link className="btn ghost sm" to="/workout">{t('Open')}</Link>
      </div>
      <div className="list">
        {list.map(({ routine, scheduled, log }) => (
          <div key={routine.id} className="li">
            <div className="li-main">
              <div className="li-title">{routine.name}</div>
              <div className="li-meta">
                {log ? t('Completed') : scheduled ? t('Scheduled today') : t('Next up')}
              </div>
            </div>
            <Link className={`btn sm${log ? '' : ' primary'}`} to="/workout">
              {log ? <CheckIcon size={14} strokeWidth={1.5} /> : <Play size={14} strokeWidth={1.5} />}
              {log ? t('Done') : t('Start')}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

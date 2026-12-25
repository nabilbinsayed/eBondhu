import { useState } from 'react';
import { save, remove } from '../lib/db.js';
import { today } from '../lib/dates.js';
import { entryId, KINDS, normalizeSchedule, SCHEDULE_TYPES } from '../lib/stats.js';
import { usePrefs } from '../lib/prefs.jsx';
import { Check, Field, Scale, Seg, Sheet, Stepper, Switch } from './ui.jsx';

export async function setEntry(tracker, date, value) {
  const id = entryId(tracker.id, date);
  if (value === '' || value == null || (tracker.kind === 'check' && !value)) {
    await remove('entries', id);
  } else {
    await save('entries', { id, trackerId: tracker.id, date, value: Number(value) });
  }
}

/** The inline control for logging one tracker on one day. */
export function TrackerControl({ tracker, date, value }) {
  const { t } = usePrefs();
  const set = (v) => setEntry(tracker, date, v);
  if (tracker.kind === 'check') return <Check on={Number(value) >= 1} onChange={(on) => set(on ? 1 : 0)} label={tracker.name} />;
  if (tracker.kind === 'rating') return <div className="tracker-rating-wrap" style={{ width: 200 }}><Scale value={value ?? null} onChange={set} /></div>;
  const step = tracker.kind === 'duration' ? 15 : 1;
  return (
    <div className="tracker-ctl">
      <Stepper value={value ?? ''} step={step} onChange={set} label={tracker.name} />
      {tracker.unit && <span className="xs muted" style={{ minWidth: 40 }}>{tracker.unit}</span>}
      {!tracker.unit && tracker.kind === 'duration' && <span className="xs muted" style={{ minWidth: 40 }}>{t('min')}</span>}
    </div>
  );
}

export const kindLabel = (t, k) => ({
  check: t('Yes / no'), number: t('Number'), count: t('Count'), duration: t('Minutes'), rating: t('Rating 1–5'),
}[k]);

export const scheduleLabel = (t, tracker) => {
  const s = normalizeSchedule(tracker);
  if (s.type === 'daily') return t('Every day');
  if (s.type === 'weekdays') return t('{n} days a week', { n: s.days.length });
  if (s.type === 'interval') return t('Every {n} days', { n: s.every });
  if (s.type === 'weekly') return t('{n} times a week', { n: s.times });
  if (s.type === 'monthly') return t('{n} times a month', { n: s.times });
  return t('Every day');
};

export const streakText = (t, info) => {
  if (!info || !info.count) return null;
  if (info.unit === 'weeks') return t('{n}-week streak', { n: info.count });
  if (info.unit === 'months') return t('{n}-month streak', { n: info.count });
  if (info.unit === 'times') return t('{n} in a row', { n: info.count });
  return t('{n}-day streak', { n: info.count });
};

const QUICK_TEMPLATES = [
  { name: 'Reading', kind: 'count', unit: 'pages', target: 20, schedule: { type: 'daily' } },
  { name: 'Exercise', kind: 'check', unit: '', target: null, schedule: { type: 'weekly', times: 3 } },
  { name: 'Push-ups', kind: 'count', unit: 'reps', target: 30, schedule: { type: 'interval', every: 2, rolling: false } },
  { name: 'Water', kind: 'count', unit: 'glasses', target: 8, schedule: { type: 'daily' } },
  { name: 'Deep work', kind: 'duration', unit: '', target: 90, fromFocus: true, schedule: { type: 'daily' } },
];

export function TrackerSheet({ tracker, onClose }) {
  const { t, date } = usePrefs();
  const initSched = normalizeSchedule(tracker || {});
  const [f, setF] = useState(() => ({
    name: '',
    kind: 'check',
    unit: '',
    target: '',
    pinned: true,
    archived: false,
    fromFocus: false,
    ...tracker,
    schedType: initSched.type,
    days: initSched.type === 'weekdays' ? initSched.days : [],
    every: initSched.type === 'interval' ? initSched.every : 2,
    rolling: initSched.type === 'interval' ? !!initSched.rolling : false,
    anchor: initSched.type === 'interval' ? initSched.anchor : today(),
    weeklyTimes: initSched.type === 'weekly' ? initSched.times : 3,
    monthlyTimes: initSched.type === 'monthly' ? initSched.times : 4,
  }));
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const week = [6, 0, 1, 2, 3, 4, 5]; // Sat..Fri (familiar in Bangladesh)
  const dayName = (d) => date(new Date(2026, 10, 15 + d), { weekday: 'short' }); // 15 Nov 2026 is Sunday

  const applyTemplate = (tpl) => {
    const s = tpl.schedule;
    setF((x) => ({
      ...x,
      name: t(tpl.name),
      kind: tpl.kind,
      unit: tpl.unit ? t(tpl.unit) : '',
      target: tpl.target ?? '',
      fromFocus: !!tpl.fromFocus,
      schedType: s.type,
      every: s.every || 2,
      rolling: !!s.rolling,
      anchor: today(),
      weeklyTimes: s.times || 3,
      monthlyTimes: s.times || 4,
    }));
  };

  const buildSchedule = () => {
    if (f.schedType === 'weekdays') {
      return f.days.length && f.days.length < 7 ? { type: 'weekdays', days: f.days } : { type: 'daily' };
    }
    if (f.schedType === 'interval') {
      return {
        type: 'interval',
        every: Math.max(2, Math.min(90, Math.round(Number(f.every) || 2))),
        anchor: f.anchor || today(),
        rolling: !!f.rolling,
      };
    }
    if (f.schedType === 'weekly') {
      return { type: 'weekly', times: Math.max(1, Math.min(6, Math.round(Number(f.weeklyTimes) || 3))) };
    }
    if (f.schedType === 'monthly') {
      return { type: 'monthly', times: Math.max(1, Math.min(28, Math.round(Number(f.monthlyTimes) || 4))) };
    }
    return { type: 'daily' };
  };

  const submit = async (e) => {
    e?.preventDefault();
    if (!f.name.trim()) return;
    const schedule = buildSchedule();
    await save('trackers', {
      ...(tracker?.id ? { id: tracker.id } : {}),
      name: f.name.trim(),
      kind: f.kind,
      unit: f.unit.trim(),
      target: f.target === '' || f.kind === 'check' || f.kind === 'rating' ? null : Number(f.target),
      days: schedule.type === 'weekdays' ? schedule.days : [],
      schedule,
      pinned: f.pinned,
      archived: f.archived || false,
      fromFocus: f.kind === 'duration' && !!f.fromFocus,
      order: f.order ?? Date.now(),
    });
    onClose();
  };

  const schedOptions = {
    daily: t('Every day'),
    weekdays: t('Specific days'),
    interval: t('Every N days'),
    weekly: t('Times per week'),
    monthly: t('Times per month'),
  };

  return (
    <Sheet title={tracker?.id ? t('Edit tracker') : t('New tracker')} onClose={onClose}
      footer={<>
        {tracker?.id && <button className="btn ghost danger left" onClick={async () => { await remove('trackers', tracker.id); onClose(); }}>{t('Delete')}</button>}
        <button className="btn" onClick={onClose}>{t('Cancel')}</button>
        <button className="btn primary" onClick={submit} disabled={!f.name.trim()}>{t('Save')}</button>
      </>}>
      <form onSubmit={submit} className="stack">
        {!tracker?.id && (
          <div className="field">
            <span>{t('Quick start')}</span>
            <div className="row wrap" style={{ gap: 6 }}>
              {QUICK_TEMPLATES.map((tpl) => (
                <button key={tpl.name} type="button" className="btn sm" onClick={() => applyTemplate(tpl)}>
                  {t(tpl.name)}
                </button>
              ))}
            </div>
          </div>
        )}
        <Field label={t('Name')}><input className="input" value={f.name} onChange={set('name')} placeholder={t('Reading, workout, walking…')} /></Field>
        <Field label={t('Type')}>
          <select className="select" value={f.kind} onChange={set('kind')}>
            {KINDS.map((k) => <option key={k} value={k}>{kindLabel(t, k)}</option>)}
          </select>
        </Field>
        {!['check', 'rating'].includes(f.kind) && (
          <div className="grid cols-2">
            <Field label={t('Target per day')} hint={t('Optional')}><input className="input" type="number" inputMode="decimal" value={f.target ?? ''} onChange={set('target')} /></Field>
            {f.kind !== 'duration' && <Field label={t('Unit')} hint={t('Optional')}><input className="input" value={f.unit} onChange={set('unit')} placeholder={t('pages')} /></Field>}
          </div>
        )}

        <Field label={t('Schedule')}>
          <select className="select" value={f.schedType} onChange={set('schedType')}>
            {SCHEDULE_TYPES.map((st) => <option key={st} value={st}>{schedOptions[st]}</option>)}
          </select>
        </Field>

        {f.schedType === 'weekdays' && (
          <div className="field">
            <span>{t('Days')}</span>
            <div className="seg full">
              {week.map((d) => {
                const on = !f.days.length || f.days.includes(d);
                return (
                  <button key={d} type="button" className={on ? 'on' : ''} aria-pressed={on}
                    onClick={() => setF((x) => {
                      const cur = x.days.length ? x.days : week;
                      const next = cur.includes(d) ? cur.filter((y) => y !== d) : [...cur, d];
                      return { ...x, days: next.length === 7 || !next.length ? [] : next };
                    })}>
                    {dayName(d)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {f.schedType === 'interval' && (
          <div className="stack" style={{ gap: 12 }}>
            <div className="grid cols-2">
              <Field label={t('Repeat every (days)')}>
                <input className="input" type="number" min={2} max={90} value={f.every} onChange={set('every')} />
              </Field>
              <Field label={t('Starting from')}>
                <input className="input" type="date" value={f.anchor} onChange={set('anchor')} />
              </Field>
            </div>
            <div className="row between">
              <div>
                <div className="small" style={{ fontWeight: 500 }}>{t('Count from last done')}</div>
                <div className="xs muted">{t('Shifts the next due day when you log early or late')}</div>
              </div>
              <Switch on={!!f.rolling} onChange={(v) => setF((x) => ({ ...x, rolling: v }))} label={t('Count from last done')} />
            </div>
          </div>
        )}

        {f.schedType === 'weekly' && (
          <Field label={t('Target days per week')} hint={t('Any days of the week count; streaks count consecutive weeks')}>
            <div className="seg full">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button key={n} type="button" className={Number(f.weeklyTimes) === n ? 'on' : ''} onClick={() => setF((x) => ({ ...x, weeklyTimes: n }))}>
                  {n}
                </button>
              ))}
            </div>
          </Field>
        )}

        {f.schedType === 'monthly' && (
          <Field label={t('Target days per month')} hint={t('Streaks count consecutive months where you hit this target')}>
            <input className="input" type="number" min={1} max={28} value={f.monthlyTimes} onChange={set('monthlyTimes')} />
          </Field>
        )}

        {f.kind === 'duration' && (
          <div className="row between">
            <div><div className="small" style={{ fontWeight: 500 }}>{t('Fill from the focus timer')}</div><div className="xs muted">{t('Finished focus sessions add their minutes here')}</div></div>
            <Switch on={!!f.fromFocus} onChange={(v) => setF((x) => ({ ...x, fromFocus: v }))} label={t('Fill from the focus timer')} />
          </div>
        )}
        <div className="row between">
          <div><div className="small" style={{ fontWeight: 500 }}>{t('Show on Today')}</div><div className="xs muted">{t('Log it right from the Today page')}</div></div>
          <Switch on={f.pinned} onChange={(v) => setF((x) => ({ ...x, pinned: v }))} label={t('Show on Today')} />
        </div>
        {tracker?.id && (
          <div className="row between">
            <div><div className="small" style={{ fontWeight: 500 }}>{t('Archived')}</div><div className="xs muted">{t('Hide it but keep its history')}</div></div>
            <Switch on={!!f.archived} onChange={(v) => setF((x) => ({ ...x, archived: v }))} label={t('Archived')} />
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

export { Seg };

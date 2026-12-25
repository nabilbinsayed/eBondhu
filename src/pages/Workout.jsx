import { useEffect, useMemo, useState } from 'react';
import { Plus, Play, Check as CheckIcon, Trash2, Pencil, Timer } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { save, remove, newId } from '../lib/db.js';
import { today, addDays } from '../lib/dates.js';
import {
  WORKOUT_PRESETS, lastExercisePerformance, sessionVolume, personalRecords, workoutPeriodStats,
} from '../lib/workout.js';
import { haptic, setKeepScreenOn } from '../lib/android.js';
import { useBackHandler } from '../lib/back.js';
import { PageHeader, Empty, Stat, Sheet, Field, Seg, Check, useRows, useToast } from '../components/ui.jsx';

function restChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [659.25, 880].forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      const t0 = ctx.currentTime + i * 0.14;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.16, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
      o.connect(g).connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 0.5);
    });
    setTimeout(() => ctx.close(), 1200);
  } catch { /* no audio */ }
}

const WEEK = [6, 0, 1, 2, 3, 4, 5];

function RoutineSheet({ routine, onClose }) {
  const { t, date } = usePrefs();
  const [name, setName] = useState(routine?.name || '');
  const [days, setDays] = useState(routine?.days || []);
  const [exercises, setExercises] = useState(() => (
    routine?.exercises?.length
      ? routine.exercises.map((e) => ({ ...e }))
      : [{ id: newId(), name: '', kind: 'weight', targetSets: 3, targetReps: 10, targetSec: 45, restSec: 60 }]
  ));
  const dayName = (d) => date(new Date(2026, 10, 15 + d), { weekday: 'short' });

  const updateEx = (idx, patch) => setExercises((xs) => xs.map((x, i) => (i === idx ? { ...x, ...patch } : x)));
  const addEx = () => setExercises((xs) => [...xs, { id: newId(), name: '', kind: 'weight', targetSets: 3, targetReps: 10, targetSec: 45, restSec: 60 }]);
  const removeEx = (idx) => setExercises((xs) => xs.filter((_, i) => i !== idx));

  const submit = async (e) => {
    e?.preventDefault();
    const clean = exercises.filter((x) => x.name.trim()).map((x) => ({
      id: x.id || newId(),
      name: x.name.trim(),
      kind: x.kind,
      targetSets: Math.max(1, Number(x.targetSets) || 3),
      targetReps: Math.max(1, Number(x.targetReps) || 10),
      targetSec: Math.max(5, Number(x.targetSec) || 45),
      restSec: Math.max(10, Number(x.restSec) || 60),
    }));
    if (!name.trim() || !clean.length) return;
    await save('workout_routines', {
      ...(routine?.id ? { id: routine.id } : {}),
      name: name.trim(),
      days,
      exercises: clean,
      archived: false,
      order: routine?.order ?? Date.now(),
    });
    onClose();
  };

  return (
    <Sheet
      wide
      title={routine?.id ? t('Edit routine') : t('New routine')}
      onClose={onClose}
      footer={
        <>
          {routine?.id && <button className="btn ghost danger left" onClick={async () => { await remove('workout_routines', routine.id); onClose(); }}>{t('Delete')}</button>}
          <button className="btn" onClick={onClose}>{t('Cancel')}</button>
          <button className="btn primary" onClick={submit} disabled={!name.trim() || !exercises.some((x) => x.name.trim())}>{t('Save')}</button>
        </>
      }
    >
      <form onSubmit={submit} className="stack">
        <Field label={t('Routine name')}><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Push Day, Home Bodyweight…')} /></Field>
        <div className="field">
          <span>{t('Scheduled days')}</span>
          <div className="seg full">
            {WEEK.map((d) => {
              const on = days.includes(d);
              return (
                <button key={d} type="button" className={on ? 'on' : ''} onClick={() => setDays((xs) => (xs.includes(d) ? xs.filter((y) => y !== d) : [...xs, d]))}>
                  {dayName(d)}
                </button>
              );
            })}
          </div>
        </div>
        <div className="stack" style={{ gap: 10 }}>
          <div className="row between">
            <span className="small sub" style={{ fontWeight: 500 }}>{t('Exercises')}</span>
            <button type="button" className="btn ghost sm" onClick={addEx}><Plus size={14} strokeWidth={1.5} />{t('Add exercise')}</button>
          </div>
          {exercises.map((ex, idx) => (
            <div key={ex.id || idx} className="wo-ex-edit">
              <input className="input" value={ex.name} onChange={(e) => updateEx(idx, { name: e.target.value })} placeholder={t('Exercise name')} />
              <select className="select" value={ex.kind} onChange={(e) => updateEx(idx, { kind: e.target.value })}>
                <option value="weight">{t('Weight + reps')}</option>
                <option value="reps">{t('Reps only')}</option>
                <option value="duration">{t('Seconds')}</option>
              </select>
              <input className="input" type="number" min={1} max={12} value={ex.targetSets} onChange={(e) => updateEx(idx, { targetSets: e.target.value })} title={t('Sets')} aria-label={t('Sets')} />
              <input
                className="input"
                type="number"
                min={1}
                value={ex.kind === 'duration' ? ex.targetSec : ex.targetReps}
                onChange={(e) => updateEx(idx, ex.kind === 'duration' ? { targetSec: e.target.value } : { targetReps: e.target.value })}
                title={ex.kind === 'duration' ? t('Seconds') : t('Reps')}
                aria-label={ex.kind === 'duration' ? t('Seconds') : t('Reps')}
              />
              {exercises.length > 1 && (
                <button type="button" className="btn ghost icon sm" onClick={() => removeEx(idx)} aria-label={t('Remove')}><Trash2 size={14} strokeWidth={1.5} /></button>
              )}
            </div>
          ))}
        </div>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

function ActiveSession({ routine, logs, onFinish, onCancel }) {
  const { t, n } = usePrefs();
  const [startedAt] = useState(() => Date.now());
  const [restLeft, setRestLeft] = useState(0);
  const [note, setNote] = useState('');
  const [items, setItems] = useState(() => (routine.exercises || []).map((ex) => {
    const last = lastExercisePerformance(logs, ex.name);
    const count = Math.max(1, Number(ex.targetSets) || 3);
    const sets = Array.from({ length: count }, (_, i) => {
      const prev = last?.sets?.[i] || last?.sets?.[last.sets.length - 1];
      return {
        reps: prev?.reps ?? ex.targetReps ?? 10,
        weight: prev?.weight ?? '',
        sec: prev?.sec ?? ex.targetSec ?? 45,
        done: false,
      };
    });
    return { ...ex, last, sets };
  }));

  useEffect(() => {
    setKeepScreenOn(true);
    return () => setKeepScreenOn(false);
  }, []);

  useBackHandler(true, () => {
    if (window.confirm(t('Discard this workout session?'))) onCancel();
    return true;
  });

  useEffect(() => {
    if (restLeft <= 0) return undefined;
    const id = setInterval(() => {
      setRestLeft((s) => {
        if (s <= 1) {
          haptic('warning');
          restChime();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [restLeft]);

  const updateSet = (ei, si, patch) => {
    setItems((xs) => xs.map((ex, i) => (
      i !== ei ? ex : { ...ex, sets: ex.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)) }
    )));
    if (patch.done === true) {
      haptic('success');
      const rest = items[ei]?.restSec || 60;
      setRestLeft(rest);
    }
  };

  const addSet = (ei) => setItems((xs) => xs.map((ex, i) => {
    if (i !== ei) return ex;
    const prev = ex.sets[ex.sets.length - 1] || { reps: ex.targetReps || 10, weight: '', sec: ex.targetSec || 45 };
    return { ...ex, sets: [...ex.sets, { ...prev, done: false }] };
  }));

  const saveSession = async () => {
    const durationMin = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
    await save('workout_logs', {
      routineId: routine.id,
      routineName: routine.name,
      date: today(),
      durationMin,
      exercises: items.map((ex) => ({
        name: ex.name,
        kind: ex.kind,
        sets: ex.sets.map((s) => ({
          reps: Number(s.reps) || 0,
          weight: Number(s.weight) || 0,
          sec: Number(s.sec) || 0,
          done: !!s.done,
        })),
      })),
      note: note.trim(),
    });
    onFinish();
  };

  return (
    <div className="page narrow">
      <PageHeader eyebrow={t('Active workout')} title={routine.name}>
        <button className="btn" onClick={() => { if (window.confirm(t('Discard this workout session?'))) onCancel(); }}>{t('Discard')}</button>
        <button className="btn primary" onClick={() => { haptic('success'); saveSession(); }}><CheckIcon size={16} strokeWidth={1.5} />{t('Finish workout')}</button>
      </PageHeader>

      {restLeft > 0 && (
        <div className="wo-rest-banner" role="status" aria-live="polite">
          <div className="row" style={{ gap: 8 }}>
            <Timer size={16} strokeWidth={1.75} />
            <span className="small" style={{ fontWeight: 600 }}>{t('Rest')}</span>
            <span className="num" style={{ fontWeight: 600 }}>{n(Math.floor(restLeft / 60))}:{String(restLeft % 60).padStart(2, '0')}</span>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn sm" onClick={() => setRestLeft((s) => Math.max(0, s - 15))}>−15s</button>
            <button type="button" className="btn sm" onClick={() => setRestLeft((s) => s + 15)}>+15s</button>
            <button type="button" className="btn ghost sm" onClick={() => setRestLeft(0)}>{t('Skip')}</button>
          </div>
        </div>
      )}

      <div className="stack">
        {items.map((ex, ei) => (
          <section key={ex.id || ei} className="card">
            <div className="card-h" style={{ marginBottom: 10 }}>
              <div>
                <h2>{ex.name}</h2>
                {ex.last && (
                  <div className="xs muted num" style={{ marginTop: 2 }}>
                    {t('Last')}: {ex.last.sets.map((s) => (
                      ex.kind === 'weight' ? `${n(s.weight)}kg×${n(s.reps)}` : ex.kind === 'duration' ? `${n(s.sec)}s` : `${n(s.reps)}`
                    )).join(', ')}
                  </div>
                )}
              </div>
              <button type="button" className="btn ghost sm" onClick={() => addSet(ei)}><Plus size={14} strokeWidth={1.5} />{t('Set')}</button>
            </div>
            <div className="stack" style={{ gap: 8 }}>
              {ex.sets.map((s, si) => (
                <div key={si} className={`wo-set-row${s.done ? ' done' : ''}`}>
                  <span className="xs muted num" style={{ width: 22 }}>{n(si + 1)}</span>
                  {ex.kind === 'weight' && (
                    <input className="input" type="number" inputMode="decimal" placeholder="kg" value={s.weight} onChange={(e) => updateSet(ei, si, { weight: e.target.value })} aria-label={t('Weight (kg)')} />
                  )}
                  {ex.kind !== 'duration' ? (
                    <input className="input" type="number" inputMode="numeric" placeholder={t('Reps')} value={s.reps} onChange={(e) => updateSet(ei, si, { reps: e.target.value })} aria-label={t('Reps')} />
                  ) : (
                    <input className="input" type="number" inputMode="numeric" placeholder={t('Sec')} value={s.sec} onChange={(e) => updateSet(ei, si, { sec: e.target.value })} aria-label={t('Seconds')} />
                  )}
                  <Check on={s.done} onChange={(v) => updateSet(ei, si, { done: v })} label={t('Complete set')} />
                </div>
              ))}
            </div>
          </section>
        ))}

        <section className="card">
          <Field label={t('Session note')} hint={t('Optional')}>
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Felt strong, increase bench next week…')} />
          </Field>
        </section>
      </div>
    </div>
  );
}

export default function Workout() {
  const { t, n, date } = usePrefs();
  const toast = useToast();
  const routines = useRows('workout_routines');
  const logs = useRows('workout_logs');
  const [tab, setTab] = useState('routines');
  const [editing, setEditing] = useState(null);
  const [activeRoutine, setActiveRoutine] = useState(null);

  const stats30 = useMemo(
    () => (logs ? workoutPeriodStats(logs, addDays(today(), -29), today()) : null),
    [logs],
  );
  const prs = useMemo(() => (logs ? personalRecords(logs) : []), [logs]);

  if (!routines || !logs) return <div className="page" />;

  if (activeRoutine) {
    return (
      <ActiveSession
        routine={activeRoutine}
        logs={logs}
        onCancel={() => setActiveRoutine(null)}
        onFinish={() => { setActiveRoutine(null); toast(t('Workout saved')); }}
      />
    );
  }

  const dayShort = (d) => date(new Date(2026, 10, 15 + d), { weekday: 'short' });
  const live = routines.filter((r) => !r.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const sortedLogs = [...logs].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));

  const addPreset = async (preset) => {
    await save('workout_routines', {
      name: preset.name,
      days: preset.days,
      exercises: preset.exercises.map((e) => ({ ...e, id: newId() })),
      archived: false,
      order: Date.now(),
    });
    toast(t('Added {name}', { name: preset.name }));
  };

  return (
    <div className="page">
      <PageHeader title={t('Workout')} sub={t('Routines, sets, weights, and a quiet rest timer.')}>
        <Seg
          value={tab}
          onChange={setTab}
          options={[
            { value: 'routines', label: t('Routines') },
            { value: 'history', label: t('History') },
            { value: 'prs', label: t('Records') },
          ]}
        />
        <button className="btn primary" onClick={() => setEditing({})}><Plus size={16} strokeWidth={1.5} />{t('New routine')}</button>
      </PageHeader>

      {stats30 && (
        <div className="grid cols-4" style={{ marginBottom: 20 }}>
          <Stat label={t('Sessions (30d)')} value={n(stats30.sessions)} />
          <Stat label={t('Active minutes (30d)')} value={n(stats30.totalMin)} />
          <Stat label={t('Sets completed (30d)')} value={n(stats30.totalSets)} />
          <Stat label={t('Volume (30d)')} value={n(stats30.totalWeightKg)} unit="kg" />
        </div>
      )}

      {tab === 'routines' && (
        !live.length ? (
          <section className="card stack">
            <Empty title={t('No routines yet')} action={<button className="btn primary" onClick={() => setEditing({})}>{t('Create a routine')}</button>}>
              {t('Build your own split or start from a template below.')}
            </Empty>
            <div className="row wrap" style={{ justifyContent: 'center', gap: 8 }}>
              {WORKOUT_PRESETS.map((p) => (
                <button key={p.key} className="btn sm" onClick={() => addPreset(p)}>
                  <Plus size={14} strokeWidth={1.5} />{p.name}
                </button>
              ))}
            </div>
          </section>
        ) : (
          <div className="grid cols-2">
            {live.map((r) => (
              <section key={r.id} className="card stack" style={{ gap: 12 }}>
                <div className="row between">
                  <div>
                    <h2 style={{ fontSize: 16, fontWeight: 600 }}>{r.name}</h2>
                    <div className="xs muted">{(r.days || []).map(dayShort).join(', ') || t('Any day')}</div>
                  </div>
                  <button className="btn ghost icon sm" onClick={() => setEditing(r)} aria-label={t('Edit')}><Pencil size={15} strokeWidth={1.5} /></button>
                </div>
                <div className="stack" style={{ gap: 4 }}>
                  {(r.exercises || []).map((ex, i) => (
                    <div key={ex.id || i} className="row between xs">
                      <span className="sub">{ex.name}</span>
                      <span className="muted num">
                        {n(ex.targetSets)} × {ex.kind === 'duration' ? `${n(ex.targetSec)}s` : n(ex.targetReps)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="row" style={{ paddingTop: 8, borderTop: '1px solid var(--line)' }}>
                  <button className="btn primary sm" onClick={() => setActiveRoutine(r)}>
                    <Play size={14} strokeWidth={1.5} />{t('Start session')}
                  </button>
                </div>
              </section>
            ))}
          </div>
        )
      )}

      {tab === 'history' && (
        <section className="card flush">
          {!sortedLogs.length ? <p className="small muted" style={{ padding: 20 }}>{t('No workouts logged yet')}</p> : (
            <div className="list">
              {sortedLogs.slice(0, 50).map((l) => {
                const vol = sessionVolume(l);
                return (
                  <div key={l.id} className="li">
                    <div className="li-main">
                      <div className="li-title">{l.routineName || t('Workout')}</div>
                      <div className="li-meta num">
                        {[date(l.date, { weekday: 'short', day: 'numeric', month: 'short' }), `${n(vol.totalSets)} ${t('sets')}`, vol.totalWeightKg ? `${n(vol.totalWeightKg)} kg` : null, l.note].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <button className="btn ghost icon sm" onClick={() => remove('workout_logs', l.id)} aria-label={t('Delete')}><Trash2 size={14} strokeWidth={1.5} /></button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === 'prs' && (
        <section className="card flush">
          {!prs.length ? <p className="small muted" style={{ padding: 20 }}>{t('Log a few sessions to see personal records')}</p> : (
            <div className="list">
              {prs.map((pr) => (
                <div key={pr.name} className="li">
                  <div className="li-main">
                    <div className="li-title">{pr.name}</div>
                    <div className="li-meta">{date(pr.date)}</div>
                  </div>
                  <span className="num small" style={{ fontWeight: 500 }}>
                    {pr.kind === 'weight' ? `${n(pr.maxWeight)} kg × ${n(pr.maxReps)}` : pr.kind === 'duration' ? `${n(pr.maxSec)} s` : `${n(pr.maxReps)} ${t('reps')}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {editing && <RoutineSheet routine={editing.id ? editing : null} onClose={() => setEditing(null)} />}
    </div>
  );
}

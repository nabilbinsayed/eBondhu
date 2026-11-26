import { useState } from 'react';
import { Plus } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { save, remove } from '../lib/db.js';
import { today, addDays, diffDays } from '../lib/dates.js';
import { goalProgress } from '../lib/stats.js';
import { PROFILE_ID, currentCourses } from '../lib/program.js';
import { PageHeader, Sheet, Field, Seg, Empty, Bar, Stepper, useRows } from '../components/ui.jsx';

function GoalSheet({ goal, trackers, subjects, onClose }) {
  const { t } = usePrefs();
  const [f, setF] = useState({ title: '', source: 'manual', trackerId: trackers[0]?.id || '', subjectId: '', target: '', unit: '', current: 0, startDate: today(), endDate: addDays(today(), 30), ...goal });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const ok = f.title.trim() && Number(f.target) > 0;
  const submit = async (e) => {
    e?.preventDefault();
    if (!ok) return;
    await save('goals', {
      ...(goal?.id ? { id: goal.id } : {}),
      title: f.title.trim(), source: f.source, trackerId: f.source === 'tracker' ? f.trackerId : null,
      subjectId: f.source === 'focus' ? f.subjectId || null : null, target: Number(f.target),
      unit: f.source === 'manual' ? f.unit : '', current: Number(f.current) || 0,
      startDate: f.startDate, endDate: f.endDate, done: !!f.done,
    });
    onClose();
  };
  return (
    <Sheet title={goal?.id ? t('Edit goal') : t('New goal')} onClose={onClose} footer={<>
      {goal?.id && <button className="btn ghost danger left" onClick={async () => { await remove('goals', goal.id); onClose(); }}>{t('Delete')}</button>}
      <button className="btn" onClick={onClose}>{t('Cancel')}</button>
      <button className="btn primary" onClick={submit} disabled={!ok}>{t('Save')}</button>
    </>}>
      <form className="stack" onSubmit={submit}>
        <Field label={t('Goal')}><input className="input" value={f.title} onChange={set('title')} placeholder={t('Finish the physics syllabus')} /></Field>
        <div className="field"><span>{t('Progress comes from')}</span>
          <Seg full value={f.source} onChange={set('source')} options={[
            { value: 'manual', label: t('I update it') },
            { value: 'tracker', label: t('A tracker') },
            { value: 'focus', label: t('Focus hours') },
          ]} />
        </div>
        {f.source === 'tracker' && (
          <Field label={t('Tracker')} hint={t('Adds up everything logged between the dates')}>
            <select className="select" value={f.trackerId} onChange={set('trackerId')}>
              {trackers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
        )}
        {f.source === 'focus' && (
          <Field label={t('Subject')} hint={t('Counts focus timer sessions between the dates')}>
            <select className="select" value={f.subjectId || ''} onChange={set('subjectId')}>
              <option value="">{t('All subjects')}</option>
              {subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
        )}
        <div className="grid cols-2">
          <Field label={f.source === 'focus' ? t('Target hours') : t('Target')}><input className="input" type="number" inputMode="decimal" value={f.target} onChange={set('target')} /></Field>
          {f.source === 'manual' && <Field label={t('Unit')} hint={t('Optional')}><input className="input" value={f.unit} onChange={set('unit')} placeholder={t('chapters')} /></Field>}
        </div>
        <div className="grid cols-2">
          <Field label={t('From')}><input className="input" type="date" value={f.startDate} onChange={set('startDate')} /></Field>
          <Field label={t('By')}><input className="input" type="date" value={f.endDate} onChange={set('endDate')} /></Field>
        </div>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

export default function Goals() {
  const { t, n, date } = usePrefs();
  const [sheet, setSheet] = useState(null);
  const goals = useRows('goals');
  const trackers = useRows('trackers');
  const subjects = useRows('subjects');
  const entries = useRows('entries');
  const sessions = useRows('sessions');
  const profiles = useRows('profile');
  if (!goals || !trackers || !subjects || !entries || !sessions) return <div className="page" />;

  const ctx = { entries, sessions, trackers };
  const rows = goals.map((g) => ({ g, p: goalProgress(g, ctx) }));
  const active = rows.filter(({ g, p }) => !g.done && p.pct < 1).sort((a, b) => (a.g.endDate || '').localeCompare(b.g.endDate || ''));
  const finished = rows.filter(({ g, p }) => g.done || p.pct >= 1);

  const unitOf = (g) => g.source === 'focus' ? t('h') : g.source === 'tracker' ? (trackers.find((x) => x.id === g.trackerId)?.unit || '') : g.unit;

  const card = ({ g, p }) => {
    const left = g.endDate ? diffDays(g.endDate, today()) : null;
    const span = g.startDate && g.endDate ? Math.max(1, diffDays(g.endDate, g.startDate)) : null;
    const expected = span ? Math.min(1, Math.max(0, diffDays(today(), g.startDate) / span)) : null;
    const behind = expected != null && p.pct + 0.05 < expected && p.pct < 1;
    return (
      <section key={g.id} className="card" style={{ cursor: 'pointer' }} onClick={() => setSheet(g)}>
        <div className="row between" style={{ marginBottom: 4, alignItems: 'flex-start' }}>
          <h2 style={{ fontSize: 15, fontWeight: 600 }}>{g.title}</h2>
          {p.pct >= 1 || g.done ? <span className="chip accent">{t('Reached')}</span>
            : behind ? <span className="chip warn">{t('Behind')}</span>
            : left != null && left < 0 ? <span className="chip danger">{t('Past date')}</span> : null}
        </div>
        <div className="xs muted" style={{ marginBottom: 16 }}>
          {g.endDate && (left >= 0 ? t('By {d} · {n} days left', { d: date(g.endDate), n: left }) : t('Was due {d}', { d: date(g.endDate) }))}
        </div>
        <div className="row between" style={{ marginBottom: 8, alignItems: 'baseline' }}>
          <span className="stat-value" style={{ fontSize: 24 }}>{n(Math.round(p.current * 10) / 10)}<small>/ {n(p.target)} {unitOf(g)}</small></span>
          <span className="small muted num">{n(Math.round(p.pct * 100))}%</span>
        </div>
        <Bar pct={p.pct} />
        {g.source === 'manual' && !g.done && p.pct < 1 && (
          <div className="row" style={{ marginTop: 16 }} onClick={(e) => e.stopPropagation()}>
            <Stepper value={g.current ?? 0} onChange={(v) => save('goals', { id: g.id, current: Number(v) || 0 })} label={t('Progress')} />
            <span className="xs muted">{t('Update progress')}</span>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="page">
      <PageHeader title={t('Goals')} sub={t('Bigger things with a finish line. Link a goal to a tracker or to focus time and it fills up on its own.')}>
        <button className="btn primary" onClick={() => setSheet({})}><Plus size={16} strokeWidth={1.5} />{t('New goal')}</button>
      </PageHeader>
      {!active.length && !finished.length ? (
        <section className="card"><Empty title={t('No goals yet')} action={<button className="btn primary" onClick={() => setSheet({})}>{t('Set a goal')}</button>}>
          {t('For example: 40 hours of physics this month, or read 300 pages by December.')}
        </Empty></section>
      ) : (
        <div className="stack-lg">
          {active.length > 0 && <div className="grid cols-2">{active.map(card)}</div>}
          {finished.length > 0 && (
            <div>
              <h3 className="section-title">{t('Reached')}</h3>
              <div className="grid cols-2">{finished.map(card)}</div>
            </div>
          )}
        </div>
      )}
      {sheet && <GoalSheet goal={sheet.id ? sheet : null} trackers={trackers.filter((x) => !x.archived)} subjects={currentCourses(subjects, profiles?.find((x) => x.id === PROFILE_ID), sheet.subjectId)} onClose={() => setSheet(null)} />}
    </div>
  );
}

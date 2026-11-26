import { useState } from 'react';
import { save, remove } from '../lib/db.js';
import { entryId, KINDS } from '../lib/stats.js';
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
  if (tracker.kind === 'rating') return <div style={{ width: 200 }}><Scale value={value ?? null} onChange={set} /></div>;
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

export function TrackerSheet({ tracker, onClose }) {
  const { t, date } = usePrefs();
  const [f, setF] = useState(() => ({ name: '', kind: 'check', unit: '', target: '', days: [], pinned: true, ...tracker }));
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const week = [1, 2, 3, 4, 5, 6, 0];
  const dayName = (d) => date(new Date(2026, 10, 15 + d), { weekday: 'short' }); // 15 Nov 2026 is a Sunday

  const submit = async (e) => {
    e?.preventDefault();
    if (!f.name.trim()) return;
    await save('trackers', {
      ...(tracker?.id ? { id: tracker.id } : {}),
      name: f.name.trim(), kind: f.kind, unit: f.unit.trim(),
      target: f.target === '' || f.kind === 'check' || f.kind === 'rating' ? null : Number(f.target),
      days: f.days, pinned: f.pinned, archived: f.archived || false,
      fromFocus: f.kind === 'duration' && !!f.fromFocus,
      order: f.order ?? Date.now(),
    });
    onClose();
  };

  return (
    <Sheet title={tracker?.id ? t('Edit tracker') : t('New tracker')} onClose={onClose}
      footer={<>
        {tracker?.id && <button className="btn ghost danger left" onClick={async () => { await remove('trackers', tracker.id); onClose(); }}>{t('Delete')}</button>}
        <button className="btn" onClick={onClose}>{t('Cancel')}</button>
        <button className="btn primary" onClick={submit} disabled={!f.name.trim()}>{t('Save')}</button>
      </>}>
      <form onSubmit={submit} className="stack">
        <Field label={t('Name')}><input className="input" value={f.name} onChange={set('name')} placeholder={t('Reading, gym, revision…')} /></Field>
        <Field label={t('Type')}>
          <select className="select" value={f.kind} onChange={set('kind')}>
            {KINDS.map((k) => <option key={k} value={k}>{kindLabel(t, k)}</option>)}
          </select>
        </Field>
        {!['check', 'rating'].includes(f.kind) && (
          <div className="grid cols-2">
            <Field label={t('Daily target')} hint={t('Optional')}><input className="input" type="number" inputMode="decimal" value={f.target ?? ''} onChange={set('target')} /></Field>
            {f.kind !== 'duration' && <Field label={t('Unit')} hint={t('Optional')}><input className="input" value={f.unit} onChange={set('unit')} placeholder={t('pages')} /></Field>}
          </div>
        )}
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

import { useMemo, useState } from 'react';
import { Plus, Check as CheckIcon, Banknote, Pencil, Trash2, ChevronRight, ArrowLeft } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { save, remove } from '../lib/db.js';
import { today } from '../lib/dates.js';
import { batchSummary, batchClasses, batchPayments, tuitionOverview } from '../lib/tuition.js';
import { haptic } from '../lib/android.js';
import { useBackHandler } from '../lib/back.js';
import { PageHeader, Empty, Stat, Bar, Sheet, Field, Seg, Switch, useRows, useToast } from '../components/ui.jsx';

const WEEK = [6, 0, 1, 2, 3, 4, 5]; // Sat..Fri

function BatchSheet({ batch, onClose }) {
  const { t, date } = usePrefs();
  const [f, setF] = useState(() => ({
    name: '',
    subject: '',
    location: '',
    days: [6, 1, 3],
    time: '',
    billingMode: 'classes',
    classesPerCycle: 12,
    fee: '',
    contact: '',
    archived: false,
    ...batch,
  }));
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const dayName = (d) => date(new Date(2026, 10, 15 + d), { weekday: 'short' });

  const submit = async (e) => {
    e?.preventDefault();
    if (!f.name.trim()) return;
    await save('tuition_batches', {
      ...(batch?.id ? { id: batch.id } : {}),
      name: f.name.trim(),
      subject: f.subject.trim(),
      location: f.location.trim(),
      days: f.days,
      time: f.time || '',
      billingMode: f.billingMode,
      classesPerCycle: Math.max(1, Math.round(Number(f.classesPerCycle) || 12)),
      fee: Number(f.fee) || 0,
      contact: f.contact.trim(),
      archived: !!f.archived,
      order: f.order ?? Date.now(),
    });
    onClose();
  };

  return (
    <Sheet
      title={batch?.id ? t('Edit tuition') : t('New tuition')}
      onClose={onClose}
      footer={
        <>
          {batch?.id && (
            <button className="btn ghost danger left" onClick={async () => { await remove('tuition_batches', batch.id); onClose(); }}>
              {t('Delete')}
            </button>
          )}
          <button className="btn" onClick={onClose}>{t('Cancel')}</button>
          <button className="btn primary" onClick={submit} disabled={!f.name.trim()}>{t('Save')}</button>
        </>
      }
    >
      <form onSubmit={submit} className="stack">
        <Field label={t('Student or batch')}>
          <input className="input" value={f.name} onChange={set('name')} placeholder={t('Rafi (Class 10), HSC Physics…')} />
        </Field>
        <div className="grid cols-2">
          <Field label={t('Subject')} hint={t('Optional')}>
            <input className="input" value={f.subject} onChange={set('subject')} placeholder={t('Math, Physics')} />
          </Field>
          <Field label={t('Time')} hint={t('Optional')}>
            <input className="input" type="time" value={f.time} onChange={set('time')} />
          </Field>
        </div>
        <div className="field">
          <span>{t('Class days')}</span>
          <div className="seg full">
            {WEEK.map((d) => {
              const on = f.days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  className={on ? 'on' : ''}
                  aria-pressed={on}
                  onClick={() => setF((x) => ({
                    ...x,
                    days: x.days.includes(d) ? x.days.filter((y) => y !== d) : [...x.days, d],
                  }))}
                >
                  {dayName(d)}
                </button>
              );
            })}
          </div>
        </div>
        <div className="field">
          <span>{t('Billing cycle')}</span>
          <Seg
            full
            value={f.billingMode}
            onChange={(v) => setF((x) => ({ ...x, billingMode: v }))}
            options={[
              { value: 'classes', label: t('By class count') },
              { value: 'monthly', label: t('Calendar month') },
            ]}
          />
        </div>
        <div className="grid cols-2">
          {f.billingMode === 'classes' && (
            <Field label={t('Classes per cycle')}>
              <input className="input" type="number" min={1} max={60} value={f.classesPerCycle} onChange={set('classesPerCycle')} />
            </Field>
          )}
          <Field label={t('Fee (৳)')} hint={t('Optional')}>
            <input className="input" type="number" min={0} value={f.fee} onChange={set('fee')} placeholder="6000" />
          </Field>
        </div>
        <div className="grid cols-2">
          <Field label={t('Location')} hint={t('Optional')}>
            <input className="input" value={f.location} onChange={set('location')} placeholder={t('Dhanmondi / Online')} />
          </Field>
          <Field label={t('Guardian note')} hint={t('Stays on this device')}>
            <input className="input" value={f.contact} onChange={set('contact')} placeholder={t('Phone or note')} />
          </Field>
        </div>
        {batch?.id && (
          <div className="row between">
            <div><div className="small" style={{ fontWeight: 500 }}>{t('Archived')}</div><div className="xs muted">{t('Hide from active tuitions but keep history')}</div></div>
            <Switch on={!!f.archived} onChange={(v) => setF((x) => ({ ...x, archived: v }))} label={t('Archived')} />
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

function LogClassSheet({ batch, onClose }) {
  const { t } = usePrefs();
  const toast = useToast();
  const [f, setF] = useState({ date: today(), topic: '', status: 'done' });
  const submit = async (e) => {
    e?.preventDefault();
    await save('tuition_classes', { batchId: batch.id, date: f.date, topic: f.topic.trim(), status: f.status });
    haptic('success');
    toast(t('Class logged'));
    onClose();
  };
  return (
    <Sheet
      title={t('Log class · {name}', { name: batch.name })}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>{t('Cancel')}</button>
          <button className="btn primary" onClick={submit}>{t('Save')}</button>
        </>
      }
    >
      <form onSubmit={submit} className="stack">
        <Field label={t('Date')}><input className="input" type="date" value={f.date} onChange={(e) => setF((x) => ({ ...x, date: e.target.value }))} /></Field>
        <div className="field">
          <span>{t('Status')}</span>
          <Seg
            full
            value={f.status}
            onChange={(v) => setF((x) => ({ ...x, status: v }))}
            options={[
              { value: 'done', label: t('Taken') },
              { value: 'extra', label: t('Extra class') },
              { value: 'missed', label: t('Cancelled') },
            ]}
          />
        </div>
        <Field label={t('Topic covered')} hint={t('Optional')}>
          <input className="input" value={f.topic} onChange={(e) => setF((x) => ({ ...x, topic: e.target.value }))} placeholder={t('Chapter 4, quadratic equations…')} />
        </Field>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

function PaymentSheet({ batch, summary, onClose }) {
  const { t } = usePrefs();
  const toast = useToast();
  const defaultCycle = summary.dueCycles[0]?.cycle ?? summary.currentCycle;
  const defaultAmt = summary.dueCycles[0]?.due ?? (batch.fee || '');
  const [f, setF] = useState({ date: today(), cycle: String(defaultCycle), amount: String(defaultAmt), note: '' });

  const submit = async (e) => {
    e?.preventDefault();
    const amt = Number(f.amount);
    if (!amt || amt <= 0) return;
    await save('tuition_payments', {
      batchId: batch.id,
      date: f.date,
      cycle: batch.billingMode === 'monthly' ? f.cycle : Number(f.cycle) || 1,
      amount: amt,
      note: f.note.trim(),
    });
    haptic('success');
    toast(t('Payment recorded'));
    onClose();
  };

  return (
    <Sheet
      title={t('Record payment · {name}', { name: batch.name })}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>{t('Cancel')}</button>
          <button className="btn primary" onClick={submit} disabled={!Number(f.amount)}>{t('Save')}</button>
        </>
      }
    >
      <form onSubmit={submit} className="stack">
        <div className="grid cols-2">
          <Field label={t('Amount (৳)')}>
            <input className="input" type="number" min={1} value={f.amount} onChange={(e) => setF((x) => ({ ...x, amount: e.target.value }))} />
          </Field>
          <Field label={batch.billingMode === 'monthly' ? t('Month (YYYY-MM)') : t('Cycle #')}>
            <input className="input" value={f.cycle} onChange={(e) => setF((x) => ({ ...x, cycle: e.target.value }))} />
          </Field>
        </div>
        <Field label={t('Date received')}>
          <input className="input" type="date" value={f.date} onChange={(e) => setF((x) => ({ ...x, date: e.target.value }))} />
        </Field>
        <Field label={t('Note')} hint={t('Optional')}>
          <input className="input" value={f.note} onChange={(e) => setF((x) => ({ ...x, note: e.target.value }))} placeholder={t('Cash, bKash, partial…')} />
        </Field>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

function BatchDetail({ batch, classes, payments, onBack, onEdit, onLog, onPay }) {
  const { t, n, date } = usePrefs();
  useBackHandler(true, () => { onBack(); return true; });
  const sum = useMemo(() => batchSummary(batch, classes, payments), [batch, classes, payments]);
  const cls = useMemo(() => batchClasses(batch.id, classes).reverse(), [batch.id, classes]);
  const pays = useMemo(() => batchPayments(batch.id, payments).reverse(), [batch.id, payments]);

  const progressText = sum.billingMode === 'classes'
    ? t('{done} of {total} classes in cycle {c}', { done: sum.classesInCycle, total: sum.classesPerCycle, c: sum.currentCycle })
    : t('{done} classes this month', { done: sum.classesInCycle });

  return (
    <div className="page">
      <button className="btn ghost sm" style={{ marginBottom: 16 }} onClick={onBack}><ArrowLeft size={16} strokeWidth={1.5} />{t('Tuition')}</button>
      <PageHeader
        eyebrow={[batch.subject, batch.location].filter(Boolean).join(' · ') || t('Tuition')}
        title={batch.name}
        sub={[progressText, batch.fee ? `৳${n(batch.fee)}` : null, batch.contact || null].filter(Boolean).join(' · ')}
      >
        <button className="btn primary" onClick={onLog}><CheckIcon size={16} strokeWidth={1.5} />{t('Log class')}</button>
        <button className="btn" onClick={onPay}><Banknote size={16} strokeWidth={1.5} />{t('Payment')}</button>
        <button className="btn" onClick={onEdit}><Pencil size={16} strokeWidth={1.5} />{t('Edit')}</button>
      </PageHeader>

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <Stat label={t('Total classes')} value={n(sum.totalClasses)} />
        <Stat label={sum.billingMode === 'classes' ? t('Current cycle') : t('This month')} value={sum.billingMode === 'classes' ? `${n(sum.classesInCycle)} / ${n(sum.classesPerCycle)}` : n(sum.classesInCycle)} />
        <Stat label={t('Pending due')} value={`৳${n(sum.totalDue)}`} />
        <Stat label={t('Total earned')} value={`৳${n(sum.totalEarned)}`} />
      </div>

      <div className="grid split">
        <section className="card flush">
          <div className="card-h" style={{ padding: '20px 20px 0', marginBottom: 8 }}>
            <h2>{t('Class log')}</h2>
            <span className="meta num">{n(cls.length)}</span>
          </div>
          {!cls.length ? <p className="small muted" style={{ padding: '0 20px 20px' }}>{t('No classes logged yet')}</p> : (
            <div className="list">
              {cls.slice(0, 60).map((c) => (
                <div key={c.id} className="li" style={{ minHeight: 44 }}>
                  <div className="li-main">
                    <div className="li-title">{date(c.date, { weekday: 'short', day: 'numeric', month: 'short' })}</div>
                    {c.topic && <div className="li-meta">{c.topic}</div>}
                  </div>
                  {c.status === 'missed' && <span className="chip">{t('Cancelled')}</span>}
                  {c.status === 'extra' && <span className="chip">{t('Extra')}</span>}
                  <button className="btn ghost icon sm" onClick={() => remove('tuition_classes', c.id)} aria-label={t('Delete')}><Trash2 size={14} strokeWidth={1.5} /></button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card flush">
          <div className="card-h" style={{ padding: '20px 20px 0', marginBottom: 8 }}>
            <h2>{t('Payments')}</h2>
            <span className="meta num">৳{n(sum.totalEarned)}</span>
          </div>
          {!pays.length ? <p className="small muted" style={{ padding: '0 20px 20px' }}>{t('No payments recorded yet')}</p> : (
            <div className="list">
              {pays.map((p) => (
                <div key={p.id} className="li" style={{ minHeight: 44 }}>
                  <div className="li-main">
                    <div className="li-title num">৳{n(p.amount)}</div>
                    <div className="li-meta">
                      {[date(p.date), batch.billingMode === 'monthly' ? p.cycle : t('Cycle {n}', { n: p.cycle }), p.note].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <button className="btn ghost icon sm" onClick={() => remove('tuition_payments', p.id)} aria-label={t('Delete')}><Trash2 size={14} strokeWidth={1.5} /></button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function Tuition() {
  const { t, n, date } = usePrefs();
  const toast = useToast();
  const batches = useRows('tuition_batches');
  const classes = useRows('tuition_classes');
  const payments = useRows('tuition_payments');
  const [selectedId, setSelectedId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [logging, setLogging] = useState(null);
  const [paying, setPaying] = useState(null);
  const [showArchived, setShowArchived] = useState(false);

  const overview = useMemo(
    () => (batches && classes && payments ? tuitionOverview(batches, classes, payments) : null),
    [batches, classes, payments],
  );

  if (!batches || !classes || !payments) return <div className="page" />;

  const selected = selectedId ? batches.find((b) => b.id === selectedId) : null;
  const dayShort = (d) => date(new Date(2026, 10, 15 + d), { weekday: 'short' });

  const quickLog = async (b) => {
    await save('tuition_classes', { batchId: b.id, date: today(), topic: '', status: 'done' });
    haptic('success');
    toast(t('Logged class for {name}', { name: b.name }));
  };

  if (selected) {
    const sum = batchSummary(selected, classes, payments);
    return (
      <>
        <BatchDetail
          batch={selected}
          classes={classes}
          payments={payments}
          onBack={() => setSelectedId(null)}
          onEdit={() => setEditing(selected)}
          onLog={() => setLogging(selected)}
          onPay={() => setPaying({ batch: selected, summary: sum })}
        />
        {editing && <BatchSheet batch={editing.id ? editing : null} onClose={() => setEditing(null)} />}
        {logging && <LogClassSheet batch={logging} onClose={() => setLogging(null)} />}
        {paying && <PaymentSheet batch={paying.batch} summary={paying.summary} onClose={() => setPaying(null)} />}
      </>
    );
  }

  const active = batches.filter((b) => !b.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const archived = batches.filter((b) => b.archived);

  return (
    <div className="page">
      <PageHeader title={t('Tuition')} sub={t('Keep count of classes, billing cycles, and pending fees for each student or batch.')}>
        <button className="btn primary" onClick={() => setEditing({})}><Plus size={16} strokeWidth={1.5} />{t('Add tuition')}</button>
      </PageHeader>

      {overview && active.length > 0 && (
        <div className="grid cols-4" style={{ marginBottom: 20 }}>
          <Stat label={t('Active tuitions')} value={n(overview.activeBatches)} />
          <Stat label={t('Classes this month')} value={n(overview.monthClasses)} />
          <Stat label={t('Earned this month')} value={`৳${n(overview.monthEarned)}`} />
          <Stat label={t('Pending due')} value={`৳${n(overview.totalDue)}`} />
        </div>
      )}

      {!active.length ? (
        <section className="card">
          <Empty title={t('No tuitions added yet')} action={<button className="btn primary" onClick={() => setEditing({})}>{t('Add tuition')}</button>}>
            {t('Add your students or batches to count classes per cycle and keep track of fees.')}
          </Empty>
        </section>
      ) : (
        <div className="grid cols-2">
          {active.map((b) => {
            const sum = batchSummary(b, classes, payments);
            const pct = sum.billingMode === 'classes' && sum.classesPerCycle ? sum.classesInCycle / sum.classesPerCycle : 0;
            const schedDays = (b.days || []).map(dayShort).join(', ');
            const loggedToday = classes.some((c) => c.batchId === b.id && c.date === today() && c.status !== 'missed');
            return (
              <section key={b.id} className="card stack" style={{ gap: 14 }}>
                <div className="row between" style={{ alignItems: 'flex-start' }}>
                  <button
                    type="button"
                    className="grow"
                    style={{ border: 0, background: 'none', textAlign: 'left', padding: 0, cursor: 'pointer' }}
                    onClick={() => setSelectedId(b.id)}
                  >
                    <div className="row" style={{ gap: 6 }}>
                      <h2 style={{ fontSize: 16, fontWeight: 600 }}>{b.name}</h2>
                      <ChevronRight size={15} strokeWidth={1.5} className="muted" />
                    </div>
                    <div className="xs muted" style={{ marginTop: 2 }}>
                      {[b.subject, schedDays, b.time].filter(Boolean).join(' · ') || t('Flexible schedule')}
                    </div>
                  </button>
                  {sum.totalDue > 0 && <span className="chip warn num">{t('Due ৳{n}', { n: n(sum.totalDue) })}</span>}
                </div>

                {sum.billingMode === 'classes' ? (
                  <div>
                    <div className="row between xs" style={{ marginBottom: 6 }}>
                      <span className="sub">{t('Cycle {c}', { c: sum.currentCycle })}</span>
                      <span className="num muted">{n(sum.classesInCycle)} / {n(sum.classesPerCycle)} {t('classes')}</span>
                    </div>
                    <Bar pct={pct} />
                  </div>
                ) : (
                  <div className="row between xs">
                    <span className="sub">{t('This month')}</span>
                    <span className="num muted">{n(sum.classesInCycle)} {t('classes')}</span>
                  </div>
                )}

                <div className="row between wrap" style={{ paddingTop: 8, borderTop: '1px solid var(--line)' }}>
                  <span className="xs muted num">{b.fee ? `৳${n(b.fee)}` : ''}</span>
                  <div className="row">
                    <button className="btn sm" onClick={() => setPaying({ batch: b, summary: sum })}>
                      <Banknote size={14} strokeWidth={1.5} />{t('Pay')}
                    </button>
                    <button
                      className={`btn sm${loggedToday ? '' : ' primary'}`}
                      onClick={() => quickLog(b)}
                    >
                      <CheckIcon size={14} strokeWidth={1.5} />{loggedToday ? t('+1 class') : t('Class done')}
                    </button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {archived.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <button className="btn ghost sm" onClick={() => setShowArchived((x) => !x)}>{t('Archived')} <span className="num muted">{n(archived.length)}</span></button>
          {showArchived && (
            <section className="card flush" style={{ marginTop: 8 }}>
              <div className="list">
                {archived.map((b) => (
                  <button key={b.id} className="li clickable" style={{ border: 0, background: 'none', width: '100%', textAlign: 'left' }} onClick={() => setSelectedId(b.id)}>
                    <div className="li-main"><div className="li-title">{b.name}</div></div>
                    <ChevronRight size={16} strokeWidth={1.5} className="muted" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {editing && <BatchSheet batch={editing.id ? editing : null} onClose={() => setEditing(null)} />}
      {logging && <LogClassSheet batch={logging} onClose={() => setLogging(null)} />}
      {paying && <PaymentSheet batch={paying.batch} summary={paying.summary} onClose={() => setPaying(null)} />}
    </div>
  );
}

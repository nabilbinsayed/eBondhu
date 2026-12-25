import { useState } from 'react';
import { ArrowRight, Check as CheckIcon, GraduationCap, Plus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { usePrefs } from '../lib/prefs.jsx';
import { save, remove } from '../lib/db.js';
import { today, diffDays, periodRange } from '../lib/dates.js';
import { sumBy, avg } from '../lib/stats.js';
import { gpaOf, gpOf, byTerm, scaleOf, neededFor } from '../lib/grades.js';
import { PROFILE_ID, findProgram, currentCourses, nextTerm, coverage, cycleTopic, topicId, topicMap, isGpaEnabled } from '../lib/program.js';
import { PageHeader, Sheet, Field, Check, Empty, Stat, Seg, Bar, useRows, useToast } from '../components/ui.jsx';
import { ProgramSheet, ElectiveSheet, SubjectSheet, markGrade } from '../components/study.jsx';
import { WeekView } from '../components/schedule.jsx';

const TABS = ['deadlines', 'week', 'courses', 'syllabus', 'marks', 'results'];

function TaskSheet({ task, subjects, onClose }) {
  const { t } = usePrefs();
  const [f, setF] = useState({ title: '', kind: 'assignment', subjectId: '', due: today(), note: '', ...task });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const submit = async (e) => {
    e?.preventDefault();
    if (!f.title.trim()) return;
    await save('tasks', { ...(task?.id ? { id: task.id } : {}), title: f.title.trim(), kind: f.kind, subjectId: f.subjectId || null, due: f.due, note: f.note, done: !!f.done });
    onClose();
  };
  return (
    <Sheet title={task?.id ? t('Edit deadline') : t('New deadline')} onClose={onClose} footer={<>
      {task?.id && <button className="btn ghost danger left" onClick={async () => { await remove('tasks', task.id); onClose(); }}>{t('Delete')}</button>}
      <button className="btn" onClick={onClose}>{t('Cancel')}</button>
      <button className="btn primary" onClick={submit} disabled={!f.title.trim()}>{t('Save')}</button>
    </>}>
      <form className="stack" onSubmit={submit}>
        <Field label={t('Title')}><input className="input" value={f.title} onChange={set('title')} placeholder={t('Lab report 3')} /></Field>
        <div className="field"><span>{t('Type')}</span>
          <Seg full value={f.kind} onChange={set('kind')} options={[{ value: 'assignment', label: t('Assignment') }, { value: 'exam', label: t('Exam') }, { value: 'task', label: t('Task') }]} />
        </div>
        <div className="grid cols-2">
          <Field label={t('Subject')}>
            <select className="select" value={f.subjectId || ''} onChange={set('subjectId')}>
              <option value="">{t('None')}</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label={t('Due')}><input className="input" type="date" value={f.due} onChange={set('due')} /></Field>
        </div>
        <Field label={t('Note')} hint={t('Optional')}><input className="input" value={f.note || ''} onChange={set('note')} /></Field>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

function MarkSheet({ mark, subjects, onClose }) {
  const { t } = usePrefs();
  const [f, setF] = useState({ title: '', subjectId: subjects[0]?.id || '', score: '', outOf: 100, date: today(), ...mark });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const ok = f.title.trim() && f.score !== '' && Number(f.outOf) > 0;
  const submit = async (e) => {
    e?.preventDefault();
    if (!ok) return;
    await save('marks', { ...(mark?.id ? { id: mark.id } : {}), title: f.title.trim(), subjectId: f.subjectId || null, score: Number(f.score), outOf: Number(f.outOf), date: f.date });
    onClose();
  };
  return (
    <Sheet title={mark?.id ? t('Edit mark') : t('New mark')} onClose={onClose} footer={<>
      {mark?.id && <button className="btn ghost danger left" onClick={async () => { await remove('marks', mark.id); onClose(); }}>{t('Delete')}</button>}
      <button className="btn" onClick={onClose}>{t('Cancel')}</button>
      <button className="btn primary" onClick={submit} disabled={!ok}>{t('Save')}</button>
    </>}>
      <form className="stack" onSubmit={submit}>
        <Field label={t('Title')}><input className="input" value={f.title} onChange={set('title')} placeholder={t('Class test 2')} /></Field>
        <Field label={t('Subject')}>
          <select className="select" value={f.subjectId || ''} onChange={set('subjectId')}>
            <option value="">{t('None')}</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <div className="grid cols-3" style={{ gridTemplateColumns: '1fr 1fr 1.4fr' }}>
          <Field label={t('Score')}><input className="input" type="number" inputMode="decimal" value={f.score} onChange={set('score')} /></Field>
          <Field label={t('Out of')}><input className="input" type="number" inputMode="decimal" value={f.outOf} onChange={set('outOf')} /></Field>
          <Field label={t('Date')}><input className="input" type="date" value={f.date} onChange={set('date')} /></Field>
        </div>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

function TopicDot({ status }) {
  if (status === 'revised') return <span className="tdot revised" aria-hidden><CheckIcon size={12} strokeWidth={2.5} /></span>;
  if (status === 'studied') return <span className="tdot studied" aria-hidden />;
  return <span className="tdot" aria-hidden />;
}

function Coverage({ c }) {
  const { n } = usePrefs();
  if (!c) return null;
  return (
    <div style={{ width: 88 }}>
      <div className="xs muted num" style={{ textAlign: 'right', marginBottom: 4 }}>{n(Math.round(c.pct * 100))}%</div>
      <Bar pct={c.pct} />
    </div>
  );
}

export default function Study() {
  const { t, n, n2, date, mins, credits } = usePrefs();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [sheet, setSheet] = useState(null);
  const [showDone, setShowDone] = useState(false);
  const [showOther, setShowOther] = useState(false);
  const [target, setTarget] = useState('');
  const [newTopic, setNewTopic] = useState({});
  const allTasks = useRows('tasks');
  // Quick to-dos live in the same table but belong to the to-do list, not to study deadlines.
  const tasks = allTasks && allTasks.filter((x) => x.kind !== 'todo');
  const subjects = useRows('subjects');
  const marks = useRows('marks');
  const sessions = useRows('sessions');
  const topicRows = useRows('topics');
  const profiles = useRows('profile');
  if (!tasks || !subjects || !marks || !sessions || !topicRows || !profiles) return <div className="page" />;

  const profile = profiles.find((p) => p.id === PROFILE_ID) || null;
  const program = findProgram(profile);
  const scale = profile?.scale || 'bd-ugc';
  const letters = scaleOf(scale);
  const tmap = topicMap(topicRows);
  const termInfo = program?.terms.find((x) => x.key === profile.currentTerm);
  const termIdx = program ? program.terms.findIndex((x) => x.key === profile.currentTerm) : -1;

  const live = subjects.filter((s) => !s.archived);
  const gpaOn = isGpaEnabled(profile, live);
  const visibleTabs = gpaOn ? TABS : TABS.filter((k) => k !== 'results');
  const rawTab = params.get('tab');
  const tab = visibleTabs.includes(rawTab) ? rawTab : 'deadlines';
  const setTab = (k) => setParams({ tab: k }, { replace: true });
  const isCurrent = (s) => !program || !s.termKey || s.termKey === profile.currentTerm;
  const current = live.filter(isCurrent).sort((a, b) => (a.kind === 'sessional') - (b.kind === 'sessional') || a.name.localeCompare(b.name));
  const other = live.filter((s) => !isCurrent(s));
  const subj = (id) => subjects.find((s) => s.id === id);

  const cg = gpaOf(live, scale);
  const totalCredits = program?.totalCredits || null;
  const wk = periodRange('week');
  const weekSessions = sessions.filter((s) => s.date >= wk.from && s.date <= wk.to);
  const open = tasks.filter((x) => !x.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const done = tasks.filter((x) => x.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const groups = [
    { key: 'over', label: t('Overdue'), rows: open.filter((x) => x.due && x.due < today()) },
    { key: 'week', label: t('Next 7 days'), rows: open.filter((x) => x.due && x.due >= today() && diffDays(x.due, today()) <= 7) },
    { key: 'later', label: t('Later'), rows: open.filter((x) => !x.due || diffDays(x.due, today()) > 7) },
  ].filter((gr) => gr.rows.length);
  const covs = current.map((s) => coverage(s, tmap)).filter(Boolean);
  const syllabusPct = covs.length ? covs.reduce((a, c) => a + c.pct, 0) / covs.length : null;
  const avgPct = avg(marks.map((m) => (m.score / m.outOf) * 100));

  const addLabel = { deadlines: t('New deadline'), week: t('New deadline'), courses: t('New course'), syllabus: t('New course'), marks: t('New mark'), results: t('New course') }[tab];
  const add = () => setSheet({ type: tab === 'week' ? 'deadlines' : tab === 'deadlines' || tab === 'marks' ? tab : 'courses', item: {} });

  const taskRow = (x) => {
    const d = x.due ? diffDays(x.due, today()) : null;
    const cov = x.kind === 'exam' && x.subjectId && subj(x.subjectId) ? coverage(subj(x.subjectId), tmap) : null;
    return (
      <div key={x.id} className={`li${x.done ? ' done' : ''}`}>
        <Check on={x.done} label={x.title} onChange={(v) => save('tasks', { id: x.id, done: v, doneAt: v ? Date.now() : null })} />
        <button className="li-main" style={{ border: 0, background: 'none', padding: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setSheet({ type: 'deadlines', item: x })}>
          <div className="li-title">{x.title}</div>
          <div className="li-meta">{[subj(x.subjectId)?.name, t(x.kind === 'exam' ? 'Exam' : x.kind === 'assignment' ? 'Assignment' : 'Task'), cov && !x.done ? t('syllabus {p}% ready', { p: Math.round(cov.pct * 100) }) : null, x.note].filter(Boolean).join(' · ')}</div>
        </button>
        {x.due && (
          <span className={`chip${!x.done && d < 0 ? ' danger' : !x.done && d <= 1 ? ' warn' : ''}`}>
            {x.done ? date(x.due) : d < 0 ? t(-d === 1 ? '{n} day late' : '{n} days late', { n: -d }) : d === 0 ? t('Today') : d === 1 ? t('Tomorrow') : date(x.due, { weekday: 'short', day: 'numeric', month: 'short' })}
          </span>
        )}
      </div>
    );
  };

  const courseRow = (s) => {
    const cov = coverage(s, tmap);
    const gp = gpOf(s, scale);
    if (s.elective && !s.electiveChoice && program?.electives?.[s.elective]) {
      return (
        <div key={s.id} className="li">
          <div className="li-main"><div className="li-title">{s.name}</div><div className="li-meta">{[credits(s.credits), t('Elective')].join(' · ')}</div></div>
          <button className="btn sm" onClick={() => setSheet({ type: 'elective', item: s })}>{t('Choose')}</button>
        </div>
      );
    }
    return (
      <button key={s.id} className="li clickable" style={{ border: 0, borderTop: '1px solid var(--line)', background: 'none', width: '100%', textAlign: 'left' }} onClick={() => setSheet({ type: 'courses', item: s })}>
        <div className="li-main">
          <div className="li-title">{s.name}</div>
          <div className="li-meta">{[s.code, gpaOn && s.credits ? credits(s.credits) : null, gpaOn && s.kind === 'sessional' ? t('Sessional') : null, !program && s.term ? s.term : null].filter(Boolean).join(' · ')}</div>
        </div>
        {gpaOn && gp != null ? <span className="chip accent num">{s.grade || n2(gp)}</span> : <Coverage c={cov} />}
      </button>
    );
  };

  const terms = byTerm(live, scale);
  const remaining = totalCredits && cg ? Math.max(0, totalCredits - cg.credits) : null;
  const need = target && remaining ? neededFor(Number(target), cg, remaining) : null;

  return (
    <div className="page">
      <PageHeader eyebrow={program ? `${program.short || program.name}${termInfo ? ` · ${termInfo.label}` : ''}` : null} title={t('Study')}
        sub={program ? null : t('Deadlines, subjects, syllabus and marks in one place')}>
        <button className="btn ghost" onClick={() => setSheet({ type: 'program' })}><GraduationCap size={16} strokeWidth={1.5} />{gpaOn ? t('GPA & Degree') : t('GPA')}</button>
        <button className="btn primary" onClick={add}><Plus size={16} strokeWidth={1.5} />{addLabel}</button>
      </PageHeader>

      <div className="grid cols-4" style={{ marginBottom: 32 }}>
        {gpaOn ? (
          <>
            <Stat label={t('CGPA')} value={cg ? n2(cg.value) : '–'} unit={cg ? credits(cg.credits) : null} />
            {totalCredits
              ? <Stat label={t('Credits earned')} value={n(cg?.earned || 0)} unit={`/ ${n(totalCredits)}`} />
              : <Stat label={t('Focus this week')} value={mins(sumBy(weekSessions, (s) => s.minutes))} />}
            <Stat label={t('Open deadlines')} value={n(open.length)} />
            {syllabusPct != null
              ? <Stat label={t('Syllabus covered')} value={n(Math.round(syllabusPct * 100))} unit="%" />
              : <Stat label={t('Average mark')} value={avgPct == null ? '–' : n(Math.round(avgPct))} unit={avgPct == null ? null : '%'} />}
          </>
        ) : (
          <>
            <Stat label={t('Open deadlines')} value={n(open.length)} />
            <Stat label={t('Focus this week')} value={mins(sumBy(weekSessions, (s) => s.minutes))} />
            <Stat label={t('Syllabus covered')} value={syllabusPct == null ? '–' : n(Math.round(syllabusPct * 100))} unit={syllabusPct == null ? null : '%'} />
            <Stat label={t('Average mark')} value={avgPct == null ? '–' : n(Math.round(avgPct))} unit={avgPct == null ? null : '%'} />
          </>
        )}
      </div>

      <div className="tabs" role="tablist">
        {[['deadlines', t('Deadlines')], ['week', t('Schedule')], ['courses', t('Courses')], ['syllabus', t('Syllabus')], ['marks', t('Marks')], ...(gpaOn ? [['results', t('Results')]] : [])].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'deadlines' && (
        <div className="stack">
          {!open.length && (
            <section className="card"><Empty title={t('No deadlines')} action={<button className="btn primary" onClick={add}>{t('Add a deadline')}</button>}>
              {t('Add assignments and exams so they show up on Today before they’re due.')}
            </Empty></section>
          )}
          {groups.map((gr) => (
            <div key={gr.key}>
              <h3 className="section-title">{gr.label} <span className="muted num" style={{ fontWeight: 400 }}>{n(gr.rows.length)}</span></h3>
              <section className="card flush"><div className="list">{gr.rows.map(taskRow)}</div></section>
            </div>
          ))}
          {done.length > 0 && (
            <div>
              <button className="btn ghost sm" onClick={() => setShowDone((x) => !x)}>{t('Done')} <span className="num muted">{n(done.length)}</span></button>
              {showDone && <section className="card flush" style={{ marginTop: 8 }}><div className="list">{done.slice(0, 50).map(taskRow)}</div></section>}
            </div>
          )}
        </div>
      )}

      {tab === 'week' && <WeekView subjects={subjects} tasks={tasks} />}

      {tab === 'courses' && (
        <div className="stack">
          {!live.length ? (
            <section className="card"><Empty title={t('No courses yet')} action={<button className="btn primary" onClick={add}>{t('Add a course')}</button>}>
              {t('Add your subjects and syllabus topics. Optional GPA and degree templates live under GPA.')}
            </Empty></section>
          ) : (
            <>
              <div>
                <h3 className="section-title">{termInfo ? termInfo.label : t('Current courses')}{gpaOn && sumBy(current, (s) => s.credits) > 0 && <> <span className="muted num" style={{ fontWeight: 400 }}>{credits(sumBy(current, (s) => s.credits))}</span></>}</h3>
                <section className="card flush"><div className="list">{current.map(courseRow)}</div></section>
              </div>
              {other.length > 0 && (
                <div>
                  <button className="btn ghost sm" onClick={() => setShowOther((x) => !x)}>{t('Other terms')} <span className="num muted">{n(other.length)}</span></button>
                  {showOther && byTerm(other, scale).map((g) => (
                    <div key={g.key} style={{ marginTop: 16 }}>
                      <h3 className="section-title">{g.label || t('No term')}</h3>
                      <section className="card flush"><div className="list">{g.subjects.map(courseRow)}</div></section>
                    </div>
                  ))}
                </div>
              )}
              {program && termIdx >= 0 && termIdx < program.terms.length - 1 && (
                <button className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={async () => { const nx = await nextTerm(program, profile); if (nx) toast(t('Moved to {term}', { term: nx.label })); }}>
                  {t('Move on to {term}', { term: program.terms[termIdx + 1].label })}<ArrowRight size={16} strokeWidth={1.5} />
                </button>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'syllabus' && (
        <div className="stack">
          <p className="small sub">{t('Tap a topic to mark it studied, tap again when revised.')} <span className="row" style={{ display: 'inline-flex', gap: 12, marginLeft: 8 }}>
            <span className="row xs muted" style={{ gap: 6 }}><TopicDot />{t('Not started')}</span>
            <span className="row xs muted" style={{ gap: 6 }}><TopicDot status="studied" />{t('Studied')}</span>
            <span className="row xs muted" style={{ gap: 6 }}><TopicDot status="revised" />{t('Revised')}</span>
          </span></p>
          {!current.length && <section className="card"><Empty title={t('No courses yet')}>{t('Pick your program to fill in your courses automatically, or add them yourself.')}</Empty></section>}
          <div className="grid cols-2">
            {current.filter((s) => !(s.elective && !s.electiveChoice)).map((s) => {
              const cov = coverage(s, tmap);
              return (
                <section key={s.id} className="card flush">
                  <div className="row between" style={{ padding: '16px 20px 8px', alignItems: 'flex-start' }}>
                    <div className="grow">
                      <h2 style={{ fontSize: 15, fontWeight: 600 }}>{s.name}</h2>
                      <div className="xs muted">{[s.code, cov ? t('{a} of {b} revised', { a: cov.revised, b: cov.total }) : null].filter(Boolean).join(' · ')}</div>
                    </div>
                    <Coverage c={cov} />
                  </div>
                  <div className="list">
                    {(s.topics || []).map((title) => {
                      const st = tmap.get(topicId(s.id, title));
                      return (
                        <button key={title} type="button" className="topic-row" onClick={() => cycleTopic(s.id, title, st)} aria-label={`${title}: ${t(st === 'revised' ? 'Revised' : st === 'studied' ? 'Studied' : 'Not started')}`}>
                          <TopicDot status={st} /><span className={st === 'revised' ? 'muted' : ''}>{title}</span>
                        </button>
                      );
                    })}
                    <form className="topic-add" onSubmit={async (e) => {
                      e.preventDefault();
                      const v = (newTopic[s.id] || '').trim();
                      if (!v) return;
                      await save('subjects', { id: s.id, topics: [...(s.topics || []), v] });
                      setNewTopic((x) => ({ ...x, [s.id]: '' }));
                    }}>
                      <Plus size={14} strokeWidth={1.5} className="muted" />
                      <input className="input bare small" value={newTopic[s.id] || ''} onChange={(e) => setNewTopic((x) => ({ ...x, [s.id]: e.target.value }))} placeholder={t('Add a topic')} />
                    </form>
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'marks' && (
        <section className="card flush">
          {!marks.length ? (
            <Empty title={t('No marks yet')} action={<button className="btn primary" onClick={add}>{t('Add a mark')}</button>}>
              {t('Log class tests, quizzes and exams to see how each subject is going.')}
            </Empty>
          ) : (
            <div className="list">
              {[...marks].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((m) => {
                const mg = markGrade(scale, m.score, m.outOf);
                return (
                  <button key={m.id} className="li clickable" style={{ border: 0, borderTop: '1px solid var(--line)', background: 'none', width: '100%', textAlign: 'left' }} onClick={() => setSheet({ type: 'marks', item: m })}>
                    <div className="li-main">
                      <div className="li-title">{m.title}</div>
                      <div className="li-meta">{[subj(m.subjectId)?.name, m.date && date(m.date)].filter(Boolean).join(' · ')}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="small num">{n(m.score)} / {n(m.outOf)}</div>
                      <div className="xs muted num">{n(Math.round(mg.pct))}%{mg.grade ? ` · ${mg.grade.letter}` : ''}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === 'results' && (
        <div className="stack-lg">
          <div className="grid split">
            <section className="card">
              <div className="card-h"><h2>{t('CGPA')}</h2><span className="meta">{letters ? t(letters.name) : t('Grade points only')}</span></div>
              <div className="stat-value" style={{ fontSize: 40, marginBottom: 8 }}>{cg ? n2(cg.value) : '–'}</div>
              <p className="xs muted" style={{ marginBottom: 16 }}>{cg ? t('Over {n} graded credits', { n: cg.credits }) : t('Add grades to your courses to see your CGPA')}</p>
              {totalCredits && <><div className="row between xs muted" style={{ marginBottom: 6 }}><span>{t('Degree progress')}</span><span className="num">{n(cg?.earned || 0)} / {n(totalCredits)}</span></div><Bar pct={(cg?.earned || 0) / totalCredits} /></>}
            </section>
            <section className="card">
              <div className="card-h"><h2>{t('Plan ahead')}</h2></div>
              <Field label={t('CGPA you’re aiming for')}><input className="input" type="number" step="0.01" min="0" max="4" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="3.50" /></Field>
              <p className="small" style={{ marginTop: 12 }}>
                {!totalCredits ? t('Set up your degree to know how many credits are left.')
                  : !target ? t('Enter a target to see what you need on the remaining {n} credits.', { n: n(remaining ?? totalCredits) })
                  : need == null ? '–'
                  : need > 4 ? t('Out of reach on the remaining credits, even with straight 4.00s.')
                  : need <= 0 ? t('Already secured, whatever happens.')
                  : t('You need an average of {g} on the remaining {n} credits.', { g: n2(need), n: n(remaining) })}
              </p>
            </section>
          </div>
          {terms.filter((g) => g.subjects.length).map((g) => (
            <div key={g.key}>
              <div className="row between" style={{ marginBottom: 12 }}>
                <h3 className="section-title" style={{ margin: 0 }}>{g.label || t('No term')}</h3>
                <span className="small num">{g.gpa ? `${t('GPA')} ${n2(g.gpa.value)}` : <span className="muted">{t('No grades yet')}</span>}<span className="muted"> · {credits(g.credits)}</span></span>
              </div>
              <section className="card flush">
                <div className="list">
                  {g.subjects.map((s) => (
                    <div key={s.id} className="li">
                      <div className="li-main"><div className="li-title">{s.name}</div><div className="li-meta">{[s.code, credits(s.credits || 0)].filter(Boolean).join(' · ')}</div></div>
                      {letters ? (
                        <select className="select" style={{ width: 112, height: 34 }} value={s.grade || ''} onChange={(e) => save('subjects', { id: s.id, grade: e.target.value || null, gradePoint: null })} aria-label={t('Grade')}>
                          <option value="">{t('Not yet')}</option>
                          {letters.grades.map((x) => <option key={x.letter} value={x.letter}>{x.letter} · {n(x.gp)}</option>)}
                        </select>
                      ) : (
                        <input className="input num" style={{ width: 88, height: 34 }} type="number" step="0.01" min="0" max="4" value={s.gradePoint ?? ''} onChange={(e) => save('subjects', { id: s.id, gradePoint: e.target.value === '' ? null : Number(e.target.value) })} aria-label={t('Grade point')} />
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ))}
        </div>
      )}

      {sheet?.type === 'deadlines' && <TaskSheet task={sheet.item.id ? sheet.item : null} subjects={currentCourses(live, profile, sheet.item.subjectId)} onClose={() => setSheet(null)} />}
      {sheet?.type === 'courses' && <SubjectSheet subject={sheet.item.id ? sheet.item : null} scale={scale} gpaOn={gpaOn} onClose={() => setSheet(null)} />}
      {sheet?.type === 'marks' && <MarkSheet mark={sheet.item.id ? sheet.item : null} subjects={currentCourses(live, profile, sheet.item.subjectId)} onClose={() => setSheet(null)} />}
      {sheet?.type === 'program' && <ProgramSheet profile={profile} program={program} onClose={() => setSheet(null)} />}
      {sheet?.type === 'elective' && <ElectiveSheet subject={sheet.item} program={program} onClose={() => setSheet(null)} />}
    </div>
  );
}

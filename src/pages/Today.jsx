import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Play, Plus, Pause, Check as CheckIcon, ArrowRight } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { useFocus } from '../lib/focus.jsx';
import { save } from '../lib/db.js';
import { today, addDays, diffDays } from '../lib/dates.js';
import {
  dayScores, entryMap, entryId, isDone, isDue, isQuotaSchedule, nextDueIn, periodProgress, streakInfo, sumBy,
} from '../lib/stats.js';
import { PageHeader, Scale, Stepper, Empty, useRows } from '../components/ui.jsx';
import { TrackerControl, TrackerSheet, streakText } from '../components/trackers.jsx';
import { Ledger } from '../components/charts.jsx';
import { Bondhu, bondhuFor } from '../components/Bondhu.jsx';
import { coverage, topicMap } from '../lib/program.js';
import { isPaired } from '../lib/sync.js';
import { useSchedule, eventsOn, EventRow } from '../components/schedule.jsx';
import { TodoList, Checklists } from '../components/quick.jsx';
import { useEnabledModules } from '../modules/registry.jsx';
import { TuitionTodayCard, SalatTodayCard, WorkoutTodayCard } from '../modules/TodayCards.jsx';

function CheckIn({ day, checkin }) {
  const { t } = usePrefs();
  const set = (k) => (v) => save('checkins', { ...(checkin || {}), id: day, date: day, [k]: v });
  return (
    <section className="card">
      <div className="card-h"><h2>{t('Check-in')}</h2><span className="meta">{t('Takes 10 seconds')}</span></div>
      <div className="stack">
        <div className="field"><span>{t('Mood')}</span><Scale value={checkin?.mood ?? null} onChange={set('mood')} labels={[t('Low'), '', '', '', t('Great')]} /></div>
        <div className="field"><span>{t('Energy')}</span><Scale value={checkin?.energy ?? null} onChange={set('energy')} /></div>
        <div className="row between">
          <span className="small sub" style={{ fontWeight: 500 }}>{t('Sleep last night')}</span>
          <div className="row"><Stepper value={checkin?.sleep ?? ''} step={0.5} onChange={set('sleep')} label={t('Sleep last night')} /><span className="xs muted">{t('hours')}</span></div>
        </div>
      </div>
    </section>
  );
}

function useNow(every = 60000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), every); return () => clearInterval(id); }, [every]);
  return now;
}

function Schedule({ day, isToday, list, events, tasks, subjects, hasStudy }) {
  const { t } = usePrefs();
  const now = useNow();
  if (!list.length) return null;
  const items = eventsOn(events, day);
  const left = isToday ? items.filter((o) => o.allDay || o.end > now).length : items.length;
  return (
    <section className="card flush">
      <div className="card-h" style={{ padding: '20px 20px 0', marginBottom: 8 }}>
        <h2>{t('Schedule')}</h2>
        {hasStudy && <Link className="btn ghost sm" to="/study?tab=week">{t('Week')}</Link>}
      </div>
      {!items.length
        ? <p className="small muted" style={{ padding: '4px 20px 20px' }}>{isToday ? t('Nothing on your calendar today') : t('Nothing on your calendar this day')}</p>
        : (
          <>
            <div className="list">
              {items.map((o) => <EventRow key={o.id} o={o} day={day} subjects={subjects} tasks={tasks} now={isToday ? now : null} />)}
            </div>
            {isToday && !left && <p className="xs muted" style={{ padding: '0 20px 16px' }}>{t('That’s everything for today')}</p>}
          </>
        )}
    </section>
  );
}

const SETUP_KEY = 'eb.setupHidden';

function GettingStarted({ trackers, entries, checkins, sessions, tasks, subjects, goals, has, calendars }) {
  const { t } = usePrefs();
  const [hidden, setHidden] = useState(() => { try { return !!localStorage.getItem(SETUP_KEY); } catch { return false; } });
  if (hidden) return null;
  const items = [
    { key: 'track', done: entries.length > 0, title: t('Log a tracker'), d: trackers.length ? t('Tap a tracker below to log today') : t('Add one first, like reading or exercise'), to: null },
    { key: 'checkin', done: checkins.length > 0, title: t('Do a check-in'), d: t('Mood, energy and sleep, further down this page'), to: null },
    has('study') && { key: 'courses', done: subjects.length > 0, title: t('Add your courses'), d: t('Set up your degree, or add courses one by one'), to: '/study?tab=courses' },
    has('study') && { key: 'deadline', done: tasks.length > 0, title: t('Add your next deadline'), d: t('Exams and assignments show up here before they’re due'), to: '/study?tab=deadlines' },
    { key: 'focus', done: sessions.length > 0, title: t('Finish one focus session'), d: t('Try the focus timer with optional Focus Lock'), to: '/tools/focus' },
    has('goals') && { key: 'goal', done: (goals || []).length > 0, title: t('Set a goal'), d: t('Track a longer target by hand or from a tracker'), to: '/goals' },
    { key: 'calendar', done: calendars > 0, title: t('Bring in your calendar'), d: t('Your events from Google, Outlook or Apple Calendar'), to: '/settings#calendars' },
    { key: 'device', done: isPaired(), title: t('Connect your other device'), d: t('Your laptop and phone stay in sync, no account'), to: '/settings#devices' },
  ].filter(Boolean);
  const doneN = items.filter((x) => x.done).length;
  if (doneN === items.length) return null;
  const hide = () => { try { localStorage.setItem(SETUP_KEY, '1'); } catch { /* ignore */ } setHidden(true); };
  return (
    <section className="card flush setup">
      <div className="card-h" style={{ padding: '20px 20px 0', marginBottom: 4 }}>
        <h2>{t('Getting started')}</h2>
        <div className="row" style={{ gap: 4 }}>
          <span className="meta num">{t('{done} of {total}', { done: doneN, total: items.length })}</span>
          <button className="btn ghost sm" onClick={hide}>{t('Hide')}</button>
        </div>
      </div>
      <div className="list">
        {items.map((x) => {
          const body = (
            <>
              <span className={`check${x.done ? ' on' : ''}`} aria-hidden>{x.done && <CheckIcon size={14} strokeWidth={2.5} />}</span>
              <div className="li-main">
                <div className="li-title">{x.title}</div>
                {!x.done && <div className="li-meta">{x.d}</div>}
              </div>
              {x.to && !x.done && <ArrowRight size={16} strokeWidth={1.5} className="muted" />}
            </>
          );
          return x.to && !x.done
            ? <Link key={x.key} to={x.to} className={`li setup-li${x.done ? ' done' : ''}`}>{body}</Link>
            : <div key={x.key} className={`li setup-li${x.done ? ' done' : ''}`}>{body}</div>;
        })}
      </div>
    </section>
  );
}

export default function Today() {
  const { t, date, mins } = usePrefs();
  const focus = useFocus();
  const { has } = useEnabledModules();
  const [day, setDay] = useState(today());
  const [editing, setEditing] = useState(null);

  const trackers = useRows('trackers');
  const entries = useRows('entries');
  const checkins = useRows('checkins');
  const sessions = useRows('sessions');
  const tasks = useRows('tasks');
  const subjects = useRows('subjects');
  const journal = useRows('journal');
  const topicRows = useRows('topics');
  const goals = useRows('goals');
  const tuitionClasses = useRows('tuition_classes');
  const salatLogs = useRows('salat_logs');
  const workoutLogs = useRows('workout_logs');
  const schedule = useSchedule(day, day);

  const emap = useMemo(() => entryMap(entries || []), [entries]);
  const extraActiveDays = useMemo(() => [
    ...(tuitionClasses || []).map((c) => c.date),
    ...(salatLogs || []).filter((l) => l.waqts && Object.values(l.waqts).some(Boolean)).map((l) => l.date || l.id),
    ...(workoutLogs || []).map((w) => w.date),
  ], [tuitionClasses, salatLogs, workoutLogs]);

  const scores = useMemo(() => (trackers && entries && checkins && sessions && journal
    ? dayScores(addDays(today(), -53 * 7), today(), { trackers, entries, checkins, sessions, journal, extraActiveDays })
    : new Map()), [trackers, entries, checkins, sessions, journal, extraActiveDays]);

  if (!trackers || !entries || !checkins || !sessions || !tasks || !subjects) return <div className="page" />;

  const isToday = day === today();
  const visible = trackers.filter((x) => x.pinned && !x.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const due = visible.filter((x) => isDue(x, day, emap) || isQuotaSchedule(x));
  const off = visible.filter((x) => !isDue(x, day, emap) && !isQuotaSchedule(x));
  const fixedDue = visible.filter((x) => isDue(x, day, emap));
  const doneCount = fixedDue.filter((x) => isDone(x, emap.get(entryId(x.id, day)))).length;
  const checkin = checkins.find((c) => c.id === day);
  const focusMin = sumBy(sessions.filter((s) => s.date === day), (s) => s.minutes);
  const subjectName = (id) => subjects.find((s) => s.id === id)?.name;
  const readiness = (x) => {
    const s = x.kind === 'exam' && subjects.find((y) => y.id === x.subjectId);
    const c = s && topicRows ? coverage(s, topicMap(topicRows)) : null;
    return c ? t('syllabus {p}% ready', { p: Math.round(c.pct * 100) }) : null;
  };
  const upcoming = has('study')
    ? tasks.filter((x) => x.kind !== 'todo' && !x.done && x.due && diffDays(x.due, today()) <= 7).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5)
    : [];

  const rel = diffDays(day, today());
  const buddy = bondhuFor({ hour: new Date().getHours(), due: fixedDue.length, done: doneCount, checkin, isToday }, t);
  const eyebrow = isToday ? t('Today') : rel === -1 ? t('Yesterday') : date(day, { weekday: 'long' });

  return (
    <div className="page">
      <PageHeader
        eyebrow={eyebrow}
        title={date(day, { weekday: isToday ? 'long' : undefined, day: 'numeric', month: 'long' })}
        sub={fixedDue.length ? t('{done} of {total} done', { done: doneCount, total: fixedDue.length }) : null}
      >
        <button className="btn icon" onClick={() => setDay(addDays(day, -1))} aria-label={t('Previous day')}><ChevronLeft size={18} strokeWidth={1.5} /></button>
        <button className="btn icon" onClick={() => setDay(addDays(day, 1))} disabled={isToday} aria-label={t('Next day')}><ChevronRight size={18} strokeWidth={1.5} /></button>
        {!isToday && <button className="btn" onClick={() => setDay(today())}>{t('Today')}</button>}
      </PageHeader>

      {isToday && (
        <GettingStarted
          trackers={trackers}
          entries={entries}
          checkins={checkins}
          sessions={sessions}
          tasks={tasks.filter((x) => x.kind !== 'todo')}
          subjects={subjects}
          goals={goals}
          has={has}
          calendars={schedule.list.length}
        />
      )}

      <div className="grid split">
        <div className="stack">
          <Schedule day={day} isToday={isToday} list={schedule.list} events={schedule.events} tasks={tasks} subjects={subjects} hasStudy={has('study')} />

          {has('salat') && <SalatTodayCard day={day} />}

          <section className="card flush">
            <div className="card-h" style={{ padding: '20px 20px 0', marginBottom: 8 }}>
              <h2>{t('Trackers')}</h2>
              <button className="btn ghost sm" onClick={() => setEditing({})}><Plus size={16} strokeWidth={1.5} />{t('Add')}</button>
            </div>
            {!visible.length ? (
              <Empty title={t('Nothing to track yet')} action={<button className="btn primary" onClick={() => setEditing({})}>{t('Add a tracker')}</button>}>
                {t('Add anything you want to do regularly—reading, workouts, water, or your own routine.')}
              </Empty>
            ) : (
              <div className="list">
                {[...due, ...off].map((tr) => {
                  const v = emap.get(entryId(tr.id, day));
                  const sInfo = streakInfo(tr, emap, day);
                  const prog = periodProgress(tr, emap, day);
                  const quota = isQuotaSchedule(tr);
                  const isOff = !quota && !isDue(tr, day, emap);
                  const nextIn = isOff ? nextDueIn(tr, emap, day) : null;
                  const meta = isOff
                    ? (nextIn != null && nextIn > 0 ? t('Next due in {n} days', { n: nextIn }) : t('Not scheduled today'))
                    : [
                        prog ? (prog.period === 'week' ? t('{done}/{target} this week', prog) : t('{done}/{target} this month', prog)) : null,
                        tr.target && tr.kind !== 'check' ? t('Target {n}', { n: tr.target }) : null,
                        tr.fromFocus ? t('fills from focus') : null,
                        streakText(t, sInfo),
                      ].filter(Boolean).join(' · ') || '\u00A0';

                  return (
                    <div key={tr.id} className="li" style={isOff || (prog?.met && !isDone(tr, v)) ? { opacity: 0.65 } : undefined}>
                      <div className="li-main">
                        <Link to={`/track/${tr.id}`} className="li-title" style={{ textDecoration: 'none', display: 'block' }}>{tr.name}</Link>
                        <div className="li-meta num">{meta}</div>
                      </div>
                      <TrackerControl tracker={tr} date={day} value={v} />
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {has('tuition') && <TuitionTodayCard day={day} />}
          {has('workout') && <WorkoutTodayCard day={day} />}

          <CheckIn day={day} checkin={checkin} />
        </div>

        <div className="stack">
          <section className="card buddy">
            <Bondhu mood={buddy.mood} size={88} key={buddy.mood} />
            <p className="buddy-line">{buddy.line}</p>
          </section>

          <section className="card">
            <div className="card-h"><h2>{t('Focus')}</h2><span className="meta">{isToday ? t('today') : date(day)}</span></div>
            <div className="stat-value" style={{ marginBottom: 16 }}>{mins(focusMin)}</div>
            {isToday && (
              <div className="row">
                {focus.running
                  ? <button className="btn" onClick={focus.pause}><Pause size={16} strokeWidth={1.5} />{t('Pause')}</button>
                  : <button className="btn primary" onClick={focus.start}><Play size={16} strokeWidth={1.5} />{t('Start {m} min', { m: focus.focusMin })}</button>}
                <Link className="btn ghost" to="/tools/focus">{t('Open timer')}</Link>
              </div>
            )}
          </section>

          {isToday && (
            <section className="card">
              <div className="card-h" style={{ marginBottom: 12 }}><h2>{t('To-dos')}</h2><span className="meta kbd-hint"><kbd>Alt</kbd>+<kbd>Q</kbd></span></div>
              <TodoList limit={6} />
            </section>
          )}
          {isToday && (
            <section className="card">
              <div className="card-h" style={{ marginBottom: 12 }}><h2>{t('Checklists')}</h2></div>
              <Checklists />
            </section>
          )}

          {has('study') && (
            <section className="card flush">
              <div className="card-h" style={{ padding: '20px 20px 0', marginBottom: 8 }}>
                <h2>{t('Due soon')}</h2>
                <Link className="btn ghost sm" to="/study">{t('All')}</Link>
              </div>
              {!upcoming.length ? <p className="small muted" style={{ padding: '4px 20px 20px' }}>{t('Nothing due in the next 7 days')}</p> : (
                <div className="list">
                  {upcoming.map((x) => {
                    const d = diffDays(x.due, today());
                    return (
                      <div key={x.id} className="li">
                        <div className="li-main">
                          <div className="li-title">{x.title}</div>
                          <div className="li-meta">{[subjectName(x.subjectId), t(x.kind === 'exam' ? 'Exam' : x.kind === 'assignment' ? 'Assignment' : 'Task'), readiness(x)].filter(Boolean).join(' · ')}</div>
                        </div>
                        <span className={`chip${d < 0 ? ' danger' : d <= 1 ? ' warn' : ''}`}>
                          {d < 0 ? t('Overdue') : d === 0 ? t('Today') : d === 1 ? t('Tomorrow') : t('In {n} days', { n: d })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      <section className="card" style={{ marginTop: 16 }}>
        <div className="card-h">
          <h2>{t('Your record')}</h2>
          <span className="meta">{t('Each square is a day')}</span>
        </div>
        <Ledger scores={scores} onPick={(k) => { setDay(k); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
      </section>

      {editing && <TrackerSheet tracker={editing.id ? editing : null} onClose={() => setEditing(null)} />}
    </div>
  );
}

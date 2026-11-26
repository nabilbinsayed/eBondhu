import { useMemo, useState } from 'react';
import { CalendarPlus, Check as CheckIcon, ChevronLeft, ChevronRight, FileUp } from 'lucide-react';
import { strFromU8 } from 'fflate';
import { usePrefs } from '../lib/prefs.jsx';
import { save } from '../lib/db.js';
import { fromKey, addDays, toKey, today, startOfWeek } from '../lib/dates.js';
import { openFile, isApp } from '../lib/platform.js';
import { onDay } from '../lib/ical.js';
import {
  calendarList, occurrences, useCalendarData, addCalendarUrl, addCalendarFile,
  courseFor, kindFor, calendarErrorText,
} from '../lib/calendar.js';
import { Sheet, Field, Empty, useRows, useToast } from './ui.jsx';

/** Calendar events from `fromKey` to `toKey` (inclusive), plus the calendar list. */
export function useSchedule(from, to) {
  const profiles = useRows('profile');
  const { data, refreshing } = useCalendarData();
  const list = useMemo(() => calendarList(profiles), [profiles]);
  const events = useMemo(
    () => occurrences(list, data, fromKey(from).getTime(), fromKey(addDays(to, 1)).getTime()),
    [list, data, from, to],
  );
  return { list, events, refreshing, loaded: !!profiles };
}

export const eventsOn = (events, key) => events.filter((o) => onDay(o, key));

export function useClock() {
  const { locale } = usePrefs();
  return useMemo(() => {
    const f = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
    return (ms) => f.format(ms);
  }, [locale]);
}

/** One event: time, title, place and course, with a one-tap "add as deadline". */
export function EventRow({ o, day, subjects, tasks, now }) {
  const { t } = usePrefs();
  const toast = useToast();
  const clock = useClock();
  const course = courseFor(o, subjects);
  const added = tasks?.some((x) => !x.deleted && x.calKey === o.id);
  const past = !o.allDay && now && o.end <= now;
  const live = !o.allDay && now && o.start <= now && now < o.end;

  const addDeadline = async () => {
    await save('tasks', {
      title: o.title || t('Untitled event'), kind: kindFor(o.title), subjectId: course?.id || null,
      due: o.allDay ? o.day : toKey(new Date(o.start)), note: o.location || '', done: false, calKey: o.id,
    });
    toast(t('Added to deadlines'));
  };

  return (
    <div className={`li ev${past ? ' past' : ''}`}>
      <div className="ev-time num">
        {o.allDay ? <span>{t('All day')}</span> : (
          <>
            <span>{clock(Math.max(o.start, fromKey(day).getTime()))}</span>
            {o.end > o.start && <span className="muted">{clock(o.end)}</span>}
          </>
        )}
      </div>
      <span className={`ev-bar ${o.color || 'cal-1'}`} aria-hidden />
      <div className="li-main">
        <div className="li-title">{o.title || t('Untitled event')}</div>
        <div className="li-meta">
          {[live ? t('Now') : null, o.location?.split('\n')[0], course?.name].filter(Boolean).join(' · ') || o.calName}
        </div>
      </div>
      {added
        ? <span className="ev-done" title={t('In your deadlines')} aria-label={t('In your deadlines')}><CheckIcon size={16} strokeWidth={1.5} /></span>
        : <button className="btn ghost sm icon" onClick={addDeadline} title={t('Add to deadlines')} aria-label={t('Add to deadlines')}><CalendarPlus size={16} strokeWidth={1.5} /></button>}
    </div>
  );
}

/** Add a calendar by link (Google, Outlook, Apple) or from a .ics file. */
export function CalendarSheet({ onClose }) {
  const { t } = usePrefs();
  const toast = useToast();
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const go = async () => {
    setErr(''); setBusy(true);
    try {
      const cal = await addCalendarUrl(url, name);
      toast(t('{name} added', { name: cal.name }));
      onClose();
    } catch (e) {
      setErr(calendarErrorText(t, e.message));
      setBusy(false);
    }
  };
  const file = async () => {
    const bytes = await openFile('.ics,text/calendar');
    if (!bytes) return;
    try {
      const cal = await addCalendarFile(strFromU8(bytes), name.trim() || null);
      toast(t('{name} added', { name: cal.name }));
      onClose();
    } catch {
      setErr(t('That file isn’t a calendar (.ics).'));
    }
  };

  return (
    <Sheet title={t('Add a calendar')} onClose={onClose} footer={<>
      <button className="btn ghost left" onClick={file}><FileUp size={16} strokeWidth={1.5} />{t('Open a .ics file')}</button>
      <button className="btn" onClick={onClose}>{t('Cancel')}</button>
      <button className="btn primary" disabled={!url.trim() || busy} onClick={go}>{busy ? t('Checking…') : t('Add')}</button>
    </>}>
      <p className="small sub">{t('Your classes and events show up on Today and in Study. eBondhu only reads the calendar; it never changes it.')}</p>
      <Field label={t('Calendar link')}>
        <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
      </Field>
      <Field label={t('Name')} hint={t('Optional')}>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Class routine')} />
      </Field>
      {err && <p className="small" style={{ color: 'var(--negative)' }}>{err}</p>}
      <div className="howto">
        <div className="small" style={{ fontWeight: 500 }}>{t('From Google Calendar')}</div>
        <ol className="small sub">
          <li>{t('On a computer, open calendar.google.com and go to Settings.')}</li>
          <li>{t('Under “Settings for my calendars”, pick the calendar.')}</li>
          <li>{t('In “Integrate calendar”, copy the “Secret address in iCal format” and paste it here.')}</li>
        </ol>
        <p className="xs muted">{t('Anyone with that address can see the calendar, so keep it to yourself. Google updates it every few hours, so a new event can take a while to appear.')}</p>
        {!isApp && <p className="xs muted">{t('In the browser, calendar links only work in the desktop or phone app. A .ics file works everywhere.')}</p>}
      </div>
    </Sheet>
  );
}

/** A week of calendar events, one list per day. */
export function WeekView({ subjects, tasks }) {
  const { t, date } = usePrefs();
  const [offset, setOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  const { refreshing } = useCalendarData();
  const from = addDays(startOfWeek(today()), offset * 7);
  const to = addDays(from, 6);
  const { list, events, loaded } = useSchedule(from, to);
  const now = Date.now();
  if (!loaded) return null;

  if (!list.length) {
    return (
      <section className="card">
        <Empty title={t('Bring in your calendar')} action={<button className="btn primary" onClick={() => setAdding(true)}>{t('Add a calendar')}</button>}>
          {t('Add your class routine or Google Calendar and your week shows up here and on Today.')}
        </Empty>
        {adding && <CalendarSheet onClose={() => setAdding(false)} />}
      </section>
    );
  }

  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((k) => ({ k, items: eventsOn(events, k) }));
  const any = days.some((d) => d.items.length);
  return (
    <div className="stack">
      <div className="row between wrap" style={{ gap: 8 }}>
        <div className="small sub num">{date(from, { day: 'numeric', month: 'short' })} – {date(to, { day: 'numeric', month: 'short' })}{refreshing ? ` · ${t('Updating…')}` : ''}</div>
        <div className="row" style={{ gap: 4 }}>
          {offset !== 0 && <button className="btn sm" onClick={() => setOffset(0)}>{t('This week')}</button>}
          <button className="btn icon sm" onClick={() => setOffset((x) => x - 1)} aria-label={t('Previous week')}><ChevronLeft size={16} strokeWidth={1.5} /></button>
          <button className="btn icon sm" onClick={() => setOffset((x) => x + 1)} aria-label={t('Next week')}><ChevronRight size={16} strokeWidth={1.5} /></button>
        </div>
      </div>
      {!any && <section className="card"><p className="small muted">{t('Nothing on your calendar this week')}</p></section>}
      {days.filter((d) => d.items.length).map(({ k, items }) => (
        <div key={k}>
          <h3 className="section-title">
            {k === today() ? t('Today') : date(k, { weekday: 'long' })}
            {' '}<span className="muted num" style={{ fontWeight: 400 }}>{date(k, { day: 'numeric', month: 'short' })}</span>
          </h3>
          <section className="card flush"><div className="list">
            {items.map((o) => <EventRow key={o.id} o={o} day={k} subjects={subjects} tasks={tasks} now={k === today() ? now : null} />)}
          </div></section>
        </div>
      ))}
    </div>
  );
}

// Quick tools: to-dos, checklists and the focus timer in one small panel.
// The same panel shows in the floating dock, on Today, in the pop-out and in
// the desktop mini window, so the habit is the same everywhere.

import { useEffect, useRef, useState } from 'react';
import {
  Play, Pause, Plus, Trash2, RotateCcw, SkipForward, Square, ListTodo, ListChecks, Timer,
  PictureInPicture2, X, Repeat, ChevronDown, CalendarCheck, Lock,
} from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { useFocus } from '../lib/focus.jsx';
import { canBypassFocusControl } from '../lib/focusLock.js';
import { useBackHandler } from '../lib/back.js';
import { save, remove, newId } from '../lib/db.js';
import { today, toKey } from '../lib/dates.js';
import { entryMap, entryId, isDue, isQuotaSchedule } from '../lib/stats.js';
import { isApp, hasFolders, invoke } from '../lib/platform.js';
import { useEnabledModules } from '../modules/registry.jsx';
import { WAQTS, DEFAULT_SALAT_CFG, waqtLabel, cycleWaqtStatus } from '../lib/salat.js';
import { todaysBatches } from '../lib/tuition.js';
import { TrackerControl } from './trackers.jsx';
import { Check, Switch, useRows } from './ui.jsx';

const IC = { size: 16, strokeWidth: 1.5 };
const clockOf = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

// ── To-dos ──────────────────────────────────────────────────────
// Quick to-dos are tasks of kind 'todo'. They share the synced tasks table
// with deadlines, so a to-do given a date shows up in "Due soon" as well.

export function useTodos() {
  const tasks = useRows('tasks');
  if (!tasks) return null;
  const day = today();
  const todos = tasks.filter((x) => x.kind === 'todo');
  return {
    open: todos.filter((x) => !x.done).sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt)),
    doneToday: todos.filter((x) => x.done && x.doneAt && toKey(new Date(x.doneAt)) === day).sort((a, b) => b.doneAt - a.doneAt),
  };
}

function AddRow({ placeholder, onAdd, autoFocus, label }) {
  const [v, setV] = useState('');
  const ref = useRef(null);
  useEffect(() => { if (autoFocus && window.matchMedia?.('(pointer: fine)').matches) ref.current?.focus(); }, [autoFocus]);
  const submit = (e) => {
    e.preventDefault();
    const text = v.trim();
    if (!text) return;
    onAdd(text.slice(0, 200));
    setV('');
  };
  return (
    <form className="q-add" onSubmit={submit}>
      <input ref={ref} className="input" value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} aria-label={label || placeholder} enterKeyHint="done" />
      <button type="submit" className="btn icon" aria-label={label || placeholder} disabled={!v.trim()}><Plus {...IC} /></button>
    </form>
  );
}

export function TodoList({ autoFocus, limit }) {
  const { t } = usePrefs();
  const focus = useFocus();
  const todos = useTodos();
  const [showDone, setShowDone] = useState(false);
  if (!todos) return null;
  const add = (title) => save('tasks', { title, kind: 'todo', done: false, due: null, subjectId: null, note: '', order: Date.now() });
  const tick = (x, v) => save('tasks', { id: x.id, done: v, doneAt: v ? Date.now() : null });
  const open = limit ? todos.open.slice(0, limit) : todos.open;
  const active = (x) => focus.running && focus.phase === 'focus' && focus.label === x.title;

  return (
    <div className="q-todos">
      <AddRow placeholder={t('Add a to-do')} onAdd={add} autoFocus={autoFocus} />
      {!todos.open.length && !todos.doneToday.length && <p className="q-empty">{t('Write down what’s on your mind. Tick it off when it’s done.')}</p>}
      {!todos.open.length && todos.doneToday.length > 0 && <p className="q-empty">{t('All clear for now')}</p>}
      <div className="q-rows">
        {open.map((x) => (
          <div key={x.id} className={`q-row${active(x) ? ' live' : ''}`}>
            <Check on={false} label={x.title} onChange={(v) => tick(x, v)} />
            <span className="q-text">{x.title}</span>
            {active(x)
              ? (focus.strictActive
                  ? <button className="btn ghost icon sm" onClick={() => { window.location.hash = '#/tools/focus'; }} aria-label={t('Strict mode is active')} title={t('Strict mode is active')}><Lock size={14} strokeWidth={1.5} /></button>
                  : <button className="btn ghost icon sm" onClick={focus.pause} aria-label={t('Pause')} title={t('Pause')}><Pause {...IC} /></button>)
              : <button className="btn ghost icon sm q-hover" onClick={() => focus.focusOn(x.title)} aria-label={t('Focus on this')} title={t('Focus on this')}><Play {...IC} /></button>}
            <button className="btn ghost icon sm q-hover" onClick={() => remove('tasks', x.id)} aria-label={t('Delete')} title={t('Delete')}><Trash2 {...IC} /></button>
          </div>
        ))}
        {limit && todos.open.length > limit && <p className="q-more">{t('{n} more', { n: todos.open.length - limit })}</p>}
      </div>
      {todos.doneToday.length > 0 && (
        <>
          <button className="q-fold" onClick={() => setShowDone((s) => !s)} aria-expanded={showDone}>
            <ChevronDown size={14} strokeWidth={1.5} style={{ transform: showDone ? 'none' : 'rotate(-90deg)' }} />
            {t('Done today · {n}', { n: todos.doneToday.length })}
          </button>
          {showDone && (
            <div className="q-rows">
              {todos.doneToday.map((x) => (
                <div key={x.id} className="q-row done">
                  <Check on label={x.title} onChange={(v) => tick(x, v)} />
                  <span className="q-text">{x.title}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Checklists ──────────────────────────────────────────────────
// A list record carries its items. On a daily list an item counts as done
// only on the day it was ticked, so lists reset each morning without any
// write, and two devices never fight over a reset.

const isTicked = (list, item, day) => (list.daily ? item.doneOn === day : !!item.doneOn);

export function listProgress(list, day = today()) {
  const items = (list.items || []).filter((i) => !i.deleted);
  return { done: items.filter((i) => isTicked(list, i, day)).length, total: items.length };
}

const TEMPLATES = [
  { title: 'Morning routine', daily: true, items: ['Make the bed', 'Drink a glass of water', 'Plan the day’s top 3', 'Stretch for 5 minutes'] },
  { title: 'Before studying', daily: false, items: ['Phone on silent', 'Water on the desk', 'Notes and books ready', 'Pick one task to finish'] },
  { title: 'Wind down', daily: true, items: ['Pack the bag for tomorrow', 'Write tomorrow’s to-dos', 'Screens off by 11', 'Write one line in the journal'] },
];

function ListCard({ list, open, onToggle }) {
  const { t, n } = usePrefs();
  const day = today();
  const allItems = list.items || [];
  const items = allItems.filter((i) => !i.deleted);
  const { done, total } = listProgress(list, day);
  const put = (patch) => save('lists', { id: list.id, ...patch });
  const setAllItems = (fn) => put({ items: fn(allItems) });
  const tick = (id, v) => {
    const now = Date.now();
    setAllItems((xs) => xs.map((i) => (i.id === id ? { ...i, doneOn: v ? day : null, updatedAt: Math.max(now, (i.updatedAt || 0) + 1) } : i)));
  };
  const removeItem = (id) => {
    const now = Date.now();
    setAllItems((xs) => xs.map((i) => (i.id === id ? { ...i, deleted: 1, updatedAt: Math.max(now, (i.updatedAt || 0) + 1) } : i)));
  };
  const untickAll = (extra = {}) => {
    const now = Date.now();
    put({
      ...extra,
      items: allItems.map((i) => (i.deleted ? i : { ...i, doneOn: null, updatedAt: Math.max(now, (i.updatedAt || 0) + 1) })),
    });
  };
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <div className={`q-list${open ? ' open' : ''}`}>
      <button className="q-list-h" onClick={onToggle} aria-expanded={open}>
        <span className="q-list-title">{list.title}</span>
        {list.daily && <Repeat size={13} strokeWidth={1.5} className="muted" aria-label={t('Resets every day')} />}
        <span className="q-list-count num">{n(done)}/{n(total)}</span>
        <ChevronDown size={14} strokeWidth={1.5} className="muted" style={{ transform: open ? 'none' : 'rotate(-90deg)' }} />
      </button>
      <div className="q-bar" aria-hidden><span style={{ width: `${pct}%` }} /></div>
      {open && (
        <div className="q-list-b">
          <div className="q-rows">
            {items.map((i) => {
              const on = isTicked(list, i, day);
              return (
                <div key={i.id} className={`q-row${on ? ' done' : ''}`}>
                  <Check on={on} label={i.text} onChange={(v) => tick(i.id, v)} />
                  <span className="q-text">{i.text}</span>
                  <button className="btn ghost icon sm q-hover" onClick={() => removeItem(i.id)} aria-label={t('Remove')} title={t('Remove')}><X {...IC} /></button>
                </div>
              );
            })}
          </div>
          <AddRow placeholder={t('Add a step')} onAdd={(text) => setAllItems((xs) => [...xs, { id: newId(), text, doneOn: null, updatedAt: Date.now(), deleted: 0 }])} />
          <div className="q-list-f">
            <label className="row xs sub" style={{ gap: 8 }}>
              <Switch on={!!list.daily} onChange={(v) => untickAll({ daily: v })} label={t('Untick every morning')} />
              {t('Untick every morning')}
            </label>
            <span className="grow" />
            {done > 0 && <button className="btn ghost sm" onClick={() => untickAll()}><RotateCcw size={14} strokeWidth={1.5} />{t('Untick all')}</button>}
            <button className="btn ghost sm danger" onClick={() => { if (window.confirm(t('Delete “{name}”?', { name: list.title }))) remove('lists', list.id); }}>{t('Delete')}</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Checklists() {
  const { t } = usePrefs();
  const lists = useRows('lists');
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [daily, setDaily] = useState(false);
  if (!lists) return null;
  const sorted = [...lists].sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt));
  const create = async (title, isDaily, texts = []) => {
    const now = Date.now();
    const rec = await save('lists', { title: title.slice(0, 120), daily: !!isDaily, order: now, items: texts.map((text) => ({ id: newId(), text, doneOn: null, updatedAt: now, deleted: 0 })) });
    setOpenId(rec.id);
    setAdding(false);
  };
  const shown = openId ?? (sorted.length === 1 ? sorted[0].id : null);
  const unused = TEMPLATES.filter((tp) => !lists.some((l) => l.title === t(tp.title)));

  return (
    <div className="q-lists">
      {sorted.map((l) => <ListCard key={l.id} list={l} open={shown === l.id} onToggle={() => setOpenId(shown === l.id ? '' : l.id)} />)}
      {!sorted.length && !adding && <p className="q-empty">{t('Steps you repeat, like a morning routine or packing for class. Tick them off as you go.')}</p>}
      {adding ? (
        <div className="q-new">
          <AddRow placeholder={t('Checklist name')} onAdd={(title) => create(title, daily)} autoFocus />
          <label className="row xs sub" style={{ gap: 8 }}>
            <Switch on={daily} onChange={setDaily} label={t('Untick every morning')} />{t('Untick every morning')}
          </label>
          <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setAdding(false)}>{t('Cancel')}</button>
        </div>
      ) : (
        <button className="btn ghost sm q-new-btn" onClick={() => setAdding(true)}><Plus size={14} strokeWidth={1.5} />{t('New checklist')}</button>
      )}
      {unused.length > 0 && (
        <div className="q-templates">
          <span className="xs muted">{t('Start from')}</span>
          {unused.map((tp) => (
            <button key={tp.title} className="chip q-chip" onClick={() => create(t(tp.title), tp.daily, tp.items.map((x) => t(x)))}>{t(tp.title)}</button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Timer ───────────────────────────────────────────────────────

const LENGTHS = [15, 25, 50];

export function FocusMini({ onOpenFocus }) {
  const { t, mins } = usePrefs();
  const f = useFocus();
  const sessions = useRows('sessions');
  const todayMin = (sessions || []).filter((s) => s.date === today()).reduce((a, s) => a + (s.minutes || 0), 0);
  const frac = f.total ? f.remaining / f.total : 0;
  const R = 46, C = 2 * Math.PI * R;
  const idle = !f.running && f.remaining === f.total;
  const openTimer = () => {
    if (onOpenFocus) onOpenFocus();
    window.location.hash = '#/tools/focus';
  };
  const guarded = (fn) => () => {
    if (!canBypassFocusControl(f.strictActive)) openTimer();
    else fn();
  };

  return (
    <div className="q-focus">
      <div className="q-focus-top">
        <div className="q-ring" aria-hidden>
          <svg viewBox="0 0 100 100">
            <circle cx="50" cy="50" r={R} className="track" />
            <circle cx="50" cy="50" r={R} className={`prog${f.phase === 'break' ? ' brk' : ''}`} strokeDasharray={C} strokeDashoffset={C * (1 - frac)} />
          </svg>
        </div>
        <div className="q-focus-main">
          <div className="q-clock num" role="timer" aria-live="off">{clockOf(f.remaining)}</div>
          <div className="xs muted">{f.phase === 'focus' ? t('Focus') : t('Break')}{f.label ? ` · ${f.label}` : ''}</div>
          <div className="row" style={{ marginTop: 10, gap: 6 }}>
            {f.running
              ? <button className="btn sm" onClick={guarded(f.pause)}>{f.strictActive ? <Lock size={14} strokeWidth={1.5} /> : <Pause size={14} strokeWidth={1.5} />}{f.strictActive ? t('Unlock') : t('Pause')}</button>
              : <button className="btn primary sm" onClick={f.start}><Play size={14} strokeWidth={1.5} />{idle ? t('Start') : t('Resume')}</button>}
            {f.phase === 'focus'
              ? !idle && <button className="btn ghost icon sm" onClick={guarded(f.finishEarly)} aria-label={t('Finish and save')} title={t('Finish and save')}><Square size={13} strokeWidth={1.5} /></button>
              : <button className="btn ghost icon sm" onClick={f.skip} aria-label={t('Skip break')} title={t('Skip break')}><SkipForward size={14} strokeWidth={1.5} /></button>}
            {!idle && <button className="btn ghost icon sm" onClick={guarded(f.reset)} aria-label={t('Reset')} title={t('Reset')}><RotateCcw size={14} strokeWidth={1.5} /></button>}
          </div>
        </div>
      </div>
      {idle && f.phase === 'focus' && (
        <div className="q-lengths" role="group" aria-label={t('Length')}>
          {LENGTHS.map((m) => (
            <button key={m} className={`chip q-chip${f.focusMin === m ? ' accent' : ''}`} onClick={() => f.configure({ focusMin: m, breakMin: m >= 50 ? 10 : 5 })}>{t('{m} min', { m })}</button>
          ))}
        </div>
      )}
      <input className="input q-label" value={f.label} onChange={(e) => f.configure({ label: e.target.value.slice(0, 120) })} placeholder={t('What are you working on?')} aria-label={t('Working on')} />
      <p className="xs muted">{t('Today: {t}', { t: mins(todayMin) })}</p>
    </div>
  );
}

// ── Today quick-tick (for Mini window & QuickDock) ──────────────

function TodayQuick() {
  const { t } = usePrefs();
  const { has, profile } = useEnabledModules();
  const day = today();
  const trackers = useRows('trackers') || [];
  const entries = useRows('entries') || [];
  const salatLogs = useRows('salat_logs') || [];
  const batches = useRows('tuition_batches') || [];
  const classes = useRows('tuition_classes') || [];

  const emap = entryMap(entries);
  const pinned = trackers
    .filter((x) => x.pinned && !x.archived && (isDue(x, day, emap) || isQuotaSchedule(x)))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const salatCfg = { ...DEFAULT_SALAT_CFG, ...(profile?.salat || {}) };
  const salatLog = salatLogs.find((l) => (l.date || l.id) === day) || null;
  const dueTuitions = has('tuition') ? todaysBatches(batches, classes, day) : [];

  return (
    <div className="stack" style={{ gap: 12 }}>
      {has('salat') && (
        <div>
          <div className="xs muted" style={{ marginBottom: 6 }}>{t('Salat')}</div>
          <div className="salat-row mini-salat">
            {WAQTS.map((w) => {
              const st = salatLog?.waqts?.[w] || null;
              return (
                <button
                  key={w}
                  type="button"
                  className={`salat-pill${st ? ` st-${st}` : ''}`}
                  onClick={() => cycleWaqtStatus(day, salatLog, w, salatCfg.trackJamaat)}
                >
                  <span className="salat-name">{waqtLabel(t, w, false).slice(0, 3)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {dueTuitions.length > 0 && (
        <div>
          <div className="xs muted" style={{ marginBottom: 6 }}>{t('Tuition')}</div>
          <div className="q-rows">
            {dueTuitions.map(({ batch, log }) => (
              <div key={batch.id} className="q-row">
                <span className="q-text">{batch.name}</span>
                <button
                  type="button"
                  className={`btn sm${log ? '' : ' primary'}`}
                  onClick={() => save('tuition_classes', { batchId: batch.id, date: day, topic: '', status: 'done' })}
                >
                  {log ? t('Done') : t('Log')}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="xs muted" style={{ marginBottom: 6 }}>{t('Trackers')}</div>
        {!pinned.length ? (
          <p className="q-empty">{t('No trackers due today')}</p>
        ) : (
          <div className="q-rows">
            {pinned.map((tr) => (
              <div key={tr.id} className="q-row">
                <span className="q-text">{tr.name}</span>
                <TrackerControl tracker={tr} date={day} value={emap.get(entryId(tr.id, day))} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Panel ───────────────────────────────────────────────────────

export const QUICK_TABS = [
  { id: 'today', label: 'Today', icon: CalendarCheck },
  { id: 'todos', label: 'To-dos', icon: ListTodo },
  { id: 'lists', label: 'Checklists', icon: ListChecks },
  { id: 'focus', label: 'Timer', icon: Timer },
];

export function QuickPanel({ tab, onTab, tools, onOpenFocus }) {
  const { t, n } = usePrefs();
  const todos = useTodos();
  const lists = useRows('lists');
  const listsLeft = (lists || []).filter((l) => { const p = listProgress(l); return p.total && p.done < p.total; }).length;
  const count = { todos: todos?.open.length || 0, lists: listsLeft };
  return (
    <div className="q-panel">
      <div className="q-tabs" role="tablist">
        {QUICK_TABS.map(({ id, label, icon: I }) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`q-tab${tab === id ? ' on' : ''}`} onClick={() => onTab(id)}>
            <I size={15} strokeWidth={1.5} />{t(label)}
            {count[id] > 0 && <span className="q-badge num">{n(count[id])}</span>}
          </button>
        ))}
        {tools && <span className="q-tools">{tools}</span>}
      </div>
      <div className="q-body" role="tabpanel">
        {tab === 'today' && <TodayQuick />}
        {tab === 'todos' && <TodoList autoFocus />}
        {tab === 'lists' && <Checklists />}
        {tab === 'focus' && <FocusMini onOpenFocus={onOpenFocus} />}
      </div>
    </div>
  );
}

// ── Pop-out ─────────────────────────────────────────────────────
// Desktop app: a small always-on-top window. Chrome and Edge: a floating
// picture-in-picture window. Elsewhere: a small popup window.

const miniUrl = () => `${location.origin}${location.pathname}#/mini`;

export const canPopOut = (isApp && hasFolders) || (!isApp && typeof window !== 'undefined');

export async function openMini() {
  if (isApp) return invoke('open_mini');
  if (window.documentPictureInPicture?.requestWindow) {
    try {
      const pip = await window.documentPictureInPicture.requestWindow({ width: 340, height: 520 });
      const frame = pip.document.createElement('iframe');
      frame.src = miniUrl();
      frame.title = 'eBondhu';
      frame.style.cssText = 'border:0;width:100%;height:100%;display:block';
      pip.document.body.style.margin = '0';
      pip.document.body.append(frame);
      return;
    } catch { /* blocked: fall back to a popup */ }
  }
  window.open(miniUrl(), 'ebondhu-mini', 'popup=yes,width=360,height=560');
}

// ── Floating dock ───────────────────────────────────────────────

const TAB_KEY = 'eb.quickTab';

export function QuickDock() {
  const { t, n } = usePrefs();
  const f = useFocus();
  const todos = useTodos();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(() => { try { return localStorage.getItem(TAB_KEY) || 'todos'; } catch { return 'todos'; } });
  const panel = useRef(null);
  const btn = useRef(null);
  const pickTab = (x) => { setTab(x); try { localStorage.setItem(TAB_KEY, x); } catch { /* ignore */ } };
  useBackHandler(open, () => { setOpen(false); return true; });

  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyQ') { e.preventDefault(); setOpen((o) => !o); }
      else if (e.key === 'Escape' && open && !document.querySelector('.scrim')) { setOpen(false); btn.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (panel.current?.contains(e.target) || btn.current?.contains(e.target) || e.target.closest?.('.scrim')) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const live = f.running || f.remaining < f.total;
  const openCount = todos?.open.length || 0;

  return (
    <div className="q-dock">
      {open && (
        <div ref={panel} className="q-dock-panel" role="dialog" aria-label={t('Quick tools')}>
          <QuickPanel tab={tab} onTab={pickTab} onOpenFocus={() => setOpen(false)} tools={(
            <>
              {canPopOut && (
                <button className="btn ghost icon sm" onClick={() => { setOpen(false); openMini(); }} aria-label={t('Pop out')} title={t('Pop out into a small window')}>
                  <PictureInPicture2 size={15} strokeWidth={1.5} />
                </button>
              )}
              <button className="btn ghost icon sm" onClick={() => setOpen(false)} aria-label={t('Close')}><X size={15} strokeWidth={1.5} /></button>
            </>
          )} />
          <p className="q-hint xs muted"><kbd>Alt</kbd> + <kbd>Q</kbd> {t('opens this from anywhere')}</p>
        </div>
      )}
      <div className={`q-launch${live ? ' live' : ''}${f.phase === 'break' ? ' brk' : ''}`}>
        {live && (
          f.running && f.strictActive
            ? <button className="q-launch-play" onClick={() => { setOpen(false); window.location.hash = '#/tools/focus'; }} aria-label={t('Strict mode is active')}><Lock size={14} strokeWidth={2} /></button>
            : <button className="q-launch-play" onClick={f.running ? f.pause : f.start} aria-label={f.running ? t('Pause') : t('Resume')}>{f.running ? <Pause size={14} strokeWidth={2} /> : <Play size={14} strokeWidth={2} />}</button>
        )}
        <button ref={btn} className="q-launch-main" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t('Quick tools: to-dos, checklists and timer')}>
          {live
            ? <><span className={`dot${f.running ? ' on' : ''}`} /><span className="num">{clockOf(f.remaining)}</span></>
            : <><ListTodo size={18} strokeWidth={1.5} />{openCount > 0 && <span className="q-badge num">{n(openCount)}</span>}</>}
        </button>
      </div>
    </div>
  );
}

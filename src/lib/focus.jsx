import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { save, all, db } from './db.js';
import { entryId } from './stats.js';
import { today } from './dates.js';

// The focus timer lives above the router so it keeps running while you move
// around the app, and survives a reload.

const Ctx = createContext(null);
const KEY = 'eb.focus';
// Several windows (the app, the mini window, a pop-out) share one timer.
// Whichever notices the end first claims it, so a session is logged once.
const CLAIM = 'eb.focus.claim';

const initial = { phase: 'focus', running: false, focusMin: 25, breakMin: 5, remaining: 25 * 60, endsAt: null, subjectId: '', label: '', elapsedFocus: 0 };

function load() {
  try { return { ...initial, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return initial; }
}

function claimEnd(endsAt) {
  try {
    if (localStorage.getItem(CLAIM) === String(endsAt)) return false;
    localStorage.setItem(CLAIM, String(endsAt));
  } catch { /* single window */ }
  return true;
}

function notify(title, body) {
  try {
    if (!document.hidden || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    new Notification(title, { body, icon: '/favicon.svg', tag: 'eb-focus' });
  } catch { /* not supported */ }
}

function chime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const t0 = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.18, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 1.2);
      o.connect(g).connect(ctx.destination);
      o.start(t0); o.stop(t0 + 1.3);
    });
    setTimeout(() => ctx.close(), 2000);
  } catch { /* no audio */ }
}

export function FocusProvider({ children }) {
  const [s, setS] = useState(load);
  const [, tick] = useState(0);
  const sRef = useRef(s);
  sRef.current = s;

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }, [s]);

  // Another window changed the timer: follow it.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== KEY || !e.newValue) return;
      try { setS({ ...initial, ...JSON.parse(e.newValue) }); } catch { /* ignore */ }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const logSession = useCallback(async (minutes, st) => {
    if (minutes < 1) return;
    const m = Math.round(minutes);
    const day = today();
    await save('sessions', { date: day, minutes: m, subjectId: st.subjectId || null, label: st.label || '' });
    // Trackers that fill from the focus timer (like Study) get the minutes too.
    const linked = (await all('trackers')).filter((x) => x.fromFocus && x.kind === 'duration' && !x.archived);
    for (const tr of linked) {
      const id = entryId(tr.id, day);
      const prev = await db.entries.get(id);
      const base = prev && !prev.deleted ? Number(prev.value) || 0 : 0;
      await save('entries', { id, trackerId: tr.id, date: day, value: base + m });
    }
  }, []);

  const complete = useCallback(async ({ skipped = false } = {}) => {
    const st = sRef.current;
    // Timed out in several windows at once: only one logs it, the others wait for its update.
    if (!skipped && st.endsAt && !claimEnd(st.endsAt)) return;
    if (!skipped) {
      chime();
      notify(st.phase === 'focus' ? 'eBondhu · Focus done' : 'eBondhu · Break over', st.label || '');
    }
    if (st.phase === 'focus') {
      await logSession(st.focusMin, st);
      setS({ ...st, phase: 'break', running: true, remaining: st.breakMin * 60, endsAt: Date.now() + st.breakMin * 60000 });
    } else {
      setS({ ...st, phase: 'focus', running: false, remaining: st.focusMin * 60, endsAt: null });
    }
  }, [logSession]);

  useEffect(() => {
    if (!s.running) return;
    const id = setInterval(() => {
      if (Date.now() >= sRef.current.endsAt) complete();
      else tick((x) => x + 1);
    }, 500);
    return () => clearInterval(id);
  }, [s.running, complete]);

  const remaining = s.running ? Math.max(0, Math.round((s.endsAt - Date.now()) / 1000)) : s.remaining;

  useEffect(() => {
    if (!s.running) { document.title = 'eBondhu'; return; }
    const m = Math.floor(remaining / 60), sec = String(remaining % 60).padStart(2, '0');
    document.title = `${m}:${sec} · eBondhu`;
  }, [remaining, s.running]);

  const api = {
    ...s,
    remaining,
    total: (s.phase === 'focus' ? s.focusMin : s.breakMin) * 60,
    start: () => {
      try { if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission(); } catch { /* ignore */ }
      setS((x) => ({ ...x, running: true, endsAt: Date.now() + x.remaining * 1000 }));
    },
    pause: () => setS((x) => ({ ...x, running: false, remaining: Math.max(0, Math.round((x.endsAt - Date.now()) / 1000)), endsAt: null })),
    reset: () => setS((x) => ({ ...x, running: false, phase: 'focus', remaining: x.focusMin * 60, endsAt: null })),
    /** Stop early and keep the minutes already done. */
    finishEarly: async () => {
      const st = sRef.current;
      if (st.phase === 'focus') {
        const left = st.running ? (st.endsAt - Date.now()) / 1000 : st.remaining;
        await logSession((st.focusMin * 60 - left) / 60, st);
      }
      setS((x) => ({ ...x, running: false, phase: 'focus', remaining: x.focusMin * 60, endsAt: null }));
    },
    skip: () => complete({ skipped: true }),
    /** Start focusing on something specific (a to-do), from anywhere. */
    focusOn: (label) => {
      try { if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission(); } catch { /* ignore */ }
      setS((x) => (x.running && x.phase === 'focus'
        ? { ...x, label }
        : { ...x, label, phase: 'focus', running: true, remaining: x.focusMin * 60, endsAt: Date.now() + x.focusMin * 60000 }));
    },
    configure: (patch) => setS((x) => {
      const next = { ...x, ...patch };
      if (!x.running) next.remaining = (next.phase === 'focus' ? next.focusMin : next.breakMin) * 60;
      return next;
    }),
  };
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export const useFocus = () => useContext(Ctx);

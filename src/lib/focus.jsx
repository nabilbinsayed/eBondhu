import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { save, all, db } from './db.js';
import { entryId } from './stats.js';
import { today } from './dates.js';
import { usePrefs } from './prefs.jsx';
import { haptic } from './android.js';
import {
  getFocusLockConfig,
  subscribeFocusLock,
  engageFocusLock,
  releaseFocusLock,
  updateTrayStatus,
  isAndroidNative,
} from './focusLock.js';

// The focus timer lives above the router so it keeps running while you move
// around the app, survives a reload, and drives native Focus Lock + desktop tray.

const Ctx = createContext(null);
const KEY = 'eb.focus';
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
    if (isAndroidNative()) return; // Native foreground service + AlarmManager deliver completion alerts on Android.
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
  const { lang, resolved } = usePrefs();
  const [s, setS] = useState(load);
  const [lockCfg, setLockCfg] = useState(getFocusLockConfig);
  const [, tick] = useState(0);
  const sRef = useRef(s);
  sRef.current = s;

  useEffect(() => subscribeFocusLock(setLockCfg), []);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }, [s]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== KEY || !e.newValue) return;
      try { setS({ ...initial, ...JSON.parse(e.newValue) }); } catch { /* ignore */ }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Engage or release native foreground timer & Focus Lock whenever state/config changes.
  // On Android, keep the foreground countdown service alive for any running session (even if lock is off).
  const lockActive = s.running && s.phase === 'focus' && !!lockCfg.enabled;
  const serviceActive = s.running && !!s.endsAt && (lockActive || isAndroidNative());
  useEffect(() => {
    if (serviceActive && s.endsAt) {
      engageFocusLock({
        endsAt: s.endsAt,
        label: s.label,
        phase: s.phase,
        lockEnabled: lockActive,
        lang,
        isDark: resolved === 'dark',
        config: lockCfg,
      });
    } else {
      releaseFocusLock();
    }
  }, [serviceActive, lockActive, s.endsAt, s.label, s.phase, lang, resolved, lockCfg]);

  const logSession = useCallback(async (minutes, st) => {
    if (minutes < 1) return;
    const m = Math.round(minutes);
    const day = today();
    await save('sessions', { date: day, minutes: m, subjectId: st.subjectId || null, label: st.label || '' });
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
    if (!skipped && st.endsAt && !claimEnd(st.endsAt)) return;
    if (!skipped) {
      chime();
      haptic('success');
      notify(st.phase === 'focus' ? 'eBondhu · Focus done' : 'eBondhu · Break over', st.label || '');
    }
    if (st.phase === 'focus') {
      await logSession(st.focusMin, st);
      setS({ ...st, phase: 'break', running: true, remaining: st.breakMin * 60, endsAt: Date.now() + st.breakMin * 60000 });
    } else {
      releaseFocusLock();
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

  // Keep document title & desktop tray tooltip in sync (throttled to minute/phase updates on tray)
  const lastTray = useRef('');
  useEffect(() => {
    if (!s.running) {
      document.title = 'eBondhu';
      if (lastTray.current !== 'eBondhu') { lastTray.current = 'eBondhu'; updateTrayStatus('eBondhu'); }
      return;
    }
    const m = Math.floor(remaining / 60), sec = String(remaining % 60).padStart(2, '0');
    document.title = `${m}:${sec} · eBondhu`;
    const trayText = `eBondhu · ${m}m ${s.phase === 'focus' ? 'Focus' : 'Break'}`;
    if (lastTray.current !== trayText) { lastTray.current = trayText; updateTrayStatus(trayText); }
  }, [remaining, s.running, s.phase]);

  const api = {
    ...s,
    remaining,
    total: (s.phase === 'focus' ? s.focusMin : s.breakMin) * 60,
    lockCfg,
    lockActive,
    strictActive: lockActive && !!lockCfg.strict,
    start: () => {
      haptic('medium');
      try { if (!isAndroidNative() && typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission(); } catch { /* ignore */ }
      setS((x) => ({ ...x, running: true, endsAt: Date.now() + x.remaining * 1000 }));
    },
    pause: () => {
      haptic('light');
      setS((x) => ({ ...x, running: false, remaining: Math.max(0, Math.round((x.endsAt - Date.now()) / 1000)), endsAt: null }));
    },
    reset: () => {
      haptic('light');
      setS((x) => ({ ...x, running: false, phase: 'focus', remaining: x.focusMin * 60, endsAt: null }));
    },
    finishEarly: async () => {
      haptic('success');
      const st = sRef.current;
      if (st.phase === 'focus') {
        const left = st.running ? (st.endsAt - Date.now()) / 1000 : st.remaining;
        await logSession((st.focusMin * 60 - left) / 60, st);
      }
      setS((x) => ({ ...x, running: false, phase: 'focus', remaining: x.focusMin * 60, endsAt: null }));
    },
    skip: () => complete({ skipped: true }),
    focusOn: (label) => {
      haptic('medium');
      try { if (!isAndroidNative() && typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission(); } catch { /* ignore */ }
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

import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { bn } from './bn.js';
import { fromKey } from './dates.js';
import { syncSystemBars, syncInsets } from './android.js';

// Device-local preferences: language and theme. Not synced on purpose,
// a phone and a laptop may want different ones.

const Ctx = createContext(null);

const read = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

export function PrefsProvider({ children }) {
  const [lang, setLangState] = useState(() => read('eb.lang', 'bn'));
  const [theme, setThemeState] = useState(() => read('eb.theme', 'system'));
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const fn = (e) => setSystemDark(e.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);

  const resolved = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
    syncSystemBars(resolved === 'dark');
  }, [resolved]);
  useEffect(() => { syncInsets(); }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const setLang = useCallback((l) => { write('eb.lang', l); setLangState(l); }, []);
  const setTheme = useCallback((t) => { write('eb.theme', t); setThemeState(t); }, []);

  const value = useMemo(() => {
    const locale = lang === 'bn' ? 'bn-BD' : 'en-GB';
    const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }); // 2 so credits like 0.75 stay exact
    const nf2 = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    /** Translate an English UI string. `{name}` placeholders are filled from vars. */
    const t = (s, vars) => {
      let out = lang === 'bn' ? (bn[s] ?? s) : s;
      if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, typeof v === 'number' ? nf.format(v) : v);
      return out;
    };
    const n = (x) => (x == null || Number.isNaN(x) ? '–' : nf.format(x));
    const n2 = (x) => (x == null || Number.isNaN(x) ? '–' : nf2.format(x));
    const date = (key, opts = { day: 'numeric', month: 'short' }) =>
      new Intl.DateTimeFormat(locale, opts).format(typeof key === 'string' ? fromKey(key) : key);
    const mins = (m) => {
      const h = Math.floor(m / 60); const r = Math.round(m % 60);
      if (!h) return t('{m} min', { m: r });
      return r ? t('{h} h {m} min', { h, m: r }) : t('{h} h', { h });
    };
    // Clock time. Bangla reads the way people say it: সকাল ৮:০০, বিকেল ৩:৩০.
    const enClock = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit' });
    const clock = (ms) => {
      if (lang !== 'bn') return enClock.format(ms);
      const d = new Date(ms); const h = d.getHours();
      const part = h < 4 ? 'রাত' : h < 6 ? 'ভোর' : h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকেল' : h < 20 ? 'সন্ধ্যা' : 'রাত';
      return `${part} ${nf.format(h % 12 || 12)}:${new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 }).format(d.getMinutes())}`;
    };
    const credits = (x) => t(Number(x) === 1 ? '{n} credit' : '{n} credits', { n: Number(x) || 0 });
    return { lang, setLang, theme, setTheme, resolved, t, n, n2, date, mins, clock, locale, credits };
  }, [lang, theme, resolved, setLang, setTheme]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const usePrefs = () => useContext(Ctx);

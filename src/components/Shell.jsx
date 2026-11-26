import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  CalendarCheck, ListChecks, GraduationCap, Target, NotebookPen, LayoutDashboard,
  Timer, Settings, Menu as MenuIcon,
} from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { useFocus } from '../lib/focus.jsx';
import { subscribe } from '../lib/sync.js';
import { Sheet } from './ui.jsx';

export function Mark({ size = 24 }) {
  // A page of a khata: ruled lines and the red margin
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3" y="2.5" width="18" height="19" rx="4" fill="var(--accent)" />
      <path d="M8 2.5v19" stroke="var(--margin)" strokeWidth="1.5" />
      <path d="M10.5 8.5h7M10.5 12h7M10.5 15.5h4.5" stroke="var(--on-accent)" strokeWidth="1.5" strokeLinecap="round" opacity=".9" />
    </svg>
  );
}

const ICON = { size: 18, strokeWidth: 1.5 };

function useNav() {
  const { t } = usePrefs();
  return [
    { to: '/', label: t('Today'), icon: CalendarCheck, end: true },
    { to: '/dashboard', label: t('Dashboard'), icon: LayoutDashboard },
    { to: '/track', label: t('Trackers'), icon: ListChecks },
    { to: '/study', label: t('Study'), icon: GraduationCap },
    { to: '/goals', label: t('Goals'), icon: Target },
    { to: '/journal', label: t('Journal'), icon: NotebookPen },
    { to: '/tools', label: t('Tools'), icon: Timer },
  ];
}

function SyncChip() {
  const { t } = usePrefs();
  const [st, setSt] = useState(null);
  useEffect(() => subscribe(setSt), []);
  if (!st) return null;
  const paired = st.cfg.devices?.length || st.cfg.webdav?.url || st.cfg.folder;
  const label = !paired ? t('This device only')
    : st.state === 'syncing' ? t('Syncing')
    : st.lastSync ? t('Synced {time}', { time: new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(st.lastSync) })
    : t('Waiting for devices');
  return (
    <NavLink to="/settings#devices" className="sync-chip" style={{ textDecoration: 'none' }}>
      <span className={`dot${paired ? (st.state === 'syncing' ? ' busy' : ' on') : ''}`} />
      {label}
    </NavLink>
  );
}

function FocusChip() {
  const f = useFocus();
  const { t } = usePrefs();
  if (!f.running) return null;
  const m = Math.floor(f.remaining / 60), s = String(f.remaining % 60).padStart(2, '0');
  return (
    <NavLink to="/tools/focus" className="sync-chip" style={{ textDecoration: 'none' }}>
      <Timer size={14} strokeWidth={1.5} />
      <span className="num">{m}:{s}</span> {f.phase === 'focus' ? t('Focus') : t('Break')}
    </NavLink>
  );
}

export function Shell() {
  const nav = useNav();
  const { t } = usePrefs();
  const [more, setMore] = useState(false);
  const loc = useLocation();
  useEffect(() => { setMore(false); window.scrollTo(0, 0); }, [loc.pathname]);

  const tabs = [nav[0], nav[1], nav[2], nav[3]];
  const rest = [nav[4], nav[5], nav[6], { to: '/settings', label: t('Settings'), icon: Settings }];
  const restActive = rest.some((r) => loc.pathname.startsWith(r.to));

  return (
    <div className="shell">
      <aside className="side">
        <NavLink to="/" className="brand"><Mark /><span className="brand-name">eBondhu</span></NavLink>
        <nav className="nav">
          {nav.map(({ to, label, icon: I, end }) => (
            <NavLink key={to} to={to} end={end}><I {...ICON} />{label}</NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <FocusChip />
          <SyncChip />
          <nav className="nav"><NavLink to="/settings"><Settings {...ICON} />{t('Settings')}</NavLink></nav>
        </div>
      </aside>

      <header className="topbar">
        <NavLink to="/" className="row" style={{ textDecoration: 'none', gap: 10 }}><Mark size={22} /><span className="brand-name">eBondhu</span></NavLink>
        <FocusChip />
      </header>

      <main className="main"><Outlet /></main>

      <nav className="tabbar">
        {tabs.map(({ to, label, icon: I, end }) => (
          <NavLink key={to} to={to} end={end}><I size={20} strokeWidth={1.5} />{label}</NavLink>
        ))}
        <button type="button" className={restActive ? 'active' : ''} onClick={() => setMore(true)}>
          <MenuIcon size={20} strokeWidth={1.5} />{t('More')}
        </button>
      </nav>

      {more && (
        <Sheet title={t('More')} onClose={() => setMore(false)}>
          <nav className="nav">
            {rest.map(({ to, label, icon: I }) => <NavLink key={to} to={to}><I {...ICON} />{label}</NavLink>)}
          </nav>
          <SyncChip />
        </Sheet>
      )}
    </div>
  );
}

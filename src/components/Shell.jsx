import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  CalendarCheck, ListChecks, LayoutDashboard, Timer, Settings, Menu as MenuIcon, Lock, Download, X,
} from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { useFocus } from '../lib/focus.jsx';
import { subscribe } from '../lib/sync.js';
import { checkForUpdate, getDismissedVersion, dismissUpdate } from '../lib/updates.js';
import { isApp } from '../lib/platform.js';
import { useEnabledModules } from '../modules/registry.jsx';
import { Sheet } from './ui.jsx';
import { QuickDock } from './quick.jsx';

export function Mark({ size = 24 }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="5 4 146 146" fill="none" aria-hidden>
      <circle cx="38" cy="54" r="20" fill="#5fae98" stroke="#2f6f5f" strokeWidth="5" />
      <circle cx="122" cy="54" r="20" fill="#5fae98" stroke="#2f6f5f" strokeWidth="5" />
      <circle cx="36" cy="55" r="10" fill="#3f8f88" />
      <circle cx="124" cy="55" r="10" fill="#3f8f88" />
      <path d="M80 34C114 34 138 58 138 92C138 124 112 146 80 146C48 146 22 124 22 92C22 58 46 34 80 34Z" fill="#8dccb1" stroke="#2f6f5f" strokeWidth="5" />
      <path d="M60 36C60 30 61 25 63 20" stroke="#7fb069" strokeWidth="3" strokeLinecap="round" />
      <path d="M61 28C54 20 45 21 42 24C46 32 55 32 61 28Z" fill="#7fb069" />
      <path d="M62 23C63 14 70 9 76 9C76 17 70 22 62 23Z" fill="#7fb069" />
      <path d="M86 40C88 27 104 20 119 25C126 29 127 37 123 42C109 45 96 45 86 40Z" fill="#b4bc80" stroke="#7d8a4a" strokeWidth="3" strokeLinejoin="round" />
      <path d="M90 39L121 29M99 40L100 30M107 40L110 26M115 39L118 30" stroke="#7d8a4a" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="54" cy="52" rx="9" ry="4.5" fill="#fff" fillOpacity=".55" transform="rotate(-22 54 52)" />
      <path d="M52 73Q59 69 66 72M94 72Q101 69 108 73" stroke="#2f6f5f" strokeWidth="3" strokeLinecap="round" />
      <circle cx="60" cy="90" r="10" fill="#4a3033" />
      <circle cx="100" cy="90" r="10" fill="#4a3033" />
      <circle cx="63.5" cy="86.5" r="3.5" fill="#fff" />
      <circle cx="103.5" cy="86.5" r="3.5" fill="#fff" />
      <path d="M69 106Q80 115 91 106" stroke="#4a3033" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="45" cy="106" rx="9" ry="5.5" fill="#e29f82" />
      <ellipse cx="115" cy="106" rx="9" ry="5.5" fill="#e29f82" />
    </svg>
  );
}

const ICON = { size: 18, strokeWidth: 1.5 };

function useNav() {
  const { t } = usePrefs();
  const { enabledDefs } = useEnabledModules();
  const core = [
    { to: '/', label: t('Today'), icon: CalendarCheck, end: true },
    { to: '/dashboard', label: t('Dashboard'), icon: LayoutDashboard },
    { to: '/track', label: t('Trackers'), icon: ListChecks },
  ];
  const mods = enabledDefs.map((m) => ({ to: m.to, label: t(m.name), icon: m.icon }));
  const tools = { to: '/tools', label: t('Tools'), icon: Timer };
  return { core, mods, tools, all: [...core, ...mods, tools] };
}

function SyncChip() {
  const { t, clock } = usePrefs();
  const [st, setSt] = useState(null);
  useEffect(() => subscribe(setSt), []);
  if (!st) return null;
  const paired = st.cfg.devices?.length || st.cfg.webdav?.url || st.cfg.folder;
  const label = !paired ? t('This device only')
    : st.state === 'syncing' ? t('Syncing')
    : st.error ? t('Sync issue')
    : st.lastSync ? t('Synced {time}', { time: clock(st.lastSync) })
    : t('Waiting for devices');
  const dot = !paired ? ''
    : st.state === 'syncing' ? ' busy'
    : st.error ? ' err'
    : ' on';
  return (
    <NavLink to="/settings#devices" className="sync-chip" style={{ textDecoration: 'none' }} title={st.error || undefined}>
      <span className={`dot${dot}`} />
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
      {f.lockActive ? <Lock size={14} strokeWidth={1.5} /> : <Timer size={14} strokeWidth={1.5} />}
      <span className="num">{m}:{s}</span> {f.phase === 'focus' ? t('Focus') : t('Break')}
    </NavLink>
  );
}

function UpdateBanner() {
  const { t } = usePrefs();
  const [info, setInfo] = useState(null);
  useEffect(() => {
    if (!isApp) return;
    let alive = true;
    checkForUpdate().then((res) => {
      if (!alive || res.status !== 'update') return;
      if (getDismissedVersion() === res.version) return;
      setInfo(res);
    });
    return () => { alive = false; };
  }, []);
  if (!info) return null;
  return (
    <div className="update-banner" role="status">
      <span className="grow">{t('Version {v} is available.', { v: info.version })}</span>
      <a className="btn primary sm" href={info.url} target="_blank" rel="noopener noreferrer">
        <Download size={14} strokeWidth={1.7} />{t('Download')}
      </a>
      <button
        type="button"
        className="btn ghost icon sm"
        aria-label={t('Dismiss')}
        onClick={() => { dismissUpdate(info.version); setInfo(null); }}
      >
        <X size={15} strokeWidth={1.5} />
      </button>
    </div>
  );
}

export function Shell() {
  const { core, mods, tools, all } = useNav();
  const { t } = usePrefs();
  const [more, setMore] = useState(false);
  const loc = useLocation();
  useEffect(() => { setMore(false); window.scrollTo(0, 0); }, [loc.pathname]);

  // Mobile tab bar: 4 fixed slots + More. Shows core + 1st module (or Tools when bare-bones).
  const fourth = mods[0] || tools;
  const tabs = [core[0], core[2], core[1], fourth];
  const tabTos = new Set(tabs.map((x) => x.to));
  const rest = [
    ...all.filter((x) => !tabTos.has(x.to)),
    { to: '/settings', label: t('Settings'), icon: Settings },
  ];
  const restActive = rest.some((r) => loc.pathname.startsWith(r.to));

  return (
    <div className="shell">
      <aside className="side">
        <NavLink to="/" className="brand"><Mark /><span className="brand-name">eBondhu</span></NavLink>
        <nav className="nav">
          {core.map(({ to, label, icon: I, end }) => (
            <NavLink key={to} to={to} end={end}><I {...ICON} />{label}</NavLink>
          ))}
        </nav>
        {mods.length > 0 && (
          <>
            <div className="nav-label">{t('Modules')}</div>
            <nav className="nav">
              {mods.map(({ to, label, icon: I }) => (
                <NavLink key={to} to={to}><I {...ICON} />{label}</NavLink>
              ))}
            </nav>
          </>
        )}
        <div className="nav-label">{t('Focus & calm')}</div>
        <nav className="nav">
          <NavLink to={tools.to}><tools.icon {...ICON} />{tools.label}</NavLink>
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

      <main className="main"><UpdateBanner /><Outlet /></main>

      <QuickDock />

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

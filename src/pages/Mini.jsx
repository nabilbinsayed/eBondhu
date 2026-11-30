// #/mini: the panel on its own, for the desktop mini window and the pop-out.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Maximize2 } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { isApp } from '../lib/platform.js';
import { QuickPanel, QUICK_TABS } from '../components/quick.jsx';
import { Mark } from '../components/Shell.jsx';

const KEY = 'eb.miniTab';

export default function Mini() {
  const { t } = usePrefs();
  const [tab, setTab] = useState(() => {
    try { const v = localStorage.getItem(KEY); return QUICK_TABS.some((x) => x.id === v) ? v : 'todos'; } catch { return 'todos'; }
  });
  const pick = (v) => { setTab(v); try { localStorage.setItem(KEY, v); } catch { /* ignore */ } };

  useEffect(() => {
    document.documentElement.classList.add('is-mini');
    return () => document.documentElement.classList.remove('is-mini');
  }, []);

  // Inside the picture-in-picture frame the app is already open behind it.
  const framed = window.parent !== window;
  // In a popup, "open the app" brings the main tab forward instead of loading it here.
  const openFull = (e) => {
    const host = window.opener;
    if (host && !host.closed) { e.preventDefault(); host.focus(); }
  };

  return (
    <div className="mini">
      <header className="mini-h">
        <Mark size={18} /><span className="brand-name">eBondhu</span>
        <span className="grow" />
        {!isApp && !framed && <Link to="/" className="btn ghost icon sm" onClick={openFull} aria-label={t('Open eBondhu')} title={t('Open eBondhu')}><Maximize2 size={15} strokeWidth={1.5} /></Link>}
      </header>
      <QuickPanel tab={tab} onTab={pick} />
    </div>
  );
}

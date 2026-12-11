import { useCallback, useEffect, useState } from 'react';
import { Plus, X, ShieldCheck, Check as CheckIcon, RefreshCw } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import {
  getFocusLockConfig, updateFocusLockConfig, normalizeDomain,
  isAndroidNative, isDesktopNative, checkFocusLockPermissions, requestFocusLockPermission, listLockableApps,
} from '../lib/focusLock.js';
import { Sheet, Field, Seg, Switch } from './ui.jsx';

export function FocusLockSheet({ onClose }) {
  const { t } = usePrefs();
  const [cfg, setCfg] = useState(getFocusLockConfig);
  const [perms, setPerms] = useState(null);
  const [apps, setApps] = useState([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [domainInput, setDomainInput] = useState('');
  const [appInput, setAppInput] = useState('');

  const android = isAndroidNative();
  const desktop = isDesktopNative();

  const patch = (p) => setCfg(updateFocusLockConfig(p));

  const refreshNative = useCallback(async () => {
    setPerms(await checkFocusLockPermissions());
    if (android || desktop) {
      setLoadingApps(true);
      setApps(await listLockableApps());
      setLoadingApps(false);
    }
  }, [android, desktop]);

  useEffect(() => { refreshNative(); }, [refreshNative]);

  const addDomain = (e) => {
    e?.preventDefault();
    const dom = normalizeDomain(domainInput);
    if (!dom) return;
    if (!cfg.blockedDomains.includes(dom)) {
      patch({ blockedDomains: [...cfg.blockedDomains, dom] });
    }
    setDomainInput('');
  };

  const removeDomain = (dom) => patch({ blockedDomains: cfg.blockedDomains.filter((d) => d !== dom) });

  const addDesktopApp = (e) => {
    e?.preventDefault();
    const name = appInput.trim().toLowerCase();
    if (!name) return;
    if (!cfg.desktopApps.includes(name)) {
      patch({ desktopApps: [...cfg.desktopApps, name] });
    }
    setAppInput('');
  };

  const toggleDesktopApp = (name) => {
    const key = name.toLowerCase();
    const has = cfg.desktopApps.includes(key);
    patch({ desktopApps: has ? cfg.desktopApps.filter((a) => a !== key) : [...cfg.desktopApps, key] });
  };

  const toggleAndroidPkg = (pkg) => {
    const field = cfg.mode === 'allowlist' ? 'androidAllowed' : 'androidPackages';
    const cur = cfg[field] || [];
    const has = cur.includes(pkg);
    patch({ [field]: has ? cur.filter((p) => p !== pkg) : [...cur, pkg] });
  };

  const activeAndroidSet = new Set(cfg.mode === 'allowlist' ? cfg.androidAllowed : cfg.androidPackages);

  return (
    <Sheet
      wide
      title={t('Focus Lock')}
      onClose={onClose}
      footer={<button className="btn primary" onClick={onClose}>{t('Done')}</button>}
    >
      <div className="stack">
        <div className="row between">
          <div>
            <div className="small" style={{ fontWeight: 500 }}>{t('Enable Focus Lock')}</div>
            <div className="xs muted">{t('Automatically blocks distractions while the focus timer is running')}</div>
          </div>
          <Switch on={!!cfg.enabled} onChange={(v) => patch({ enabled: v })} label={t('Enable Focus Lock')} />
        </div>

        <div className="row between">
          <div>
            <div className="small" style={{ fontWeight: 500 }}>{t('Strict mode')}</div>
            <div className="xs muted">{t('Requires typing a short phrase or waiting 30 seconds before stopping early')}</div>
          </div>
          <Switch on={!!cfg.strict} onChange={(v) => patch({ strict: v })} label={t('Strict mode')} />
        </div>

        {cfg.strict && (
          <div className="field">
            <span>{t('Early unlock method')}</span>
            <Seg
              full
              value={cfg.strictModeType}
              onChange={(v) => patch({ strictModeType: v })}
              options={[
                { value: 'phrase', label: t('Type phrase') },
                { value: 'cooldown', label: t('30s wait') },
              ]}
            />
          </div>
        )}

        {!android && !desktop && (
          <div className="card" style={{ padding: 14, background: 'var(--raised)' }}>
            <p className="small sub">
              {t('Browser tabs cannot block other apps at the OS level. Install the Android or Desktop app for real app and website blocking; Strict mode still works here.')}
            </p>
          </div>
        )}

        {android && (
          <div className="stack" style={{ paddingTop: 12, borderTop: '1px solid var(--line)' }}>
            <div className="row between">
              <span className="small" style={{ fontWeight: 600 }}>{t('Android permissions')}</span>
              <button type="button" className="btn ghost sm" onClick={refreshNative}><RefreshCw size={14} strokeWidth={1.5} />{t('Recheck')}</button>
            </div>
            <div className="stack" style={{ gap: 8 }}>
              <div className="row between">
                <div>
                  <div className="small">{t('Usage access')}</div>
                  <div className="xs muted">{t('Detects when a blocked app opens')}</div>
                </div>
                {perms?.usageStats
                  ? <span className="chip"><ShieldCheck size={13} strokeWidth={1.75} />{t('Granted')}</span>
                  : <button type="button" className="btn sm" onClick={() => requestFocusLockPermission('usage')}>{t('Allow')}</button>}
              </div>
              <div className="row between">
                <div>
                  <div className="small">{t('Display over other apps')}</div>
                  <div className="xs muted">{t('Shows the calm lock screen over blocked apps')}</div>
                </div>
                {perms?.overlay
                  ? <span className="chip"><ShieldCheck size={13} strokeWidth={1.75} />{t('Granted')}</span>
                  : <button type="button" className="btn sm" onClick={() => requestFocusLockPermission('overlay')}>{t('Allow')}</button>}
              </div>
            </div>
            <p className="xs muted">{t('App names are checked locally during focus sessions only. Nothing is recorded or sent anywhere.')}</p>

            <div className="field">
              <span>{t('App locking mode')}</span>
              <Seg
                full
                value={cfg.mode}
                onChange={(v) => patch({ mode: v })}
                options={[
                  { value: 'blocklist', label: t('Block selected apps') },
                  { value: 'allowlist', label: t('Allow ONLY selected (YPT)') },
                ]}
              />
            </div>

            <div className="field">
              <span>{cfg.mode === 'allowlist' ? t('Allowed apps during focus') : t('Blocked apps during focus')}</span>
              <div className="lock-app-list">
                {loadingApps && <p className="xs muted" style={{ padding: 12 }}>{t('Loading apps…')}</p>}
                {apps.map((a) => {
                  const on = activeAndroidSet.has(a.packageName);
                  return (
                    <button key={a.packageName} type="button" className={`li clickable${on ? ' on' : ''}`} style={{ border: 0, background: 'none', width: '100%', textAlign: 'left', minHeight: 40 }} onClick={() => toggleAndroidPkg(a.packageName)}>
                      <span className={`check${on ? ' on' : ''}`} aria-hidden>{on && <CheckIcon size={13} strokeWidth={2.5} />}</span>
                      <div className="li-main">
                        <div className="li-title">{a.label}</div>
                        <div className="li-meta">{a.packageName}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {desktop && (
          <div className="stack" style={{ paddingTop: 12, borderTop: '1px solid var(--line)' }}>
            <div className="field">
              <span>{t('When a blocked desktop app opens')}</span>
              <Seg
                full
                value={cfg.desktopAction}
                onChange={(v) => patch({ desktopAction: v })}
                options={[
                  { value: 'close', label: t('Close app') },
                  { value: 'notify', label: t('Warn only') },
                ]}
              />
            </div>

            <Field label={t('Blocked desktop apps')} hint={t('Process names like discord, steam, telegram')}>
              <form className="q-add" onSubmit={addDesktopApp}>
                <input className="input" value={appInput} onChange={(e) => setAppInput(e.target.value)} placeholder="discord, steam…" />
                <button type="submit" className="btn icon" disabled={!appInput.trim()}><Plus size={16} strokeWidth={1.5} /></button>
              </form>
            </Field>

            {cfg.desktopApps.length > 0 && (
              <div className="row wrap" style={{ gap: 6 }}>
                {cfg.desktopApps.map((a) => (
                  <span key={a} className="chip">
                    {a}
                    <button type="button" style={{ border: 0, background: 'none', cursor: 'pointer', padding: 0, display: 'inline-flex' }} onClick={() => toggleDesktopApp(a)} aria-label={t('Remove')}><X size={12} strokeWidth={2} /></button>
                  </span>
                ))}
              </div>
            )}

            {apps.length > 0 && (
              <div className="field">
                <span>{t('Running apps on this computer')}</span>
                <div className="row wrap" style={{ gap: 6, maxHeight: 112, overflow: 'auto' }}>
                  {apps.slice(0, 30).map((a) => {
                    const on = cfg.desktopApps.includes(a.id.toLowerCase());
                    return (
                      <button key={a.id} type="button" className={`btn sm${on ? ' primary' : ''}`} onClick={() => toggleDesktopApp(a.id)}>
                        {a.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="stack" style={{ paddingTop: 12, borderTop: '1px solid var(--line)' }}>
          <Field label={t('Blocked websites')} hint={t('Enforced on desktop via the eBondhu Focus Guard browser extension (127.0.0.1:47831)')}>
            <form className="q-add" onSubmit={addDomain}>
              <input className="input" value={domainInput} onChange={(e) => setDomainInput(e.target.value)} placeholder="youtube.com" />
              <button type="submit" className="btn icon" disabled={!domainInput.trim()}><Plus size={16} strokeWidth={1.5} /></button>
            </form>
          </Field>
          <div className="row wrap" style={{ gap: 6 }}>
            {cfg.blockedDomains.map((dom) => (
              <span key={dom} className="chip">
                {dom}
                <button type="button" style={{ border: 0, background: 'none', cursor: 'pointer', padding: 0, display: 'inline-flex' }} onClick={() => removeDomain(dom)} aria-label={t('Remove')}><X size={12} strokeWidth={2} /></button>
              </span>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}

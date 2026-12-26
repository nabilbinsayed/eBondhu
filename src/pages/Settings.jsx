import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Laptop, RefreshCw, Smartphone, X, KeyRound, Bell, ShieldCheck, ExternalLink, Download } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { wipeAll, getMeta, setMeta } from '../lib/db.js';
import { isApp, hasFolders, saveFile, openFile, pickFolder, invoke } from '../lib/platform.js';
import { APP_VERSION, REPO_URL, checkForUpdate } from '../lib/updates.js';
import { isAndroidBridge, checkAndroidPermissions, requestAndroidPermission } from '../lib/android.js';
import { makeBackup, restoreBackup, needsPassphrase, makeExport } from '../lib/backup.js';
import * as sync from '../lib/sync.js';
import * as reminders from '../lib/reminders.js';
import { PageHeader, Seg, Sheet, Field, Switch, useToast, useRows } from '../components/ui.jsx';
import { QrScanControls } from '../components/QrScanner.jsx';
import { HelpLine } from './Journal.jsx';
import { ProgramSheet, scaleOptions } from '../components/study.jsx';
import { save } from '../lib/db.js';
import { PROFILE_ID, findProgram, isGpaEnabled } from '../lib/program.js';
import { calendarList, useCalendarData, refreshCalendars, removeCalendar, eventCount, calendarErrorText } from '../lib/calendar.js';
import { CalendarSheet } from '../components/schedule.jsx';
import { MODULES, useEnabledModules } from '../modules/registry.jsx';

function Row({ title, desc, children }) {
  return (
    <div className="set-row">
      <div className="grow"><div className="t">{title}</div>{desc && <div className="d">{desc}</div>}</div>
      {children && <div className="row wrap" style={{ justifyContent: 'flex-end' }}>{children}</div>}
    </div>
  );
}

function AddDevice({ onClose }) {
  const { t } = usePrefs();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [qr, setQr] = useState('');
  useEffect(() => {
    sync.pairCode().then(async (c) => {
      setCode(c);
      setQr(await QRCode.toDataURL(c, { margin: 0, width: 400, errorCorrectionLevel: 'M', color: { dark: '#1f1d1a', light: '#ffffff' } }));
    });
  }, []);
  return (
    <Sheet title={t('Add a device')} onClose={onClose} footer={<button className="btn primary" onClick={onClose}>{t('Done')}</button>}>
      <p className="small sub">{t('Install eBondhu on the other device. On its first screen choose “I already use eBondhu on another device” (or Settings, Devices, Connect) and scan or paste this code.')}</p>
      <div className="row" style={{ justifyContent: 'center' }}>{qr ? <img className="qr" src={qr} alt={t('Pairing code')} /> : <div className="qr" />}</div>
      <div className="code-box">{code}</div>
      <button className="btn" onClick={async () => { await navigator.clipboard.writeText(code); toast(t('Copied')); }}><Copy size={16} strokeWidth={1.5} />{t('Copy code')}</button>
      <p className="xs muted">{t('This code contains your sync key. Only share it with your own devices.')}</p>
    </Sheet>
  );
}

function JoinDevice({ onClose }) {
  const { t } = usePrefs();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const go = async () => {
    try { await sync.acceptPairCode(code); toast(t('Connected')); onClose(); }
    catch (e) { setErr(e.message === 'same-device' ? t('That code is from this device.') : t('That code didn’t work. Copy it again from the other device.')); }
  };
  return (
    <Sheet title={t('Connect to a device')} onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>{t('Cancel')}</button>
      <button className="btn primary" disabled={!code.trim()} onClick={go}>{t('Connect')}</button>
    </>}>
      <p className="small sub">{t('On the other device, open Settings, then Devices, then Add a device. Paste the code it shows here.')}</p>
      <QrScanControls onCode={(scanned) => { setCode(scanned); setErr(''); }} />
      <textarea className="textarea" style={{ minHeight: 96, fontFamily: 'ui-monospace, monospace', fontSize: 13 }} value={code} onChange={(e) => setCode(e.target.value)} placeholder="ebondhu:pair:…" />
      {err && <p className="small" style={{ color: 'var(--negative)' }}>{err}</p>}
      <p className="xs muted">{t('Data from both devices is combined. Nothing is deleted.')}</p>
    </Sheet>
  );
}

function WebDav({ onClose }) {
  const { t } = usePrefs();
  const cur = sync.getConfig().webdav || {};
  const [f, setF] = useState({ url: '', user: '', pass: '', ...cur });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <Sheet title={t('WebDAV')} onClose={onClose} footer={<>
      {cur.url && <button className="btn ghost danger left" onClick={() => { sync.updateConfig({ webdav: null }); onClose(); }}>{t('Turn off')}</button>}
      <button className="btn" onClick={onClose}>{t('Cancel')}</button>
      <button className="btn primary" disabled={!f.url.trim()} onClick={() => { sync.updateConfig({ webdav: { url: f.url.trim(), user: f.user, pass: f.pass } }); sync.syncNow(); onClose(); }}>{t('Save')}</button>
    </>}>
      <p className="small sub">{t('Works with Nextcloud, ownCloud, Koofr and most storage that speaks WebDAV. Each device leaves an encrypted file there; the server can’t read it.')}</p>
      <Field label={t('Server address')}><input className="input" value={f.url} onChange={set('url')} placeholder="https://cloud.example.com/remote.php/dav/files/you" /></Field>
      <div className="grid cols-2">
        <Field label={t('Username')}><input className="input" value={f.user} onChange={set('user')} autoComplete="username" /></Field>
        <Field label={t('App password')}><input className="input" type="password" value={f.pass} onChange={set('pass')} autoComplete="current-password" /></Field>
      </div>
      {!isApp && <p className="xs muted">{t('In the browser this only works if the server allows it (CORS). The desktop and phone apps have no such limit.')}</p>}
    </Sheet>
  );
}

function BackupSheet({ onClose }) {
  const { t } = usePrefs();
  const toast = useToast();
  const [pass, setPass] = useState('');
  const go = async () => {
    const { name, bytes } = await makeBackup(pass || null);
    if (await saveFile(name, bytes)) { toast(t('Backup saved')); onClose(); }
  };
  return (
    <Sheet title={t('Back up everything')} onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>{t('Cancel')}</button>
      <button className="btn primary" onClick={go}>{t('Save backup')}</button>
    </>}>
      <p className="small sub">{t('One file with all your data. Keep it somewhere safe, like a USB drive or your cloud storage.')}</p>
      <Field label={t('Passphrase')} hint={t('Optional. Without it the file is readable JSON. With it, nobody can open it without the passphrase, and neither can you if you forget it.')}>
        <input className="input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" />
      </Field>
    </Sheet>
  );
}

function AboutUpdateRow() {
  const { t } = usePrefs();
  const [state, setState] = useState(null);
  const [checking, setChecking] = useState(false);

  const run = async () => {
    setChecking(true);
    const res = await checkForUpdate({ force: true });
    setState(res);
    setChecking(false);
  };

  const desc = checking
    ? t('Checking for updates…')
    : state?.status === 'update'
      ? t('Version {v} is available.', { v: state.version })
      : state?.status === 'current'
        ? t('You’re on the latest version.')
        : state?.status === 'error'
          ? t('Couldn’t check right now. Try again later.')
          : t('Current version: {v}', { v: APP_VERSION });

  return (
    <Row title={t('Updates')} desc={desc}>
      {state?.status === 'update' && (
        <a className="btn primary" href={state.url} target="_blank" rel="noopener noreferrer">
          <Download size={15} strokeWidth={1.6} />{t('Download')}
        </a>
      )}
      <button className="btn" disabled={checking} onClick={run}>{t('Check')}</button>
    </Row>
  );
}

export default function Settings() {
  const { t, n, lang, setLang, theme, setTheme, date, clock } = usePrefs();
  const toast = useToast();
  const [st, setSt] = useState(null);
  const [rem, setRem] = useState(() => reminders.getRemindersConfig());
  const [notifPerm, setNotifPerm] = useState(() => reminders.notificationPermission());
  const [androidPerms, setAndroidPerms] = useState(() => checkAndroidPermissions());
  const [sheet, setSheet] = useState(null);
  const [autoDir, setAutoDir] = useState(null);
  const [autostart, setAutostartState] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const { has, toggle } = useEnabledModules();
  const profiles = useRows('profile');
  const profile = profiles?.find((p) => p.id === PROFILE_ID) || null;
  const program = findProgram(profile);
  const subjects = useRows('subjects');
  const gpaOn = isGpaEnabled(profile, subjects || []);
  const calendars = calendarList(profiles);
  const cal = useCalendarData();
  useEffect(() => sync.subscribe(setSt), []);
  useEffect(() => reminders.subscribeReminders(setRem), []);
  useEffect(() => {
    const syncPerm = () => {
      setNotifPerm(reminders.notificationPermission());
      const next = checkAndroidPermissions();
      setAndroidPerms((prev) => {
        if (next?.exactAlarm && !prev?.exactAlarm) {
          reminders.syncAndroidAlarms().catch(() => {});
        }
        return next;
      });
    };
    window.addEventListener('eb-android-perms', syncPerm);
    document.addEventListener('visibilitychange', syncPerm);
    return () => {
      window.removeEventListener('eb-android-perms', syncPerm);
      document.removeEventListener('visibilitychange', syncPerm);
    };
  }, []);
  useEffect(() => { reminders.syncAndroidAlarms().catch(() => {}); }, [lang]);
  useEffect(() => { getMeta('autoBackupDir').then(setAutoDir); }, []);
  useEffect(() => {
    if (isApp && hasFolders) invoke('get_autostart').then((v) => setAutostartState(!!v)).catch(() => {});
  }, []);
  useEffect(() => {
    const anchor = location.hash.split('#')[2];
    if (anchor) setTimeout(() => document.getElementById(anchor)?.scrollIntoView(), 50);
  }, []);
  if (!st) return <div className="page narrow" />;

  const cfg = st.cfg;
  const time = (ms) => (ms ? `${date(new Date(ms), { day: 'numeric', month: 'short' })}, ${clock(ms)}` : t('never'));

  const restore = async () => {
    const bytes = await openFile('.json,.ebp,.ebn');
    if (!bytes) return;
    try {
      if (bytes[0] === 0x45 && bytes[2] === 0x4e) { // EBN1: a sync file
        const c = await sync.receive(bytes, 'file');
        toast(c === null ? t('This sync file is from a device that isn’t connected to this one.') : t('{n} changes merged', { n: c }));
        return;
      }
      const pass = needsPassphrase(bytes) ? window.prompt(t('Passphrase')) : null;
      const c = await restoreBackup(bytes, pass);
      toast(t('{n} changes merged', { n: c }));
    } catch {
      toast(t('Couldn’t read that file'));
    }
  };

  return (
    <div className="page narrow">
      <PageHeader title={t('Settings')} />
      <div className="stack-lg">
        <section>
          <h3 className="section-title">{t('General')}</h3>
          <div className="card flush">
            <Row title={t('Language')}><Seg value={lang} onChange={setLang} options={[{ value: 'bn', label: 'বাংলা' }, { value: 'en', label: 'English' }]} /></Row>
            <Row title={t('Theme')}><Seg value={theme} onChange={setTheme} options={[{ value: 'system', label: t('System') }, { value: 'light', label: t('Light') }, { value: 'dark', label: t('Dark') }]} /></Row>
            {isApp && hasFolders && (
              <Row title={t('Start minimized in tray')} desc={t('Launch quietly in the background when you log in')}>
                <Switch
                  on={autostart}
                  label={t('Start minimized in tray')}
                  onChange={async (v) => {
                    try { setAutostartState(!!(await invoke('set_autostart', { enabled: v }))); } catch { /* ignore */ }
                  }}
                />
              </Row>
            )}
          </div>
        </section>

        <section id="modules">
          <h3 className="section-title">{t('Modules')}</h3>
          <div className="card flush">
            {MODULES.map((m) => {
              const Icon = m.icon;
              const on = has(m.id);
              return (
                <div key={m.id} className="set-row">
                  <span className="tool-ico" style={{ width: 32, height: 32 }}><Icon size={16} strokeWidth={1.5} /></span>
                  <div className="grow">
                    <div className="t">{t(m.name)}</div>
                    <div className="d">{t(m.desc)}</div>
                  </div>
                  <Switch on={on} label={t(m.name)} onChange={(v) => toggle(m.id, v)} />
                </div>
              );
            })}
          </div>
          <p className="xs muted" style={{ marginTop: 8 }}>{t('Turning a module off hides it from navigation and Today without deleting any data.')}</p>
        </section>

        <section id="reminders">
          <h3 className="section-title">{t('Reminders')}</h3>
          <div className="card flush">
            <Row
              title={t('Local reminders')}
              desc={
                notifPerm === 'unsupported'
                  ? t('Notifications aren’t supported in this browser.')
                  : notifPerm === 'denied'
                    ? t('Notifications are blocked in your browser or system settings.')
                    : t('Gentle nudges on this device for your daily check-in and upcoming deadlines')
              }
            >
              <Switch
                on={!!rem.enabled}
                label={t('Local reminders')}
                onChange={async (v) => {
                  if (v) {
                    const p = await reminders.requestNotificationPermission();
                    setNotifPerm(p);
                    if (p !== 'granted') {
                      toast(t('Allow notifications to receive reminders'));
                      return;
                    }
                  }
                  reminders.updateRemindersConfig({ enabled: v });
                }}
              />
            </Row>
            {rem.enabled && (
              <>
                <Row title={t('Daily check-in')} desc={t('Reminds you if you haven’t checked in yet today')}>
                  <input
                    className="input"
                    type="time"
                    style={{ width: 124 }}
                    value={rem.checkinTime}
                    onChange={(e) => reminders.updateRemindersConfig({ checkinTime: e.target.value })}
                    aria-label={t('Daily check-in')}
                  />
                  <Switch on={!!rem.checkinEnabled} label={t('Daily check-in')} onChange={(v) => reminders.updateRemindersConfig({ checkinEnabled: v })} />
                </Row>
                {has('study') && (
                  <Row title={t('Upcoming deadlines')} desc={t('Alerts you when exams or assignments are due today, tomorrow or overdue')}>
                    <input
                      className="input"
                      type="time"
                      style={{ width: 124 }}
                      value={rem.deadlinesTime}
                      onChange={(e) => reminders.updateRemindersConfig({ deadlinesTime: e.target.value })}
                      aria-label={t('Upcoming deadlines')}
                    />
                    <Switch on={!!rem.deadlinesEnabled} label={t('Upcoming deadlines')} onChange={(v) => reminders.updateRemindersConfig({ deadlinesEnabled: v })} />
                  </Row>
                )}
                {has('salat') && (
                  <Row title={t('Salat waqt reminders')} desc={t('Offline alerts at each prayer time for your chosen city')}>
                    <Switch on={!!rem.salatEnabled} label={t('Salat waqt reminders')} onChange={(v) => reminders.updateRemindersConfig({ salatEnabled: v })} />
                  </Row>
                )}
                {isAndroidBridge() && (
                  <>
                    <Row title={t('Exact alarms')} desc={t('Lets Salat waqt and focus alerts fire right on time even when the phone is asleep')}>
                      {androidPerms?.exactAlarm
                        ? <span className="chip accent"><ShieldCheck size={13} strokeWidth={1.75} />{t('Granted')}</span>
                        : <button type="button" className="btn sm" onClick={() => requestAndroidPermission('exact_alarm')}>{t('Allow')}</button>}
                    </Row>
                    <Row title={t('Unrestricted battery')} desc={t('Stops Android from pausing long focus timers or delaying reminders in the background')}>
                      {androidPerms?.batteryUnrestricted
                        ? <span className="chip accent"><ShieldCheck size={13} strokeWidth={1.75} />{t('Granted')}</span>
                        : <button type="button" className="btn sm" onClick={() => requestAndroidPermission('battery')}>{t('Open settings')}</button>}
                    </Row>
                  </>
                )}
                <div className="set-row" style={{ justifyContent: 'flex-start' }}>
                  <button
                    className="btn"
                    onClick={() => {
                      const ok = reminders.sendNotification(t('eBondhu · Daily check-in'), t('Reminders are working on this device.'), 'eb-test');
                      toast(ok ? t('Test notification sent') : t('Allow notifications to receive reminders'));
                    }}
                  >
                    <Bell size={16} strokeWidth={1.5} />{t('Send test notification')}
                  </button>
                </div>
              </>
            )}
          </div>
        </section>

        {has('study') && (
          <section>
            <h3 className="section-title">{t('Study')}</h3>
            <div className="card flush">
              <Row title={t('Track GPA & CGPA')} desc={t('Show grades, credits and the Results tab inside Study')}>
                <Switch
                  on={gpaOn}
                  label={t('Track GPA & CGPA')}
                  onChange={(v) => save('profile', { ...(profile || {}), id: PROFILE_ID, trackGpa: v })}
                />
              </Row>
              {gpaOn && (
                <>
                  <Row title={t('Degree')} desc={program ? `${program.short || program.name} · ${program.terms.find((x) => x.key === profile.currentTerm)?.label || ''}` : t('Not set. Pick a program to fill in courses, credits and syllabus topics.')}>
                    <button className="btn" onClick={() => setSheet('program')}>{program ? t('Change') : t('Set up')}</button>
                  </Row>
                  <Row title={t('Grading')} desc={t('Used for letter grades, GPA and CGPA')}>
                    <select className="select" style={{ width: 'auto' }} value={profile?.scale || 'bd-ugc'} onChange={(e) => save('profile', { ...(profile || {}), id: PROFILE_ID, scale: e.target.value })}>
                      {scaleOptions(t).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </Row>
                </>
              )}
            </div>
          </section>
        )}

        <section id="calendars">
          <h3 className="section-title">{t('Calendars')}</h3>
          <div className="card flush">
            {calendars.map((c) => {
              const d = cal.data.get(c.id);
              const desc = !c.url ? t('From a file · {n} events', { n: eventCount(c, cal.data) })
                : d?.error && !d.fetched ? calendarErrorText(t, d.error)
                : d?.fetched ? [t('Updated {time}', { time: time(d.fetched) }), d.error ? t('last update failed') : null].filter(Boolean).join(' · ')
                : t('Not fetched yet');
              return (
                <div key={c.id} className="set-row">
                  <span className={`cal-dot ${c.color}`} aria-hidden />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="t">{c.name}</div>
                    <div className="d">{desc}</div>
                  </div>
                  <button className="btn ghost sm icon" title={t('Remove')} aria-label={t('Remove {name}', { name: c.name })} onClick={() => removeCalendar(c.id)}><X size={16} strokeWidth={1.5} /></button>
                </div>
              );
            })}
            <div className="set-row" style={{ justifyContent: 'flex-start' }}>
              <button className={`btn${calendars.length ? '' : ' primary'}`} onClick={() => setSheet('calendar')}>{t('Add a calendar')}</button>
              {calendars.some((c) => c.url) && (
                <button className="btn" onClick={() => refreshCalendars({ force: true })} disabled={cal.refreshing}>
                  <RefreshCw size={16} strokeWidth={1.5} style={cal.refreshing ? { animation: 'spin 1s linear infinite' } : undefined} />{t('Update now')}
                </button>
              )}
            </div>
          </div>
          <p className="xs muted" style={{ marginTop: 8 }}>{t('Google Calendar, Outlook or Apple Calendar, read-only. Events show on Today and in Study, and you can turn any of them into a deadline.')}</p>
        </section>

        <section id="devices">
          <h3 className="section-title">{t('Devices')}</h3>
          <div className="card flush">
            <Row title={t('This device')} desc={t('Name shown on your other devices')}>
              <input className="input" style={{ width: 200 }} defaultValue={sync.deviceName()} onBlur={(e) => sync.updateConfig({ deviceName: e.target.value.trim() || null })} />
            </Row>
            {cfg.devices?.map((d) => (
              <div key={d.deviceId} className="set-row">
                <span className="tool-ico" style={{ width: 32, height: 32 }}>{/Android|iPhone|phone/i.test(d.name) ? <Smartphone size={16} strokeWidth={1.5} /> : <Laptop size={16} strokeWidth={1.5} />}</span>
                <div className="grow">
                  <div className="t">{d.name}</div>
                  <div className="d">{d.lastSync ? t('Last synced {time}', { time: time(d.lastSync) }) : t('Not synced yet')}</div>
                </div>
                <button className="btn ghost sm icon" title={t('Forget')} aria-label={t('Forget')} onClick={() => sync.forgetDevice(d.deviceId)}><X size={16} strokeWidth={1.5} /></button>
              </div>
            ))}
            <Row title={t('Sync')} desc={st.error ? `${t('Last problem')}: ${st.error}` : t('Last synced {time}', { time: time(st.lastSync) })}>
              <button className="btn" onClick={() => sync.syncNow()} disabled={st.state === 'syncing' || !cfg.groupKey}>
                <RefreshCw size={16} strokeWidth={1.5} style={st.state === 'syncing' ? { animation: 'spin 1s linear infinite' } : undefined} />{t('Sync now')}
              </button>
            </Row>
            <div className="set-row" style={{ justifyContent: 'flex-start' }}>
              <button className="btn primary" onClick={() => setSheet('add')}>{t('Add a device')}</button>
              <button className="btn" onClick={() => setSheet('join')}>{t('Connect to a device')}</button>
            </div>
            {cfg.groupKey && (
              <Row title={t('Rotate sync key')} desc={t('Use a new encryption key if you lost or removed a device. Other devices will need to reconnect.')}>
                {confirmRotate
                  ? <>
                      <button className="btn" onClick={() => setConfirmRotate(false)}>{t('Cancel')}</button>
                      <button className="btn danger" onClick={async () => { await sync.rotateGroupKey(); setConfirmRotate(false); toast(t('Sync key rotated')); }}>{t('Rotate key')}</button>
                    </>
                  : <button className="btn ghost" onClick={() => setConfirmRotate(true)}><KeyRound size={15} strokeWidth={1.5} />{t('Rotate key')}</button>}
              </Row>
            )}
          </div>
          <p className="xs muted" style={{ marginTop: 8 }}>
            {isApp
              ? t('Connected devices sync directly whenever both are open, on the same Wi-Fi or over the internet. Everything is encrypted end to end.')
              : t('In the browser, devices sync through WebDAV or sync files. Install the app for direct device-to-device sync.')}
          </p>
        </section>

        <section>
          <h3 className="section-title">{t('Other ways to sync')}</h3>
          <div className="card flush">
            <Row title={t('WebDAV')} desc={cfg.webdav?.url ? cfg.webdav.url : t('Sync through your own cloud storage, even when devices aren’t online together')}>
              <button className="btn" onClick={() => setSheet('dav')}>{cfg.webdav?.url ? t('Change') : t('Set up')}</button>
            </Row>
            {hasFolders && (
              <Row title={t('Sync folder')} desc={cfg.folder || t('Use any folder, for example one synced by Syncthing or Dropbox')}>
                {cfg.folder && <button className="btn ghost" onClick={() => sync.updateConfig({ folder: null })}>{t('Turn off')}</button>}
                <button className="btn" onClick={async () => { const p = await pickFolder(); if (p) { sync.updateConfig({ folder: p }); sync.syncNow(); } }}>{t('Choose folder')}</button>
              </Row>
            )}
            <Row title={t('Sync file')} desc={t('Carry your changes by hand: save a file here, open it on the other device')}>
              <button className="btn" disabled={!cfg.groupKey} onClick={async () => { const { name, bytes } = await sync.exportSyncFile(); saveFile(name, bytes); }}>{t('Save')}</button>
              <button className="btn" onClick={restore}>{t('Open')}</button>
            </Row>
          </div>
        </section>

        <section>
          <h3 className="section-title">{t('Backup and export')}</h3>
          <div className="card flush">
            <Row title={t('Backup')} desc={t('Everything in one file you can restore on any device')}>
              <button className="btn" onClick={() => setSheet('backup')}>{t('Back up')}</button>
              <button className="btn" onClick={restore}>{t('Restore')}</button>
            </Row>
            {hasFolders && (
              <Row title={t('Automatic backup')} desc={autoDir ? t('Daily to {dir}, keeps the last {n}', { dir: autoDir, n: 10 }) : t('Off')}>
                {autoDir && <button className="btn ghost" onClick={async () => { await setMeta('autoBackupDir', null); setAutoDir(null); }}>{t('Turn off')}</button>}
                <button className="btn" onClick={async () => { const p = await pickFolder(); if (p) { await setMeta('autoBackupDir', p); setAutoDir(p); } }}>{t('Choose folder')}</button>
              </Row>
            )}
            <Row title={t('Export')} desc={t('A zip with JSON, spreadsheets (CSV) and your journal as Markdown. Yours to keep, readable without eBondhu.')}>
              <button className="btn" onClick={async () => { const { name, bytes } = await makeExport(); saveFile(name, bytes, 'application/zip'); }}>{t('Export')}</button>
            </Row>
          </div>
        </section>

        <section>
          <h3 className="section-title">{t('Help')}</h3>
          <HelpLine />
        </section>

        <section>
          <h3 className="section-title">{t('About')}</h3>
          <div className="card flush">
            <Row title="eBondhu" desc={t('Free, open-source software. Your profile stays on your devices unless you sync it.')} />
            <AboutUpdateRow />
            <Row title={t('Source code')} desc={t('View the repository or report an issue on GitHub')}>
              <a className="btn" href={REPO_URL} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={15} strokeWidth={1.6} />GitHub
              </a>
            </Row>
            <Row title={t('Erase this device')} desc={t('Deletes all eBondhu data on this device only. Other devices keep theirs.')}>
              {confirmWipe
                ? <><button className="btn" onClick={() => setConfirmWipe(false)}>{t('Cancel')}</button>
                    <button className="btn danger" onClick={async () => { await wipeAll(); sync.leaveGroup(); try { localStorage.removeItem('eb.welcomed'); } catch { /* ignore */ } location.reload(); }}>{t('Erase everything')}</button></>
                : <button className="btn danger" onClick={() => setConfirmWipe(true)}>{t('Erase')}</button>}
            </Row>
          </div>
          <p className="xs muted num" style={{ marginTop: 8 }}>{t('Version {v}', { v: APP_VERSION })}{st.nodeId ? ` · ${st.nodeId.slice(0, 8)}` : ''} · {n(cfg.devices?.length || 0)} {t('connected devices')}</p>
        </section>
      </div>

      {sheet === 'add' && <AddDevice onClose={() => setSheet(null)} />}
      {sheet === 'join' && <JoinDevice onClose={() => setSheet(null)} />}
      {sheet === 'dav' && <WebDav onClose={() => setSheet(null)} />}
      {sheet === 'backup' && <BackupSheet onClose={() => setSheet(null)} />}
      {sheet === 'calendar' && <CalendarSheet onClose={() => setSheet(null)} />}
      {sheet === 'program' && <ProgramSheet profile={profile} program={program} onClose={() => setSheet(null)} />}
    </div>
  );
}

import { useState } from 'react';
import { ArrowRight, Check as CheckIcon, Plus, Smartphone, X } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { save } from '../lib/db.js';
import { today } from '../lib/dates.js';
import { acceptPairCode } from '../lib/sync.js';
import { PROFILE_ID } from '../lib/program.js';
import { BD_CITIES, DEFAULT_SALAT_CFG } from '../lib/salat.js';
import { haptic } from '../lib/android.js';
import { useBackHandler } from '../lib/back.js';
import { MODULES } from '../modules/registry.jsx';
import { Mark } from '../components/Shell.jsx';
import { Bondhu } from '../components/Bondhu.jsx';
import { Seg, Field } from '../components/ui.jsx';
import { QrScanControls } from '../components/QrScanner.jsx';

export const STARTERS = [
  { key: 'reading', name: 'Reading', kind: 'count', unit: 'pages', target: 20, schedule: { type: 'daily' }, hint: 'Daily · 20 pages' },
  { key: 'exercise', name: 'Exercise', kind: 'check', schedule: { type: 'weekly', times: 3 }, hint: '3 times a week, any days' },
  { key: 'pushups', name: 'Push-ups', kind: 'count', unit: 'reps', target: 30, schedule: { type: 'interval', every: 2, rolling: false }, hint: 'Every 2 days · 30 reps' },
  { key: 'water', name: 'Water', kind: 'count', unit: 'glasses', target: 8, schedule: { type: 'daily' }, hint: 'Daily · 8 glasses' },
  { key: 'focus', name: 'Deep work', kind: 'duration', target: 90, fromFocus: true, schedule: { type: 'daily' }, hint: 'Daily · 90 min, fills from focus timer' },
];

const SETUP_PRESETS = [
  { id: 'bare', label: 'Bare-bones', modules: [] },
  { id: 'student', label: 'Student', modules: ['study', 'goals'] },
  { id: 'balanced', label: 'Balanced day', modules: ['salat', 'workout', 'journal'] },
  { id: 'tuition', label: 'Tuition & study', modules: ['tuition', 'study', 'salat'] },
];

const MOD_SHORT = {
  study: 'Subjects, syllabus & marks',
  tuition: 'Classes, cycles & fees',
  salat: '5 waqts & offline times',
  workout: 'Routines, sets & rest timer',
  goals: 'Longer targets & progress',
  journal: 'Daily notes & reflections',
};

function sameSet(set, arr) {
  return set.size === arr.length && arr.every((x) => set.has(x));
}

export default function Welcome({ onDone }) {
  const { t, lang, setLang, theme, setTheme } = usePrefs();
  const [step, setStep] = useState('hello');
  const [mods, setMods] = useState(() => new Set());
  const [salatCity, setSalatCity] = useState('dhaka');
  const [picked, setPicked] = useState(() => new Set(['reading', 'exercise']));
  const [customInput, setCustomInput] = useState('');
  const [customList, setCustomList] = useState([]);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const steps = ['hello', 'modules', 'track'];
  const idx = steps.indexOf(step);

  useBackHandler(step !== 'hello', () => {
    if (step === 'join' || step === 'modules') { setStep('hello'); return true; }
    if (step === 'track') { setStep('modules'); return true; }
    return false;
  });

  const toggleMod = (id) => {
    haptic('light');
    setMods((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyPreset = (modIds) => {
    haptic('light');
    setMods(new Set(modIds));
  };

  const toggleTracker = (k) => {
    haptic('light');
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  };

  const addCustom = (e) => {
    e?.preventDefault();
    const name = customInput.trim().slice(0, 60);
    if (!name) return;
    if (!customList.some((c) => c.toLowerCase() === name.toLowerCase())) {
      haptic('light');
      setCustomList((xs) => [...xs, name]);
    }
    setCustomInput('');
  };

  const removeCustom = (name) => setCustomList((xs) => xs.filter((x) => x !== name));

  const markWelcomed = () => { try { localStorage.setItem('eb.welcomed', '1'); } catch { /* ignore */ } };

  const finish = async ({ skipTrackers = false } = {}) => {
    setBusy(true);
    setErr('');
    try {
      let order = 0;
      const anchor = today();
      if (!skipTrackers) {
        for (const s of STARTERS) {
          if (!picked.has(s.key)) continue;
          const schedule = s.schedule.type === 'interval' ? { ...s.schedule, anchor } : s.schedule;
          await save('trackers', {
            name: t(s.name),
            kind: s.kind,
            unit: s.unit ? t(s.unit) : '',
            target: s.target || null,
            days: [],
            schedule,
            pinned: true,
            order: order++,
            fromFocus: !!s.fromFocus,
          });
        }
        for (const name of customList) {
          await save('trackers', {
            name,
            kind: 'check',
            unit: '',
            target: null,
            days: [],
            schedule: { type: 'daily' },
            pinned: true,
            order: order++,
            fromFocus: false,
          });
        }
      }
      await save('profile', {
        id: PROFILE_ID,
        modules: [...mods],
        trackGpa: false,
        ...(mods.has('salat') ? { salat: { ...DEFAULT_SALAT_CFG, city: salatCity } } : {}),
      });
      haptic('success');
      markWelcomed();
      onDone();
    } catch (e) {
      console.error(e);
      setErr(t('Couldn’t save. Try again.'));
      setBusy(false);
    }
  };

  const join = async () => {
    setErr('');
    setBusy(true);
    try {
      await acceptPairCode(code);
      haptic('success');
      markWelcomed();
      onDone();
    } catch {
      setErr(t('That code didn’t work. Copy it again from the other device.'));
      setBusy(false);
    }
  };

  const nav = (back, next, label, { disabled = false, extra = null } = {}) => (
    <div className="welcome-nav">
      <button type="button" className="btn ghost" onClick={() => setStep(back)}>{t('Back')}</button>
      <span className="grow" />
      {extra}
      <button type="button" className="btn primary lg" disabled={disabled || busy} onClick={typeof next === 'function' ? next : () => setStep(next)}>
        {label}<ArrowRight size={16} strokeWidth={1.5} />
      </button>
    </div>
  );

  return (
    <div className="welcome">
      <div className="welcome-card" key={step} style={{ animation: 'enter 320ms var(--ease) both' }}>
        <div className="row between">
          <div className="row" style={{ gap: 10 }}><Mark size={26} /><span className="brand-name">eBondhu</span></div>
          {idx > 0 && (
            <div className="steps" aria-label={t('Step {n} of {total}', { n: idx, total: steps.length - 1 })}>
              {steps.slice(1).map((s, i) => <span key={s} className={i < idx ? 'on' : ''} />)}
            </div>
          )}
        </div>

        {step === 'hello' && (
          <>
            <Bondhu mood="neutral" size={104} className="welcome-bondhu" />
            <h1>{t('A quiet tracker for your days')}</h1>
            <p className="sub" style={{ marginBottom: 24 }}>
              {t('Keep your routine, habits and focus in one private, offline-first app. Free, no account.')}
            </p>
            <div className="stack" style={{ gap: 14 }}>
              <div className="field">
                <span>{t('Language')}</span>
                <Seg full value={lang} onChange={setLang} options={[{ value: 'bn', label: 'বাংলা' }, { value: 'en', label: 'English' }]} />
              </div>
              <div className="field">
                <span>{t('Theme')}</span>
                <Seg full value={theme} onChange={setTheme} options={[{ value: 'system', label: t('System') }, { value: 'light', label: t('Light') }, { value: 'dark', label: t('Dark') }]} />
              </div>
              <button type="button" className="btn primary lg block" style={{ marginTop: 6 }} onClick={() => setStep('modules')}>
                {t('Get started')}<ArrowRight size={16} strokeWidth={1.5} />
              </button>
              <button type="button" className="btn ghost block" onClick={() => setStep('join')}>
                <Smartphone size={16} strokeWidth={1.5} />{t('I already use eBondhu on another device')}
              </button>
            </div>
          </>
        )}

        {step === 'modules' && (
          <>
            <h1>{t('Make it yours')}</h1>
            <p className="sub" style={{ marginBottom: 16 }}>
              {t('Trackers, focus timer and daily progress are built in. Pick a setup or choose modules below.')}
            </p>
            <div className="welcome-presets">
              {SETUP_PRESETS.map((p) => {
                const active = sameSet(mods, p.modules);
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`chip q-chip${active ? ' accent' : ''}`}
                    style={{ height: 30, padding: '0 12px', fontSize: 13 }}
                    onClick={() => applyPreset(p.modules)}
                  >
                    {t(p.label)}
                  </button>
                );
              })}
            </div>
            <div className="mod-grid">
              {MODULES.map((m) => {
                const on = mods.has(m.id);
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`mod-tile${on ? ' on' : ''}`}
                    onClick={() => toggleMod(m.id)}
                    aria-pressed={on}
                  >
                    <div className="row between" style={{ width: '100%' }}>
                      <Icon size={18} strokeWidth={1.6} className="pick-i" />
                      <span className={`check${on ? ' on' : ''}`} style={{ width: 20, height: 20, borderRadius: 6 }} aria-hidden>
                        {on && <CheckIcon size={12} strokeWidth={2.5} />}
                      </span>
                    </div>
                    <span className="t">{t(m.name)}</span>
                    <span className="d">{t(MOD_SHORT[m.id] || m.desc)}</span>
                  </button>
                );
              })}
            </div>
            {mods.has('salat') && (
              <div style={{ marginTop: 14 }}>
                <Field label={t('City (offline prayer times)')}>
                  <select className="select" value={salatCity} onChange={(e) => setSalatCity(e.target.value)}>
                    {BD_CITIES.map((c) => <option key={c.id} value={c.id}>{lang === 'bn' ? c.bn : c.name}</option>)}
                  </select>
                </Field>
              </div>
            )}
            <p className="xs muted" style={{ marginTop: 12 }}>{t('You can toggle any module anytime in Settings.')}</p>
            {nav('hello', 'track', t('Next'))}
          </>
        )}

        {step === 'track' && (
          <>
            <h1>{t('Start with a few trackers')}</h1>
            <p className="sub" style={{ marginBottom: 16 }}>
              {t('Pick starters or add your own. You can change schedules anytime.')}
            </p>
            <div className="stack" style={{ gap: 8 }}>
              {STARTERS.map((s) => {
                const on = picked.has(s.key);
                return (
                  <button key={s.key} type="button" className={`pick${on ? ' on' : ''}`} onClick={() => toggleTracker(s.key)} aria-pressed={on}>
                    <span className={`check${on ? ' on' : ''}`} aria-hidden>{on && <CheckIcon size={14} strokeWidth={2.5} />}</span>
                    <span className="grow">
                      <span className="t" style={{ display: 'block' }}>{t(s.name)}</span>
                      <span className="d">{t(s.hint)}</span>
                    </span>
                  </button>
                );
              })}
              {customList.map((name) => (
                <div key={name} className="pick on" style={{ paddingRight: 8 }}>
                  <span className="check on" aria-hidden><CheckIcon size={14} strokeWidth={2.5} /></span>
                  <span className="grow">
                    <span className="t" style={{ display: 'block' }}>{name}</span>
                    <span className="d">{t('Every day')}</span>
                  </span>
                  <button type="button" className="btn ghost icon sm" onClick={() => removeCustom(name)} aria-label={t('Remove')}>
                    <X size={15} strokeWidth={1.5} />
                  </button>
                </div>
              ))}
            </div>
            <form className="q-add" style={{ marginTop: 12 }} onSubmit={addCustom}>
              <input
                className="input"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder={t('Add your own (e.g. Coding, Walking)')}
                aria-label={t('Add your own tracker')}
                enterKeyHint="done"
              />
              <button type="submit" className="btn icon" disabled={!customInput.trim()} aria-label={t('Add')}>
                <Plus size={16} strokeWidth={1.5} />
              </button>
            </form>
            {err && <p className="small" style={{ color: 'var(--negative)', marginTop: 12 }}>{err}</p>}
            {nav('modules', () => finish({ skipTrackers: false }), busy ? t('Setting up…') : t('Open eBondhu'), {
              extra: <button type="button" className="btn ghost" disabled={busy} onClick={() => finish({ skipTrackers: true })}>{t('Skip')}</button>,
            })}
          </>
        )}

        {step === 'join' && (
          <>
            <Bondhu mood="content" size={88} className="welcome-bondhu" />
            <h1>{t('Connect to your other device')}</h1>
            <p className="sub" style={{ marginBottom: 20 }}>
              {t('On the other device, open Settings, then Devices, then Add a device. Paste the code it shows here.')}
            </p>
            <div className="stack">
              <QrScanControls onCode={(scanned) => { setCode(scanned); setErr(''); }} />
              <textarea className="textarea" style={{ minHeight: 96, fontFamily: 'ui-monospace, monospace', fontSize: 13 }} value={code} onChange={(e) => setCode(e.target.value)} placeholder="ebondhu:pair:…" />
              {err && <p className="small" style={{ color: 'var(--negative)' }}>{err}</p>}
              {nav('hello', join, t('Connect'), { disabled: !code.trim() })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

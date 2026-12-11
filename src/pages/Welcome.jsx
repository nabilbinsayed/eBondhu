import { useState } from 'react';
import { ArrowRight, Check as CheckIcon, Smartphone, GraduationCap } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { save } from '../lib/db.js';
import { today } from '../lib/dates.js';
import { acceptPairCode } from '../lib/sync.js';
import { BUNDLED, PROFILE_ID, applyProgram } from '../lib/program.js';
import { MODULES } from '../modules/registry.jsx';
import { Mark } from '../components/Shell.jsx';
import { Bondhu } from '../components/Bondhu.jsx';
import { Seg, Switch, Field } from '../components/ui.jsx';
import { ScalePicker } from '../components/study.jsx';
import { QrScanControls } from '../components/QrScanner.jsx';

export const STARTERS = [
  { key: 'reading', name: 'Reading', kind: 'count', unit: 'pages', target: 20, schedule: { type: 'daily' }, hint: 'Daily · 20 pages' },
  { key: 'exercise', name: 'Exercise', kind: 'check', schedule: { type: 'weekly', times: 3 }, hint: '3 times a week, any days' },
  { key: 'pushups', name: 'Push-ups', kind: 'count', unit: 'reps', target: 30, schedule: { type: 'interval', every: 2, rolling: false }, hint: 'Every 2 days · 30 reps' },
  { key: 'water', name: 'Water', kind: 'count', unit: 'glasses', target: 8, schedule: { type: 'daily' }, hint: 'Daily · 8 glasses' },
  { key: 'focus', name: 'Deep work', kind: 'duration', target: 90, fromFocus: true, schedule: { type: 'daily' }, hint: 'Daily · 90 min, fills from focus timer' },
];

const STUDY_CHOICES = [
  { key: 'manual', name: 'Set up courses myself', d: 'Add your own subjects, deadlines and marks' },
  ...BUNDLED.map((p) => ({ key: p.id, name: p.short || p.name, d: `${p.terms.length} terms · ${p.totalCredits} credits`, program: p })),
];

export default function Welcome({ onDone }) {
  const { t, lang, setLang } = usePrefs();
  const [step, setStep] = useState('hello');
  const [mods, setMods] = useState(() => new Set());
  const [studyChoice, setStudyChoice] = useState('manual');
  const program = BUNDLED.find((p) => p.id === studyChoice) || null;
  const [term, setTerm] = useState(BUNDLED[0]?.terms[0]?.key || '');
  const [past, setPast] = useState(true);
  const [scale, setScale] = useState('bd-ugc');
  const [picked, setPicked] = useState(() => new Set(['reading', 'exercise']));
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const hasStudy = mods.has('study');
  const steps = hasStudy ? ['hello', 'modules', 'study', 'track'] : ['hello', 'modules', 'track'];
  const idx = steps.indexOf(step);

  const toggleMod = (id) => setMods((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  const toggleTracker = (k) => setPicked((p) => {
    const n = new Set(p);
    if (n.has(k)) n.delete(k);
    else n.add(k);
    return n;
  });

  const markWelcomed = () => { try { localStorage.setItem('eb.welcomed', '1'); } catch { /* ignore */ } };

  const finish = async () => {
    setBusy(true);
    setErr('');
    try {
      let order = 0;
      const anchor = today();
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
      if (hasStudy && program) {
        await applyProgram(program, { currentTerm: term, includePast: past, scale });
      }
      await save('profile', {
        id: PROFILE_ID,
        modules: [...mods],
        ...(hasStudy ? { studies: program ? 'program' : 'manual', scale } : { studies: 'none' }),
      });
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
      markWelcomed();
      onDone();
    } catch {
      setErr(t('That code didn’t work. Copy it again from the other device.'));
      setBusy(false);
    }
  };

  const nav = (back, next, label, disabled) => (
    <div className="welcome-nav">
      <button className="btn ghost" onClick={() => setStep(back)}>{t('Back')}</button>
      <span className="grow" />
      <button className="btn primary lg" disabled={disabled || busy} onClick={typeof next === 'function' ? next : () => setStep(next)}>
        {label}<ArrowRight size={16} strokeWidth={1.5} />
      </button>
    </div>
  );

  return (
    <div className="welcome">
      <div className="welcome-card" key={step} style={{ animation: 'enter 360ms var(--ease) both' }}>
        <div className="row between">
          <div className="row" style={{ gap: 10 }}><Mark size={28} /><span className="brand-name">eBondhu</span></div>
          {idx > 0 && (
            <div className="steps" aria-label={t('Step {n} of {total}', { n: idx, total: steps.length - 1 })}>
              {steps.slice(1).map((s, i) => <span key={s} className={i < idx ? 'on' : ''} />)}
            </div>
          )}
        </div>

        {step === 'hello' && (
          <>
            <Bondhu mood="neutral" size={136} className="welcome-bondhu" />
            <h1>{t('A quiet tracker for your days')}</h1>
            <p className="sub" style={{ marginBottom: 28 }}>
              {t('Keep it bare-bones or turn on only the modules you need. Everything stays on your own devices. Free, no account.')}
            </p>
            <div className="stack">
              <div className="field">
                <span>{t('Language')}</span>
                <Seg full value={lang} onChange={setLang} options={[{ value: 'bn', label: 'বাংলা' }, { value: 'en', label: 'English' }]} />
              </div>
              <button className="btn primary lg block" onClick={() => setStep('modules')}>{t('Get started')}<ArrowRight size={16} strokeWidth={1.5} /></button>
              <button className="btn ghost block" onClick={() => setStep('join')}><Smartphone size={16} strokeWidth={1.5} />{t('I already use eBondhu on another device')}</button>
            </div>
          </>
        )}

        {step === 'modules' && (
          <>
            <h1>{t('Pick your modules')}</h1>
            <p className="sub" style={{ marginBottom: 20 }}>
              {t('Trackers, focus timer, and your daily progress are always included. Turn on anything else you want—or leave all unchecked for a bare-bones setup.')}
            </p>
            <div className="stack" style={{ gap: 8 }}>
              {MODULES.map((m) => {
                const on = mods.has(m.id);
                const Icon = m.icon;
                return (
                  <button key={m.id} type="button" className={`pick${on ? ' on' : ''}`} onClick={() => toggleMod(m.id)} aria-pressed={on}>
                    <span className={`check${on ? ' on' : ''}`} aria-hidden>{on && <CheckIcon size={14} strokeWidth={2.5} />}</span>
                    <Icon size={18} strokeWidth={1.5} className="pick-i" />
                    <span className="grow">
                      <span className="t" style={{ display: 'block' }}>{t(m.name)}</span>
                      <span className="d">{t(m.desc)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {nav('hello', hasStudy ? 'study' : 'track', t('Next'))}
          </>
        )}

        {step === 'study' && (
          <>
            <h1>{t('Set up Study')}</h1>
            <p className="sub" style={{ marginBottom: 20 }}>{t('Add courses yourself, or start from a bundled curriculum. You can change this later in Settings.')}</p>
            <div className="stack" style={{ gap: 8 }} role="radiogroup">
              {STUDY_CHOICES.map((c) => (
                <button key={c.key} type="button" role="radio" aria-checked={studyChoice === c.key} className={`pick${studyChoice === c.key ? ' on' : ''}`}
                  onClick={() => {
                    setStudyChoice(c.key);
                    if (c.program) {
                      setTerm(c.program.terms[0].key);
                      setScale(c.program.gradingScale || 'bd-ugc');
                    }
                  }}>
                  {c.program && <GraduationCap size={18} strokeWidth={1.5} className="pick-i" />}
                  <span className="grow">
                    <span className="t" style={{ display: 'block' }}>{c.program ? c.name : t(c.name)}</span>
                    <span className="d">{c.program ? t('{n} terms · {c} credits', { n: c.program.terms.length, c: c.program.totalCredits }) : t(c.d)}</span>
                  </span>
                </button>
              ))}
            </div>
            {program && (
              <div className="stack welcome-more">
                <Field label={t('Which term are you in now')}>
                  <select className="select" value={term} onChange={(e) => setTerm(e.target.value)}>
                    {program.terms.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                  </select>
                </Field>
                {program.terms[0].key !== term && (
                  <div className="row between" style={{ gap: 16 }}>
                    <div><div className="small" style={{ fontWeight: 500 }}>{t('Add earlier terms too')}</div><div className="xs muted">{t('Keep past results alongside your current term')}</div></div>
                    <Switch on={past} onChange={setPast} label={t('Add earlier terms too')} />
                  </div>
                )}
              </div>
            )}
            <div className="field welcome-more"><span>{t('Grading')}</span><ScalePicker value={scale} onChange={setScale} /></div>
            {nav('modules', 'track', t('Next'))}
          </>
        )}

        {step === 'track' && (
          <>
            <h1>{t('What do you want to keep track of')}</h1>
            <p className="sub" style={{ marginBottom: 20 }}>{t('Pick a few starter trackers, or skip and add your own later. Schedules can be daily, every few days, or a few times a week.')}</p>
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
            </div>
            {err && <p className="small" style={{ color: 'var(--negative)', marginTop: 12 }}>{err}</p>}
            {nav(hasStudy ? 'study' : 'modules', finish, busy ? t('Setting up…') : t('Open eBondhu'))}
          </>
        )}

        {step === 'join' && (
          <>
            <Bondhu mood="content" size={96} className="welcome-bondhu" />
            <h1>{t('Connect to your other device')}</h1>
            <p className="sub" style={{ marginBottom: 24 }}>
              {t('On the other device, open Settings, then Devices, then Add a device. Paste the code it shows here.')}
            </p>
            <div className="stack">
              <QrScanControls onCode={(scanned) => { setCode(scanned); setErr(''); }} />
              <textarea className="textarea" style={{ minHeight: 96, fontFamily: 'ui-monospace, monospace', fontSize: 13 }} value={code} onChange={(e) => setCode(e.target.value)} placeholder="ebondhu:pair:…" />
              {err && <p className="small" style={{ color: 'var(--negative)' }}>{err}</p>}
              {nav('hello', join, t('Connect'), !code.trim())}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

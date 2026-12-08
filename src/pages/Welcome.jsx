import { useState } from 'react';
import { ArrowRight, Check as CheckIcon, Smartphone, CalendarCheck, GraduationCap, LayoutGrid, Lock } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { save } from '../lib/db.js';
import { acceptPairCode } from '../lib/sync.js';
import { BUNDLED, PROFILE_ID, applyProgram } from '../lib/program.js';
import { Mark } from '../components/Shell.jsx';
import { Bondhu } from '../components/Bondhu.jsx';
import { Seg, Switch, Field } from '../components/ui.jsx';
import { ScalePicker } from '../components/study.jsx';
import { QrScanControls } from '../components/QrScanner.jsx';

export const STARTERS = [
  { key: 'study', name: 'Study', kind: 'duration', unit: '', target: 120, fromFocus: true },
  { key: 'reading', name: 'Reading', kind: 'count', unit: 'pages', target: 20 },
  { key: 'practice', name: 'Practice problems', kind: 'count', unit: 'problems', target: 10 },
  { key: 'exercise', name: 'Exercise', kind: 'check' },
  { key: 'water', name: 'Water', kind: 'count', unit: 'glasses', target: 8 },
  { key: 'prayer', name: 'Prayer', kind: 'count', unit: 'times', target: 5 },
];

// What the person studies. Bundled programs fill in courses; the rest set up Study by hand.
const OTHER = [
  { key: 'uni', name: 'Another university', d: 'Add your courses yourself in Study' },
  { key: 'school', name: 'School or college', d: 'Track subjects, exams and marks' },
  { key: 'none', name: 'I’m not studying right now', d: 'Use eBondhu for habits and goals' },
];

const STEPS = ['hello', 'study', 'track', 'tour'];

export default function Welcome({ onDone }) {
  const { t, lang, setLang } = usePrefs();
  const [step, setStep] = useState('hello');
  const [who, setWho] = useState(BUNDLED[0].id);
  const program = BUNDLED.find((p) => p.id === who) || null;
  const [term, setTerm] = useState(BUNDLED[0].terms[0].key);
  const [past, setPast] = useState(true);
  const [scale, setScale] = useState(BUNDLED[0].gradingScale || 'bd-ugc');
  const [picked, setPicked] = useState(new Set(['study', 'reading', 'exercise']));
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const student = who !== 'none';

  const pickWho = (k) => {
    setWho(k);
    const p = BUNDLED.find((x) => x.id === k);
    if (p) { setTerm(p.terms[0].key); setScale(p.gradingScale || 'bd-ugc'); }
    // Sensible starting trackers for the choice; still editable on the next step.
    setPicked(new Set(k === 'none' ? ['reading', 'exercise', 'water'] : ['study', 'reading', 'exercise']));
  };

  const markWelcomed = () => { try { localStorage.setItem('eb.welcomed', '1'); } catch { /* ignore */ } };

  const finish = async () => {
    setBusy(true);
    try {
      let order = 0;
      for (const s of STARTERS) {
        if (!picked.has(s.key)) continue;
        await save('trackers', {
          name: t(s.name), kind: s.kind, unit: s.unit ? t(s.unit) : '', target: s.target || null,
          days: [], pinned: true, order: order++, fromFocus: !!s.fromFocus,
        });
      }
      if (program) await applyProgram(program, { currentTerm: term, includePast: past, scale });
      await save('profile', { id: PROFILE_ID, studies: program ? 'program' : who, ...(program ? {} : { scale }) });
      markWelcomed();
      onDone();
    } catch (e) {
      console.error(e);
      setErr(t('Couldn’t save. Try again.'));
      setBusy(false);
    }
  };

  const join = async () => {
    setErr(''); setBusy(true);
    try { await acceptPairCode(code); markWelcomed(); onDone(); } catch { setErr(t('That code didn’t work. Copy it again from the other device.')); setBusy(false); }
  };

  const toggle = (k) => setPicked((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const idx = STEPS.indexOf(step);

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
            <div className="steps" aria-label={t('Step {n} of {total}', { n: idx, total: STEPS.length - 1 })}>
              {STEPS.slice(1).map((s, i) => <span key={s} className={i < idx ? 'on' : ''} />)}
            </div>
          )}
        </div>

        {step === 'hello' && (
          <>
            <Bondhu mood="neutral" size={144} className="welcome-bondhu" />
            <p className="small sub" style={{ marginTop: 8 }}>{t('Hi, I’m Bondhu. I’ll keep your ledger with you.')}</p>
            <h1>{t('A quiet ledger for your study and your days')}</h1>
            <p className="sub" style={{ marginBottom: 32 }}>
              {t('Track what matters to you, see your progress week by week. Everything stays on your devices. Free, no account.')}
            </p>
            <div className="stack">
              <div className="field">
                <span>{t('Language')}</span>
                <Seg full value={lang} onChange={setLang} options={[{ value: 'bn', label: 'বাংলা' }, { value: 'en', label: 'English' }]} />
              </div>
              <button className="btn primary lg block" onClick={() => setStep('study')}>{t('Get started')}<ArrowRight size={16} strokeWidth={1.5} /></button>
              <button className="btn ghost block" onClick={() => setStep('join')}><Smartphone size={16} strokeWidth={1.5} />{t('I already use eBondhu on another device')}</button>
            </div>
          </>
        )}

        {step === 'study' && (
          <>
            <h1>{t('What are you studying')}</h1>
            <p className="sub" style={{ marginBottom: 24 }}>{t('If your program is here, eBondhu fills in your courses, credits and syllabus. You can change this later.')}</p>
            <div className="stack" style={{ gap: 8 }} role="radiogroup">
              {BUNDLED.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={who === p.id} className={`pick${who === p.id ? ' on' : ''}`} onClick={() => pickWho(p.id)}>
                  <GraduationCap size={18} strokeWidth={1.5} className="pick-i" />
                  <span className="grow">
                    <span className="t" style={{ display: 'block' }}>{p.short || p.name}</span>
                    <span className="d">{t('{n} terms · {c} credits', { n: p.terms.length, c: p.totalCredits })}</span>
                  </span>
                </button>
              ))}
              {OTHER.map((o) => (
                <button key={o.key} type="button" role="radio" aria-checked={who === o.key} className={`pick${who === o.key ? ' on' : ''}`} onClick={() => pickWho(o.key)}>
                  <span className="grow">
                    <span className="t" style={{ display: 'block' }}>{t(o.name)}</span>
                    <span className="d">{t(o.d)}</span>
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
                    <div><div className="small" style={{ fontWeight: 500 }}>{t('Add earlier terms too')}</div><div className="xs muted">{t('So you can record past results and see your CGPA')}</div></div>
                    <Switch on={past} onChange={setPast} label={t('Add earlier terms too')} />
                  </div>
                )}
              </div>
            )}
            {student && (
              <div className="field welcome-more"><span>{t('Grading')}</span><ScalePicker value={scale} onChange={setScale} /></div>
            )}
            {nav('hello', 'track', t('Next'))}
          </>
        )}

        {step === 'track' && (
          <>
            <h1>{t('What do you want to keep track of')}</h1>
            <p className="sub" style={{ marginBottom: 24 }}>{t('Pick a few to start. You can add your own, change or remove them any time.')}</p>
            <div className="stack" style={{ gap: 8 }}>
              {STARTERS.map((s) => {
                const on = picked.has(s.key);
                return (
                  <button key={s.key} type="button" className={`pick${on ? ' on' : ''}`} onClick={() => toggle(s.key)} aria-pressed={on}>
                    <span className={`check${on ? ' on' : ''}`} aria-hidden>{on && <CheckIcon size={14} strokeWidth={2.5} />}</span>
                    <span className="grow">
                      <span className="t" style={{ display: 'block' }}>{t(s.name)}</span>
                      <span className="d">
                        {s.kind === 'check' ? t('Done or not, each day')
                          : s.kind === 'duration' ? t('Daily target: {n} min, fills from the focus timer', { n: s.target })
                          : t('Daily target: {n} {unit}', { n: s.target, unit: t(s.unit) })}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            {nav('study', 'tour', t('Next'))}
          </>
        )}

        {step === 'tour' && (
          <>
            <Bondhu mood="happy" size={96} className="welcome-bondhu" />
            <h1>{t('Here’s how it fits together')}</h1>
            <div className="tour">
              <div className="tour-row">
                <CalendarCheck size={18} strokeWidth={1.5} />
                <div><div className="t">{t('Today')}</div><div className="d">{t('Tick off your trackers, do a 10-second check-in, start a focus session. Each day becomes a square in your record.')}</div></div>
              </div>
              {student && (
                <div className="tour-row">
                  <GraduationCap size={18} strokeWidth={1.5} />
                  <div><div className="t">{t('Study')}</div><div className="d">{t('Your courses, deadlines, marks and CGPA. Deadlines show up on Today a week before they’re due.')}</div></div>
                </div>
              )}
              <div className="tour-row">
                <LayoutGrid size={18} strokeWidth={1.5} />
                <div><div className="t">{t('Dashboard')}</div><div className="d">{t('See how this week compares with the last, which days go best, and how your goals are moving.')}</div></div>
              </div>
              <div className="tour-row">
                <Lock size={18} strokeWidth={1.5} />
                <div><div className="t">{t('Private by default')}</div><div className="d">{t('Everything stays on this device. To use eBondhu on your laptop or phone too, open Settings, then Devices.')}</div></div>
              </div>
            </div>
            {err && <p className="small" style={{ color: 'var(--negative)', marginTop: 12 }}>{err}</p>}
            {nav('track', finish, busy ? t('Setting up…') : t('Open eBondhu'))}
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

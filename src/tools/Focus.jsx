import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward, Square, Lock, Shield } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { useFocus } from '../lib/focus.jsx';
import { today } from '../lib/dates.js';
import { sumBy } from '../lib/stats.js';
import {
  STRICT_PHRASE, strictPhraseMatches, updateFocusLockConfig, isAndroidNative, getLockStats,
} from '../lib/focusLock.js';
import { setKeepScreenOn } from '../lib/android.js';
import { useEnabledModules } from '../modules/registry.jsx';
import { Field, Seg, Sheet, Switch, useRows } from '../components/ui.jsx';
import { FocusLockSheet } from '../components/FocusLockSheet.jsx';
import { ToolHeader } from './ToolHeader.jsx';
import { PROFILE_ID, currentCourses } from '../lib/program.js';

const PRESETS = [[25, 5], [50, 10], [90, 15]];

function Dial({ remaining, total, phase }) {
  const { t } = usePrefs();
  const R = 140, C = 2 * Math.PI * R;
  const frac = total ? remaining / total : 0;
  const m = Math.floor(remaining / 60), s = String(remaining % 60).padStart(2, '0');
  return (
    <div className="dial-wrap">
      <div className="dial">
        <svg viewBox="0 0 320 320">
          <g className="ticks">
            {Array.from({ length: 60 }, (_, i) => {
              const a = (i / 60) * 2 * Math.PI, r1 = 156, r2 = i % 5 === 0 ? 150 : 153;
              return <line key={i} x1={160 + r1 * Math.cos(a)} y1={160 + r1 * Math.sin(a)} x2={160 + r2 * Math.cos(a)} y2={160 + r2 * Math.sin(a)} strokeWidth="1" />;
            })}
          </g>
          <circle className="track" cx="160" cy="160" r={R} fill="none" strokeWidth="6" />
          <circle className="prog" cx="160" cy="160" r={R} fill="none" strokeWidth="6" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - frac)} style={phase === 'break' ? { stroke: 'var(--heat-2)' } : undefined} />
        </svg>
        <div className="dial-center">
          <div className="dial-time">{m}:{s}</div>
          <div className="dial-label">{phase === 'focus' ? t('Focus') : t('Break')}</div>
        </div>
      </div>
    </div>
  );
}

function StrictUnlockSheet({ modeType, onConfirm, onClose }) {
  const { t, lang, n } = usePrefs();
  const [typed, setTyped] = useState('');
  const [waitLeft, setWaitLeft] = useState(30);
  const phrase = STRICT_PHRASE[lang === 'bn' ? 'bn' : 'en'];

  useEffect(() => {
    if (modeType !== 'cooldown' || waitLeft <= 0) return;
    const id = setInterval(() => setWaitLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [modeType, waitLeft]);

  const ready = modeType === 'cooldown' ? waitLeft === 0 : strictPhraseMatches(typed, lang);

  return (
    <Sheet
      title={t('Strict mode is active')}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>{t('Keep focusing')}</button>
          <button className="btn danger" disabled={!ready} onClick={onConfirm}>{t('Unlock now')}</button>
        </>
      }
    >
      <div className="stack">
        {modeType === 'cooldown' ? (
          <p className="small sub">
            {waitLeft > 0
              ? t('Take a breath. You can end the session in {n} seconds.', { n: n(waitLeft) })
              : t('Cooldown finished. You can unlock now or keep going.')}
          </p>
        ) : (
          <>
            <p className="small sub">{t('Type the line below to unlock early:')}</p>
            <div className="code-box" style={{ userSelect: 'none' }}>{phrase}</div>
            <input
              className="input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onPaste={(e) => e.preventDefault()}
              placeholder={phrase}
            />
          </>
        )}
      </div>
    </Sheet>
  );
}

export default function Focus() {
  const { t, mins, n } = usePrefs();
  const f = useFocus();
  const { has } = useEnabledModules();
  const [lockSheet, setLockSheet] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [blockedCount, setBlockedCount] = useState(() => getLockStats().blockedCount || 0);
  const android = isAndroidNative();

  useEffect(() => {
    setKeepScreenOn(f.running);
    return () => setKeepScreenOn(false);
  }, [f.running]);

  useEffect(() => {
    if (!android) return undefined;
    const poll = () => setBlockedCount(getLockStats().blockedCount || 0);
    poll();
    const id = setInterval(poll, 2000);
    const onVis = () => { if (!document.hidden) poll(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [android, f.lockActive]);

  const subjects = useRows('subjects');
  const profiles = useRows('profile');
  const courses = has('study') ? currentCourses(subjects, profiles?.find((x) => x.id === PROFILE_ID), f.subjectId) : [];
  const sessions = useRows('sessions');
  const todays = (sessions || []).filter((s) => s.date === today());
  const preset = PRESETS.findIndex(([a, b]) => a === f.focusMin && b === f.breakMin);

  const guarded = (fn) => () => {
    if (f.strictActive) setPendingAction(() => fn);
    else fn();
  };

  return (
    <div className="page narrow">
      <ToolHeader title={t('Focus timer')} sub={t('Today: {t} in {n} sessions', { t: mins(sumBy(todays, (s) => s.minutes)), n: todays.length })} />
      <section className="card">
        <Dial remaining={f.remaining} total={f.total} phase={f.phase} />
        {f.lockActive && (
          <div className="row wrap" style={{ justifyContent: 'center', marginBottom: 12, gap: 6 }}>
            <span className="chip accent"><Lock size={13} strokeWidth={1.75} />{f.strictActive ? t('Focus Lock · Strict') : t('Focus Lock active')}</span>
            {blockedCount > 0 && (
              <span className="chip num">{t('Blocked {n} distractions', { n: n(blockedCount) })}</span>
            )}
          </div>
        )}
        <div className="row" style={{ justifyContent: 'center', gap: 8, marginTop: 8 }}>
          <button className="btn icon" onClick={guarded(f.reset)} aria-label={t('Reset')} title={t('Reset')}><RotateCcw size={16} strokeWidth={1.5} /></button>
          {f.running
            ? <button className="btn lg" onClick={guarded(f.pause)} style={{ minWidth: 140 }}><Pause size={16} strokeWidth={1.5} />{t('Pause')}</button>
            : <button className="btn primary lg" onClick={f.start} style={{ minWidth: 140 }}><Play size={16} strokeWidth={1.5} />{f.remaining < f.total ? t('Resume') : t('Start')}</button>}
          {f.phase === 'focus'
            ? <button className="btn icon" onClick={guarded(f.finishEarly)} aria-label={t('Finish and save')} title={t('Finish and save')}><Square size={14} strokeWidth={1.5} /></button>
            : <button className="btn icon" onClick={f.skip} aria-label={t('Skip break')} title={t('Skip break')}><SkipForward size={16} strokeWidth={1.5} /></button>}
        </div>
        <div className="stack" style={{ marginTop: 32, paddingTop: 24, borderTop: '1px solid var(--line)' }}>
          <div className="field"><span>{t('Length')}</span>
            <Seg full value={preset} onChange={(i) => f.configure({ focusMin: PRESETS[i][0], breakMin: PRESETS[i][1] })}
              options={PRESETS.map(([a, b], i) => ({ value: i, label: t('{a} + {b} min', { a, b }) }))} />
          </div>
          {has('study') ? (
            <div className="grid cols-2">
              <Field label={t('Subject')}>
                <select className="select" value={f.subjectId} onChange={(e) => f.configure({ subjectId: e.target.value })}>
                  <option value="">{t('None')}</option>
                  {courses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
              <Field label={t('Working on')}><input className="input" value={f.label} onChange={(e) => f.configure({ label: e.target.value })} placeholder={t('Chapter 4 exercises')} /></Field>
            </div>
          ) : (
            <Field label={t('Working on')}><input className="input" value={f.label} onChange={(e) => f.configure({ label: e.target.value })} placeholder={t('What are you focusing on?')} /></Field>
          )}
        </div>
      </section>

      <section className="card" style={{ marginTop: 16 }}>
        <div className="row between" style={{ gap: 16 }}>
          <div className="row" style={{ gap: 12 }}>
            <span className="tool-ico" style={{ width: 36, height: 36 }}><Shield size={18} strokeWidth={1.5} /></span>
            <div>
              <div className="small" style={{ fontWeight: 600 }}>{t('Focus Lock')}</div>
              <div className="xs muted">
                {f.lockCfg.enabled
                  ? android
                    ? (f.lockCfg.mode === 'allowlist'
                        ? t('Allowlist mode · {n} apps allowed{strict}', {
                            n: n((f.lockCfg.androidAllowed || []).length),
                            strict: f.lockCfg.strict ? ` · ${t('Strict')}` : '',
                          })
                        : t('Blocklist mode · {n} apps blocked{strict}', {
                            n: n((f.lockCfg.androidPackages || []).length),
                            strict: f.lockCfg.strict ? ` · ${t('Strict')}` : '',
                          }))
                    : t('{a} apps · {d} sites{strict}', {
                        a: n(f.lockCfg.desktopApps.length),
                        d: n(f.lockCfg.blockedDomains.length),
                        strict: f.lockCfg.strict ? ` · ${t('Strict')}` : '',
                      })
                  : (android
                      ? t('Block distracting apps during focus sessions')
                      : t('Block distracting apps and websites during focus sessions'))}
              </div>
            </div>
          </div>
          <div className="row" style={{ gap: 10 }}>
            <Switch
              on={!!f.lockCfg.enabled}
              disabled={f.strictActive}
              onChange={(v) => updateFocusLockConfig({ enabled: v })}
              label={t('Focus Lock')}
            />
            <button className="btn sm" disabled={f.strictActive} onClick={() => setLockSheet(true)}>{t('Configure')}</button>
          </div>
        </div>
      </section>

      <p className="xs muted" style={{ marginTop: 12 }}>{t('Stopping early with the square button saves the minutes you’ve done.')}</p>

      {lockSheet && <FocusLockSheet onClose={() => setLockSheet(false)} />}
      {pendingAction && (
        <StrictUnlockSheet
          modeType={f.lockCfg.strictModeType}
          onClose={() => setPendingAction(null)}
          onConfirm={() => { const fn = pendingAction; setPendingAction(null); fn(); }}
        />
      )}
    </div>
  );
}

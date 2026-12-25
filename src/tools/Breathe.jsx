import { useEffect, useRef, useState } from 'react';
import { Play, Square } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { haptic, setKeepScreenOn } from '../lib/android.js';
import { Seg } from '../components/ui.jsx';
import { ToolHeader } from './ToolHeader.jsx';

const PATTERNS = {
  calm: { name: 'Slow', phases: [['in', 4], ['out', 6]] },
  box: { name: 'Box', phases: [['in', 4], ['hold', 4], ['out', 4], ['hold', 4]] },
  sleep: { name: '4-7-8', phases: [['in', 4], ['hold', 7], ['out', 8]] },
};

export default function Breathe() {
  const { t, n } = usePrefs();
  const [key, setKey] = useState('calm');
  const [on, setOn] = useState(false);
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(0);
  const [cycles, setCycles] = useState(0);
  const orb = useRef(null);
  const p = PATTERNS[key];
  const [phase, secs] = p.phases[i];

  useEffect(() => {
    setKeepScreenOn(on);
    return () => setKeepScreenOn(false);
  }, [on]);

  useEffect(() => {
    if (!on) return;
    haptic('light');
    setLeft(secs);
    const el = orb.current;
    if (el) {
      const to = phase === 'in' ? 1 : phase === 'out' ? 0.45 : null;
      if (to != null) { el.style.transition = `transform ${secs}s cubic-bezier(0.37, 0, 0.63, 1)`; el.style.transform = `scale(${to})`; }
    }
    const tick = setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000);
    const next = setTimeout(() => {
      const ni = (i + 1) % p.phases.length;
      if (ni === 0) setCycles((c) => c + 1);
      setI(ni);
    }, secs * 1000);
    return () => { clearInterval(tick); clearTimeout(next); };
  }, [on, i, key]); // eslint-disable-line react-hooks/exhaustive-deps

  const stop = () => {
    setOn(false); setI(0);
    if (orb.current) { orb.current.style.transition = 'transform 600ms var(--ease)'; orb.current.style.transform = 'scale(0.45)'; }
  };
  const word = { in: t('Breathe in'), out: t('Breathe out'), hold: t('Hold') }[phase];

  return (
    <div className="page narrow">
      <ToolHeader title={t('Breathing')} sub={t('Follow the circle. It grows as you breathe in and shrinks as you breathe out.')} />
      <section className="card">
        <Seg full value={key} onChange={(k) => { stop(); setKey(k); setCycles(0); }}
          options={Object.entries(PATTERNS).map(([k, v]) => ({ value: k, label: t(v.name) }))} />
        <div className="breath">
          <div className="breath-ring" />
          <div className="breath-orb" ref={orb} />
          <div className="breath-text">
            {on ? <><b>{word}</b><span className="muted num">{n(left)}</span></> : <span className="muted small">{p.phases.map(([, s]) => n(s)).join(' · ')}</span>}
          </div>
        </div>
        <div className="row" style={{ justifyContent: 'center' }}>
          {on
            ? <button className="btn lg" onClick={stop}><Square size={14} strokeWidth={1.5} />{t('Stop')}</button>
            : <button className="btn primary lg" onClick={() => { setI(0); setOn(true); }}><Play size={16} strokeWidth={1.5} />{t('Start')}</button>}
        </div>
        <p className="small muted" style={{ textAlign: 'center', marginTop: 16 }}>{cycles ? t(cycles === 1 ? '{n} round' : '{n} rounds', { n: cycles }) : ' '}</p>
      </section>
    </div>
  );
}

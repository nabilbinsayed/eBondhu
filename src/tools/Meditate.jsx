import { useEffect, useState } from 'react';
import { Play, Square } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { haptic, setKeepScreenOn } from '../lib/android.js';
import { useBackHandler } from '../lib/back.js';
import { MEDITATION_SCRIPTS, scriptTotalSeconds } from './meditationScripts.js';
import { Bar } from '../components/ui.jsx';
import { ToolHeader } from './ToolHeader.jsx';

export default function Meditate() {
  const { t, n } = usePrefs();
  const [active, setActive] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const script = MEDITATION_SCRIPTS.find((s) => s.id === active);
  const total = script ? scriptTotalSeconds(script) : 0;

  useEffect(() => {
    setKeepScreenOn(!!script);
    return () => setKeepScreenOn(false);
  }, [script]);

  useBackHandler(!!script, () => {
    setActive(null);
    setElapsed(0);
    return true;
  });

  useEffect(() => {
    if (!script) return;
    const start = Date.now() - elapsed * 1000;
    const id = setInterval(() => {
      const e = Math.floor((Date.now() - start) / 1000);
      if (e >= total) { haptic('success'); setActive(null); setElapsed(0); } else setElapsed(e);
    }, 500);
    return () => clearInterval(id);
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  let phrase = null;
  if (script) {
    let acc = 0;
    for (const p of script.phrases) { acc += p.seconds; if (elapsed < acc) { phrase = p; break; } }
  }
  const left = total - elapsed;

  return (
    <div className="page narrow">
      <ToolHeader title={t('Meditation')} sub={t('Sit comfortably. Read each line, then close your eyes until the next one.')} />
      {script ? (
        <section className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <div className="xs muted" style={{ marginBottom: 24 }}>{t(script.title)}</div>
          <p key={phrase?.text} style={{ font: '400 26px/1.4 var(--font-display)', maxWidth: '28rem', margin: '0 auto', minHeight: 110, animation: 'enter 800ms var(--ease) both' }}>{t(phrase?.text || '')}</p>
          <div style={{ maxWidth: 320, margin: '32px auto 8px' }}><Bar pct={elapsed / total} /></div>
          <div className="xs muted num">{n(Math.floor(left / 60))}:{String(left % 60).padStart(2, '0').replace(/\d/g, (d) => n(Number(d)))}</div>
          <button className="btn" style={{ marginTop: 24 }} onClick={() => { setActive(null); setElapsed(0); }}><Square size={14} strokeWidth={1.5} />{t('End')}</button>
        </section>
      ) : (
        <section className="card flush">
          <div className="list">
            {MEDITATION_SCRIPTS.map((s) => (
              <div key={s.id} className="li" style={{ paddingTop: 16, paddingBottom: 16 }}>
                <div className="li-main">
                  <div className="li-title">{t(s.title)}</div>
                  <div className="small sub" style={{ marginTop: 2 }}>{t(s.description)}</div>
                </div>
                <button className="btn" onClick={() => { setElapsed(0); setActive(s.id); }}><Play size={14} strokeWidth={1.5} />{t('Begin')}</button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

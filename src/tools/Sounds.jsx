import { useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { startSoundscape, stopSoundscape, setLayerVolume, setBinauralMode, getSoundscapeState, SOUND_PRESETS } from './audioSynth.js';
import { ToolHeader } from './ToolHeader.jsx';

const NAMES = { rainy_study: 'Rain at the desk', ocean_breeze: 'Sea', deep_focus: 'Low hum', forest_haven: 'Wind and rain', sleep_well: 'Night' };
const LAYERS = [['rain', 'Rain'], ['ocean', 'Sea'], ['wind', 'Wind'], ['drone', 'Low hum'], ['binaural', 'Binaural tone']];

export default function Sounds() {
  const { t, n } = usePrefs();
  const init = getSoundscapeState();
  const [playing, setPlaying] = useState(init.isPlaying);
  const [vols, setVols] = useState({ ...init.volumeState });
  const [preset, setPreset] = useState(null);

  const apply = (p) => {
    setPreset(p.id);
    const v = { ...vols, ...p.volumes };
    setVols(v);
    Object.entries(p.volumes).forEach(([k, x]) => setLayerVolume(k, x));
    setBinauralMode(p.binauralMode);
    if (!playing) { startSoundscape(); Object.entries(v).forEach(([k, x]) => setLayerVolume(k, x)); setBinauralMode(p.binauralMode); setPlaying(true); }
  };
  const toggle = () => {
    if (playing) { stopSoundscape(); setPlaying(false); }
    else { startSoundscape(); Object.entries(vols).forEach(([k, x]) => setLayerVolume(k, x)); setPlaying(true); }
  };
  const setVol = (k, x) => { setVols((v) => ({ ...v, [k]: x })); setLayerVolume(k, x); setPreset(null); };

  return (
    <div className="page narrow">
      <ToolHeader title={t('Sounds')} sub={t('Generated on your device, no downloads. Keeps playing while you use the rest of the app.')}>
        <button className={`btn lg${playing ? '' : ' primary'}`} onClick={toggle}>
          {playing ? <><Pause size={16} strokeWidth={1.5} />{t('Pause')}</> : <><Play size={16} strokeWidth={1.5} />{t('Play')}</>}
        </button>
      </ToolHeader>
      <div className="stack">
        <section className="card flush">
          <div className="list">
            {SOUND_PRESETS.map((p) => (
              <button key={p.id} className="li clickable" style={{ border: 0, borderTop: '1px solid var(--line)', background: preset === p.id ? 'var(--raised)' : 'none', width: '100%', textAlign: 'left' }} onClick={() => apply(p)}>
                <span className="li-main"><span className="li-title" style={{ display: 'block' }}>{t(NAMES[p.id] || p.title)}</span></span>
                {preset === p.id && playing && <span className="chip accent">{t('Playing')}</span>}
              </button>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="card-h"><h2>{t('Mix')}</h2></div>
          <div className="stack">
            {[['master', 'Volume'], ...LAYERS].map(([k, label]) => (
              <label key={k} className="row" style={{ gap: 16 }}>
                <span className="small" style={{ width: 112, fontWeight: k === 'master' ? 600 : 500 }}>{t(label)}</span>
                <input className="slider grow" type="range" min="0" max="1" step="0.01" value={vols[k] ?? 0} onChange={(e) => setVol(k, Number(e.target.value))} />
                <span className="xs muted num" style={{ width: 32, textAlign: 'right' }}>{n(Math.round((vols[k] ?? 0) * 100))}</span>
              </label>
            ))}
          </div>
          <p className="xs muted" style={{ marginTop: 16 }}>{t('The binaural tone works best with headphones.')}</p>
        </section>
      </div>
    </div>
  );
}

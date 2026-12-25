import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';
import { isAndroidBridge } from '../lib/android.js';
import {
  startSoundscape,
  stopSoundscape,
  setLayerVolume,
  setBinauralMode,
  setActivePreset,
  setSoundMeta,
  setSleepTimer,
  getSoundscapeState,
  subscribeSoundscape,
  SOUND_PRESETS,
} from './audioSynth.js';
import { Seg } from '../components/ui.jsx';
import { ToolHeader } from './ToolHeader.jsx';

const NAMES = { rainy_study: 'Rain at the desk', ocean_breeze: 'Sea', deep_focus: 'Low hum', forest_haven: 'Wind and rain', sleep_well: 'Night' };
const LAYERS = [['rain', 'Rain'], ['ocean', 'Sea'], ['wind', 'Wind'], ['drone', 'Low hum'], ['binaural', 'Binaural tone']];
const SLEEP_OPTIONS = [0, 15, 30, 60];

export default function Sounds() {
  const { t, n, lang } = usePrefs();
  const [snap, setSnap] = useState(getSoundscapeState);
  const [vols, setVols] = useState(() => ({ ...getSoundscapeState().volumeState }));
  const [sleepMin, setSleepMin] = useState(0);
  const [, tick] = useState(0);
  const android = isAndroidBridge();

  useEffect(() => subscribeSoundscape((st) => {
    setSnap(st);
    if (!st.sleepEndsAt) setSleepMin(0);
  }), []);

  useEffect(() => {
    const title = snap.activePresetId ? t(NAMES[snap.activePresetId] || '') : '';
    setSoundMeta({ lang, title });
  }, [lang, snap.activePresetId, t]);

  useEffect(() => {
    if (!snap.sleepEndsAt) return undefined;
    const id = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [snap.sleepEndsAt]);

  const { isPlaying: playing, activePresetId: preset, sleepEndsAt } = snap;
  const sleepLeftSec = sleepEndsAt ? Math.max(0, Math.round((sleepEndsAt - Date.now()) / 1000)) : 0;
  const sleepClock = `${Math.floor(sleepLeftSec / 60)}:${String(sleepLeftSec % 60).padStart(2, '0')}`;

  const apply = (p) => {
    const meta = { lang, title: t(NAMES[p.id] || p.title) };
    const v = { ...vols, ...p.volumes };
    setVols(v);
    Object.entries(p.volumes).forEach(([k, x]) => setLayerVolume(k, x));
    setBinauralMode(p.binauralMode);
    setActivePreset(p.id, meta);
    if (!playing) {
      startSoundscape(meta);
      Object.entries(v).forEach(([k, x]) => setLayerVolume(k, x));
      setBinauralMode(p.binauralMode);
    }
  };
  const toggle = () => {
    if (playing) {
      stopSoundscape();
    } else {
      const title = preset ? t(NAMES[preset] || '') : '';
      startSoundscape({ lang, title });
      Object.entries(vols).forEach(([k, x]) => setLayerVolume(k, x));
    }
  };
  const setVol = (k, x) => {
    setVols((v) => ({ ...v, [k]: x }));
    setLayerVolume(k, x);
    if (k !== 'master') setActivePreset(null, { lang, title: '' });
  };
  const pickSleep = (m) => {
    setSleepMin(m);
    if (m > 0 && !playing) {
      const title = preset ? t(NAMES[preset] || '') : '';
      startSoundscape({ lang, title });
      Object.entries(vols).forEach(([k, x]) => setLayerVolume(k, x));
    }
    setSleepTimer(m);
  };

  return (
    <div className="page narrow">
      <ToolHeader
        title={t('Sounds')}
        sub={android
          ? t('Plays offline on your device and keeps going even with the screen off.')
          : t('Generated on your device, no downloads. Keeps playing while you use the rest of the app.')}
      >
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
          <div className="card-h">
            <h2>{t('Sleep timer')}</h2>
            {sleepEndsAt && <span className="meta num">{t('Stops in {t}', { t: sleepClock })}</span>}
          </div>
          <Seg
            full
            value={sleepEndsAt ? sleepMin : 0}
            onChange={pickSleep}
            options={SLEEP_OPTIONS.map((m) => ({
              value: m,
              label: m === 0 ? t('Off') : t('{m} min', { m }),
            }))}
          />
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

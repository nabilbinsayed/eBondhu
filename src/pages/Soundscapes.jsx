import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { 
  Play, Pause, RotateCcw, Volume2, VolumeX, Sliders, 
  Wind, CloudRain, Waves, Radio, Sparkles, Zap, 
  Moon, Brain, ArrowLeft, Headphones, Check, Music, Timer,
  SlidersHorizontal, ChevronRight, Shuffle, Volume1
} from 'lucide-react';
import { 
  startSoundscape, stopSoundscape, setLayerVolume, 
  setBinauralMode, SOUND_PRESETS, BINAURAL_MODES 
} from '../utils/audioSynth.js';
import { trackEvent } from '../services/telemetry';
import { usePostCoreAction } from '../hooks/usePostCoreAction';
import { ProfilingPrompt } from '../components/ProfilingPrompt';
import { EmaPrompt } from '../components/EmaPrompt';
import Toast from '../components/Toast';

export function Soundscapes() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [activePreset, setActivePreset] = useState(SOUND_PRESETS[0]);
  const [binauralModeKey, setBinauralModeKey] = useState('alpha');
  const [timerMinutes, setTimerMinutes] = useState(0); // 0 = Endless
  const [timeLeft, setTimeLeft] = useState(0);
  const [toast, setToast] = useState(null);
  const [showMixer, setShowMixer] = useState(false);

  // Volume state map (0 to 1)
  const [volumes, setVolumes] = useState({
    master: 0.85,
    rain: 0.8,
    ocean: 0.0,
    wind: 0.35,
    drone: 0.4,
    binaural: 0.55
  });

  // Track muted channels
  const [muted, setMuted] = useState({
    rain: false,
    ocean: false,
    wind: false,
    drone: false,
    binaural: false
  });

  const timerRef = useRef(null);
  const playStartRef = useRef(null);
  const post = usePostCoreAction();

  // Log completed focus session
  const logCompletedSession = (minsOverride = null) => {
    if (!playStartRef.current) return;
    const elapsedMs = Date.now() - playStartRef.current;
    playStartRef.current = null;
    const elapsedMins = minsOverride || Math.max(1, Math.round(elapsedMs / 60000));

    trackEvent('focus_minutes_logged', {
      minutes: elapsedMins,
      source: 'soundscapes',
      preset: activePreset.id,
      mode: binauralModeKey
    });
    trackEvent('soundscapes_complete', {
      minutes: elapsedMins,
      preset: activePreset.id,
      mode: binauralModeKey
    });
    post.onActionComplete('soundscapes_complete');
    setToast({ text: `Logged ${elapsedMins} min focus session!`, tone: 'success' });
  };

  // Stop soundscape on unmount & log active session if playing
  useEffect(() => {
    return () => {
      stopSoundscape();
      clearInterval(timerRef.current);
      if (playStartRef.current) {
        logCompletedSession();
      }
    };
  }, []);

  // Dynamic Volume handle
  const handleVolumeChange = (key, val) => {
    const numVal = parseFloat(val);
    setVolumes((prev) => ({ ...prev, [key]: numVal }));
    if (!muted[key]) {
      setLayerVolume(key, numVal);
    }
  };

  // Toggle Mute
  const toggleMute = (key) => {
    setMuted((prev) => {
      const nextMuted = !prev[key];
      setLayerVolume(key, nextMuted ? 0 : volumes[key]);
      return { ...prev, [key]: nextMuted };
    });
  };

  // Apply Preset
  const applyPreset = (preset, autoPlay = false) => {
    if (isPlaying) {
      logCompletedSession();
    }
    setActivePreset(preset);
    setBinauralModeKey(preset.binauralMode);
    setBinauralMode(preset.binauralMode);

    const newVols = { ...volumes, ...preset.volumes };
    setVolumes(newVols);
    setMuted({ rain: false, ocean: false, wind: false, drone: false, binaural: false });

    // Apply to audio engine
    Object.keys(preset.volumes).forEach((key) => {
      setLayerVolume(key, preset.volumes[key]);
    });

    if (autoPlay || isPlaying) {
      playStartRef.current = Date.now();
      startSoundscape();
      setLayerVolume('master', volumes.master);
      setBinauralMode(preset.binauralMode);
      setIsPlaying(true);
    }

    setToast({ text: `Loaded ${preset.title}`, tone: 'success' });
  };

  // Change Binaural Mode
  const handleBinauralChange = (modeKey) => {
    setBinauralModeKey(modeKey);
    setBinauralMode(modeKey);
  };

  // Toggle Master Play/Pause
  const togglePlay = () => {
    if (!isPlaying) {
      playStartRef.current = Date.now();
      startSoundscape();
      setLayerVolume('master', volumes.master);
      Object.keys(volumes).forEach((key) => {
        if (key !== 'master') {
          setLayerVolume(key, muted[key] ? 0 : volumes[key]);
        }
      });
      setBinauralMode(binauralModeKey);
      setIsPlaying(true);
      trackEvent('soundscapes_start', { preset: activePreset.id, mode: binauralModeKey });
    } else {
      stopSoundscape();
      setIsPlaying(false);
      logCompletedSession();
    }
  };

  // Timer handle
  const handleSetTimer = (mins) => {
    setTimerMinutes(mins);
    setTimeLeft(mins > 0 ? mins * 60 : 0);
  };

  // Countdown effect
  useEffect(() => {
    if (isPlaying && timerMinutes > 0 && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            stopSoundscape();
            setIsPlaying(false);
            logCompletedSession(timerMinutes);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isPlaying, timerMinutes, timeLeft, binauralModeKey, post]);

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const channels = [
    { id: 'rain', name: 'Rainfall', desc: 'Soft acoustic rain patter', icon: <CloudRain size={18} /> },
    { id: 'ocean', name: 'Ocean Waves', desc: 'Deep tide rhythm', icon: <Waves size={18} /> },
    { id: 'wind', name: 'Forest Wind', desc: 'Resonant sweep', icon: <Wind size={18} /> },
    { id: 'drone', name: 'Warm Synth', desc: 'Harmonic C-major chord', icon: <Radio size={18} /> },
    { id: 'binaural', name: 'Neural Beats', desc: 'Stereo frequency delta', icon: <Zap size={18} /> }
  ];

  return (
    <div className="am-page-wrapper">
      {/* Top Header */}
      <div className="am-header">
        <Link to="/tools" className="am-back-btn">
          <ArrowLeft size={16} />
          <span>Tools</span>
        </Link>
        <h1 className="am-page-title">Soundscapes</h1>
      </div>

      {/* APPLE MUSIC FEATURED HERO BANNER */}
      <div className="am-featured-banner">
        <div 
          className="am-banner-bg" 
          style={{ background: activePreset.coverGradient }} 
        />
        <div className="am-banner-content">
          <div className="am-artwork-container">
            <div 
              className={`am-album-art ${isPlaying ? 'playing' : ''}`}
              style={{ background: activePreset.coverGradient }}
            >
              <Music size={54} color="#ffffff" />
              {isPlaying && (
                <div className="am-eq-indicator">
                  <span className="am-bar b1" />
                  <span className="am-bar b2" />
                  <span className="am-bar b3" />
                </div>
              )}
            </div>
          </div>

          <div className="am-featured-meta">
            <span className="am-eyebrow">FEATURED SOUNDSCAPE</span>
            <h2 className="am-featured-title">{activePreset.title}</h2>
            <p className="am-featured-sub">{activePreset.subtitle}</p>

            <div className="am-hero-actions">
              <button 
                onClick={togglePlay}
                className="am-btn-primary"
              >
                {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" style={{ marginLeft: '2px' }} />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <button 
                onClick={() => {
                  const randomPreset = SOUND_PRESETS[Math.floor(Math.random() * SOUND_PRESETS.length)];
                  applyPreset(randomPreset, true);
                }}
                className="am-btn-secondary"
              >
                <Shuffle size={16} />
                <span>Shuffle</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION: SOUNDSCAPE PRESETS */}
      <div className="am-section">
        <div className="am-section-header">
          <h2 className="am-section-title">Curated Ambient Mixes</h2>
          <span className="am-section-count">{SOUND_PRESETS.length} Mixes</span>
        </div>

        <div className="am-grid">
          {SOUND_PRESETS.map((p) => {
            const isSelected = activePreset.id === p.id;
            return (
              <div
                key={p.id}
                onClick={() => applyPreset(p, true)}
                className={`am-card ${isSelected ? 'active' : ''}`}
              >
                <div className="am-card-art" style={{ background: p.coverGradient }}>
                  <Music size={32} color="#ffffff" style={{ opacity: 0.85 }} />
                  <button className="am-card-play-btn">
                    {isSelected && isPlaying ? (
                      <Pause size={20} fill="#ffffff" />
                    ) : (
                      <Play size={20} fill="#ffffff" style={{ marginLeft: '2px' }} />
                    )}
                  </button>
                </div>
                <div className="am-card-info">
                  <span className="am-card-tag">{p.badge}</span>
                  <h3 className="am-card-title">{p.title}</h3>
                  <p className="am-card-desc">{p.subtitle}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION: NEURAL FREQUENCIES */}
      <div className="am-section">
        <div className="am-section-header">
          <h2 className="am-section-title">Neural Brainwave Frequencies</h2>
          <div className="am-headphones-badge">
            <Headphones size={13} />
            <span>Stereo Headphones Recommended</span>
          </div>
        </div>

        <div className="am-binaural-grid">
          {Object.keys(BINAURAL_MODES).map((key) => {
            const mode = BINAURAL_MODES[key];
            const isSelected = binauralModeKey === key;

            return (
              <div
                key={key}
                onClick={() => handleBinauralChange(key)}
                className={`am-binaural-card ${isSelected ? 'selected' : ''}`}
              >
                <div className="am-binaural-icon">
                  {key === 'alpha' && <Zap size={20} />}
                  {key === 'theta' && <Sparkles size={20} />}
                  {key === 'delta' && <Moon size={20} />}
                  {key === 'beta' && <Brain size={20} />}
                </div>
                <div className="am-binaural-content">
                  <span className="am-binaural-name">{mode.name}</span>
                  <span className="am-binaural-label">{mode.label}</span>
                </div>
                <div className="am-binaural-check">
                  {isSelected && <Check size={16} />}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION: TIMER & CUSTOM MIXER TOGGLE */}
      <div className="am-section am-dual-section">
        {/* Focus Timer Card */}
        <div className="am-panel-card">
          <div className="am-panel-header">
            <div className="am-panel-title">
              <Timer size={18} className="am-accent-icon" />
              <h3>Focus Session Timer</h3>
            </div>
            {timerMinutes > 0 && (
              <span className="am-timer-badge">{formatTime(timeLeft)}</span>
            )}
          </div>
          <div className="am-timer-pills">
            {[0, 15, 30, 45, 60].map((m) => (
              <button
                key={m}
                onClick={() => handleSetTimer(m)}
                className={`am-pill ${timerMinutes === m ? 'active' : ''}`}
              >
                {m === 0 ? 'Endless' : `${m} min`}
              </button>
            ))}
          </div>
        </div>

        {/* Studio Mixer Card */}
        <div className="am-panel-card">
          <div className="am-panel-header">
            <div className="am-panel-title">
              <SlidersHorizontal size={18} className="am-accent-icon" />
              <h3>Channel Mixer</h3>
            </div>
            <button 
              onClick={() => setShowMixer(!showMixer)} 
              className="am-toggle-mixer-btn"
            >
              {showMixer ? 'Hide Controls' : 'Adjust Layers'}
            </button>
          </div>

          {showMixer ? (
            <div className="am-mixer-layers">
              {channels.map((ch) => {
                const vol = volumes[ch.id];
                const isMuted = muted[ch.id];

                return (
                  <div key={ch.id} className="am-mixer-row">
                    <div className="am-mixer-icon">{ch.icon}</div>
                    <span className="am-mixer-label">{ch.name}</span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={isMuted ? 0 : vol}
                      onChange={(e) => handleVolumeChange(ch.id, e.target.value)}
                      className="am-slider"
                    />
                    <span className="am-mixer-val">{isMuted ? 'Mute' : `${Math.round(vol * 100)}%`}</span>
                    <button onClick={() => toggleMute(ch.id)} className={`am-mute ${isMuted ? 'muted' : ''}`}>
                      {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="am-panel-sub">
              Fine-tune volumes for Rain, Waves, Forest Wind, Synth Drone, and Neural Beats.
            </p>
          )}
        </div>
      </div>

      {/* APPLE MUSIC FLOATING PLAYER BAR */}
      <div className="am-player-bar">
        <div className="am-player-track">
          <div className="am-player-thumb" style={{ background: activePreset.coverGradient }}>
            <Music size={18} color="#ffffff" />
          </div>
          <div className="am-player-meta">
            <span className="am-player-title">{activePreset.title}</span>
            <span className="am-player-sub">{BINAURAL_MODES[binauralModeKey]?.name}</span>
          </div>
        </div>

        <div className="am-player-controls">
          <button 
            onClick={() => applyPreset(activePreset)} 
            className="am-player-icon-btn"
            title="Reset Mix"
          >
            <RotateCcw size={16} />
          </button>

          <button 
            onClick={togglePlay} 
            className="am-player-play-btn"
          >
            {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" style={{ marginLeft: '2px' }} />}
          </button>

          <span className="am-player-time">
            {timerMinutes > 0 ? formatTime(timeLeft) : '∞'}
          </span>
        </div>

        <div className="am-player-volume">
          <Volume2 size={16} className="am-vol-icon" />
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={volumes.master}
            onChange={(e) => handleVolumeChange('master', e.target.value)}
            className="am-slider am-vol-slider"
          />
        </div>
      </div>

      <style>{`
        .am-page-wrapper {
          padding-bottom: 120px;
          max-width: 1100px;
          margin: 0 auto;
        }

        .am-header {
          display: flex;
          align-items: center;
          gap: 1rem;
          margin-bottom: 1.5rem;
        }

        .am-back-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          color: var(--primary-500);
          font-weight: 600;
          font-size: 0.9rem;
          transition: opacity 0.2s;
        }
        .am-back-btn:hover { opacity: 0.8; }

        .am-page-title {
          font-size: 2rem;
          font-weight: 800;
          color: var(--text-primary);
          letter-spacing: -0.03em;
        }

        /* APPLE MUSIC FEATURED HERO BANNER */
        .am-featured-banner {
          position: relative;
          border-radius: var(--radius-lg, 16px);
          overflow: hidden;
          padding: 2.25rem;
          margin-bottom: 2.5rem;
          border: 1px solid var(--glass-border);
          background: var(--bg-surface);
          box-shadow: 0 12px 30px rgba(0, 0, 0, 0.08);
        }

        .am-banner-bg {
          position: absolute;
          inset: -20px;
          opacity: 0.15;
          filter: blur(50px);
          pointer-events: none;
          transition: background 0.6s ease;
        }

        .am-banner-content {
          position: relative;
          z-index: 2;
          display: flex;
          align-items: center;
          gap: 2.25rem;
        }

        .am-artwork-container {
          flex-shrink: 0;
        }

        .am-album-art {
          width: 140px;
          height: 140px;
          border-radius: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 10px 25px rgba(0,0,0,0.2);
          position: relative;
          transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .am-album-art.playing {
          transform: scale(1.04);
        }

        .am-eq-indicator {
          position: absolute;
          bottom: 10px;
          right: 10px;
          display: flex;
          gap: 3px;
          align-items: flex-end;
          height: 16px;
          background: rgba(0, 0, 0, 0.4);
          padding: 3px 6px;
          border-radius: 6px;
          backdrop-filter: blur(4px);
        }

        .am-bar {
          width: 3px;
          background: #ffffff;
          border-radius: 2px;
        }
        .b1 { animation: amEq 0.6s infinite alternate; }
        .b2 { animation: amEq 0.9s infinite alternate 0.2s; }
        .b3 { animation: amEq 0.5s infinite alternate 0.4s; }

        @keyframes amEq {
          0% { height: 4px; }
          100% { height: 14px; }
        }

        .am-featured-meta {
          flex: 1;
        }

        .am-eyebrow {
          font-size: 0.72rem;
          font-weight: 800;
          color: var(--primary-500);
          letter-spacing: 0.08em;
          text-transform: uppercase;
          display: block;
          margin-bottom: 0.35rem;
        }

        .am-featured-title {
          font-size: 1.8rem;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0 0 0.35rem 0;
          letter-spacing: -0.02em;
        }

        .am-featured-sub {
          font-size: 0.95rem;
          color: var(--text-secondary);
          margin: 0 0 1.25rem 0;
        }

        .am-hero-actions {
          display: flex;
          gap: 0.75rem;
        }

        .am-btn-primary {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.65rem 1.6rem;
          border-radius: 99px;
          background: var(--primary-500);
          color: #ffffff;
          font-weight: 700;
          font-size: 0.9rem;
          border: none;
          cursor: pointer;
          transition: transform 0.2s, background 0.2s;
          box-shadow: 0 4px 14px rgba(13, 148, 136, 0.3);
        }
        .am-btn-primary:hover {
          transform: scale(1.03);
          background: var(--primary-400);
        }

        .am-btn-secondary {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.65rem 1.4rem;
          border-radius: 99px;
          background: var(--glass-light);
          color: var(--text-primary);
          font-weight: 600;
          font-size: 0.9rem;
          border: 1px solid var(--glass-border);
          cursor: pointer;
          transition: background 0.2s;
        }
        .am-btn-secondary:hover {
          background: var(--glass-medium);
        }

        /* SECTIONS & GRIDS */
        .am-section {
          margin-bottom: 2.5rem;
        }

        .am-section-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.25rem;
        }

        .am-section-title {
          font-size: 1.3rem;
          font-weight: 800;
          color: var(--text-primary);
          letter-spacing: -0.02em;
          margin: 0;
        }

        .am-section-count {
          font-size: 0.82rem;
          color: var(--text-muted);
          font-weight: 600;
        }

        .am-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
          gap: 1.25rem;
        }

        .am-card {
          background: var(--bg-surface);
          border: 1px solid var(--glass-border);
          border-radius: 14px;
          padding: 0.85rem;
          cursor: pointer;
          transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
        }
        .am-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 25px rgba(0,0,0,0.1);
          border-color: var(--glass-border-hover);
        }
        .am-card.active {
          border-color: var(--primary-500);
          box-shadow: 0 0 0 2px var(--primary-glow);
        }

        .am-card-art {
          height: 120px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          margin-bottom: 0.85rem;
          overflow: hidden;
        }

        .am-card-play-btn {
          position: absolute;
          bottom: 10px;
          right: 10px;
          width: 38px;
          height: 38px;
          border-radius: 50%;
          background: rgba(0, 0, 0, 0.55);
          backdrop-filter: blur(8px);
          border: 1px solid rgba(255, 255, 255, 0.2);
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0;
          transform: scale(0.9);
          transition: opacity 0.2s, transform 0.2s;
        }

        .am-card:hover .am-card-play-btn {
          opacity: 1;
          transform: scale(1);
        }

        .am-card-info {
          display: flex;
          flex-direction: column;
        }

        .am-card-tag {
          font-size: 0.72rem;
          font-weight: 700;
          color: var(--primary-500);
          margin-bottom: 0.2rem;
        }

        .am-card-title {
          font-size: 0.95rem;
          font-weight: 700;
          color: var(--text-primary);
          margin: 0 0 0.25rem 0;
          line-height: 1.25;
        }

        .am-card-desc {
          font-size: 0.78rem;
          color: var(--text-muted);
          margin: 0;
          line-height: 1.35;
        }

        /* NEURAL BINAURAL BEATS GRID */
        .am-headphones-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.78rem;
          color: var(--primary-500);
          font-weight: 600;
        }

        .am-binaural-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 1rem;
        }

        .am-binaural-card {
          background: var(--bg-surface);
          border: 1px solid var(--glass-border);
          border-radius: 12px;
          padding: 1rem;
          display: flex;
          align-items: center;
          gap: 0.85rem;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .am-binaural-card:hover {
          border-color: var(--glass-border-hover);
        }
        .am-binaural-card.selected {
          border-color: var(--primary-500);
          background: var(--primary-gradient-soft, rgba(13, 148, 136, 0.08));
        }

        .am-binaural-icon {
          width: 36px;
          height: 36px;
          border-radius: 8px;
          background: var(--glass-medium);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--primary-500);
          flex-shrink: 0;
        }

        .am-binaural-content {
          flex: 1;
          min-width: 0;
        }

        .am-binaural-name {
          display: block;
          font-size: 0.88rem;
          font-weight: 700;
          color: var(--text-primary);
        }

        .am-binaural-label {
          display: block;
          font-size: 0.75rem;
          color: var(--text-muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .am-binaural-check {
          color: var(--primary-500);
        }

        /* DUAL SECTION (TIMER & MIXER) */
        .am-dual-section {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.5rem;
        }

        @media (max-width: 768px) {
          .am-dual-section {
            grid-template-columns: 1fr;
          }
        }

        .am-panel-card {
          background: var(--bg-surface);
          border: 1px solid var(--glass-border);
          border-radius: 14px;
          padding: 1.5rem;
        }

        .am-panel-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
        }

        .am-panel-title {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .am-panel-title h3 {
          font-size: 1.05rem;
          font-weight: 700;
          color: var(--text-primary);
          margin: 0;
        }

        .am-accent-icon {
          color: var(--primary-500);
        }

        .am-timer-badge {
          font-family: monospace;
          font-weight: 700;
          color: var(--accent-500);
          font-size: 0.9rem;
        }

        .am-timer-pills {
          display: flex;
          gap: 0.5rem;
        }

        .am-pill {
          flex: 1;
          padding: 0.5rem 0.2rem;
          font-size: 0.8rem;
          font-weight: 600;
          border-radius: 8px;
          border: 1px solid var(--glass-border);
          background: var(--glass-thin);
          color: var(--text-secondary);
          cursor: pointer;
          transition: all 0.2s;
        }
        .am-pill:hover {
          color: var(--text-primary);
        }
        .am-pill.active {
          background: var(--primary-500);
          color: #ffffff;
          border-color: var(--primary-500);
        }

        .am-toggle-mixer-btn {
          font-size: 0.78rem;
          font-weight: 600;
          color: var(--primary-500);
          background: transparent;
          border: none;
          cursor: pointer;
        }

        .am-panel-sub {
          font-size: 0.82rem;
          color: var(--text-muted);
          margin: 0;
          line-height: 1.4;
        }

        .am-mixer-layers {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .am-mixer-row {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .am-mixer-icon {
          color: var(--primary-500);
          display: flex;
        }

        .am-mixer-label {
          width: 90px;
          font-size: 0.82rem;
          font-weight: 600;
          color: var(--text-primary);
        }

        .am-slider {
          flex: 1;
          accent-color: var(--primary-500);
          height: 4px;
          cursor: pointer;
        }

        .am-mixer-val {
          width: 40px;
          font-size: 0.75rem;
          color: var(--text-muted);
          font-family: monospace;
          text-align: right;
        }

        .am-mute {
          background: transparent;
          border: none;
          color: var(--text-muted);
          cursor: pointer;
          padding: 2px;
        }
        .am-mute.muted {
          color: var(--danger);
        }

        /* APPLE MUSIC FLOATING PLAYER BAR */
        .am-player-bar {
          position: fixed;
          bottom: 20px;
          left: calc(var(--sidebar-width, 260px) + 20px);
          right: 20px;
          max-width: 900px;
          margin: 0 auto;
          height: 64px;
          background: var(--bg-surface);
          border: 1px solid var(--glass-border);
          border-radius: 99px;
          box-shadow: 0 16px 35px rgba(0, 0, 0, 0.2);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          z-index: 1000;
          padding: 0 1.25rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .am-player-track {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          width: 220px;
        }

        .am-player-thumb {
          width: 40px;
          height: 40px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-shadow: 0 4px 10px rgba(0,0,0,0.15);
        }

        .am-player-meta {
          min-width: 0;
        }

        .am-player-title {
          display: block;
          font-size: 0.85rem;
          font-weight: 700;
          color: var(--text-primary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .am-player-sub {
          display: block;
          font-size: 0.72rem;
          color: var(--primary-500);
          font-weight: 600;
        }

        .am-player-controls {
          display: flex;
          align-items: center;
          gap: 1.25rem;
        }

        .am-player-icon-btn {
          background: transparent;
          border: none;
          color: var(--text-secondary);
          cursor: pointer;
          transition: color 0.2s;
        }
        .am-player-icon-btn:hover {
          color: var(--text-primary);
        }

        .am-player-play-btn {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: var(--primary-500);
          color: #ffffff;
          border: none;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: transform 0.15s;
          box-shadow: 0 4px 12px rgba(13, 148, 136, 0.35);
        }
        .am-player-play-btn:hover {
          transform: scale(1.06);
        }

        .am-player-time {
          font-family: monospace;
          font-size: 0.8rem;
          color: var(--text-muted);
          min-width: 40px;
        }

        .am-player-volume {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          width: 140px;
          justify-content: flex-end;
        }

        .am-vol-icon {
          color: var(--text-muted);
        }

        .am-vol-slider {
          width: 80px;
        }

        @media (max-width: 768px) {
          .am-featured-content {
            flex-direction: column;
            text-align: center;
          }
          .am-player-bar {
            left: 15px !important;
            right: 15px !important;
            bottom: calc(var(--mobile-nav-height, 64px) + 15px) !important;
          }
          .am-player-volume {
            display: none;
          }
        }
      `}</style>

      <ProfilingPrompt
        question={post.profileQuestion}
        meta={post.profileMeta}
        onSubmit={post.submitProfileAnswer}
        onClose={post.closeProfile}
      />
      <EmaPrompt
        prompt={post.emaPrompt && post.emaPrompt.prompt}
        triggerEventType={post.emaPrompt && post.emaPrompt.triggerEventType}
        onSubmit={post.submitEma}
        onClose={post.closeEma}
      />
      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default Soundscapes;

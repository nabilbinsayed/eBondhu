/**
 * Ambient soundscape synthesizer for eBondhu.
 * Uses Web Audio API on web/desktop, and delegates to the native Kotlin
 * AmbientSoundService foreground mediaPlayback service on Android so audio
 * keeps playing smoothly when the app is backgrounded or the screen turns off.
 */

import {
  isAndroidBridge,
  startAndroidSound,
  updateAndroidSound,
  stopAndroidSound,
  getAndroidSoundState,
} from '../lib/android.js';

let audioCtx = null;
let masterGain = null;
let compressor = null;
let isPlaying = false;
let activePresetId = null;
let sleepEndsAt = null;
let sleepTimerId = null;
let soundLang = 'bn';
let soundTitle = '';
let curBaseFreq = 210;
let curBeatFreq = 10;
let nativeEventsBound = false;
const stateListeners = new Set();

function syncFromAndroid() {
  if (!isAndroidBridge()) return;
  const st = getAndroidSoundState();
  if (!st) return;
  const nextPlaying = !!st.playing;
  const nextSleep = st.sleepEndsAt > Date.now() ? st.sleepEndsAt : null;
  if (nextPlaying !== isPlaying || nextSleep !== sleepEndsAt) {
    isPlaying = nextPlaying;
    sleepEndsAt = nextSleep;
    if (!nextPlaying) activePresetId = null;
    emitState();
  }
}

function bindNativeEvents() {
  if (nativeEventsBound || typeof window === 'undefined' || !isAndroidBridge()) return;
  nativeEventsBound = true;
  window.addEventListener('eb-android-sound', syncFromAndroid);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncFromAndroid();
  });
}

function nativePayload() {
  return {
    lang: soundLang,
    title: soundTitle,
    volumes: { ...volumeState },
    baseFreq: curBaseFreq,
    beatFreq: curBeatFreq,
    sleepEndsAt: sleepEndsAt || 0,
  };
}

export function setSoundMeta({ lang, title } = {}) {
  if (lang) soundLang = lang;
  if (title !== undefined) soundTitle = title || '';
  if (isAndroidBridge() && isPlaying) {
    updateAndroidSound(nativePayload());
  }
}

function emitState() {
  const st = getSoundscapeState();
  stateListeners.forEach((fn) => { try { fn(st); } catch { /* ignore */ } });
}

// Audio Layer Node References
const layers = {
  rain: { gainNode: null, source: null, filter: null },
  ocean: { gainNode: null, source: null, filter: null, lfo: null },
  wind: { gainNode: null, source: null, filter: null, lfo: null },
  drone: { gainNode: null, oscs: [], filter: null },
  binaural: { gainNode: null, oscL: null, oscR: null, panL: null, panR: null, beatFreq: 10, baseFreq: 200 }
};

// State volume levels (0 to 1)
const volumeState = {
  master: 0.85,
  rain: 0.7,
  ocean: 0.0,
  wind: 0.3,
  drone: 0.4,
  binaural: 0.5
};

// Binaural Beat Frequencies
export const BINAURAL_MODES = {
  alpha: { name: 'Alpha (10 Hz)', beat: 10, base: 210, label: 'Deep Focus & Alert Relaxation', icon: 'Zap' },
  theta: { name: 'Theta (6 Hz)', beat: 6, base: 180, label: 'Meditation & Creative Flow', icon: 'Sparkles' },
  delta: { name: 'Delta (3 Hz)', beat: 3, base: 140, label: 'Deep Sleep & Restorative Rest', icon: 'Moon' },
  beta: { name: 'Beta (18 Hz)', beat: 18, base: 240, label: 'Active Problem Solving & Energy', icon: 'Brain' }
};

// Presets
export const SOUND_PRESETS = [
  {
    id: 'rainy_study',
    title: 'Rainy Study Nook',
    subtitle: 'Cozy rainfall & focus binaural tones',
    badge: 'Popular for Focus',
    coverGradient: 'linear-gradient(135deg, #1e3a8a, #0d9488)',
    volumes: { rain: 0.8, ocean: 0.0, wind: 0.35, drone: 0.4, binaural: 0.55 },
    binauralMode: 'alpha'
  },
  {
    id: 'ocean_breeze',
    title: 'Ocean Serenity',
    subtitle: 'Gentle waves & theta meditative relaxation',
    badge: 'Calm & Stress Relief',
    coverGradient: 'linear-gradient(135deg, #0369a1, #065f46)',
    volumes: { rain: 0.0, ocean: 0.85, wind: 0.4, drone: 0.45, binaural: 0.5 },
    binauralMode: 'theta'
  },
  {
    id: 'deep_focus',
    title: 'Pure Alpha Focus',
    subtitle: '10Hz binaural beat with warm synth drone',
    badge: 'Cognitive Boost',
    coverGradient: 'linear-gradient(135deg, #7e22ce, #0d9488)',
    volumes: { rain: 0.25, ocean: 0.0, wind: 0.0, drone: 0.6, binaural: 0.75 },
    binauralMode: 'alpha'
  },
  {
    id: 'forest_haven',
    title: 'Forest Sanctuary',
    subtitle: 'Rustling wind, soft rain & theta waves',
    badge: 'Mindfulness',
    coverGradient: 'linear-gradient(135deg, #15803d, #115e59)',
    volumes: { rain: 0.45, ocean: 0.0, wind: 0.75, drone: 0.35, binaural: 0.5 },
    binauralMode: 'theta'
  },
  {
    id: 'sleep_well',
    title: 'Nighttime Sleep Drone',
    subtitle: 'Deep ocean swells & delta rest beats',
    badge: 'Sleep & Wind-down',
    coverGradient: 'linear-gradient(135deg, #312e81, #1e1b4b)',
    volumes: { rain: 0.3, ocean: 0.7, wind: 0.25, drone: 0.55, binaural: 0.6 },
    binauralMode: 'delta'
  }
];

/** Helper: Generate robust audio noise buffer with normalized loudness */
function createNoiseBuffer(type = 'pink', seconds = 5) {
  if (!audioCtx) return null;
  const bufferSize = audioCtx.sampleRate * seconds;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);

  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; // for pink
  let lastOut = 0; // for brown

  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;

    if (type === 'pink') {
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.25;
      b6 = white * 0.115926;
    } else if (type === 'brown') {
      data[i] = (lastOut + 0.04 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 4.0;
    } else {
      data[i] = white * 0.4;
    }
  }

  return buffer;
}

/** Initialize Audio Context with Studio Compressor & Master Gain */
function initAudio() {
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContext();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  if (!masterGain) {
    // Dynamic Compressor for crisp studio loudness without clipping
    compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-12, audioCtx.currentTime);
    compressor.knee.setValueAtTime(30, audioCtx.currentTime);
    compressor.ratio.setValueAtTime(4, audioCtx.currentTime);
    compressor.attack.setValueAtTime(0.003, audioCtx.currentTime);
    compressor.release.setValueAtTime(0.25, audioCtx.currentTime);

    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(volumeState.master, audioCtx.currentTime);

    compressor.connect(masterGain);
    masterGain.connect(audioCtx.destination);
  }
}

/** Setup Rain Layer */
function setupRain() {
  const buffer = createNoiseBuffer('pink', 5);
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1400, audioCtx.currentTime);

  const gainNode = audioCtx.createGain();
  gainNode.gain.setValueAtTime(volumeState.rain * 0.9, audioCtx.currentTime);

  source.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(compressor);

  source.start();
  layers.rain = { source, filter, gainNode };
}

/** Setup Ocean Layer */
function setupOcean() {
  const buffer = createNoiseBuffer('brown', 6);
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(600, audioCtx.currentTime);

  const gainNode = audioCtx.createGain();
  gainNode.gain.setValueAtTime(volumeState.ocean * 0.85, audioCtx.currentTime);

  // Slow LFO for ocean wave swells
  const lfo = audioCtx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(0.1, audioCtx.currentTime);

  const lfoGain = audioCtx.createGain();
  lfoGain.gain.setValueAtTime(0.3, audioCtx.currentTime);

  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);

  source.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(compressor);

  source.start();
  lfo.start();
  layers.ocean = { source, filter, gainNode, lfo };
}

/** Setup Wind Layer */
function setupWind() {
  const buffer = createNoiseBuffer('white', 5);
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(650, audioCtx.currentTime);
  filter.Q.setValueAtTime(2.0, audioCtx.currentTime);

  const lfo = audioCtx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(0.18, audioCtx.currentTime);

  const lfoGain = audioCtx.createGain();
  lfoGain.gain.setValueAtTime(350, audioCtx.currentTime);

  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);

  const gainNode = audioCtx.createGain();
  gainNode.gain.setValueAtTime(volumeState.wind * 0.8, audioCtx.currentTime);

  source.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(compressor);

  source.start();
  lfo.start();
  layers.wind = { source, filter, gainNode, lfo };
}

/** Setup Warm Synth Drone Layer */
function setupDrone() {
  const freqs = [130.81, 196.00, 261.63]; // C3, G3, C4
  const oscs = [];

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(450, audioCtx.currentTime);

  const gainNode = audioCtx.createGain();
  gainNode.gain.setValueAtTime(volumeState.drone * 0.65, audioCtx.currentTime);

  freqs.forEach((freq) => {
    const osc = audioCtx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.connect(filter);
    osc.start();
    oscs.push(osc);
  });

  filter.connect(gainNode);
  gainNode.connect(compressor);

  layers.drone = { oscs, filter, gainNode };
}

/** Setup Binaural Beats Layer */
function setupBinaural(beatFreq = 10, baseFreq = 210) {
  const oscL = audioCtx.createOscillator();
  const oscR = audioCtx.createOscillator();

  oscL.type = 'sine';
  oscR.type = 'sine';

  oscL.frequency.setValueAtTime(baseFreq, audioCtx.currentTime);
  oscR.frequency.setValueAtTime(baseFreq + beatFreq, audioCtx.currentTime);

  let panL = null;
  let panR = null;

  const gainNode = audioCtx.createGain();
  gainNode.gain.setValueAtTime(volumeState.binaural * 0.75, audioCtx.currentTime);

  if (audioCtx.createStereoPanner) {
    panL = audioCtx.createStereoPanner();
    panR = audioCtx.createStereoPanner();
    panL.pan.setValueAtTime(-1, audioCtx.currentTime);
    panR.pan.setValueAtTime(1, audioCtx.currentTime);

    oscL.connect(panL);
    oscR.connect(panR);
    panL.connect(gainNode);
    panR.connect(gainNode);
  } else {
    oscL.connect(gainNode);
    oscR.connect(gainNode);
  }

  gainNode.connect(compressor);

  oscL.start();
  oscR.start();

  layers.binaural = {
    oscL,
    oscR,
    panL,
    panR,
    gainNode,
    beatFreq,
    baseFreq
  };
}

/** Start entire Soundscape engine */
export function startSoundscape(meta) {
  if (meta?.lang) soundLang = meta.lang;
  if (meta?.title !== undefined) soundTitle = meta.title || '';

  if (isAndroidBridge()) {
    bindNativeEvents();
    startAndroidSound(nativePayload());
    isPlaying = true;
    emitState();
    return;
  }

  initAudio();
  if (audioCtx?.state === 'suspended') audioCtx.resume().catch(() => {});
  if (isPlaying) return;

  setupRain();
  setupOcean();
  setupWind();
  setupDrone();
  setupBinaural();

  isPlaying = true;
  emitState();
}

/** Stop entire Soundscape engine */
export function stopSoundscape() {
  clearSleepTimerInternal();

  if (isAndroidBridge()) {
    stopAndroidSound();
    isPlaying = false;
    emitState();
    return;
  }

  if (!isPlaying || !audioCtx) return;

  try {
    if (layers.rain.source) layers.rain.source.stop();
    if (layers.ocean.source) layers.ocean.source.stop();
    if (layers.ocean.lfo) layers.ocean.lfo.stop();
    if (layers.wind.source) layers.wind.source.stop();
    if (layers.wind.lfo) layers.wind.lfo.stop();

    if (layers.drone.oscs) {
      layers.drone.oscs.forEach((osc) => osc.stop());
    }

    if (layers.binaural.oscL) layers.binaural.oscL.stop();
    if (layers.binaural.oscR) layers.binaural.oscR.stop();
  } catch {
    // Ignore cleanup exceptions
  }

  isPlaying = false;
  emitState();
}

/** Dynamic, smooth volume adjustment */
export function setLayerVolume(layerKey, val) {
  volumeState[layerKey] = val;
  if (isAndroidBridge()) {
    if (isPlaying) updateAndroidSound(nativePayload());
    return;
  }
  if (!isPlaying || !audioCtx) return;

  if (layerKey === 'master' && masterGain) {
    masterGain.gain.setTargetAtTime(val, audioCtx.currentTime, 0.05);
    return;
  }

  const targetNode = layers[layerKey]?.gainNode;
  if (targetNode) {
    const scaleFactor = layerKey === 'binaural' ? 0.75 : layerKey === 'drone' ? 0.65 : layerKey === 'ocean' ? 0.85 : 0.9;
    targetNode.gain.setTargetAtTime(val * scaleFactor, audioCtx.currentTime, 0.05);
  }
}

export function setActivePreset(presetId, meta) {
  activePresetId = presetId || null;
  if (meta?.lang) soundLang = meta.lang;
  if (meta?.title !== undefined) soundTitle = meta.title || '';
  if (isAndroidBridge() && isPlaying) {
    updateAndroidSound(nativePayload());
  }
  emitState();
}

function clearSleepTimerInternal() {
  if (sleepTimerId) {
    clearTimeout(sleepTimerId);
    sleepTimerId = null;
  }
  sleepEndsAt = null;
}

export function setSleepTimer(minutes) {
  clearSleepTimerInternal();
  const m = Number(minutes) || 0;
  if (m <= 0) {
    if (isAndroidBridge() && isPlaying) updateAndroidSound(nativePayload());
    emitState();
    return;
  }
  sleepEndsAt = Date.now() + m * 60_000;
  if (isAndroidBridge()) {
    if (isPlaying) updateAndroidSound(nativePayload());
    emitState();
    return;
  }
  const fadeMs = Math.min(4000, m * 60_000);
  sleepTimerId = setTimeout(() => {
    if (isPlaying && masterGain && audioCtx) {
      try {
        masterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, fadeMs / 4000);
      } catch { /* ignore */ }
    }
    setTimeout(() => {
      stopSoundscape();
      if (masterGain && audioCtx) {
        masterGain.gain.setValueAtTime(volumeState.master, audioCtx.currentTime);
      }
    }, fadeMs);
  }, Math.max(0, m * 60_000 - fadeMs));
  emitState();
}

/** Change Binaural Mode */
export function setBinauralMode(modeKey) {
  const mode = BINAURAL_MODES[modeKey] || BINAURAL_MODES.alpha;
  curBeatFreq = mode.beat;
  curBaseFreq = mode.base;
  if (isAndroidBridge()) {
    if (isPlaying) updateAndroidSound(nativePayload());
    return;
  }
  if (!isPlaying || !audioCtx || !layers.binaural.oscL) return;

  layers.binaural.beatFreq = mode.beat;
  layers.binaural.baseFreq = mode.base;

  layers.binaural.oscL.frequency.setValueAtTime(mode.base, audioCtx.currentTime);
  layers.binaural.oscR.frequency.setValueAtTime(mode.base + mode.beat, audioCtx.currentTime);
}

/** Get current state */
export function getSoundscapeState() {
  return {
    isPlaying,
    volumeState: { ...volumeState },
    activePresetId,
    sleepEndsAt,
  };
}

export function subscribeSoundscape(fn) {
  bindNativeEvents();
  if (isAndroidBridge()) syncFromAndroid();
  stateListeners.add(fn);
  fn(getSoundscapeState());
  return () => stateListeners.delete(fn);
}

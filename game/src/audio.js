// Procedural WebAudio: an engine hum that follows speed, skid noise
// for drifts, countdown beeps and a finish fanfare. No audio files,
// no network — everything is synthesized when the player first acts.

export function createAudio() {
  return {
    ctx: null,
    muted: false,
    engineOsc: null,
    engineGain: null,
    skidSrc: null,
    skidGain: null,
  };
}

function ensure(audio) {
  if (audio.ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audio.ctx = new AC();
    audio.engineOsc = audio.ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 55;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    audio.engineOsc.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.ctx.destination);
    audio.engineOsc.start();

    // Looping noise buffer for skids, kept silent until a drift.
    const len = audio.ctx.sampleRate;
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    audio.skidSrc = audio.ctx.createBufferSource();
    audio.skidSrc.buffer = buf;
    audio.skidSrc.loop = true;
    const bp = audio.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    audio.skidGain = audio.ctx.createGain();
    audio.skidGain.gain.value = 0;
    audio.skidSrc.connect(bp);
    bp.connect(audio.skidGain);
    audio.skidGain.connect(audio.ctx.destination);
    audio.skidSrc.start();
    return true;
  } catch {
    return false;
  }
}

export function unlockAudio(audio) {
  if (ensure(audio) && audio.ctx.state === 'suspended') {
    audio.ctx.resume().catch(() => {});
  }
}

export function updateEngine(audio, speedKmh, drifting) {
  if (!audio.ctx || audio.muted) {
    if (audio.engineGain) audio.engineGain.gain.value = 0;
    if (audio.skidGain) audio.skidGain.gain.value = 0;
    return;
  }
  const t = audio.ctx.currentTime;
  audio.engineOsc.frequency.setTargetAtTime(52 + speedKmh * 1.35, t, 0.06);
  audio.engineGain.gain.setTargetAtTime(0.028 + Math.min(0.05, speedKmh * 0.0004), t, 0.1);
  audio.skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, t, 0.05);
}

export function beep(audio, freq = 880, dur = 0.12, when = 0) {
  if (!ensure(audio) || audio.muted) return;
  const t0 = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.value = freq;
  const g = audio.ctx.createGain();
  g.gain.setValueAtTime(0.06, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g);
  g.connect(audio.ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function fanfare(audio) {
  if (!ensure(audio) || audio.muted) return;
  [523, 659, 784, 1047].forEach((f, i) => beep(audio, f, 0.22, i * 0.13));
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.engineGain) audio.engineGain.gain.value = 0;
  if (audio.skidGain) audio.skidGain.gain.value = 0;
  return audio.muted;
}

// Procedural sound, no audio files: a WebAudio engine hum whose pitch follows
// the speed, filtered noise for skids, and short beeps for the countdown,
// laps and the finish. Created lazily on the first user gesture, so the
// browser's autoplay rules are never fought.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSource = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      // Skid: looped white noise through a bandpass, gain gated by drifting.
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      skidSource = ctx.createBufferSource();
      skidSource.buffer = buffer;
      skidSource.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 900;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSource.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSource.start();
    } catch {
      ctx = null;
      return false;
    }
    return true;
  }

  function beep(freq, seconds, when, type, volume) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    osc.type = type || 'square';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime + when);
    gain.gain.linearRampToValueAtTime(volume || 0.12, ctx.currentTime + when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + seconds + 0.05);
  }

  return {
    /** Call on any gesture; resumes the context browsers suspended. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    /** Engine pitch and volume follow speed (0..1) and throttle. */
    engine(speed01, racing) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(55 + speed01 * 165, t, 0.08);
      engineGain.gain.setTargetAtTime(racing ? 0.05 + speed01 * 0.05 : 0, t, 0.1);
    },
    /** Skid noise while drifting or scraping off-track. */
    skid(on) {
      if (!ctx || muted) return;
      skidGain.gain.setTargetAtTime(on ? 0.06 : 0, ctx.currentTime, 0.05);
    },
    countdown(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.18, 0, 'square', 0.14);
    },
    lap() {
      beep(660, 0.12, 0, 'sine', 0.16);
      beep(880, 0.18, 0.1, 'sine', 0.16);
    },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.35, i * 0.13, 'triangle', 0.16));
    },
    toggleMute() {
      muted = !muted;
      if (ctx) {
        engineGain.gain.value = 0;
        skidGain.gain.value = 0;
      }
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}

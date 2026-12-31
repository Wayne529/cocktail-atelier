/**
 * Cocktail Atelier — Procedural Web Audio Foley Engine
 * Realistic synthesized sounds for ice clinks, liquid pouring (pitch rises with fill),
 * shaker rattling, bar spoon stirring, carbonation fizz, and completion chime.
 */

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.pourNode = null;
    this.pourGain = null;
    this.pourFilter = null;
    this.fizzNode = null;
    this.fizzGain = null;
    this.squeezeNode = null;
    this.squeezeGain = null;
    this.squeezeFilter = null;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.stopPour();
      this.stopFizz();
      this.stopCitrusSqueeze();
    }
  }

  /** Crystal ice cube clink inside glass or shaker */
  playIceClink(intensity = 1.0, metallic = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const baseFreqs = metallic
      ? [1850, 2940, 4420, 6100]
      : [2380, 3620, 5180, 6850];

    baseFreqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * (0.94 + Math.random() * 0.12), now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.11);

      const amp = (0.12 / (idx + 1)) * intensity;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, amp), now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07 + idx * 0.025);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    });

    // Subtle splash / tap transient
    this._noiseBurst(0.035, metallic ? 3200 : 1800, 2.5, 0.08 * intensity);
  }

  /** Start continuous liquid pouring sound; call updatePourPitch(0..1) as level rises */
  startPour(carbonated = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.pourNode) return;

    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Pink-ish noise
      data[i] = (lastOut + 0.06 * white) / 1.06;
      lastOut = data[i];
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, ctx.currentTime);
    filter.Q.setValueAtTime(3.2, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 0.08);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.pourNode = src;
    this.pourFilter = filter;
    this.pourGain = gain;

    if (carbonated) {
      this.startFizz();
    }
  }

  updatePourPitch(progress01) {
    if (!this.pourFilter || !this.ctx) return;
    const p = Math.max(0, Math.min(1, progress01));
    // Resonant frequency rises like a filling vessel
    const freq = 520 + p * 980 + Math.sin(performance.now() * 0.025) * 45;
    this.pourFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.04);
  }

  stopPour() {
    if (!this.pourNode || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      this.pourGain.gain.cancelScheduledValues(now);
      this.pourGain.gain.setTargetAtTime(0.0001, now, 0.03);
      const node = this.pourNode;
      setTimeout(() => {
        try { node.stop(); } catch (_) {}
      }, 120);
    } catch (_) {}
    this.pourNode = null;
    this.pourFilter = null;
    this.pourGain = null;
    this.stopFizz();
  }

  startFizz() {
    const ctx = this.ensureContext();
    if (!ctx || this.fizzNode) return;
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      // Sparse crisp crackles for carbonation
      data[i] = Math.random() < 0.04 ? (Math.random() * 2 - 1) * 0.9 : (Math.random() * 2 - 1) * 0.08;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(4800, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 0.15);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.fizzNode = src;
    this.fizzGain = gain;
  }

  stopFizz() {
    if (!this.fizzNode || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      this.fizzGain.gain.setTargetAtTime(0.0001, now, 0.05);
      const node = this.fizzNode;
      setTimeout(() => {
        try { node.stop(); } catch (_) {}
      }, 160);
    } catch (_) {}
    this.fizzNode = null;
    this.fizzGain = null;
  }

  /** Fresh lemon/lime pressed through a stainless-steel manual squeezer */
  startCitrusSqueeze() {
    const ctx = this.ensureContext();
    if (!ctx || this.squeezeNode) return;

    // Subtle stainless-steel hinge click at start
    this._noiseBurst(0.03, 3600, 4.0, 0.09);

    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < bufferSize; i++) {
      const w = Math.random() * 2 - 1;
      lp = lp * 0.85 + w * 0.15;
      // Wet juicy crackle + trickle texture
      const crackle = Math.random() < 0.025 ? (Math.random() * 2 - 1) * 0.85 : 0;
      data[i] = lp * 0.85 + crackle;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, ctx.currentTime);
    filter.Q.setValueAtTime(2.2, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.24, ctx.currentTime + 0.09);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.squeezeNode = src;
    this.squeezeFilter = filter;
    this.squeezeGain = gain;
  }

  updateCitrusSqueeze(progress01) {
    if (!this.squeezeFilter || !this.ctx) return;
    const p = Math.max(0, Math.min(1, progress01));
    const freq = 950 + p * 850 + Math.sin(performance.now() * 0.035) * 140;
    this.squeezeFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.04);
  }

  stopCitrusSqueeze() {
    if (!this.squeezeNode || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      this.squeezeGain.gain.cancelScheduledValues(now);
      this.squeezeGain.gain.setTargetAtTime(0.0001, now, 0.04);
      const node = this.squeezeNode;
      setTimeout(() => {
        try { node.stop(); } catch (_) {}
      }, 130);
    } catch (_) {}
    this.squeezeNode = null;
    this.squeezeFilter = null;
    this.squeezeGain = null;
  }

  /** Metallic shaker ice impact */
  playShakeImpact(energy = 0.8) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const e = Math.max(0.2, Math.min(1.2, energy));
    this._noiseBurst(0.065, 2900 + Math.random() * 1400, 1.8, 0.16 * e);
    this._noiseBurst(0.04, 5200 + Math.random() * 1200, 3.0, 0.1 * e);
  }

  /** Gentle bar spoon stirring chime */
  playStirClink() {
    this.playIceClink(0.45, false);
  }

  /** Subtle UI tap alias */
  playTap() {
    this.playSnap();
  }

  /** Soft snap for shaker lid or garnish placement */
  playSnap() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.06);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /** Warm jazzy major-9th chime when cocktail is completed */
  playSuccessChord() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Cmaj9 arpeggio: C5, E5, G5, B5, D6
    const freqs = [523.25, 659.25, 783.99, 987.77, 1174.66];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.09, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.2);
    });
  }

  _noiseBurst(duration, freq, q, amp) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }
}

export const sound = new SoundEngine();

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

  /** Resonant high-Q crystal glassware clink chime for Cheers! */
  playCrystalClink() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const partials = [
      { freq: 1960, gain: 0.22, decay: 1.35 },
      { freq: 2940, gain: 0.14, decay: 1.05 },
      { freq: 4410, gain: 0.08, decay: 0.72 },
      { freq: 5890, gain: 0.04, decay: 0.45 },
    ];
    partials.forEach((p, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      osc.frequency.exponentialRampToValueAtTime(p.freq * 0.996, now + p.decay);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(p.gain, now + 0.005 + idx * 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + p.decay + 0.05);
    });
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

  /* ============================================================
     Barista Specialty Café Audio Synthesis
     ============================================================ */

  /** Crisp roasted coffee bean clatter into dosing cup */
  playBeanDrop() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = 680 + Math.random() * 280;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.42, now + 0.032);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.042);
    this._noiseBurst(0.025, 2200 + Math.random() * 800, 3.0, 0.045);
  }

  /** Electric conical-burr grinder hum + crunchy bean crackle */
  startGrind() {
    if (this.grindNodes) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const motor = ctx.createOscillator();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(118, now);

    const motorFilter = ctx.createBiquadFilter();
    motorFilter.type = 'lowpass';
    motorFilter.frequency.setValueAtTime(520, now);

    const motorGain = ctx.createGain();
    motorGain.gain.setValueAtTime(0.001, now);
    motorGain.gain.linearRampToValueAtTime(0.065, now + 0.12);

    // Crackle noise for beans hitting burrs
    const bufLen = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * (Math.random() > 0.72 ? 1.0 : 0.35);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;

    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(1450, now);
    nFilter.Q.setValueAtTime(1.4, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.085, now + 0.1);

    motor.connect(motorFilter);
    motorFilter.connect(motorGain);
    motorGain.connect(ctx.destination);

    noise.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(ctx.destination);

    motor.start(now);
    noise.start(now);
    this.grindNodes = { motor, noise, motorGain, nGain };
  }

  stopGrind() {
    if (!this.grindNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { motor, noise, motorGain, nGain } = this.grindNodes;
    this.grindNodes = null;
    try {
      motorGain.gain.cancelScheduledValues(now);
      nGain.gain.cancelScheduledValues(now);
      motorGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      motor.stop(now + 0.14);
      noise.stop(now + 0.14);
    } catch (_) {}
  }

  /** Calibrated stainless-steel spring tamper metallic click + compact thud */
  playTampClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Low solid puck thud
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(135, now);
    thud.frequency.exponentialRampToValueAtTime(48, now + 0.09);
    tGain.gain.setValueAtTime(0.22, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    thud.connect(tGain);
    tGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.12);
    // Crisp 30lb spring click
    const click = ctx.createOscillator();
    const cGain = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1950, now + 0.02);
    click.frequency.exponentialRampToValueAtTime(760, now + 0.055);
    cGain.gain.setValueAtTime(0.16, now + 0.02);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    click.connect(cGain);
    cGain.connect(ctx.destination);
    click.start(now + 0.02);
    click.stop(now + 0.07);
  }

  /** 9-Bar Italian espresso rotary pump hum */
  startExtract() {
    if (this.extractNodes) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pump = ctx.createOscillator();
    pump.type = 'triangle';
    pump.frequency.setValueAtTime(98, now);
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(260, now);
    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(0.001, now);
    pGain.gain.linearRampToValueAtTime(0.09, now + 0.2);

    const bufLen = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    const hiss = ctx.createBufferSource();
    hiss.buffer = buf;
    hiss.loop = true;
    const hFilter = ctx.createBiquadFilter();
    hFilter.type = 'bandpass';
    hFilter.frequency.setValueAtTime(920, now);
    hFilter.Q.setValueAtTime(1.8, now);
    const hGain = ctx.createGain();
    hGain.gain.setValueAtTime(0.001, now);
    hGain.gain.linearRampToValueAtTime(0.045, now + 0.25);

    pump.connect(lpf);
    lpf.connect(pGain);
    pGain.connect(ctx.destination);
    hiss.connect(hFilter);
    hFilter.connect(hGain);
    hGain.connect(ctx.destination);

    pump.start(now);
    hiss.start(now);
    this.extractNodes = { pump, hiss, pGain, hGain };
  }

  stopExtract() {
    if (!this.extractNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { pump, hiss, pGain, hGain } = this.extractNodes;
    this.extractNodes = null;
    try {
      pGain.gain.cancelScheduledValues(now);
      hGain.gain.cancelScheduledValues(now);
      pGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      hGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      pump.stop(now + 0.16);
      hiss.stop(now + 0.16);
    } catch (_) {}
  }

  /** Pressurized milk steam wand hiss (smooth microfoam paper-tearing sound) */
  startSteam() {
    if (this.steamNodes) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufLen = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2800, now);
    filter.Q.setValueAtTime(0.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.15);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    this.steamNodes = { src, filter, gain };
  }

  updateSteam(sweetSpot01 = 0.8) {
    if (!this.steamNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Sweet spot = soft silky low-mid hiss; off-target = higher screech
    const freq = 1850 + (1 - sweetSpot01) * 2400;
    this.steamNodes.filter.frequency.setTargetAtTime(freq, now, 0.08);
  }

  stopSteam() {
    if (!this.steamNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { src, gain } = this.steamNodes;
    this.steamNodes = null;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      src.stop(now + 0.16);
    } catch (_) {}
  }

  stopAllBarista() {
    this.stopGrind();
    this.stopExtract();
    this.stopSteam();
    this.stopOvenHum();
  }

  /* ============================================================
     Artisan Bakery Audio Synthesis (Knead / Score / Oven Hum / Ding!)
     ============================================================ */
  playDoughSquish() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160 + Math.random() * 40, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.11);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
    this._noiseBurst(0.08, 520, 1.2, 0.05);
  }

  playScoreSlash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this._noiseBurst(0.11, 3200, 1.6, 0.09);
  }

  startOvenHum() {
    if (this.ovenNodes) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(72, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.25);

    const bufLen = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    const fan = ctx.createBufferSource();
    fan.buffer = buf;
    fan.loop = true;
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(340, now);
    const fGain = ctx.createGain();
    fGain.gain.setValueAtTime(0.001, now);
    fGain.gain.linearRampToValueAtTime(0.04, now + 0.3);

    osc.connect(gain);
    gain.connect(ctx.destination);
    fan.connect(lpf);
    lpf.connect(fGain);
    fGain.connect(ctx.destination);
    osc.start(now);
    fan.start(now);
    this.ovenNodes = { osc, fan, gain, fGain };
  }

  stopOvenHum() {
    if (!this.ovenNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { osc, fan, gain, fGain } = this.ovenNodes;
    this.ovenNodes = null;
    try {
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      fGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.stop(now + 0.16);
      fan.stop(now + 0.16);
    } catch (_) {}
  }

  /** Classic mechanical bakery oven DING! bell */
  playOvenDing() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [1568, 3136, 4704].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.14 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5 - idx * 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.6);
    });
  }
}

export const sound = new SoundEngine();

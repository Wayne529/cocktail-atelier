/**
 * Cocktail Atelier — Photorealistic Optical Cocktail & Stainless Citrus Press Renderer (v3)
 * Integrates photographic bar backdrop, Beer-Lambert subsurface liquid optics,
 * fresh citrus turbidity & pulp, irregular crystal ice, chilled exterior condensation,
 * velvety micro-foam, and an articulated brushed stainless-steel manual citrus squeezer.
 */

import { INGREDIENTS } from './recipes.js';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbaStr({ r, g, b }, a) {
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a.toFixed(3)})`;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function computeLiquidColors(layers) {
  if (!layers || layers.length === 0) {
    return {
      rgb: { r: 235, g: 245, b: 250 },
      glow: 'rgba(255, 244, 224, 0.25)',
      top: 'rgba(235, 245, 250, 0.3)',
      mid: 'rgba(235, 245, 250, 0.42)',
      bottom: 'rgba(215, 232, 242, 0.48)',
      deep: 'rgba(160, 180, 195, 0.55)',
      stream: 'rgba(235, 245, 250, 0.72)',
      hasSink: false,
      sinkRatio: 0,
      carbonated: false,
      hasCitrus: false,
      totalMl: 0,
      opacity: 0.4,
    };
  }

  let totalMl = 0;
  let normalMl = 0;
  let r = 0, g = 0, b = 0, alphaSum = 0;
  let sinkMl = 0;
  let sinkRgb = null;
  let carbonated = false;
  let hasCitrus = false;

  for (const item of layers) {
    const ing = INGREDIENTS[item.ingredient];
    if (!ing || item.amount <= 0) continue;
    totalMl += item.amount;
    if (ing.carbonated) carbonated = true;
    if (ing.category === 'citrus' || ing.id === 'orange_juice') hasCitrus = true;

    const rgb = hexToRgb(ing.hex);
    if (ing.sinks) {
      sinkMl += item.amount;
      sinkRgb = rgb;
    } else {
      const weight = item.amount * (ing.category === 'spirit' ? 0.88 : 1.38);
      r += rgb.r * weight;
      g += rgb.g * weight;
      b += rgb.b * weight;
      const baseAlpha = ing.category === 'mixer' && ing.carbonated ? 0.24
        : (ing.id === 'white_rum' || ing.id === 'gin' || ing.id === 'tequila') ? 0.34
        : ing.category === 'citrus' ? 0.82
        : 0.88;
      alphaSum += baseAlpha * weight;
      normalMl += weight;
    }
  }

  const baseRgb = normalMl > 0
    ? { r: r / normalMl, g: g / normalMl, b: b / normalMl }
    : (sinkRgb || { r: 230, g: 240, b: 245 });
  const baseA = normalMl > 0 ? clamp(alphaSum / normalMl, 0.32, 0.94) : 0.9;

  // Subsurface luminous core (warm light passing through the center of the glass)
  const coreGlow = {
    r: Math.min(255, baseRgb.r + 68),
    g: Math.min(255, baseRgb.g + 54),
    b: Math.min(255, baseRgb.b + 26),
  };
  const lighter = {
    r: Math.min(255, baseRgb.r + 30),
    g: Math.min(255, baseRgb.g + 24),
    b: Math.min(255, baseRgb.b + 14),
  };
  // Beer-Lambert optical darkening at thick edges & bottom
  const darker = {
    r: Math.max(0, baseRgb.r * 0.48),
    g: Math.max(0, baseRgb.g * 0.42),
    b: Math.max(0, baseRgb.b * 0.38),
  };

  return {
    rgb: baseRgb,
    glow: rgbaStr(coreGlow, Math.min(0.96, baseA + 0.08)),
    top: rgbaStr(lighter, baseA * 0.92),
    mid: rgbaStr(baseRgb, baseA),
    bottom: sinkRgb && sinkMl > 0
      ? rgbaStr(sinkRgb, 0.97)
      : rgbaStr(darker, Math.min(0.97, baseA + 0.12)),
    deep: rgbaStr(darker, Math.min(0.95, baseA + 0.14)),
    stream: rgbaStr(coreGlow, Math.min(0.92, baseA + 0.18)),
    hasSink: !!(sinkRgb && sinkMl > 0),
    sinkRatio: totalMl > 0 ? Math.min(0.46, (sinkMl / totalMl) * 1.95) : 0,
    carbonated,
    hasCitrus,
    totalMl,
    opacity: baseA,
  };
}

function getVesselMetrics(type, cx, baseY, scale = 1) {
  const s = scale;
  if (type === 'shaker') {
    return {
      cx,
      bottomY: baseY,
      topY: baseY - 216 * s,
      topW: 100 * s,
      botW: 68 * s,
      innerBottomY: baseY - 10 * s,
      capacity: 220,
      isShaker: true,
    };
  }
  if (type === 'rocks') {
    return {
      cx,
      bottomY: baseY,
      topY: baseY - 166 * s,
      topW: 138 * s,
      botW: 116 * s,
      innerBottomY: baseY - 30 * s,
      capacity: 190,
      isShaker: false,
    };
  }
  if (type === 'coupe') {
    return {
      cx,
      bottomY: baseY,
      stemTopY: baseY - 118 * s,
      topY: baseY - 202 * s,
      topW: 162 * s,
      botW: 74 * s,
      innerBottomY: baseY - 126 * s,
      capacity: 145,
      isCoupe: true,
      isShaker: false,
    };
  }
  return {
    cx,
    bottomY: baseY,
    topY: baseY - 234 * s,
    topW: 102 * s,
    botW: 84 * s,
    innerBottomY: baseY - 26 * s,
    capacity: 230,
    isShaker: false,
  };
}

export class BarRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 390;
    this.height = 460;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.time = 0;
    this.waveAmp = 0;
    this.particles = [];
    this.bubbles = [];
    this.iceCubes = [];

    // Load photorealistic editorial bar backdrop
    this.bgImage = new Image();
    this.bgReady = false;
    this.bgImage.onload = () => { this.bgReady = true; };
    this.bgImage.src = './assets/bar-bg.jpg';

    // Pre-seeded condensation droplets for chilled glass & shaker
    this.droplets = Array.from({ length: 42 }, (_, i) => ({
      u: ((i * 37 + 11) % 86) / 100 - 0.43,
      v: ((i * 53 + 17) % 78) / 100 + 0.14,
      r: 0.9 + (i % 4) * 0.65,
    }));

    // Pre-seeded organic citrus pulp vesicles suspended in fresh-squeezed drinks
    this.pulpSpecks = Array.from({ length: 28 }, (_, i) => ({
      u: ((i * 47 + 13) % 84) / 100 - 0.42,
      v: ((i * 29 + 7) % 86) / 100 + 0.08,
      r: 0.8 + (i % 3) * 0.55,
      phase: i * 1.3,
    }));

    this.bokeh = Array.from({ length: 14 }, (_, i) => ({
      x: ((i * 67 + 19) % 100) / 100,
      y: ((i * 37 + 9) % 58) / 100,
      r: 10 + (i % 5) * 14,
      speed: 0.14 + (i % 4) * 0.08,
      alpha: 0.03 + (i % 3) * 0.02,
      warm: i % 3 !== 0,
    }));

    this.resize();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = Math.max(300, rect.width);
    this.height = Math.max(320, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  resetVesselParticles() {
    this.iceCubes = [];
    this.bubbles = [];
    this.particles = [];
    this.waveAmp = 0;
  }

  spawnIceCube(vesselType, idx) {
    const cx = this.width * 0.5;
    const baseY = this.height * 0.83;
    const m = getVesselMetrics(vesselType, cx, baseY, this._getScale());
    const spread = m.topW * 0.42;
    const offsetX = (Math.random() - 0.5) * spread;
    // Slight organic irregular polygon jitter per hand-carved ice block
    const jitter = Array.from({ length: 8 }, () => 0.88 + Math.random() * 0.22);
    this.iceCubes.push({
      x: offsetX,
      y: m.topY - 76 - Math.random() * 24,
      vy: 0,
      rot: (Math.random() - 0.5) * 0.72,
      vrot: (Math.random() - 0.5) * 0.05,
      size: vesselType === 'rocks' ? 35 : 26,
      settled: false,
      seed: idx * 1.9 + Math.random(),
      jitter,
    });
  }

  addSplash(x, y, color, count = 7) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y,
        vx: (Math.random() - 0.5) * 2.6,
        vy: -2.0 - Math.random() * 2.6,
        r: 1.3 + Math.random() * 2.1,
        life: 1,
        decay: 0.028 + Math.random() * 0.02,
        color,
        type: 'drop',
      });
    }
  }

  addCitrusSpray(x, y, isLime = false) {
    const col = isLime ? 'rgba(218, 240, 145, 0.85)' : 'rgba(254, 236, 132, 0.88)';
    for (let i = 0; i < 3; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 2.8,
        vy: 0.6 + Math.random() * 1.8,
        r: 0.9 + Math.random() * 1.6,
        life: 0.85,
        decay: 0.045 + Math.random() * 0.02,
        color: col,
        type: 'drop',
      });
    }
  }

  addAromaSparkles(x, y, count = 16) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 86,
        y: y + (Math.random() - 0.5) * 26,
        vx: (Math.random() - 0.5) * 0.6,
        vy: -0.45 - Math.random() * 1.0,
        r: 1.2 + Math.random() * 2.2,
        life: 1,
        decay: 0.014 + Math.random() * 0.01,
        color: '#ead8b6',
        type: 'sparkle',
      });
    }
  }

  pulseWave(amount = 6) {
    this.waveAmp = Math.min(10, this.waveAmp + amount);
  }

  _getScale() {
    return clamp(this.height / 420, 0.78, 1.08);
  }

  update(dt, state) {
    this.time += dt;
    this.waveAmp *= Math.pow(0.08, dt);

    const cx = this.width * 0.5;
    const baseY = this.height * 0.83;
    const scale = this._getScale();
    const vesselType = state.activeVessel;
    const m = getVesselMetrics(vesselType, cx, baseY, scale);
    const colors = computeLiquidColors(state.vesselLayers);
    const fillRatio = Math.min(0.86, colors.totalMl / m.capacity);
    const liqTopY = m.innerBottomY - fillRatio * (m.innerBottomY - m.topY - 14 * scale);

    // Emit fresh citrus spray droplets when actively pressing the stainless-steel squeezer
    if (
      state.step === 'jigger' &&
      state.jigger.isPouring &&
      (state.jigger.ingredient === 'lemon_juice' || state.jigger.ingredient === 'lime_juice') &&
      Math.random() < 0.55
    ) {
      const jx = cx + 74 * scale;
      const jy = baseY - 102 * scale;
      this.addCitrusSpray(jx, jy - 96 * scale, state.jigger.ingredient === 'lime_juice');
    }

    const stackStep = 15 * scale;
    this.iceCubes.forEach((cube, i) => {
      // Realistic buoyancy: top ice blocks float right across the liquid meniscus!
      const stackedFloor = m.innerBottomY - cube.size * 0.5 - Math.floor(i / 2) * stackStep;
      const buoyantFloor = fillRatio > 0.16
        ? liqTopY + 7 * scale + (i % 3) * 14 * scale
        : stackedFloor;
      const targetFloor = Math.min(stackedFloor, buoyantFloor);

      if (cube.y < targetFloor) {
        cube.vy += 980 * dt;
        cube.y += cube.vy * dt;
        cube.rot += cube.vrot;
        if (cube.y >= targetFloor) {
          cube.y = targetFloor;
          if (!cube.settled && cube.vy > 120) {
            this.pulseWave(3.6);
            this.addSplash(
              cx + cube.x,
              cube.y,
              colors.totalMl > 0 ? colors.glow : 'rgba(225, 244, 255, 0.7)',
              6
            );
          }
          cube.vy *= -0.15;
          if (Math.abs(cube.vy) < 16) {
            cube.vy = 0;
            cube.settled = true;
          }
        }
      } else {
        const bob = Math.sin(this.time * 2.0 + cube.seed) * (fillRatio > 0.15 ? 1.5 : 0);
        cube.y += (targetFloor + bob - cube.y) * Math.min(1, dt * 6);
      }

      if (state.stirVelocity > 0.1) {
        const orbitAngle = this.time * (2.5 + state.stirVelocity * 3) + cube.seed;
        const maxR = m.botW * 0.31;
        cube.x += (Math.cos(orbitAngle) * maxR - cube.x) * Math.min(1, dt * 5);
        cube.rot += state.stirVelocity * dt * 2.0;
      }
    });

    // Effervescent micro-bubbles
    if (colors.carbonated && colors.totalMl > 10 && !m.isShaker) {
      if (this.bubbles.length < 56 && Math.random() < 0.78) {
        const spread = m.botW * 0.38;
        this.bubbles.push({
          x: cx + (Math.random() - 0.5) * spread * 2,
          y: m.innerBottomY - 4 - Math.random() * 18,
          r: 0.7 + Math.random() * 1.9,
          vy: 26 + Math.random() * 48,
          wobble: Math.random() * Math.PI * 2,
        });
      }
    }

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.y -= b.vy * dt;
      b.x += Math.sin(this.time * 5 + b.wobble) * 0.22;
      if (b.y < liqTopY + 2) this.bubbles.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.type === 'drop') p.vy += 0.14;
      p.life -= p.decay;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  render(state) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const scale = this._getScale();

    ctx.clearRect(0, 0, w, h);

    const baseY = h * 0.83;
    const cx = w * 0.5;
    const vesselCx = state.step === 'jigger' ? cx - 64 * scale : cx;
    const colors = computeLiquidColors(state.vesselLayers);

    // 1. Photographic Editorial Bar Backdrop
    this._drawEditorialBackdrop(ctx, w, h, baseY, scale, state.step === 'complete', colors);

    // 2. Natural Contact Shadow, Stone Coaster & Refracted Liquid Caustics
    this._drawTableInteraction(ctx, w, h, vesselCx, baseY, scale, colors, state.activeVessel);

    // 3. Main Vessel (Shaker or Photorealistic Optical Crystal Glass)
    ctx.save();
    if (state.step === 'shake') {
      ctx.translate(cx + state.shakeOffsetX, baseY - 108 * scale + state.shakeOffsetY);
      ctx.rotate(state.shakeAngle);
      ctx.translate(-cx, -(baseY - 108 * scale));
    }

    const vesselType = state.activeVessel;
    const m = getVesselMetrics(vesselType, vesselCx, baseY, scale);

    if (vesselType === 'shaker') {
      this._drawShaker(ctx, m, state, scale);
    } else {
      this._drawOpticalCrystalGlass(ctx, m, vesselType, state, scale);
    }
    ctx.restore();

    // 4. Bar spoon (Stir)
    if (state.step === 'stir') {
      this._drawBarSpoon(ctx, m, state, scale);
    }

    // 5. Jigger + Bottle OR Brushed Stainless-Steel Citrus Squeezer!
    if (state.step === 'jigger') {
      this._drawJiggerScene(ctx, cx, baseY, m, state, scale);
    }

    // 6. Straining from frosted shaker
    if (state.step === 'strain') {
      this._drawStrainScene(ctx, m, state, scale);
    }

    // 7. Mixer pouring
    if (state.step === 'mixer') {
      this._drawMixerPourScene(ctx, m, state, scale);
    }

    // 8. Foreground particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      if (p.type === 'sparkle') {
        const g = ctx.createRadialGradient(p.x, p.y, 0.2, p.x, p.y, p.r * 2.5);
        g.addColorStop(0, '#fff7df');
        g.addColorStop(0.4, 'rgba(223, 200, 155, 0.65)');
        g.addColorStop(1, 'rgba(223, 200, 155, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawEditorialBackdrop(ctx, w, h, baseY, scale, celebrate, colors) {
    if (this.bgReady) {
      // Aspect-cover draw of the real photographic Speakeasy bar image
      const iw = this.bgImage.naturalWidth || w;
      const ih = this.bgImage.naturalHeight || h;
      const ir = iw / ih;
      const cr = w / h;
      let dw, dh, dx, dy;
      if (ir > cr) {
        dh = h;
        dw = h * ir;
        dx = (w - dw) * 0.5;
        dy = 0;
      } else {
        dw = w;
        dh = w / ir;
        dx = 0;
        dy = (h - dh) * 0.5;
      }
      ctx.drawImage(this.bgImage, dx, dy, dw, dh);

      // Subtle atmospheric dark vignette so the foreground cocktail pops effortlessly
      const vig = ctx.createRadialGradient(w * 0.5, baseY - 110 * scale, w * 0.14, w * 0.5, h * 0.45, w * 0.88);
      vig.addColorStop(0, 'rgba(20, 16, 13, 0.06)');
      vig.addColorStop(0.65, 'rgba(16, 14, 12, 0.28)');
      vig.addColorStop(1, 'rgba(10, 9, 8, 0.62)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    } else {
      // Fallback literary smoked-cedar gradient while photo loads
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.34, 18, w * 0.5, h * 0.48, w * 0.94);
      bg.addColorStop(0, '#2a2520');
      bg.addColorStop(0.55, '#1a1815');
      bg.addColorStop(1, '#12110f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const counterTop = baseY - 14 * scale;
      const counterGrad = ctx.createLinearGradient(0, counterTop, 0, h);
      counterGrad.addColorStop(0, '#27231f');
      counterGrad.addColorStop(1, '#12100e');
      ctx.fillStyle = counterGrad;
      ctx.fillRect(0, counterTop, w, h - counterTop);
    }

    // Soft backlit aura behind the cocktail glass matching the liquid tone
    const hasLiq = colors.totalMl > 8;
    const beam = ctx.createRadialGradient(
      w * 0.5, baseY - 115 * scale, 12,
      w * 0.5, baseY - 105 * scale, 165 * scale
    );
    if (hasLiq) {
      beam.addColorStop(0, rgbaStr(colors.rgb, celebrate ? 0.18 : 0.1));
    } else {
      beam.addColorStop(0, 'rgba(224, 204, 174, 0.08)');
    }
    beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, w, baseY);

    // Subtle floating warm dust motes
    for (const b of this.bokeh) {
      const bx = b.x * w + Math.sin(this.time * b.speed + b.r) * 4;
      const by = b.y * h + Math.cos(this.time * b.speed * 0.8 + b.r) * 3;
      const g = ctx.createRadialGradient(bx, by, 0.5, bx, by, b.r);
      const col = b.warm ? '230, 210, 178' : '175, 192, 175';
      g.addColorStop(0, `rgba(${col}, ${b.alpha * (celebrate ? 1.4 : 0.8)})`);
      g.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawTableInteraction(ctx, w, h, vesselCx, baseY, scale, colors, vesselType) {
    ctx.save();
    // Deep grounded ambient occlusion shadow on the real bar counter
    const shadowGrad = ctx.createRadialGradient(vesselCx, baseY + 7 * scale, 10 * scale, vesselCx, baseY + 7 * scale, 92 * scale);
    shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.82)');
    shadowGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.42)');
    shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(vesselCx, baseY + 7 * scale, 92 * scale, 18 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Understated honed dark slate & matte bronze coaster
    ctx.beginPath();
    ctx.ellipse(vesselCx, baseY + 4 * scale, 64 * scale, 10.5 * scale, 0, 0, Math.PI * 2);
    const rimGrad = ctx.createLinearGradient(vesselCx - 64 * scale, baseY, vesselCx + 64 * scale, baseY);
    rimGrad.addColorStop(0, '#4f4437');
    rimGrad.addColorStop(0.32, '#c8b393');
    rimGrad.addColorStop(0.58, '#7a6953');
    rimGrad.addColorStop(0.84, '#d4c1a4');
    rimGrad.addColorStop(1, '#43392e');
    ctx.fillStyle = rimGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(vesselCx, baseY + 1.5 * scale, 61.5 * scale, 9 * scale, 0, 0, Math.PI * 2);
    const topCoaster = ctx.createRadialGradient(vesselCx - 16 * scale, baseY - 2 * scale, 4, vesselCx, baseY + 2 * scale, 62 * scale);
    topCoaster.addColorStop(0, '#332e29');
    topCoaster.addColorStop(0.65, '#201d19');
    topCoaster.addColorStop(1, '#151311');
    ctx.fillStyle = topCoaster;
    ctx.fill();

    // Optical colored light caustics transmitted through the crystal base onto the counter!
    if (colors.totalMl > 8 && vesselType !== 'shaker') {
      const caustic = ctx.createRadialGradient(vesselCx + 12 * scale, baseY + 11 * scale, 3, vesselCx + 12 * scale, baseY + 12 * scale, 72 * scale);
      caustic.addColorStop(0, rgbaStr(colors.rgb, 0.36));
      caustic.addColorStop(0.45, rgbaStr(colors.rgb, 0.14));
      caustic.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = caustic;
      ctx.beginPath();
      ctx.ellipse(vesselCx + 12 * scale, baseY + 12 * scale, 72 * scale, 16 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawShaker(ctx, m, state, scale) {
    const { cx, bottomY, topY, topW, botW } = m;
    const isClosed = state.step === 'shake' || state.shakerClosed;

    ctx.save();
    const bodyPath = new Path2D();
    bodyPath.moveTo(cx - topW / 2, topY);
    bodyPath.lineTo(cx + topW / 2, topY);
    bodyPath.lineTo(cx + botW / 2, bottomY);
    bodyPath.lineTo(cx - botW / 2, bottomY);
    bodyPath.closePath();

    // Photorealistic brushed stainless steel with warm room environment wrap
    const metal = ctx.createLinearGradient(cx - topW / 2, topY, cx + topW / 2, topY);
    metal.addColorStop(0.0, '#1c1f24');
    metal.addColorStop(0.14, '#596069');
    metal.addColorStop(0.28, '#eef2f6');
    metal.addColorStop(0.36, '#ffffff');
    metal.addColorStop(0.46, '#7a818b');
    metal.addColorStop(0.64, '#343940');
    metal.addColorStop(0.80, '#b5bec8');
    metal.addColorStop(0.92, '#4e453b');
    metal.addColorStop(1.0, '#191b1f');
    ctx.fillStyle = metal;
    ctx.fill(bodyPath);

    ctx.save();
    ctx.clip(bodyPath);
    const vShade = ctx.createLinearGradient(cx, topY, cx, bottomY);
    vShade.addColorStop(0, 'rgba(255,255,255,0.12)');
    vShade.addColorStop(0.55, 'rgba(0,0,0,0)');
    vShade.addColorStop(1, 'rgba(24, 17, 11, 0.42)');
    ctx.fillStyle = vShade;
    ctx.fillRect(cx - topW, topY, topW * 2, bottomY - topY);

    // Matte champagne-bronze collar stripe
    const brassBand = ctx.createLinearGradient(cx - topW / 2, 0, cx + topW / 2, 0);
    brassBand.addColorStop(0, '#5a4e3e');
    brassBand.addColorStop(0.34, '#e5d3b2');
    brassBand.addColorStop(0.6, '#8d795c');
    brassBand.addColorStop(0.86, '#dac6a4');
    brassBand.addColorStop(1, '#463c2f');
    ctx.fillStyle = brassBand;
    ctx.fillRect(cx - topW / 2, topY + 7 * scale, topW, 4 * scale);

    // Frost condensation + glistening water beads
    const frost = state.frostLevel || 0;
    if (frost > 0.02) {
      const frostGrad = ctx.createLinearGradient(cx, bottomY, cx, topY);
      frostGrad.addColorStop(0, `rgba(222, 238, 250, ${frost * 0.64})`);
      frostGrad.addColorStop(0.62, `rgba(210, 230, 246, ${frost * 0.4})`);
      frostGrad.addColorStop(1, `rgba(210, 230, 246, ${frost * 0.1})`);
      ctx.fillStyle = frostGrad;
      ctx.fillRect(cx - topW, topY, topW * 2, bottomY - topY);

      this._drawCondensationDroplets(ctx, cx, topY, bottomY, topW, botW, frost, scale);
    }
    ctx.restore();

    if (!isClosed) {
      const rimGrad = ctx.createLinearGradient(cx - topW / 2, topY, cx + topW / 2, topY);
      rimGrad.addColorStop(0, '#5a4e3e');
      rimGrad.addColorStop(0.35, '#e8d8ba');
      rimGrad.addColorStop(0.7, '#8d795c');
      rimGrad.addColorStop(1, '#4f4436');

      ctx.beginPath();
      ctx.ellipse(cx, topY, topW / 2, 11 * scale, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#111214';
      ctx.fill();
      ctx.lineWidth = 2.2 * scale;
      ctx.strokeStyle = rimGrad;
      ctx.stroke();

      const colors = computeLiquidColors(state.vesselLayers);
      if (colors.totalMl > 0) {
        ctx.beginPath();
        ctx.ellipse(cx, topY + 2 * scale, topW * 0.43, 6.5 * scale, 0, 0, Math.PI * 2);
        ctx.fillStyle = colors.mid;
        ctx.fill();
      }
      if (this.iceCubes.length > 0) {
        for (let i = 0; i < Math.min(3, this.iceCubes.length); i++) {
          this._drawHandCarvedIce(ctx, cx + (i - 1) * 16 * scale, topY + 1 * scale, 13 * scale, i * 0.4, colors, null);
        }
      }
    } else {
      const lidGrad = ctx.createLinearGradient(cx - topW / 2, topY, cx + topW / 2, topY);
      lidGrad.addColorStop(0, '#212429');
      lidGrad.addColorStop(0.28, '#eff4f8');
      lidGrad.addColorStop(0.45, '#868e99');
      lidGrad.addColorStop(0.75, '#c2cbd6');
      lidGrad.addColorStop(1, '#1b1e22');

      ctx.beginPath();
      ctx.moveTo(cx - topW * 0.515, topY + 1);
      ctx.bezierCurveTo(
        cx - topW * 0.48, topY - 34 * scale,
        cx - 28 * scale, topY - 46 * scale,
        cx - 22 * scale, topY - 48 * scale
      );
      ctx.lineTo(cx + 22 * scale, topY - 48 * scale);
      ctx.bezierCurveTo(
        cx + 28 * scale, topY - 46 * scale,
        cx + topW * 0.48, topY - 34 * scale,
        cx + topW * 0.515, topY + 1
      );
      ctx.closePath();
      ctx.fillStyle = lidGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.roundRect(cx - 21 * scale, topY - 68 * scale, 42 * scale, 22 * scale, [9 * scale, 9 * scale, 2, 2]);
      ctx.fillStyle = lidGrad;
      ctx.fill();

      const collar = ctx.createLinearGradient(cx - 22 * scale, 0, cx + 22 * scale, 0);
      collar.addColorStop(0, '#5a4e3e');
      collar.addColorStop(0.35, '#e6d5b6');
      collar.addColorStop(1, '#4c4133');
      ctx.fillStyle = collar;
      ctx.fillRect(cx - 22.5 * scale, topY - 49 * scale, 45 * scale, 3.5 * scale);
    }

    ctx.restore();
  }

  _drawOpticalCrystalGlass(ctx, m, type, state, scale) {
    const { cx, bottomY, topY, topW, botW, innerBottomY } = m;
    const colors = computeLiquidColors(state.vesselLayers);
    const fillRatio = Math.min(0.86, colors.totalMl / m.capacity);
    const liqTopY = innerBottomY - fillRatio * (innerBottomY - topY - 16 * scale);

    ctx.save();

    const outerPath = new Path2D();
    const innerPath = new Path2D();

    if (type === 'coupe') {
      const footGrad = ctx.createLinearGradient(cx - 46 * scale, bottomY, cx + 46 * scale, bottomY);
      footGrad.addColorStop(0, 'rgba(215, 228, 238, 0.32)');
      footGrad.addColorStop(0.36, 'rgba(255, 250, 240, 0.52)');
      footGrad.addColorStop(0.7, 'rgba(170, 192, 210, 0.16)');
      footGrad.addColorStop(1, 'rgba(235, 242, 248, 0.34)');
      ctx.fillStyle = footGrad;
      ctx.beginPath();
      ctx.ellipse(cx, bottomY, 46 * scale, 7.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      const stemGrad = ctx.createLinearGradient(cx - 5 * scale, 0, cx + 5 * scale, 0);
      stemGrad.addColorStop(0, 'rgba(220, 232, 242, 0.42)');
      stemGrad.addColorStop(0.36, 'rgba(255, 252, 245, 0.65)');
      stemGrad.addColorStop(0.75, 'rgba(130, 152, 170, 0.18)');
      stemGrad.addColorStop(1, 'rgba(220, 232, 242, 0.36)');
      ctx.fillStyle = stemGrad;
      ctx.beginPath();
      ctx.moveTo(cx - 5.5 * scale, bottomY - 2);
      ctx.quadraticCurveTo(cx - 3.2 * scale, (bottomY + m.stemTopY) * 0.5, cx - 4.8 * scale, m.stemTopY - 2);
      ctx.lineTo(cx + 4.8 * scale, m.stemTopY - 2);
      ctx.quadraticCurveTo(cx + 3.2 * scale, (bottomY + m.stemTopY) * 0.5, cx + 5.5 * scale, bottomY - 2);
      ctx.closePath();
      ctx.fill();

      outerPath.moveTo(cx - topW / 2, topY);
      outerPath.bezierCurveTo(
        cx - topW * 0.52, m.stemTopY + 12 * scale,
        cx - 26 * scale, m.stemTopY + 2 * scale,
        cx, m.stemTopY
      );
      outerPath.bezierCurveTo(
        cx + 26 * scale, m.stemTopY + 2 * scale,
        cx + topW * 0.52, m.stemTopY + 12 * scale,
        cx + topW / 2, topY
      );
      outerPath.closePath();

      const pad = 4.5 * scale;
      innerPath.moveTo(cx - topW / 2 + pad, topY + 2);
      innerPath.bezierCurveTo(
        cx - topW * 0.48 + pad, m.stemTopY + 7 * scale,
        cx - 22 * scale, m.stemTopY - 3 * scale,
        cx, m.stemTopY - 5 * scale
      );
      innerPath.bezierCurveTo(
        cx + 22 * scale, m.stemTopY - 3 * scale,
        cx + topW * 0.48 - pad, m.stemTopY + 7 * scale,
        cx + topW / 2 - pad, topY + 2
      );
      innerPath.closePath();
    } else {
      outerPath.moveTo(cx - topW / 2, topY);
      outerPath.lineTo(cx + topW / 2, topY);
      outerPath.lineTo(cx + botW / 2, bottomY);
      outerPath.lineTo(cx - botW / 2, bottomY);
      outerPath.closePath();

      const pad = 6.5 * scale;
      innerPath.moveTo(cx - topW / 2 + pad, topY + 2);
      innerPath.lineTo(cx + topW / 2 - pad, topY + 2);
      innerPath.lineTo(cx + botW / 2 - pad, innerBottomY);
      innerPath.lineTo(cx - botW / 2 + pad, innerBottomY);
      innerPath.closePath();
    }

    // 1. Back crystal wall refraction
    const glassBodyGrad = ctx.createLinearGradient(cx - topW / 2, 0, cx + topW / 2, 0);
    glassBodyGrad.addColorStop(0.0, 'rgba(235, 242, 248, 0.26)');
    glassBodyGrad.addColorStop(0.10, 'rgba(220, 232, 242, 0.05)');
    glassBodyGrad.addColorStop(0.5, 'rgba(255, 250, 240, 0.015)');
    glassBodyGrad.addColorStop(0.90, 'rgba(220, 232, 242, 0.05)');
    glassBodyGrad.addColorStop(1.0, 'rgba(235, 242, 248, 0.24)');
    ctx.fillStyle = glassBodyGrad;
    ctx.fill(outerPath);

    // 2. Interior Liquid, Ice, Citrus Turbidity, Foam & Bubbles
    ctx.save();
    ctx.clip(innerPath);

    const widthAtSurface = botW + (topW - botW) * clamp((innerBottomY - liqTopY) / Math.max(1, innerBottomY - topY), 0, 1);

    if (colors.totalMl > 0.5) {
      const liqVert = ctx.createLinearGradient(cx, liqTopY, cx, innerBottomY);
      liqVert.addColorStop(0, colors.top);
      if (colors.hasSink) {
        liqVert.addColorStop(Math.max(0.22, 1 - colors.sinkRatio - 0.16), colors.mid);
        liqVert.addColorStop(1, colors.bottom);
      } else {
        liqVert.addColorStop(0.5, colors.mid);
        liqVert.addColorStop(1, colors.bottom);
      }

      const leftX = cx - topW * 0.6;
      const rightX = cx + topW * 0.6;
      const steps = 24;

      const liqPath = new Path2D();
      liqPath.moveTo(leftX, innerBottomY + 14);
      liqPath.lineTo(leftX, liqTopY);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const px = leftX + (rightX - leftX) * t;
        const wave = Math.sin(t * Math.PI * 3 + this.time * 6.2) * (this.waveAmp + 0.55);
        liqPath.lineTo(px, liqTopY + wave);
      }
      liqPath.lineTo(rightX, innerBottomY + 14);
      liqPath.closePath();

      ctx.fillStyle = liqVert;
      ctx.fill(liqPath);

      // Beer-Lambert Optical Cylindrical Refraction: bright glowing liquid heart + rich dark curved glass edges!
      const cylShade = ctx.createLinearGradient(cx - topW / 2, 0, cx + topW / 2, 0);
      cylShade.addColorStop(0.0, 'rgba(10, 5, 3, 0.46)');
      cylShade.addColorStop(0.14, 'rgba(20, 10, 5, 0.16)');
      cylShade.addColorStop(0.42, 'rgba(255, 246, 224, 0.28)');
      cylShade.addColorStop(0.58, 'rgba(255, 244, 218, 0.18)');
      cylShade.addColorStop(0.84, 'rgba(12, 6, 3, 0.18)');
      cylShade.addColorStop(1.0, 'rgba(10, 5, 3, 0.48)');
      ctx.fillStyle = cylShade;
      ctx.fill(liqPath);

      // Fresh-squeezed citrus cloudiness & suspended microscopic pulp vesicles!
      if (colors.hasCitrus) {
        ctx.save();
        ctx.clip(liqPath);
        const cloud = ctx.createRadialGradient(
          cx, liqTopY + (innerBottomY - liqTopY) * 0.42, 6,
          cx, liqTopY + (innerBottomY - liqTopY) * 0.48, topW * 0.55
        );
        cloud.addColorStop(0, 'rgba(255, 248, 214, 0.24)');
        cloud.addColorStop(0.7, 'rgba(245, 232, 180, 0.08)');
        cloud.addColorStop(1, 'rgba(255, 248, 214, 0)');
        ctx.fillStyle = cloud;
        ctx.fillRect(leftX, liqTopY, rightX - leftX, innerBottomY - liqTopY);

        for (const sp of this.pulpSpecks) {
          const py = liqTopY + sp.v * (innerBottomY - liqTopY) + Math.sin(this.time * 0.9 + sp.phase) * 2;
          const px = cx + sp.u * widthAtSurface;
          ctx.fillStyle = 'rgba(255, 246, 200, 0.34)';
          ctx.beginPath();
          ctx.ellipse(px, py, sp.r * scale, sp.r * 0.55 * scale, sp.phase, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Irregular Hand-Carved Crystal Ice Blocks (drawn BEFORE meniscus rim so top facets peek wetly through!)
    if (type !== 'coupe') {
      for (const cube of this.iceCubes) {
        this._drawHandCarvedIce(ctx, cx + cube.x, cube.y, cube.size * scale, cube.rot, colors, cube.jitter);
      }
    }

    // Wet Optical Top Liquid Meniscus & Capillary Rim Cling
    if (colors.totalMl > 0.5) {
      const meniscusGrad = ctx.createRadialGradient(
        cx - widthAtSurface * 0.12, liqTopY, 2,
        cx, liqTopY, widthAtSurface * 0.5
      );
      meniscusGrad.addColorStop(0, colors.glow);
      meniscusGrad.addColorStop(0.68, colors.top);
      meniscusGrad.addColorStop(1, 'rgba(255, 250, 238, 0.42)');
      ctx.fillStyle = meniscusGrad;
      ctx.beginPath();
      ctx.ellipse(cx, liqTopY, widthAtSurface * 0.47, 6.2 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Multi-layered Velvety Micro-Foam Crown (Whiskey Sour / Margarita)
    if (state.hasFoam && fillRatio > 0.15 && colors.totalMl > 0.5) {
      const foamH = 15 * scale;
      // Subtle contact shadow under foam
      ctx.fillStyle = 'rgba(40, 24, 10, 0.22)';
      ctx.fillRect(cx - topW * 0.5, liqTopY + 1, topW, 4 * scale);

      const foamGrad = ctx.createLinearGradient(cx, liqTopY - foamH, cx, liqTopY + 4);
      foamGrad.addColorStop(0, 'rgba(255, 252, 245, 0.98)');
      foamGrad.addColorStop(0.55, 'rgba(246, 237, 220, 0.94)');
      foamGrad.addColorStop(1, 'rgba(232, 214, 186, 0.72)');
      ctx.fillStyle = foamGrad;
      ctx.beginPath();
      ctx.ellipse(cx, liqTopY - foamH * 0.42, widthAtSurface * 0.47, 6.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - widthAtSurface * 0.48, liqTopY - foamH * 0.42, widthAtSurface * 0.96, foamH * 0.62);

      // Organic micro-bubble texture dots across foam head
      ctx.fillStyle = 'rgba(210, 192, 162, 0.34)';
      for (let i = 0; i < 20; i++) {
        const fx = cx + (((i * 29) % 80) / 100 - 0.4) * widthAtSurface;
        const fy = liqTopY - (2 + (i % 7) * 1.4) * scale;
        ctx.beginPath();
        ctx.arc(fx, fy, (0.6 + (i % 3) * 0.35) * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sparkling Carbonation Micro-bubbles
    for (const b of this.bubbles) {
      const bg = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, 0.2, b.x, b.y, b.r);
      bg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      bg.addColorStop(0.6, 'rgba(235, 248, 255, 0.45)');
      bg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore(); // end interior clip

    // 3. Heavy Optical Crystal Base with Inverted Liquid Reflection (Highball / Rocks)
    if (type !== 'coupe') {
      ctx.save();
      const basePath = new Path2D();
      basePath.moveTo(cx - botW / 2 + 2, innerBottomY);
      basePath.lineTo(cx + botW / 2 - 2, innerBottomY);
      basePath.lineTo(cx + botW / 2, bottomY);
      basePath.lineTo(cx - botW / 2, bottomY);
      basePath.closePath();

      const baseGlass = ctx.createLinearGradient(cx - botW / 2, innerBottomY, cx + botW / 2, bottomY);
      baseGlass.addColorStop(0.0, 'rgba(248, 246, 242, 0.32)');
      baseGlass.addColorStop(0.24, colors.totalMl > 5 ? rgbaStr(colors.rgb, 0.38) : 'rgba(205, 224, 238, 0.16)');
      baseGlass.addColorStop(0.52, 'rgba(255, 252, 245, 0.22)');
      baseGlass.addColorStop(0.78, colors.totalMl > 5 ? rgbaStr(colors.rgb, 0.32) : 'rgba(180, 206, 226, 0.14)');
      baseGlass.addColorStop(1.0, 'rgba(248, 246, 242, 0.34)');
      ctx.fillStyle = baseGlass;
      ctx.fill(basePath);

      // Internal total-internal-reflection dark crystal meniscus line
      ctx.fillStyle = 'rgba(15, 10, 6, 0.32)';
      ctx.beginPath();
      ctx.ellipse(cx, innerBottomY + 2 * scale, botW * 0.43, 3.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bright crystal bottom bevel
      ctx.fillStyle = 'rgba(255, 250, 240, 0.32)';
      ctx.beginPath();
      ctx.ellipse(cx, bottomY - 2 * scale, botW * 0.45, 3 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Exterior Chilled Condensation Mist & Water Beads on Cold Glass!
    const isChilled = (this.iceCubes.length > 0 || state.frostLevel > 0.2) && colors.totalMl > 12;
    ctx.save();
    ctx.clip(outerPath);
    if (isChilled) {
      const chillGrad = ctx.createLinearGradient(cx, innerBottomY, cx, topY);
      chillGrad.addColorStop(0, 'rgba(230, 242, 250, 0.14)');
      chillGrad.addColorStop(0.6, 'rgba(230, 242, 250, 0.06)');
      chillGrad.addColorStop(1, 'rgba(230, 242, 250, 0)');
      ctx.fillStyle = chillGrad;
      ctx.fillRect(cx - topW / 2, topY, topW, bottomY - topY);

      this._drawCondensationDroplets(ctx, cx, topY, innerBottomY, topW, botW, 0.65, scale);
    }

    // Soft photographic window-light reflection bands across crystal exterior
    const leftSpec = ctx.createLinearGradient(cx - topW * 0.47, 0, cx - topW * 0.22, 0);
    leftSpec.addColorStop(0, 'rgba(255, 252, 245, 0)');
    leftSpec.addColorStop(0.32, 'rgba(255, 252, 245, 0.36)');
    leftSpec.addColorStop(0.62, 'rgba(255, 252, 245, 0.12)');
    leftSpec.addColorStop(1, 'rgba(255, 252, 245, 0)');
    ctx.fillStyle = leftSpec;
    ctx.fillRect(cx - topW * 0.48, topY + 5 * scale, topW * 0.28, (innerBottomY - topY) * 0.94);

    const rightSpec = ctx.createLinearGradient(cx + topW * 0.35, 0, cx + topW * 0.49, 0);
    rightSpec.addColorStop(0, 'rgba(240, 218, 182, 0)');
    rightSpec.addColorStop(0.55, 'rgba(240, 218, 182, 0.24)');
    rightSpec.addColorStop(1, 'rgba(255, 252, 245, 0.08)');
    ctx.fillStyle = rightSpec;
    ctx.fillRect(cx + topW * 0.35, topY + 7 * scale, topW * 0.15, (innerBottomY - topY) * 0.9);
    ctx.restore();

    // Delicate double-edge crystal rim catchlight
    const rimGrad = ctx.createLinearGradient(cx - topW / 2, topY, cx + topW / 2, topY);
    rimGrad.addColorStop(0, 'rgba(255, 252, 245, 0.56)');
    rimGrad.addColorStop(0.28, 'rgba(255, 250, 240, 0.18)');
    rimGrad.addColorStop(0.5, 'rgba(255, 252, 245, 0.44)');
    rimGrad.addColorStop(0.8, 'rgba(235, 216, 184, 0.22)');
    rimGrad.addColorStop(1, 'rgba(255, 252, 245, 0.5)');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath();
    ctx.ellipse(cx, topY, topW / 2, 6.4 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 5. Lush Organic Garnishes
    if (state.garnishes && state.garnishes.length > 0) {
      this._drawGarnishes(ctx, m, type, state.garnishes, liqTopY, scale);
    }

    ctx.restore();
  }

  _drawCondensationDroplets(ctx, cx, topY, bottomY, topW, botW, density01, scale) {
    const count = Math.floor(this.droplets.length * clamp(density01, 0, 1));
    for (let i = 0; i < count; i++) {
      const d = this.droplets[i];
      const dy = topY + d.v * (bottomY - topY);
      const wAtY = topW + (botW - topW) * d.v;
      const dx = cx + d.u * wAtY;
      const dr = d.r * scale;
      // Micro shadow under water bead
      ctx.fillStyle = 'rgba(12, 16, 20, 0.26)';
      ctx.beginPath();
      ctx.arc(dx, dy + 0.7, dr, 0, Math.PI * 2);
      ctx.fill();
      // Crisp specular highlight on top-left of water bead
      ctx.fillStyle = 'rgba(248, 252, 255, 0.74)';
      ctx.beginPath();
      ctx.arc(dx - dr * 0.25, dy - dr * 0.25, dr * 0.52, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawHandCarvedIce(ctx, x, y, size, rot, colors, jitter) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const half = size / 2;
    const j = jitter || [1, 0.96, 1.03, 0.95, 1.02, 0.97, 0.94, 1.04];

    // Irregular beveled crystal ice outline
    const p = new Path2D();
    p.moveTo(-half * j[0], -half * 0.62 * j[1]);
    p.lineTo(-half * 0.62 * j[2], -half * j[3]);
    p.lineTo(half * 0.64 * j[4], -half * j[5]);
    p.lineTo(half * j[6], -half * 0.58 * j[7]);
    p.lineTo(half * j[0], half * 0.62 * j[2]);
    p.lineTo(half * 0.58 * j[3], half * j[1]);
    p.lineTo(-half * 0.62 * j[5], half * j[4]);
    p.lineTo(-half * j[7], half * 0.56 * j[6]);
    p.closePath();

    const tint = colors && colors.totalMl > 5 ? rgbaStr(colors.rgb, 0.26) : 'rgba(180, 218, 240, 0.22)';
    const grad = ctx.createLinearGradient(-half, -half, half, half);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.68)');
    grad.addColorStop(0.38, tint);
    grad.addColorStop(0.76, 'rgba(218, 238, 252, 0.34)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.58)');
    ctx.fillStyle = grad;
    ctx.fill(p);

    // Internal refractive crystal plane + delicate fracture gleam
    ctx.save();
    ctx.clip(p);
    const facet = ctx.createLinearGradient(-half * 0.6, -half * 0.6, half * 0.5, half * 0.5);
    facet.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    facet.addColorStop(0.45, 'rgba(255, 255, 255, 0.03)');
    facet.addColorStop(1, 'rgba(90, 140, 175, 0.24)');
    ctx.fillStyle = facet;
    ctx.fillRect(-half * 0.64, -half * 0.64, size * 0.64, size * 0.64);

    // Wet bright specular edge on top corner
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-half * 0.38, -half * 0.52, half * 0.34, half * 0.13, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  _drawBarSpoon(ctx, m, state, scale) {
    const angle = state.stirAngle || 0;
    const orbitX = Math.cos(angle) * (m.topW * 0.24);
    const spoonTopX = m.cx + orbitX * 1.4;
    const spoonTopY = m.topY - 78 * scale;
    const spoonBotX = m.cx + orbitX * 0.7;
    const spoonBotY = m.innerBottomY - 14 * scale;

    ctx.save();
    const shaftGrad = ctx.createLinearGradient(spoonTopX - 4, spoonTopY, spoonTopX + 4, spoonBotY);
    shaftGrad.addColorStop(0, '#e8d7b8');
    shaftGrad.addColorStop(0.5, '#9d8767');
    shaftGrad.addColorStop(1, '#dfd0b4');
    ctx.strokeStyle = shaftGrad;
    ctx.lineWidth = 3.4 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(spoonTopX, spoonTopY);
    ctx.lineTo(spoonBotX, spoonBotY);
    ctx.stroke();

    const fin = ctx.createRadialGradient(spoonTopX - 1.5, spoonTopY - 1.5, 0.5, spoonTopX, spoonTopY, 5 * scale);
    fin.addColorStop(0, '#fff7e6');
    fin.addColorStop(0.6, '#c7b08e');
    fin.addColorStop(1, '#5a4d3c');
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.arc(spoonTopX, spoonTopY, 4.6 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawJiggerScene(ctx, cx, baseY, vesselM, state, scale) {
    const jigger = state.jigger;
    if (!jigger) return;

    const jx = cx + 74 * scale;
    const jy = baseY - 102 * scale;
    const jTopW = 56 * scale;
    const jMidW = 14 * scale;
    const jTopH = 68 * scale;
    const jBotH = 44 * scale;

    ctx.save();
    const tip = jigger.tipProgress || 0;
    const currX = jx - tip * 58 * scale;
    const currY = jy - tip * 52 * scale;

    ctx.translate(currX, currY);
    ctx.rotate(-tip * 1.48);

    // Matte champagne-bronze brushed jigger
    const brass = ctx.createLinearGradient(-jTopW / 2, 0, jTopW / 2, 0);
    brass.addColorStop(0.0, '#4a3f30');
    brass.addColorStop(0.24, '#e6d6b8');
    brass.addColorStop(0.38, '#f7eedb');
    brass.addColorStop(0.56, '#968061');
    brass.addColorStop(0.82, '#d4bf9d');
    brass.addColorStop(1.0, '#3e3428');

    // Bottom 30ml cone
    ctx.beginPath();
    ctx.moveTo(-jMidW / 2, 0);
    ctx.lineTo(jMidW / 2, 0);
    ctx.lineTo(jTopW * 0.39, jBotH);
    ctx.lineTo(-jTopW * 0.39, jBotH);
    ctx.closePath();
    ctx.fillStyle = brass;
    ctx.fill();

    // Top 60ml cup cutaway
    const cupPath = new Path2D();
    cupPath.moveTo(-jTopW / 2, -jTopH);
    cupPath.lineTo(jTopW / 2, -jTopH);
    cupPath.lineTo(jMidW / 2, 0);
    cupPath.lineTo(-jMidW / 2, 0);
    cupPath.closePath();

    const cupBg = ctx.createLinearGradient(-jTopW / 2, 0, jTopW / 2, 0);
    cupBg.addColorStop(0, 'rgba(214, 194, 160, 0.32)');
    cupBg.addColorStop(0.3, 'rgba(248, 238, 218, 0.12)');
    cupBg.addColorStop(0.7, 'rgba(176, 152, 118, 0.1)');
    cupBg.addColorStop(1, 'rgba(214, 194, 160, 0.3)');
    ctx.fillStyle = cupBg;
    ctx.fill(cupPath);

    // Liquid inside jigger
    const ing = INGREDIENTS[jigger.ingredient];
    const fillMl = Math.max(0, jigger.currentMl * (1 - tip));
    if (fillMl > 0.2 && ing) {
      const ratio = Math.min(1, fillMl / 60);
      const liqY = -ratio * jTopH;
      const rgb = hexToRgb(ing.hex);
      ctx.save();
      ctx.clip(cupPath);
      const lg = ctx.createLinearGradient(-jTopW / 2, liqY, jTopW / 2, 0);
      lg.addColorStop(0, rgbaStr(rgb, 0.92));
      lg.addColorStop(0.45, rgbaStr({ r: Math.min(255, rgb.r + 36), g: Math.min(255, rgb.g + 30), b: Math.min(255, rgb.b + 20) }, 0.88));
      lg.addColorStop(1, rgbaStr(rgb, 0.94));
      ctx.fillStyle = lg;
      ctx.fillRect(-jTopW, liqY, jTopW * 2, jTopH + 4);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-jTopW, liqY, jTopW * 2, 2);
      ctx.restore();
    }

    // Target graduation indicator
    if (jigger.targetMl > 0 && tip < 0.05) {
      const targetRatio = Math.min(1, jigger.targetMl / 60);
      const ty = -targetRatio * jTopH;
      const halfW = (jMidW / 2) + (jTopW / 2 - jMidW / 2) * targetRatio;
      ctx.strokeStyle = '#e6d6b8';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(-halfW - 3, ty);
      ctx.lineTo(halfW + 3, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#e6d6b8';
      ctx.font = `600 ${Math.round(10.5 * scale)}px ui-monospace, SFMono-Regular, monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(`${jigger.targetMl}ml`, halfW + 7, ty + 3);
    }

    ctx.strokeStyle = brass;
    ctx.lineWidth = 2 * scale;
    ctx.stroke(cupPath);

    ctx.fillStyle = brass;
    ctx.beginPath();
    ctx.roundRect(-jMidW * 0.68, -3.5, jMidW * 1.36, 7, 3);
    ctx.fill();
    ctx.restore();

    const isCitrus = jigger.ingredient === 'lemon_juice' || jigger.ingredient === 'lime_juice';

    // Fresh Lemon/Lime -> Brushed Stainless-Steel Manual Citrus Squeezer right above the jigger!
    if (isCitrus && tip < 0.05) {
      const streamEndY = jy - Math.min(1, jigger.currentMl / 60) * jTopH;
      this._drawStainlessCitrusSqueezer(
        ctx,
        jx,
        jy - jTopH - 54 * scale,
        streamEndY,
        jigger.ingredient === 'lime_juice',
        jigger.squeezeProgress || 0,
        jigger.isPouring,
        scale
      );
    } else if (jigger.isPouring && ing) {
      // Standard Spirits/Syrup -> Tilted 3D Bottle pouring into jigger
      const spoutX = jx + 24 * scale;
      const spoutY = jy - jTopH - 58 * scale;
      this._draw3DBottle(ctx, spoutX + 38 * scale, spoutY - 22 * scale, -1.96, ing, scale * 0.86);

      const streamEndY = jy - Math.min(1, jigger.currentMl / 60) * jTopH;
      this._drawLiquidStream(ctx, spoutX, spoutY, jx + 4 * scale, spoutY + 18 * scale, jx, streamEndY, ing.hex, 4.6 * scale);
    }

    // Pouring stream FROM jigger into Vessel
    if (tip > 0.25 && tip < 0.96 && ing) {
      const startX = currX - 24 * scale;
      const startY = currY - 12 * scale;
      const endX = vesselM.cx + 8 * scale;
      const endY = vesselM.topY + 10 * scale;
      this._drawLiquidStream(ctx, startX, startY, (startX + endX) * 0.5 - 12, startY + 24, endX, endY, ing.hex, 5.2 * scale);
    }
  }

  /**
   * Articulated Brushed Stainless-Steel Manual Citrus Press (不锈钢手动榨汁压汁器)
   * Crushes a fresh halved yellow lemon or green lime with multi-hole juice streams!
   */
  _drawStainlessCitrusSqueezer(ctx, bowlCx, bowlCy, streamEndY, isLime, squeeze, isSqueezing, scale) {
    const bowlR = 26 * scale;
    const pivotX = bowlCx - bowlR - 8 * scale;
    const pivotY = bowlCy - 2 * scale;

    // 1. Fresh juice streams squirting through the stainless-steel drainage holes into the jigger!
    if (isSqueezing && squeeze > 0.18) {
      const juiceColor = isLime ? '#cde688' : '#f7e47c';
      const holes = [-10, -3, 4, 10];
      holes.forEach((hx, idx) => {
        const startX = bowlCx + hx * scale;
        const startY = bowlCy + bowlR * 0.82;
        const wobble = Math.sin(this.time * 18 + idx * 2.1) * 1.4;
        this._drawLiquidStream(
          ctx,
          startX,
          startY,
          startX + wobble,
          (startY + streamEndY) * 0.5,
          bowlCx + hx * 0.35 * scale,
          streamEndY,
          juiceColor,
          (2.1 + (idx % 2) * 0.7) * scale
        );
      });
    }

    ctx.save();

    // Brushed steel horizontal & vertical gradients
    const steelBowl = ctx.createLinearGradient(bowlCx - bowlR, bowlCy, bowlCx + bowlR, bowlCy);
    steelBowl.addColorStop(0.0, '#30353c');
    steelBowl.addColorStop(0.24, '#e6ecf2');
    steelBowl.addColorStop(0.45, '#ffffff');
    steelBowl.addColorStop(0.68, '#7c848f');
    steelBowl.addColorStop(0.88, '#c8d0d8');
    steelBowl.addColorStop(1.0, '#2a2e34');

    const steelHandle = ctx.createLinearGradient(0, bowlCy - 8 * scale, 0, bowlCy + 10 * scale);
    steelHandle.addColorStop(0, '#eef3f7');
    steelHandle.addColorStop(0.45, '#9ea6b0');
    steelHandle.addColorStop(1, '#3c424a');

    // 2. Fresh Halved Lemon or Lime nestled inside the press bowl (visibly flattens as squeeze increases!)
    ctx.save();
    const squishY = 1 - squeeze * 0.52;
    const bulgeX = 1 + squeeze * 0.14;
    ctx.translate(bowlCx, bowlCy + 2 * scale);
    ctx.scale(bulgeX, squishY);

    // Outer citrus rind (bright yellow lemon or fresh green lime)
    const rindGrad = ctx.createRadialGradient(-6 * scale, -14 * scale, 2, 0, -4 * scale, bowlR * 0.92);
    if (isLime) {
      rindGrad.addColorStop(0, '#84cc16');
      rindGrad.addColorStop(0.6, '#4d7c0f');
      rindGrad.addColorStop(1, '#365314');
    } else {
      rindGrad.addColorStop(0, '#fef08a');
      rindGrad.addColorStop(0.55, '#eab308');
      rindGrad.addColorStop(1, '#a16207');
    }
    ctx.fillStyle = rindGrad;
    ctx.beginPath();
    ctx.arc(0, 0, bowlR * 0.86, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();

    // Cut citrus pith & juicy pulp rim visible along the equator
    ctx.fillStyle = isLime ? '#ecfccb' : '#fef9c3';
    ctx.beginPath();
    ctx.ellipse(0, 0, bowlR * 0.84, 5.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isLime ? '#a3e635' : '#fde047';
    ctx.beginPath();
    ctx.ellipse(0, 0, bowlR * 0.72, 3.8 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Lower Perforated Stainless-Steel Bowl & Lower Handle
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    // Lower handle extending to right
    ctx.fillStyle = steelHandle;
    ctx.beginPath();
    ctx.moveTo(bowlCx + bowlR * 0.75, bowlCy - 2 * scale);
    ctx.quadraticCurveTo(bowlCx + bowlR + 36 * scale, bowlCy + 2 * scale, bowlCx + bowlR + 72 * scale, bowlCy + 9 * scale);
    ctx.quadraticCurveTo(bowlCx + bowlR + 78 * scale, bowlCy + 13 * scale, bowlCx + bowlR + 71 * scale, bowlCy + 17 * scale);
    ctx.quadraticCurveTo(bowlCx + bowlR + 32 * scale, bowlCy + 11 * scale, bowlCx + bowlR * 0.65, bowlCy + 9 * scale);
    ctx.closePath();
    ctx.fill();

    // Lower hemispherical perforated bowl
    ctx.fillStyle = steelBowl;
    ctx.beginPath();
    ctx.arc(bowlCx, bowlCy, bowlR, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();

    // Polished rolled stainless rim lip
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#e8eef4';
    ctx.beginPath();
    ctx.roundRect(bowlCx - bowlR - 3 * scale, bowlCy - 3.5 * scale, (bowlR + 3 * scale) * 2, 5.5 * scale, 3);
    ctx.fill();

    // Perforation drainage holes on bottom of stainless bowl
    ctx.fillStyle = '#1b1e23';
    [-10, -3, 4, 10].forEach((hx) => {
      ctx.beginPath();
      ctx.ellipse(bowlCx + hx * scale, bowlCy + bowlR * 0.76, 2.2 * scale, 1.3 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // 4. Upper Articulated Hinged Presser Dome & Lever Handle (pivots down smoothly when pressing!)
    ctx.save();
    ctx.translate(pivotX, pivotY);
    // Open angle = -0.62 rad (~35° up), Fully squeezed angle = -0.04 rad (clamped shut!)
    const leverAngle = -0.62 + squeeze * 0.58;
    ctx.rotate(leverAngle);

    const localBowlX = bowlCx - pivotX;
    // Upper stainless presser dome
    const domeGrad = ctx.createLinearGradient(localBowlX - bowlR * 0.8, -16 * scale, localBowlX + bowlR * 0.8, 4 * scale);
    domeGrad.addColorStop(0, '#444a52');
    domeGrad.addColorStop(0.35, '#f2f6fa');
    domeGrad.addColorStop(0.7, '#89929d');
    domeGrad.addColorStop(1, '#32373e');
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(localBowlX, 0, bowlR * 0.84, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();

    // Upper stainless lever handle arm
    const upperArm = ctx.createLinearGradient(0, -10 * scale, 0, 4 * scale);
    upperArm.addColorStop(0, '#ffffff');
    upperArm.addColorStop(0.45, '#b6bfc9');
    upperArm.addColorStop(1, '#474e57');
    ctx.fillStyle = upperArm;
    ctx.beginPath();
    ctx.moveTo(-4 * scale, -4 * scale);
    ctx.lineTo(localBowlX + bowlR + 74 * scale, -9 * scale);
    ctx.quadraticCurveTo(localBowlX + bowlR + 80 * scale, -5 * scale, localBowlX + bowlR + 73 * scale, 1 * scale);
    ctx.lineTo(-4 * scale, 4 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 5. Steel Hinge Bracket & Rivet Pin on Left
    ctx.fillStyle = '#a8b1bc';
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 6.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2d3238';
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 2.6 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawStrainScene(ctx, m, state, scale) {
    const pouring = state.isStraining;
    const tilt = pouring ? 1.36 : 0.44;
    const sx = m.cx + 78 * scale;
    const sy = m.topY - 78 * scale;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-tilt);

    const metal = ctx.createLinearGradient(-36 * scale, 0, 36 * scale, 0);
    metal.addColorStop(0, '#23272c');
    metal.addColorStop(0.28, '#f0f5fa');
    metal.addColorStop(0.55, '#68707a');
    metal.addColorStop(0.84, '#c0c8d2');
    metal.addColorStop(1, '#1e2126');

    ctx.beginPath();
    ctx.moveTo(-37 * scale, -56 * scale);
    ctx.lineTo(37 * scale, -56 * scale);
    ctx.lineTo(26 * scale, 58 * scale);
    ctx.lineTo(-26 * scale, 58 * scale);
    ctx.closePath();
    ctx.fillStyle = metal;
    ctx.fill();

    // Matte champagne-bronze Hawthorne Strainer
    const brass = ctx.createLinearGradient(-38 * scale, 0, 38 * scale, 0);
    brass.addColorStop(0, '#5a4e3e');
    brass.addColorStop(0.4, '#e6d5b6');
    brass.addColorStop(1, '#4a4033');
    ctx.fillStyle = brass;
    ctx.beginPath();
    ctx.roundRect(-39 * scale, -63 * scale, 78 * scale, 9 * scale, 4.5 * scale);
    ctx.fill();
    ctx.restore();

    if (pouring) {
      const colors = computeLiquidColors(state.shakerLayers.length ? state.shakerLayers : state.vesselLayers);
      const startX = sx - 58 * scale;
      const startY = sy - 8 * scale;
      const endX = m.cx;
      const endY = m.innerBottomY - 12 * scale;
      this._drawLiquidStream(ctx, startX, startY, m.cx + 12 * scale, startY + 28 * scale, endX, endY, colors.stream, 6.8 * scale);
    }
  }

  _drawMixerPourScene(ctx, m, state, scale) {
    const ing = INGREDIENTS[state.activeMixer];
    if (!ing) return;

    const pouring = state.isPouringMixer;
    const bx = m.cx + 84 * scale;
    const by = m.topY - 76 * scale;
    this._draw3DBottle(ctx, bx, by, pouring ? -2.06 : -0.64, ing, scale * 0.92);

    if (pouring) {
      const startX = bx - 54 * scale;
      const startY = by + 18 * scale;
      const endX = m.cx + 4 * scale;
      const endY = m.innerBottomY - 18 * scale;
      this._drawLiquidStream(ctx, startX, startY, m.cx + 14 * scale, startY + 22 * scale, endX, endY, ing.hex, 5.8 * scale);
    }
  }

  _drawLiquidStream(ctx, x0, y0, cx, cy, x1, y1, color, width) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = width * 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();

    ctx.globalAlpha = 0.92;
    ctx.lineWidth = width;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.lineWidth = width * 0.26;
    ctx.stroke();
    ctx.restore();
  }

  _draw3DBottle(ctx, x, y, angle, ing, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    const rgb = hexToRgb(ing.bottleColor);
    const bodyGrad = ctx.createLinearGradient(-22 * scale, 0, 22 * scale, 0);
    bodyGrad.addColorStop(0.0, rgbaStr({ r: rgb.r * 0.36, g: rgb.g * 0.36, b: rgb.b * 0.36 }, 0.96));
    bodyGrad.addColorStop(0.24, rgbaStr({ r: Math.min(255, rgb.r + 50), g: Math.min(255, rgb.g + 50), b: Math.min(255, rgb.b + 50) }, 0.95));
    bodyGrad.addColorStop(0.5, rgbaStr(rgb, 0.94));
    bodyGrad.addColorStop(0.84, rgbaStr({ r: rgb.r * 0.62, g: rgb.g * 0.62, b: rgb.b * 0.62 }, 0.96));
    bodyGrad.addColorStop(1.0, rgbaStr({ r: rgb.r * 0.28, g: rgb.g * 0.28, b: rgb.b * 0.28 }, 0.98));

    const bPath = new Path2D();
    bPath.moveTo(-21 * scale, 66 * scale);
    bPath.lineTo(-21 * scale, -12 * scale);
    bPath.bezierCurveTo(-21 * scale, -30 * scale, -8 * scale, -36 * scale, -7.5 * scale, -44 * scale);
    bPath.lineTo(-7.5 * scale, -66 * scale);
    bPath.lineTo(7.5 * scale, -66 * scale);
    bPath.lineTo(7.5 * scale, -44 * scale);
    bPath.bezierCurveTo(8 * scale, -36 * scale, 21 * scale, -30 * scale, 21 * scale, -12 * scale);
    bPath.lineTo(21 * scale, 66 * scale);
    bPath.quadraticCurveTo(21 * scale, 72 * scale, 15 * scale, 72 * scale);
    bPath.lineTo(-15 * scale, 72 * scale);
    bPath.quadraticCurveTo(-21 * scale, 72 * scale, -21 * scale, 66 * scale);
    bPath.closePath();

    ctx.fillStyle = bodyGrad;
    ctx.fill(bPath);

    ctx.save();
    ctx.clip(bPath);
    const gl = ctx.createLinearGradient(-18 * scale, 0, -6 * scale, 0);
    gl.addColorStop(0, 'rgba(255,255,255,0)');
    gl.addColorStop(0.5, 'rgba(255,255,255,0.42)');
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(-18 * scale, -64 * scale, 12 * scale, 134 * scale);
    ctx.restore();

    const brass = ctx.createLinearGradient(-8 * scale, 0, 8 * scale, 0);
    brass.addColorStop(0, '#5a4e3e');
    brass.addColorStop(0.4, '#e6d5b6');
    brass.addColorStop(1, '#4c4133');
    ctx.fillStyle = brass;
    ctx.fillRect(-8 * scale, -66 * scale, 16 * scale, 12 * scale);
    ctx.fillStyle = '#1b1918';
    ctx.fillRect(-6 * scale, -72 * scale, 12 * scale, 7 * scale);
    ctx.fillStyle = brass;
    ctx.fillRect(-2.5 * scale, -84 * scale, 5 * scale, 13 * scale);

    ctx.fillStyle = ing.labelColor;
    ctx.beginPath();
    ctx.roundRect(-17 * scale, 2 * scale, 34 * scale, 40 * scale, 3);
    ctx.fill();
    ctx.fillStyle = ing.accent;
    ctx.fillRect(-12 * scale, 11 * scale, 24 * scale, 2 * scale);
    ctx.fillRect(-8 * scale, 32 * scale, 16 * scale, 1.5 * scale);

    ctx.restore();
  }

  _drawGarnishes(ctx, m, type, garnishes, liqTopY, scale) {
    const { cx, topY, topW } = m;

    if (garnishes.includes('salt_rim')) {
      ctx.save();
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI;
        const sx = cx + Math.cos(a) * (topW / 2);
        const sy = topY + Math.sin(a) * 6.5 * scale + Math.sin(i * 19) * 1.6;
        const r = (0.9 + (i % 3) * 0.55) * scale;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(236, 244, 248, 0.72)';
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (garnishes.includes('lime_wheel')) {
      ctx.save();
      const lx = cx + topW * 0.44;
      const ly = topY + 2 * scale;
      ctx.translate(lx, ly);
      ctx.rotate(0.32);
      const r = 22 * scale;

      ctx.shadowColor = 'rgba(0,0,0,0.48)';
      ctx.shadowBlur = 9;
      ctx.shadowOffsetY = 3;

      const rind = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
      rind.addColorStop(0, '#5a8c1c');
      rind.addColorStop(1, '#2f4b14');
      ctx.fillStyle = rind;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#e7f2d2';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const segGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 0.78);
        segGrad.addColorStop(0, '#b8d974');
        segGrad.addColorStop(0.65, '#78a832');
        segGrad.addColorStop(1, '#486b18');
        ctx.fillStyle = segGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r * 0.76, a + 0.08, a + Math.PI / 4 - 0.08);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.28, r * 0.34, r * 0.16, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (garnishes.includes('mint_sprig')) {
      ctx.save();
      const mx = cx - topW * 0.16;
      const my = Math.min(topY + 12 * scale, liqTopY);
      ctx.translate(mx, my);
      ctx.shadowColor = 'rgba(0,0,0,0.46)';
      ctx.shadowBlur = 7;

      ctx.strokeStyle = '#1f5432';
      ctx.lineWidth = 2.4 * scale;
      ctx.beginPath();
      ctx.moveTo(0, 14 * scale);
      ctx.quadraticCurveTo(-4 * scale, -10 * scale, -8 * scale, -30 * scale);
      ctx.stroke();

      const leaves = [
        { x: -4, y: -4, rx: 13, ry: 6.5, rot: -0.62 },
        { x: 5, y: -11, rx: 14, ry: 7, rot: 0.44 },
        { x: -10, y: -19, rx: 13, ry: 6.5, rot: -0.82 },
        { x: -1, y: -25, rx: 11, ry: 5.8, rot: 0.28 },
        { x: -10, y: -32, rx: 10, ry: 5.2, rot: -0.38 },
      ];
      leaves.forEach((l) => {
        ctx.save();
        ctx.translate(l.x * scale, l.y * scale);
        ctx.rotate(l.rot);
        const lg = ctx.createLinearGradient(-l.rx * scale, -l.ry * scale, l.rx * scale, l.ry * scale);
        lg.addColorStop(0, '#5a9c68');
        lg.addColorStop(0.5, '#2b6b3e');
        lg.addColorStop(1, '#183f25');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.ellipse(0, 0, l.rx * scale, l.ry * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
    }

    if (garnishes.includes('rosemary')) {
      ctx.save();
      const rx = cx - topW * 0.22;
      const ry = topY - 4 * scale;
      ctx.translate(rx, ry);
      ctx.rotate(-0.22);
      ctx.shadowColor = 'rgba(0,0,0,0.42)';
      ctx.shadowBlur = 5;

      ctx.strokeStyle = '#3a4f24';
      ctx.lineWidth = 2.4 * scale;
      ctx.beginPath();
      ctx.moveTo(0, 34 * scale);
      ctx.lineTo(0, -34 * scale);
      ctx.stroke();

      for (let i = -30; i <= 20; i += 5) {
        const ng = ctx.createLinearGradient(0, i * scale, 10 * scale, (i - 8) * scale);
        ng.addColorStop(0, '#3a4f24');
        ng.addColorStop(1, '#6f8f45');
        ctx.strokeStyle = ng;
        ctx.lineWidth = 1.9 * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, i * scale);
        ctx.lineTo(-10 * scale, (i - 8) * scale);
        ctx.moveTo(0, i * scale);
        ctx.lineTo(10 * scale, (i - 8) * scale);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (garnishes.includes('orange_twist')) {
      ctx.save();
      const ox = cx - topW * 0.34;
      const oy = topY + 2 * scale;
      ctx.shadowColor = 'rgba(0,0,0,0.48)';
      ctx.shadowBlur = 8;

      const peelGrad = ctx.createLinearGradient(ox - 16 * scale, oy - 18 * scale, ox + 16 * scale, oy + 10 * scale);
      peelGrad.addColorStop(0, '#e38740');
      peelGrad.addColorStop(0.45, '#c75c1c');
      peelGrad.addColorStop(1, '#7a310e');
      ctx.strokeStyle = peelGrad;
      ctx.lineWidth = 7.5 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ox - 8 * scale, oy + 8 * scale);
      ctx.bezierCurveTo(ox - 18 * scale, oy - 16 * scale, ox + 14 * scale, oy - 24 * scale, ox + 16 * scale, oy + 2 * scale);
      ctx.stroke();

      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(248, 224, 194, 0.65)';
      ctx.lineWidth = 2.2 * scale;
      ctx.stroke();
      ctx.restore();
    }

    if (garnishes.includes('cherry')) {
      ctx.save();
      const px = cx + 10 * scale;
      const py = Math.min(topY + 14 * scale, liqTopY - 2 * scale);
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 6;

      const pickGrad = ctx.createLinearGradient(px - 24 * scale, py - 26 * scale, px + 26 * scale, py + 12 * scale);
      pickGrad.addColorStop(0, '#e6d5b6');
      pickGrad.addColorStop(0.5, '#9d8767');
      pickGrad.addColorStop(1, '#dfd0b4');
      ctx.strokeStyle = pickGrad;
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(px - 22 * scale, py - 24 * scale);
      ctx.lineTo(px + 26 * scale, py + 12 * scale);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(px - 24 * scale, py - 25 * scale, 4.5 * scale, 0, Math.PI * 2);
      ctx.stroke();

      const cg = ctx.createRadialGradient(px - 3.5 * scale, py - 3.5 * scale, 1, px, py, 10 * scale);
      cg.addColorStop(0, '#d64558');
      cg.addColorStop(0.38, '#8a121b');
      cg.addColorStop(0.75, '#4d060b');
      cg.addColorStop(1, '#220204');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(px, py, 9.5 * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.ellipse(px - 3.2 * scale, py - 3.5 * scale, 2.6 * scale, 1.4 * scale, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

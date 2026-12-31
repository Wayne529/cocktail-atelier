/**
 * Cocktail Atelier — Precision Three.js PBR 3D Rendering Engine (v2)
 * - Professional matte-black silicone bartender bar spill mat with raised nubs
 * - 4 crystal-clear transparent glassware styles: Rocks, Highball, Coupe, Copa Balloon
 * - Exact mathematical inner-cavity liquid fitting (zero gaps, zero bleed-through)
 * - Real 3D Object3D world-space spout/rim/hole anchors for 100% aligned pouring streams
 * - Bright gleaming brushed 304 stainless-steel shaker & hinged manual citrus squeezer
 * - Large hand-carved clear King-Cube ice blocks
 */

import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { INGREDIENTS } from './recipes.js';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/**
 * Real-time physical density-layering & optical color engine:
 * - Unshaken / unstirred build drinks physically stratify LIVE as each ingredient is poured,
 *   ordered by real density (Grenadine sinks to bottom -> Orange Juice -> Citrus/Clear -> Blue Curacao floats on top)!
 * - Shaken or stirred drinks blend cleanly into a homogeneous cocktail.
 */
export function computeLiquidColors(layers, isHomogeneous = false) {
  if (!layers || layers.length === 0) {
    return {
      color: new THREE.Color().setHex(0xeef6fa, THREE.SRGBColorSpace),
      bottomColor: new THREE.Color().setHex(0xd8e8f0, THREE.SRGBColorSpace),
      emissiveColor: new THREE.Color().setHex(0x20262a, THREE.SRGBColorSpace),
      strata: null,
      strataKey: 'empty',
      streamHex: 0xeef6fa,
      hasSink: false,
      sinkRatio: 0,
      carbonated: false,
      hasCitrus: false,
      totalMl: 0,
      opacity: 0.45,
      roughness: 0.08,
    };
  }

  let totalMl = 0;
  let pigmentWeightSum = 0;
  let r = 0, g = 0, b = 0;
  let sinkMl = 0;
  let sinkRgb = null;
  let carbonated = false;
  let hasCitrus = false;
  let clearMl = 0;

  const COLORLESS_IDS = new Set(['gin', 'white_rum', 'tequila', 'vodka', 'simple_syrup', 'soda_water', 'tonic_water']);
  // Fresh lemon/lime juice & Cointreau are translucent pale citrus and do NOT form opaque yellow density layers
  const NON_STRATIFYING_IDS = new Set(['lemon_juice', 'lime_juice', 'cointreau']);

  // Check if any strong non-citrus pigment is present (e.g. blue_curacao, campari, bourbon, orange_juice, grenadine)
  const hasStrongPigment = layers.some((item) => {
    const ing = INGREDIENTS[item.ingredient];
    return ing && item.amount > 0 && !COLORLESS_IDS.has(ing.id) && !NON_STRATIFYING_IDS.has(ing.id);
  });

  // Merge same-ingredient pours & compute real physical layer bands
  const merged = new Map();
  for (const item of layers) {
    const ing = INGREDIENTS[item.ingredient];
    if (!ing || item.amount <= 0) continue;
    totalMl += item.amount;
    if (ing.carbonated) carbonated = true;
    if (ing.category === 'citrus' || ing.id === 'orange_juice') hasCitrus = true;

    merged.set(ing.id, (merged.get(ing.id) || 0) + item.amount);

    const rgb = hexToRgb(ing.hex);
    const isColorless = COLORLESS_IDS.has(ing.id);
    const isPaleCitrus = NON_STRATIFYING_IDS.has(ing.id);
    if (isColorless) clearMl += item.amount;

    if (ing.sinks) {
      sinkMl += item.amount;
      sinkRgb = rgb;
    } else {
      // Pale translucent lemon/lime juice NEVER shifts the hue of colored cocktails;
      // in clear-spirit drinks (Margarita/Mojito) it only adds authentic pale translucent citrus cloudiness.
      const pigmentWeight = isColorless
        ? item.amount * 0.06
        : isPaleCitrus
        ? item.amount * (hasStrongPigment ? 0.02 : 0.75)
        : item.amount * 1.5;
      r += rgb.r * pigmentWeight;
      g += rgb.g * pigmentWeight;
      b += rgb.b * pigmentWeight;
      pigmentWeightSum += pigmentWeight;
    }
  }

  const baseRgb = pigmentWeightSum > 0
    ? { r: r / pigmentWeightSum, g: g / pigmentWeightSum, b: b / pigmentWeightSum }
    : (sinkRgb || { r: 230, g: 242, b: 248 });

  const color = new THREE.Color().setRGB(baseRgb.r / 255, baseRgb.g / 255, baseRgb.b / 255, THREE.SRGBColorSpace);
  const bottomColor = sinkRgb && sinkMl > 0
    ? new THREE.Color().setRGB(sinkRgb.r / 255, sinkRgb.g / 255, sinkRgb.b / 255, THREE.SRGBColorSpace)
    : color.clone().multiplyScalar(0.58);
  const emissiveColor = color.clone().multiplyScalar(0.22);

  // Build LIVE multi-stop density strata during pouring whenever >= 2 distinct colored layers exist!
  let strata = null;
  let strataKey = 'single';

  if (!isHomogeneous) {
    // Physical vertical ordering (0 = heaviest bottom, 4 = lightest top float)
    const LAYER_ORDER = {
      grenadine: 0,
      sweet_vermouth: 1,
      campari: 1,
      orange_juice: 2,
      bourbon: 2,
      lime_juice: 3,
      lemon_juice: 3,
      cointreau: 3,
      blue_curacao: 4,
    };

    const coloredBands = [];
    for (const [id, ml] of merged.entries()) {
      if (COLORLESS_IDS.has(id) || NON_STRATIFYING_IDS.has(id) || ml <= 0.5) continue;
      const ing = INGREDIENTS[id];
      const rgb = hexToRgb(ing.hex);
      coloredBands.push({
        id,
        ml,
        order: LAYER_ORDER[id] !== undefined ? LAYER_ORDER[id] : 2.5,
        color: new THREE.Color().setRGB(rgb.r / 255, rgb.g / 255, rgb.b / 255, THREE.SRGBColorSpace),
      });
    }

    if (coloredBands.length >= 2) {
      coloredBands.sort((a, b) => a.order - b.order);
      // Give each present colored band visible proportional thickness (min 16% so even a 15ml grenadine/curacao pour shows clearly!)
      const rawTotal = coloredBands.reduce((s, b) => s + Math.max(18, b.ml), 0);
      const stops = [];
      let cursor = 0;

      for (let i = 0; i < coloredBands.length; i++) {
        const band = coloredBands[i];
        const frac = Math.max(18, band.ml) / rawTotal;
        const start = cursor;
        const end = i === coloredBands.length - 1 ? 1.0 : cursor + frac;
        const mid = (start + end) * 0.5;

        // Slight solid core within each band + organic soft boundary transition to neighbor
        if (i === 0) {
          stops.push({ t: 0.0, c: band.color.clone().multiplyScalar(0.88) });
          stops.push({ t: Math.min(0.95, start + frac * 0.62), c: band.color });
        } else if (i === coloredBands.length - 1) {
          stops.push({ t: Math.max(0.05, start + frac * 0.35), c: band.color });
          stops.push({ t: 1.0, c: band.color.clone().multiplyScalar(1.06) });
        } else {
          stops.push({ t: start + frac * 0.28, c: band.color });
          stops.push({ t: end - frac * 0.28, c: band.color });
        }

        // Authentic optical violet transition zone when Red (grenadine) meets Blue (blue_curacao) directly!
        if (
          i < coloredBands.length - 1 &&
          band.id === 'grenadine' &&
          coloredBands[i + 1].id === 'blue_curacao'
        ) {
          stops.push({ t: end, c: new THREE.Color().setHex(0x5b1cc2, THREE.SRGBColorSpace) });
        }
        void mid;
        cursor = end;
      }

      strata = stops;
      strataKey = coloredBands.map((b) => `${b.id}:${Math.round(b.ml)}`).join('|');
    }
  }

  const clarity = totalMl > 0 ? clearMl / totalMl : 0.7;
  const isMostlyClear = clarity > 0.78 && !strata && !merged.has('blue_curacao') && sinkMl === 0;
  const opacity = strata
    ? 0.93
    : isMostlyClear
    ? clamp(0.62 - clarity * 0.25, 0.36, 0.58)
    : clamp(0.94 - clarity * 0.14, 0.80, 0.94);
  const roughness = hasCitrus ? 0.18 : 0.09;

  return {
    color,
    bottomColor,
    emissiveColor,
    strata,
    strataKey,
    streamHex: (Math.round(baseRgb.r) << 16) | (Math.round(baseRgb.g) << 8) | Math.round(baseRgb.b),
    hasSink: !!(sinkRgb && sinkMl > 0),
    sinkRatio: totalMl > 0 ? Math.min(0.48, (sinkMl / totalMl) * 1.9) : 0,
    carbonated,
    hasCitrus,
    totalMl,
    opacity,
    roughness,
  };
}

function createCitrusTexture(isLime = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const cx = 128, cy = 128, r = 122;

  ctx.fillStyle = isLime ? '#3d6818' : '#ca8a04';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isLime ? '#eef5d8' : '#fef9c3';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, r * 0.82);
    if (isLime) {
      g.addColorStop(0, '#d4ef92');
      g.addColorStop(0.65, '#84b838');
      g.addColorStop(1, '#55801e');
    } else {
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.65, '#facc15');
      g.addColorStop(1, '#ca8a04');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r * 0.81, a + 0.05, a + (Math.PI * 2) / 10 - 0.05);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = isLime ? '#eef5d8' : '#fef9c3';
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCausticTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  g.addColorStop(0.45, 'rgba(255, 255, 255, 0.25)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

/** Procedural editorial craft liquor bottle label texture with real spirit name & ABV */
function createBottleLabelTexture(ing) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = ing.labelColor || '#f4eee4';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle fine paper grain border
  const isDark = ing.labelColor && parseInt(ing.labelColor.slice(1, 3), 16) < 90;
  const ink = isDark ? '#ede4d3' : '#1f1a16';
  const accent = ing.accent || '#b59768';

  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 476, 220);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 28, 456, 200);

  ctx.fillStyle = accent;
  ctx.font = '600 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('L’ATELIER CRAFT RESERVE', 256, 68);

  ctx.fillStyle = ink;
  ctx.font = '700 38px Georgia, serif';
  ctx.fillText((ing.en || ing.name).toUpperCase(), 256, 128);

  ctx.fillStyle = ink;
  ctx.font = '500 22px "Songti SC", "Noto Serif SC", serif';
  ctx.fillText(ing.name, 256, 168);

  ctx.fillStyle = accent;
  ctx.font = '600 16px ui-monospace, monospace';
  const sub = ing.abv > 0 ? `${ing.abv}% ALC/VOL  ·  700ML` : 'ARTISAN MIXER  ·  SMALL BATCH';
  ctx.fillText(sub, 256, 206);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Procedural beveled handle geometry for realistic contoured stainless steel squeezer arms */
function createContouredHandleGeo(length, height, depth) {
  const shape = new THREE.Shape();
  const r = height * 0.48;
  shape.moveTo(0, -r);
  shape.lineTo(length - r, -r * 0.85);
  shape.quadraticCurveTo(length + r * 0.4, 0, length - r, r * 0.85);
  shape.lineTo(0, r);
  shape.quadraticCurveTo(-r * 0.6, 0, 0, -r);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: depth,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 4,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/** Procedural chamfered clear crystal King-Cube ice geometry (smooth sparkling bevels!) */
function createChamferedIceGeo(size) {
  const half = size * 0.42;
  const r = size * 0.08;
  const shape = new THREE.Shape();
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);

  const depth = size * 0.72;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: size * 0.13,
    bevelSize: size * 0.08,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

/** Procedural horizontal lathe-brushed 304 stainless steel texture for realistic metallic grain */
function createBrushedSteelTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = 96 + Math.floor(Math.random() * 68);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  return tex;
}

/**
 * Photographic 1024x512 Equirectangular Studio-Bar Reflection Map fed through PMREMGenerator.
 * Creates authentic, unmistakable brushed 304 stainless-steel chrome reflections:
 * razor-sharp bright white softbox streaks right next to deep dark-chrome reflection valleys,
 * cool silver transitions, and warm amber bar-shelf bounce — ZERO plastic look!
 */
function buildCraftBarEnvMap(renderer) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  // 1. Vertical base: warm ceiling -> mid bar horizon -> dark counter floor
  const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
  vGrad.addColorStop(0.0, '#d8dee6');
  vGrad.addColorStop(0.24, '#5a6370');
  vGrad.addColorStop(0.46, '#22262d');
  vGrad.addColorStop(0.52, '#3a342e');
  vGrad.addColorStop(0.75, '#191715');
  vGrad.addColorStop(1.0, '#0d0c0b');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // 2. High-contrast alternating vertical metallic reflection bands (the signature of real steel!)
  const bands = [
    // [xCenter, width, color, alpha]
    [80, 90, '#dce4ee', 0.9],
    [155, 55, '#0c0e12', 0.92],   // sharp dark-chrome valley
    [225, 42, '#ffffff', 1.0],    // razor-bright primary specular streak
    [290, 95, '#9aa6b4', 0.82],   // cool brushed-steel silver mid-band
    [390, 60, '#12151b', 0.9],    // crisp dark reflection band
    [470, 56, '#f6f9fc', 0.95],   // bright front-center silver reflection (facing camera!)
    [535, 38, '#1a1e26', 0.85],   // narrow dark contrast rib
    [600, 72, '#cfd8e2', 0.88],   // clean silver sheen
    [705, 58, '#141210', 0.88],   // dark valley
    [790, 82, '#f0c48a', 0.82],   // warm amber bar-shelf reflection
    [890, 44, '#ffffff', 0.95],   // crisp rim highlight
    [965, 65, '#181c22', 0.88],
  ];

  for (const [cx, w, col, alpha] of bands) {
    const g = ctx.createLinearGradient(cx - w, 0, cx + w, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.35, col);
    g.addColorStop(0.65, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(cx - w, 28, w * 2, 340);
    ctx.restore();
  }

  // 3. Bright overhead studio softboxes (gives crisp metallic sheen on shaker lid & curved bevels)
  const topBox = ctx.createRadialGradient(512, 50, 20, 512, 50, 380);
  topBox.addColorStop(0, 'rgba(255, 255, 255, 1)');
  topBox.addColorStop(0.5, 'rgba(220, 230, 240, 0.55)');
  topBox.addColorStop(1, 'rgba(220, 230, 240, 0)');
  ctx.fillStyle = topBox;
  ctx.fillRect(0, 0, 1024, 180);

  const eqTex = new THREE.CanvasTexture(c);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const target = pmrem.fromEquirectangular(eqTex);
  eqTex.dispose();
  pmrem.dispose();
  return target.texture;
}

/** Procedural fine-veined fresh mint leaf texture (luminous translucent botanical green, zero dark edges) */
function createMintLeafTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, '#367c46');
  g.addColorStop(0.5, '#4c9c5c');
  g.addColorStop(1, '#72bf7b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Central midrib & delicate branching botanical veins
  ctx.strokeStyle = 'rgba(175, 224, 155, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 256);
  ctx.lineTo(128, 12);
  ctx.stroke();

  ctx.lineWidth = 2;
  for (let i = 1; i <= 6; i++) {
    const y = 235 - i * 33;
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(86, y - 10, 38, y - 28);
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(170, y - 10, 218, y - 28);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Procedural finely-curved pointed mint leaf geometry */
function createMintLeafGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.09, 0.05, 0.13, 0.16, 0.08, 0.28);
  shape.quadraticCurveTo(0.03, 0.35, 0, 0.38);
  shape.quadraticCurveTo(-0.03, 0.35, -0.08, 0.28);
  shape.bezierCurveTo(-0.13, 0.16, -0.09, 0.05, 0, 0);

  const geo = new THREE.ShapeGeometry(shape, 10);
  // Give the leaf a natural organic 3D arch & slight central cup fold!
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = -Math.pow(y * 1.4, 2) * 0.16 + Math.abs(x) * 0.28;
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Exact mathematical vessel definitions:
 * innerR(y) returns the exact inner glass cavity radius at height y.
 * Capacities are calibrated for real ice-displacement & melt dilution so finished drinks
 * sit generously near the rim (~82-90% full) just like craft bar photography!
 */
const VESSEL_SPECS = {
  rocks: {
    bottomY: 0.16,
    topY: 1.84,
    capacity: 112,
    innerR(y) {
      const t = clamp((y - 0.16) / (1.84 - 0.16), 0, 1);
      return 0.61 + (0.71 - 0.61) * t;
    },
    rimR: 0.73,
  },
  highball: {
    bottomY: 0.14,
    topY: 2.52,
    capacity: 172,
    innerR(y) {
      const t = clamp((y - 0.14) / (2.52 - 0.14), 0, 1);
      return 0.44 + (0.52 - 0.44) * t;
    },
    rimR: 0.54,
  },
  coupe: {
    bottomY: 1.38,
    topY: 2.18,
    capacity: 102,
    innerR(y) {
      const t = clamp((y - 1.38) / (2.18 - 1.38), 0, 1);
      return 0.14 + 0.72 * Math.pow(t, 0.46);
    },
    rimR: 0.88,
  },
  margarita: {
    bottomY: 1.24,
    topY: 2.34,
    capacity: 105,
    innerR(y) {
      const t = clamp((y - 1.24) / (2.34 - 1.24), 0, 1);
      // Iconic double-tiered Margarita glass: rounded lower well -> smooth flared step -> wide upper saucer rim
      const lowerWell = 0.14 + 0.25 * Math.pow(Math.min(1, t / 0.42), 0.55);
      const stepT = clamp((t - 0.36) / 0.26, 0, 1);
      const smoothStep = stepT * stepT * (3 - 2 * stepT);
      const upperFlare = 0.36 * smoothStep + 0.18 * Math.pow(Math.max(0, (t - 0.56) / 0.44), 0.85);
      return lowerWell + upperFlare;
    },
    rimR: 0.94,
  },
  martini: {
    bottomY: 1.32,
    topY: 2.36,
    capacity: 88,
    innerR(y) {
      const t = clamp((y - 1.32) / (2.36 - 1.32), 0, 1);
      // Iconic razor-clean inverted V-cone Martini cocktail glass
      return 0.055 + 0.855 * t;
    },
    rimR: 0.92,
  },
  copa: {
    bottomY: 1.10,
    topY: 2.58,
    capacity: 168,
    innerR(y) {
      const t = clamp((y - 1.10) / (2.58 - 1.10), 0, 1);
      const bulge = Math.sin(t * Math.PI * 0.76);
      return 0.18 + 0.66 * Math.pow(bulge, 0.68);
    },
    rimR: 0.64,
  },
  hurricane: {
    bottomY: 0.54,
    topY: 2.62,
    capacity: 174,
    innerR(y) {
      const t = clamp((y - 0.54) / (2.62 - 0.54), 0, 1);
      // Iconic tropical Hurricane hourglass: rounded lower bulb -> pinched waist -> flared tulip rim
      const bulb = 0.24 * Math.sin(Math.min(1, t / 0.55) * Math.PI);
      const waist = -0.10 * Math.exp(-Math.pow((t - 0.64) / 0.18, 2));
      const flare = 0.17 * Math.pow(Math.max(0, (t - 0.58) / 0.42), 1.65);
      return 0.36 + 0.08 * t + bulb + waist + flare;
    },
    rimR: 0.61,
  },
  poco: {
    bottomY: 0.88,
    topY: 2.54,
    capacity: 168,
    innerR(y) {
      const t = clamp((y - 0.88) / (2.54 - 0.88), 0, 1);
      // Graceful tall tulip bowl on slender stem
      const swell = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.82);
      const lipFlare = 0.08 * Math.pow(Math.max(0, (t - 0.75) / 0.25), 1.5);
      return 0.20 + 0.40 * swell + lipFlare;
    },
    rimR: 0.54,
  },
  flute: {
    bottomY: 0.90,
    topY: 2.66,
    capacity: 162,
    innerR(y) {
      const t = clamp((y - 0.90) / (2.66 - 0.90), 0, 1);
      // Sleek architectural tall stemmed flute/collins for crisp vertical layering
      const baseCurve = Math.pow(t, 0.34);
      return 0.16 + 0.26 * baseCurve + 0.06 * t;
    },
    rimR: 0.48,
  },
  shaker: {
    bottomY: 0.12,
    topY: 2.24,
    capacity: 200,
    innerR(y) {
      const t = clamp((y - 0.12) / (2.24 - 0.12), 0, 1);
      return 0.39 + (0.54 - 0.39) * t;
    },
    rimR: 0.56,
  },
};

const MAT_TOP_Y = 0.088;

export const BAR_THEMES = [
  { id: 'cedar', name: '暖木威士忌吧', en: 'Speakeasy Cedar', url: './assets/bar-bg.jpg', amb: 0xfff1dc, key: 0xfff6e8, rim: 0xeef6ff },
  { id: 'tokyo', name: '极简黑曜影棚', en: 'Obsidian Studio', url: './assets/bar-bg-tokyo.jpg?v=minimal2', amb: 0xf0f2f6, key: 0xffffff, rim: 0xdce8f8 },
  { id: 'paris', name: '暖金微醺暗房', en: 'Amber Atelier', url: './assets/bar-bg-paris.jpg?v=minimal2', amb: 0xfff0d8, key: 0xffe9c8, rim: 0xf4e4cc },
  { id: 'coastal', name: '午夜靛蓝画廊', en: 'Midnight Indigo', url: './assets/bar-bg-coastal.jpg?v=minimal2', amb: 0xdce8ff, key: 0xf0f6ff, rim: 0x9bc8ff },
];

export const SHOWCASE_LIGHTS = [
  { id: 'warm', name: '暖烛' },
  { id: 'neon', name: '霓虹' },
  { id: 'golden', name: '日落' },
  { id: 'spotlight', name: '追光' },
];

export const DYNAMIC_FX = [
  { id: 'bokeh', name: '流光' },
  { id: 'stardust', name: '星尘' },
  { id: 'rain', name: '微雨' },
  { id: 'none', name: '静谧' },
];

export const CHEERS_FESTIVALS = [
  { id: 'ny', name: '跨年烟花', badge: '跨年干杯纪念' },
  { id: 'xmas', name: '圣诞飘雪', badge: '圣诞干杯纪念' },
  { id: 'valentine', name: '浪漫玫瑰', badge: '微醺浪漫干杯' },
  { id: 'bday', name: '生日礼花', badge: '生日干杯纪念' },
  { id: 'bar', name: '经典吧台', badge: '今夜干杯纪念' },
];

export class BarRenderer3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.time = 0;
    this.waveAmp = 0;
    this.orbitAngle = 0;
    this.orbitTarget = 0;
    this._lastLiqKey = '';

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.environment = buildCraftBarEnvMap(this.renderer);

    // Editorial cocktail camera angle
    this.camera = new THREE.PerspectiveCamera(35, 390 / 460, 0.1, 40);
    this.camera.position.set(0, 2.35, 7.1);
    this.camera.lookAt(0, 1.32, 0);

    this.lemonTex = createCitrusTexture(false);
    this.limeTex = createCitrusTexture(true);
    this.mintLeafTex = createMintLeafTexture();
    this.causticTex = createCausticTexture();
    this.brushedTex = createBrushedSteelTexture();
    this.bottleLabelCache = new Map();

    this._bgTexCache = new Map();
    this.currentThemeId = 'cedar';

    this._setupLights();
    this.setBarTheme('cedar');
    this._setupSiliconeBarMat();
    this._setupVessels();
    this._setupLiquidAndFoam();
    this._setupIceAndBubbles();
    this._setupIceTongs();
    this._setupJiggerAndSqueezer();
    this._setupBottleAndBarSpoon();
    this._setupGarnishGroup();
    this._setupStreamAndParticles();
    this._setupShowcaseFX();
    this._setupFriendCheersGroup();
    this._setupCoffeeStation();
    this._setupBakeryStation();

    this.currentVesselType = null;
    this.resize();
    this._loadBlenderModels();
  }

  /**
   * Asynchronously upgrades garnishes, bar tools, and cut-crystal Rocks glass
   * with our sculpted Blender GLB hero assets while keeping instant procedural fallbacks.
   */
  _loadBlenderModels() {
    const loader = new GLTFLoader();
    const base = './assets/models/';

    const clearExcept = (group, keepSet = new Set()) => {
      for (const child of [...group.children]) {
        if (!keepSet.has(child)) group.remove(child);
      }
    };

    const tuneSteel = (root) => {
      root.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        obj.castShadow = true;
        const m = obj.material;
        if (m.metalness > 0.6) {
          m.metalness = 1.0;
          m.envMapIntensity = 1.65;
          m.roughness = Math.min(m.roughness, 0.22);
        }
      });
    };

    const tuneGarnish = (root) => {
      root.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        obj.renderOrder = 6;
        obj.material.envMapIntensity = 0.55;
      });
    };

    // 1. Botanical & Fruit Garnishes (Stage 1 Blender Pack)
    loader.load(`${base}mint_sprig.glb`, (gltf) => {
      const m = gltf.scene;
      tuneGarnish(m);
      m.scale.setScalar(1.04);
      clearExcept(this.garnishMeshes.mint_sprig);
      this.garnishMeshes.mint_sprig.add(m);
    });

    loader.load(`${base}lime_wheel.glb`, (gltf) => {
      const m = gltf.scene;
      tuneGarnish(m);
      m.scale.setScalar(1.22);
      m.rotation.set(0.14, 0.22, -0.18);
      const oldLime = this.garnishMeshes.lime_wheel;
      const wasVisible = oldLime.visible;
      const oldPos = oldLime.position.clone();
      this.garnishRoot.remove(oldLime);
      const holder = new THREE.Group();
      holder.visible = wasVisible;
      holder.position.copy(oldPos);
      holder.add(m);
      this.garnishRoot.add(holder);
      this.garnishMeshes.lime_wheel = holder;
    });

    loader.load(`${base}orange_twist.glb`, (gltf) => {
      const m = gltf.scene;
      tuneGarnish(m);
      m.scale.setScalar(1.18);
      clearExcept(this.garnishMeshes.orange_twist);
      this.garnishMeshes.orange_twist.add(m);
    });

    loader.load(`${base}cherry_pick.glb`, (gltf) => {
      const m = gltf.scene;
      tuneGarnish(m);
      m.traverse((o) => {
        if (o.isMesh && o.material && o.material.metalness > 0.6) {
          o.material.envMapIntensity = 1.6;
        }
      });
      m.scale.setScalar(1.32);
      m.rotation.z = 0.96;
      clearExcept(this.garnishMeshes.cherry);
      this.garnishMeshes.cherry.add(m);
    });

    loader.load(`${base}rosemary.glb`, (gltf) => {
      const m = gltf.scene;
      tuneGarnish(m);
      m.scale.setScalar(1.12);
      clearExcept(this.garnishMeshes.rosemary);
      this.garnishMeshes.rosemary.add(m);
    });

    // 2. Bar Tools (Stage 2 Blender Pack: Spiral Bar Spoon, Hinged Citrus Squeezer, Craft Bottle)
    loader.load(`${base}bar_spoon.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      clearExcept(this.barSpoon);
      this.barSpoon.add(m);
    });

    loader.load(`${base}citrus_squeezer.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      const upperNode = m.getObjectByName('SqueezerUpperPivot');
      const keep = new Set([this.squeezerDrainAnchor, this.citrusHalfGroup, this.squeezerUpperPivot].filter(Boolean));
      clearExcept(this.squeezerGroup, keep);
      if (upperNode && this.squeezerUpperPivot) {
        clearExcept(this.squeezerUpperPivot);
        upperNode.position.set(0, 0, 0);
        this.squeezerUpperPivot.position.set(-0.355, 0.02, 0);
        this.squeezerUpperPivot.add(upperNode);
      }
      this.squeezerGroup.add(m);
    });

    loader.load(`${base}craft_bottle.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      m.traverse((obj) => {
        if (!obj.isMesh) return;
        if (obj.name.includes('BottleGlassBody')) {
          obj.material = this.bottleGlassMat;
        } else if (obj.name.includes('BottleLabel')) {
          obj.visible = false; // Use our dynamic canvas label wrapped flush around the Blender bottle!
        }
      });
      // Keep dynamic label mesh & exact spout anchor
      const labelMesh = this.bottleGroup.children.find((c) => c.isMesh && c.material === this.bottleLabelMat);
      const keep = new Set([this.bottleSpoutAnchor, labelMesh].filter(Boolean));
      clearExcept(this.bottleGroup, keep);
      if (labelMesh) {
        labelMesh.scale.set(1.21, 1.0, 1.21);
        labelMesh.position.y = 0.60;
      }
      this.bottleGroup.add(m);
    });

    // 3. Edo Kiriko Cut-Crystal Faceted Rocks Glass (Stage 3 Blender Pack)
    loader.load(`${base}cut_crystal_rocks.glb`, (gltf) => {
      const m = gltf.scene;
      const clearCrystal = this._createClearCrystalMaterial();
      const facetCrystal = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.17,
        roughness: 0.022,
        metalness: 0.12,
        reflectivity: 1.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        envMapIntensity: 3.1,
        flatShading: true,
        side: THREE.FrontSide,
        depthWrite: false,
      });
      m.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = true;
        obj.renderOrder = 8;
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((mat) =>
            mat.name.includes('Facets') ? facetCrystal : clearCrystal
          );
        } else {
          obj.material = obj.material?.name?.includes('Facets') ? facetCrystal : clearCrystal;
        }
      });
      // Keep luminous rim ring & thick optical base disc; replace procedural shell & ribs with Blender cut-crystal!
      const rocks = this.vessels.rocks;
      const keep = new Set(rocks.children.filter((c) => c.geometry?.type === 'TorusGeometry' || c.renderOrder === 2));
      clearExcept(rocks, keep);
      rocks.add(m);
    });

    // 4. Tier-1 Hero Bar Tools (Ice Tongs, Bell Jigger, Hawthorne Shaker, Sculpted Citrus Half)
    loader.load(`${base}ice_tongs.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      const leftNode = m.getObjectByName('TongsArmLeft');
      const rightNode = m.getObjectByName('TongsArmRight');
      const keep = new Set([this.tongLeftArm, this.tongRightArm, this.tongsIceMesh].filter(Boolean));
      clearExcept(this.tongsGroup, keep);
      if (leftNode && this.tongLeftArm) {
        clearExcept(this.tongLeftArm);
        leftNode.position.set(0, 0, 0);
        this.tongLeftArm.add(leftNode);
      }
      if (rightNode && this.tongRightArm) {
        clearExcept(this.tongRightArm);
        rightNode.position.set(0, 0, 0);
        this.tongRightArm.add(rightNode);
      }
      this.tongsGroup.add(m);
    });

    loader.load(`${base}bell_jigger.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      m.scale.set(1.0, 1.38 / 1.465, 1.0); // Match exact jiggerRimAnchor y=1.38
      const cupCrystal = new THREE.MeshPhysicalMaterial({
        color: 0xf4f8fc,
        transparent: true,
        opacity: 0.24,
        roughness: 0.04,
        metalness: 0.12,
        clearcoat: 1.0,
        envMapIntensity: 2.4,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      m.traverse((obj) => {
        if (obj.isMesh && obj.name.includes('JiggerUpperCup')) {
          obj.material = cupCrystal;
          obj.renderOrder = 8;
        }
      });
      const keep = new Set([this.jiggerRimAnchor, this.jiggerTargetRing, this.jiggerLiqMesh].filter(Boolean));
      clearExcept(this.jiggerGroup, keep);
      this.jiggerGroup.add(m);
    });

    loader.load(`${base}hawthorne_shaker.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      const keep = new Set([this.shakerMouthAnchor].filter(Boolean));
      clearExcept(this.strainShakerGroup, keep);
      this.strainShakerGroup.add(m);
    });

    loader.load(`${base}citrus_half.glb`, (gltf) => {
      const m = gltf.scene;
      m.traverse((obj) => {
        if (!obj.isMesh) return;
        if (obj.name.includes('CitrusRind')) {
          obj.material = this.citrusRindMat;
        } else if (obj.name.includes('CitrusCutFace')) {
          obj.material = this.citrusCutMat;
        }
      });
      clearExcept(this.citrusHalfGroup);
      this.citrusHalfGroup.add(m);
    });

    // 5. 3D Dual-Glass Cheers Stage Pack (Marble & Brass Coasters, Glowing Amber Candle Votives, Ice Bucket)
    loader.load(`${base}cheers_stage.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      m.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        if (obj.name.includes('VotiveAmberGlass')) {
          obj.material.transparent = true;
          obj.material.opacity = 0.42;
          obj.material.depthWrite = false;
          obj.renderOrder = 7;
        } else if (obj.name.includes('CandleFlame')) {
          obj.material.emissive = new THREE.Color(0xffb84d);
          obj.material.emissiveIntensity = 2.6;
        }
      });
      if (this.cheersPropsGroup) {
        clearExcept(this.cheersPropsGroup);
        this.cheersPropsGroup.add(m);
      }
    });

    // 6. Specialty Barista Coffee Station Pack (Blender Sculpted)
    loader.load(`${base}espresso_machine.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      if (this.cafeMachineMeshSlot) {
        clearExcept(this.cafeMachineMeshSlot);
        this.cafeMachineMeshSlot.add(m);
      }
    });
    loader.load(`${base}coffee_grinder.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      if (this.cafeGrinderMeshSlot) {
        clearExcept(this.cafeGrinderMeshSlot);
        this.cafeGrinderMeshSlot.add(m);
      }
    });
    loader.load(`${base}portafilter.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      if (this.cafeGrindPfSlot) {
        clearExcept(this.cafeGrindPfSlot);
        this.cafeGrindPfSlot.add(m.clone());
      }
      if (this.cafeTampPfSlot) {
        clearExcept(this.cafeTampPfSlot);
        this.cafeTampPfSlot.add(m.clone());
      }
      if (this.cafeExtractPfSlot) {
        clearExcept(this.cafeExtractPfSlot);
        this.cafeExtractPfSlot.add(m.clone());
      }
    });
    loader.load(`${base}coffee_tamper.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      if (this.cafeTamperSlot) {
        clearExcept(this.cafeTamperSlot);
        this.cafeTamperSlot.add(m);
      }
    });
    loader.load(`${base}coffee_scale.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      if (this.cafeScaleSlot) {
        clearExcept(this.cafeScaleSlot);
        this.cafeScaleSlot.add(m);
      }
    });
    loader.load(`${base}milk_pitcher.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      if (this.cafePitcherSlot) {
        clearExcept(this.cafePitcherSlot);
        this.cafePitcherSlot.add(m);
      }
    });

    // 7. Artisan Bakery Station Pack (Oven, Ceramic Mixing Bowl, Rolling Pin, Scoring Lame)
    loader.load(`${base}bakery_oven.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      m.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        if (obj.name.includes('OvenGlass')) {
          obj.material.transparent = true;
          obj.material.opacity = 0.16;
          obj.material.depthWrite = false;
          obj.renderOrder = 9;
        } else if (obj.name.includes('HeatingTube')) {
          obj.material.emissive = new THREE.Color(0xff5a12);
          obj.material.emissiveIntensity = 1.6;
          this.ovenHeatMats.push(obj.material);
        }
      });
      if (this.bakeryOvenSlot) {
        clearExcept(this.bakeryOvenSlot);
        this.bakeryOvenSlot.add(m);
      }
    });
    loader.load(`${base}mixing_bowl.glb`, (gltf) => {
      const m = gltf.scene;
      if (this.bakeryBowlSlot) {
        clearExcept(this.bakeryBowlSlot);
        this.bakeryBowlSlot.add(m);
      }
    });
    loader.load(`${base}rolling_pin.glb`, (gltf) => {
      const m = gltf.scene;
      if (this.bakeryPinSlot) {
        clearExcept(this.bakeryPinSlot);
        this.bakeryPinSlot.add(m);
      }
    });
    loader.load(`${base}lame_knife.glb`, (gltf) => {
      const m = gltf.scene;
      tuneSteel(m);
      if (this.bakeryLameSlot) {
        clearExcept(this.bakeryLameSlot);
        this.bakeryLameSlot.add(m);
      }
    });
  }

  _fitBackgroundTexture() {
    if (!this.bgTexture) return;
    const img = this.bgTexture.image;
    if (!img || !img.width || !img.height) return;
    const canvasAspect = this.width / Math.max(1, this.height);
    const imgAspect = img.width / img.height;
    this.bgTexture.wrapS = THREE.ClampToEdgeWrapping;
    this.bgTexture.wrapT = THREE.ClampToEdgeWrapping;
    if (canvasAspect > imgAspect) {
      const scale = imgAspect / canvasAspect;
      this.bgTexture.repeat.set(1, scale);
      this.bgTexture.offset.set(0, (1 - scale) * 0.5);
    } else {
      const scale = canvasAspect / imgAspect;
      this.bgTexture.repeat.set(scale, 1);
      this.bgTexture.offset.set((1 - scale) * 0.5, 0);
    }
    this.scene.background = this.bgTexture;
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const isStandalone =
      (typeof window !== 'undefined' && window.navigator?.standalone === true) ||
      (typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches);
    let targetH = rect.height;
    if (isStandalone && typeof window !== 'undefined' && window.screen) {
      const isLand = window.innerWidth > window.innerHeight;
      const physH = isLand
        ? Math.min(window.screen.width, window.screen.height)
        : Math.max(window.screen.width, window.screen.height);
      if (physH > targetH) {
        targetH = physH;
        this.canvas.parentElement.style.height = `${physH}px`;
      }
    }
    this.width = Math.max(300, rect.width);
    this.height = Math.max(320, targetH);
    this.renderer.setSize(this.width, this.height, false);
    const aspect = this.width / this.height;
    this.camera.aspect = aspect;
    // Editorial breathing-room framing:
    // - Compact mobile landscape: shift hero cleanly left so right-side floating dock never overlaps glassware!
    // - Desktop landscape & portrait: centered balanced margins
    if (aspect >= 1.45 && this.height <= 540) {
      this.camera.fov = 38;
      this.camera.position.set(0.85, 2.38, 7.35);
      this.camera.lookAt(0.85, 1.38, 0);
    } else if (aspect >= 1.15) {
      this.camera.fov = 38;
      this.camera.position.set(0, 2.58, 7.95);
      this.camera.lookAt(0, 1.36, 0);
    } else {
      this.camera.fov = 39;
      this.camera.position.set(0, 2.55, 8.25);
      this.camera.lookAt(0, 1.20, 0);
    }
    this._baseCamPos = this.camera.position.clone();
    this._baseLookY = aspect >= 1.15 ? 1.36 : 1.20;
    this.camera.updateProjectionMatrix();
    this._fitBackgroundTexture();
  }

  setBarTheme(themeId) {
    const theme = BAR_THEMES.find((t) => t.id === themeId) || BAR_THEMES[0];
    this.currentThemeId = theme.id;

    if (this.ambLight) this.ambLight.color.setHex(theme.amb);
    if (this.keyLight) this.keyLight.color.setHex(theme.key);
    if (this.rimLight) this.rimLight.color.setHex(theme.rim);

    if (this._bgTexCache.has(theme.url)) {
      this.bgTexture = this._bgTexCache.get(theme.url);
      this._fitBackgroundTexture();
      return theme;
    }

    new THREE.TextureLoader().load(theme.url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      this._bgTexCache.set(theme.url, tex);
      if (this.currentThemeId === theme.id) {
        this.bgTexture = tex;
        this._fitBackgroundTexture();
      }
    });
    return theme;
  }

  _setupLights() {
    this.ambLight = new THREE.AmbientLight(0xfff1dc, 0.55);
    this.scene.add(this.ambLight);

    // Main warm key light
    this.keyLight = new THREE.DirectionalLight(0xfff6e8, 2.3);
    this.keyLight.position.set(-3.2, 6.2, 4.2);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.radius = 4;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 14;
    const d = 3.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.scene.add(this.keyLight);

    // Warm jewel backlight behind glass
    this.backLight = new THREE.PointLight(0xffd28e, 4.8, 9);
    this.backLight.position.set(0.2, 1.5, -2.0);
    this.scene.add(this.backLight);

    // Crisp right silver rim light for stainless steel & glass edges
    this.rimLight = new THREE.DirectionalLight(0xeef6ff, 1.5);
    this.rimLight.position.set(4.0, 3.2, 2.2);
    this.scene.add(this.rimLight);

    // Showcase mood accent lights (activated in 'complete' showcase mode!)
    this.fxLightL = new THREE.PointLight(0x38bdf8, 0, 10);
    this.fxLightL.position.set(-2.6, 2.4, 1.4);
    this.scene.add(this.fxLightL);

    this.fxLightR = new THREE.PointLight(0xf43f5e, 0, 10);
    this.fxLightR.position.set(2.6, 2.0, 1.2);
    this.scene.add(this.fxLightR);

    this.fxTopSpot = new THREE.SpotLight(0xfff5e4, 0, 14, Math.PI * 0.22, 0.72, 1.2);
    this.fxTopSpot.position.set(0, 6.2, 0.8);
    this.fxTopSpot.target.position.set(0, 1.1, 0);
    this.scene.add(this.fxTopSpot);
    this.scene.add(this.fxTopSpot.target);
  }

  _createSoftOrbTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    g.addColorStop(0, 'rgba(255, 250, 240, 0.95)');
    g.addColorStop(0.45, 'rgba(255, 236, 200, 0.42)');
    g.addColorStop(0.8, 'rgba(255, 220, 170, 0.08)');
    g.addColorStop(1, 'rgba(255, 220, 170, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _setupShowcaseFX() {
    this.showcaseLightId = 'warm';
    this.dynamicFxId = 'none';
    this.orbTex = this._createSoftOrbTexture();

    // 1. Floating Bokeh Orbs (behind cocktail at z = -1.8..-3.4)
    this.bokehGroup = new THREE.Group();
    this.bokehGroup.visible = false;
    this.bokehOrbs = [];
    const bokehPalette = [0xf5d49a, 0xe8b878, 0xfff0d4, 0x8ecae6, 0xd4a373];
    for (let i = 0; i < 22; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.orbTex,
        color: bokehPalette[i % bokehPalette.length],
        transparent: true,
        opacity: 0.22 + (i % 4) * 0.07,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const sz = 0.55 + (i % 5) * 0.28;
      sp.scale.set(sz, sz, 1);
      const bx = ((i * 1.37) % 1 - 0.5) * 7.6;
      const by = 0.4 + ((i * 0.73) % 1) * 4.2;
      const bz = -1.7 - (i % 5) * 0.35;
      sp.position.set(bx, by, bz);
      this.bokehGroup.add(sp);
      this.bokehOrbs.push({ sp, bx, by, bz, baseOp: mat.opacity, phase: i * 1.1, spd: 0.28 + (i % 4) * 0.12 });
    }
    this.scene.add(this.bokehGroup);

    // 2. Shimmering Golden Stardust Motes
    this.stardustGroup = new THREE.Group();
    this.stardustGroup.visible = false;
    this.stardustMotes = [];
    for (let i = 0; i < 56; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.orbTex,
        color: i % 3 === 0 ? 0xffffff : 0xf4d8a0,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const sz = 0.06 + (i % 4) * 0.032;
      sp.scale.set(sz, sz, 1);
      const x = ((i * 0.618) % 1 - 0.5) * 5.2;
      const y = 0.1 + ((i * 0.381) % 1) * 4.0;
      const z = -0.6 - (i % 6) * 0.35;
      sp.position.set(x, y, z);
      this.stardustGroup.add(sp);
      this.stardustMotes.push({ sp, x, y, z, spd: 0.18 + (i % 5) * 0.06, phase: i * 0.9 });
    }
    this.scene.add(this.stardustGroup);

    // 3. Soft Shimmering Rain Streaks in Background
    this.rainGroup = new THREE.Group();
    this.rainGroup.visible = false;
    this.rainStreaks = [];
    const streakGeo = new THREE.PlaneGeometry(0.014, 0.52);
    for (let i = 0; i < 42; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xc8e4ff,
        transparent: true,
        opacity: 0.16 + (i % 3) * 0.07,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(streakGeo, mat);
      mesh.rotation.z = -0.14;
      const x = ((i * 0.754) % 1 - 0.5) * 7.8;
      const y = 0.2 + ((i * 0.431) % 1) * 5.2;
      const z = -1.9 - (i % 5) * 0.32;
      mesh.position.set(x, y, z);
      this.rainGroup.add(mesh);
      this.rainStreaks.push({ mesh, x, y, z, spd: 2.2 + (i % 4) * 0.65 });
    }
    this.scene.add(this.rainGroup);
  }

  setShowcaseLight(lightId = 'warm') {
    this.showcaseLightId = lightId;
    const theme = BAR_THEMES.find((t) => t.id === this.currentThemeId) || BAR_THEMES[0];
    this.ambLight.intensity = 0.55;
    this.keyLight.intensity = 2.3;
    this.rimLight.intensity = 1.5;
    this.ambLight.color.setHex(theme.amb);
    this.keyLight.color.setHex(theme.key);
    this.rimLight.color.setHex(theme.rim);
    this.fxLightL.intensity = 0;
    this.fxLightR.intensity = 0;
    this.fxTopSpot.intensity = 0;

    if (lightId === 'neon') {
      this.ambLight.intensity = 0.30;
      this.keyLight.intensity = 1.35;
      this.fxLightL.color.setHex(0x22d3ee);
      this.fxLightL.intensity = 6.2;
      this.fxLightR.color.setHex(0xf43f5e);
      this.fxLightR.intensity = 5.8;
    } else if (lightId === 'golden') {
      this.ambLight.color.setHex(0xffd8a8);
      this.ambLight.intensity = 0.62;
      this.keyLight.color.setHex(0xffb566);
      this.keyLight.intensity = 2.75;
      this.fxLightL.color.setHex(0xff9f43);
      this.fxLightL.intensity = 5.2;
      this.fxLightR.color.setHex(0xffe0a3);
      this.fxLightR.intensity = 3.2;
    } else if (lightId === 'spotlight') {
      this.ambLight.intensity = 0.22;
      this.keyLight.intensity = 0.95;
      this.rimLight.intensity = 2.4;
      this.fxTopSpot.color.setHex(0xfff8ee);
      this.fxTopSpot.intensity = 24.0;
    }
  }

  setDynamicFx(fxId = 'none') {
    this.dynamicFxId = fxId;
    if (this.bokehGroup) this.bokehGroup.visible = fxId === 'bokeh';
    if (this.stardustGroup) this.stardustGroup.visible = fxId === 'stardust';
    if (this.rainGroup) this.rainGroup.visible = fxId === 'rain';
  }

  /**
   * Companion 3D Cocktail Group for 2-Person Social Cheers ("干杯") Mode!
   * Renders the inviter's exact glassware, liquid strata/color, foam & ice beside your glass.
   */
  _setupFriendCheersGroup() {
    this.friendHeroGroup = new THREE.Group();
    this.friendHeroGroup.position.set(-1.15, MAT_TOP_Y, 0);
    this.friendHeroGroup.visible = false;
    this.scene.add(this.friendHeroGroup);

    // 3D Blender Cheers Stage Table Props (Marble Coasters, Amber Candle Votives, Champagne Chiller)
    this.cheersPropsGroup = new THREE.Group();
    this.cheersPropsGroup.position.set(0, MAT_TOP_Y, 0);
    this.cheersPropsGroup.visible = false;
    this.scene.add(this.cheersPropsGroup);

    // Real flickering warm candle PointLights nested inside the two Blender candle votives!
    this.candleLightL = new THREE.PointLight(0xffad42, 0, 5.5);
    this.candleLightL.position.set(-1.72, MAT_TOP_Y + 0.56, -1.05);
    this.scene.add(this.candleLightL);

    this.candleLightR = new THREE.PointLight(0xffb85c, 0, 5.5);
    this.candleLightR.position.set(1.76, MAT_TOP_Y + 0.52, -1.12);
    this.scene.add(this.candleLightR);

    this.cheersAnim = { active: false, t: 0, clinked: false, onClink: null };
    this.cheersFestivalId = 'ny';

    // Expanding luminous golden clink-halo ring at rim contact point!
    this.clinkHaloMat = new THREE.MeshBasicMaterial({
      color: 0xf7e3b5,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.clinkHalo = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.23, 48), this.clinkHaloMat);
    this.clinkHalo.position.set(0, MAT_TOP_Y + 2.25, 0.15);
    this.clinkHalo.visible = false;
    this.scene.add(this.clinkHalo);
    this.clinkHaloLife = 0;

    // 1. 3D New Year Fireworks bursts (3 simultaneous blooming shells behind the two glasses)
    this.fireworksGroup = new THREE.Group();
    this.fireworksGroup.visible = false;
    this.fwShells = [];
    const fwShellConfigs = [
      { cx: -2.25, cy: 3.65, cz: -3.2, primary: 0xffd166, secondary: 0xfff3c4, delay: 0.0, period: 2.35 },
      { cx: 2.15,  cy: 3.85, cz: -3.4, primary: 0xff7597, secondary: 0xffd6e0, delay: 0.45, period: 2.50 },
      { cx: 0.10,  cy: 4.15, cz: -3.6, primary: 0x67e8f9, secondary: 0xffe082, delay: 0.90, period: 2.65 },
      { cx: -1.45, cy: 2.65, cz: -2.9, primary: 0xfb923c, secondary: 0xfef08a, delay: 1.35, period: 2.40 },
      { cx: 1.55,  cy: 2.80, cz: -3.0, primary: 0xc084fc, secondary: 0xf9a8d4, delay: 1.75, period: 2.55 },
      { cx: -0.35, cy: 3.25, cz: -3.3, primary: 0xfde047, secondary: 0xff8fab, delay: 2.10, period: 2.45 },
    ];
    for (let s = 0; s < fwShellConfigs.length; s++) {
      const cfg = fwShellConfigs[s];
      const particles = [];
      // Luminous central bloom flash halo on burst ignition
      const flashMat = new THREE.SpriteMaterial({
        map: this.orbTex,
        color: cfg.primary,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const flashSp = new THREE.Sprite(flashMat);
      flashSp.position.set(cfg.cx, cfg.cy, cfg.cz);
      this.fireworksGroup.add(flashSp);

      // 42 dual-ring chrysanthemum & weeping-willow sparks
      for (let i = 0; i < 42; i++) {
        const isInner = i >= 28;
        const ringIdx = isInner ? i - 28 : i;
        const ringCount = isInner ? 14 : 28;
        const theta = (ringIdx / ringCount) * Math.PI * 2 + s * 0.37;
        const phi = (((i * 7 + s * 3) % 13) / 13) * Math.PI - Math.PI * 0.5;
        const spd = isInner ? (0.55 + (i % 3) * 0.16) : (1.25 + (i % 4) * 0.34);
        const col = isInner ? cfg.secondary : (i % 3 === 0 ? cfg.secondary : cfg.primary);
        const mat = new THREE.SpriteMaterial({
          map: this.orbTex,
          color: col,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sp = new THREE.Sprite(mat);
        const baseSz = isInner ? (0.14 + (i % 2) * 0.05) : (0.16 + (i % 3) * 0.075);
        sp.scale.set(baseSz, baseSz, 1);
        this.fireworksGroup.add(sp);
        particles.push({
          sp,
          baseSz,
          twinkle: i * 1.9 + s * 4.3,
          vx: Math.cos(theta) * Math.cos(phi) * spd,
          vy: Math.sin(theta) * Math.cos(phi) * spd,
          vz: Math.sin(phi) * spd * 0.35,
        });
      }
      this.fwShells.push({
        cx: cfg.cx,
        cy: cfg.cy,
        cz: cfg.cz,
        age: cfg.delay,
        period: cfg.period,
        flashSp,
        particles,
      });
    }
    this.scene.add(this.fireworksGroup);

    // 2. 3D Christmas Snowflakes
    this.snowGroup = new THREE.Group();
    this.snowGroup.visible = false;
    this.snowFlakes = [];
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.orbTex,
        color: 0xf4f9ff,
        transparent: true,
        opacity: 0.45 + (i % 4) * 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const sz = 0.07 + (i % 4) * 0.038;
      sp.scale.set(sz, sz, 1);
      const x = ((i * 0.618) % 1 - 0.5) * 8.2;
      const y = ((i * 0.413) % 1) * 5.2;
      const z = -1.2 - (i % 6) * 0.38;
      sp.position.set(x, y, z);
      this.snowGroup.add(sp);
      this.snowFlakes.push({ sp, x, y, z, spd: 0.42 + (i % 5) * 0.12, phase: i * 1.3 });
    }
    this.scene.add(this.snowGroup);

    // 3. 3D Birthday Celebration Metallic Confetti
    this.confettiGroup = new THREE.Group();
    this.confettiGroup.visible = false;
    this.confettiPieces = [];
    const confColors = [0xf5d07a, 0xf472b6, 0x38bdf8, 0xfef3c7, 0xc084fc];
    const confGeo = new THREE.PlaneGeometry(0.085, 0.045);
    for (let i = 0; i < 52; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: confColors[i % confColors.length],
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const m = new THREE.Mesh(confGeo, mat);
      const x = ((i * 0.713) % 1 - 0.5) * 7.4;
      const y = ((i * 0.371) % 1) * 5.4;
      const z = -1.1 - (i % 5) * 0.4;
      m.position.set(x, y, z);
      this.confettiGroup.add(m);
      this.confettiPieces.push({ m, x, y, z, spd: 0.58 + (i % 4) * 0.16, rx: 2.2 + (i % 3), ry: 1.8 + (i % 4), phase: i });
    }
    this.scene.add(this.confettiGroup);
  }

  setCheersFestival(festId = 'ny') {
    this.cheersFestivalId = festId;
    if (this.fireworksGroup) this.fireworksGroup.visible = festId === 'ny';
    if (this.snowGroup) this.snowGroup.visible = festId === 'xmas';
    if (this.confettiGroup) this.confettiGroup.visible = festId === 'bday';

    if (festId === 'ny') {
      this.setShowcaseLight('golden');
      this.setDynamicFx('stardust');
    } else if (festId === 'xmas') {
      this.setShowcaseLight('warm');
      this.setDynamicFx('bokeh');
      if (this.fxLightL) { this.fxLightL.color.setHex(0xe11d48); this.fxLightL.intensity = 3.2; }
      if (this.fxLightR) { this.fxLightR.color.setHex(0xfbbf24); this.fxLightR.intensity = 3.8; }
    } else if (festId === 'valentine') {
      this.setShowcaseLight('warm');
      this.setDynamicFx('bokeh');
      if (this.fxLightL) { this.fxLightL.color.setHex(0xfb7185); this.fxLightL.intensity = 5.4; }
      if (this.fxLightR) { this.fxLightR.color.setHex(0xf4a261); this.fxLightR.intensity = 4.6; }
    } else if (festId === 'bday') {
      this.setShowcaseLight('neon');
      this.setDynamicFx('stardust');
    } else {
      this.setShowcaseLight('warm');
      this.setDynamicFx('bokeh');
    }
  }

  clearCheersFestival() {
    if (this.fireworksGroup) this.fireworksGroup.visible = false;
    if (this.snowGroup) this.snowGroup.visible = false;
    if (this.confettiGroup) this.confettiGroup.visible = false;
    if (this.clinkHalo) this.clinkHalo.visible = false;
  }

  setFriendDrink(friendData) {
    // Clear previous friend glass meshes
    while (this.friendHeroGroup.children.length > 0) {
      this.friendHeroGroup.remove(this.friendHeroGroup.children[0]);
    }
    if (!friendData) {
      this.friendHeroGroup.visible = false;
      return;
    }

    const glassKey = VESSEL_SPECS[friendData.glass] ? friendData.glass : 'rocks';
    this.friendGlassType = glassKey;
    const spec = VESSEL_SPECS[glassKey];
    const isStemmed = ['coupe', 'margarita', 'martini', 'copa', 'hurricane', 'poco', 'flute'].includes(glassKey);
    const wall = glassKey === 'rocks' ? 0.042 : glassKey === 'highball' ? 0.036 : 0.028;

    const glassMeshGroup = this._buildGlassFromSpec(spec, wall, isStemmed, glassKey);
    this.friendHeroGroup.add(glassMeshGroup);

    // Build friend's flush liquid volume from their exact layers
    const layers = Array.isArray(friendData.layers) && friendData.layers.length > 0
      ? friendData.layers
      : [{ ingredient: 'bourbon', amount: 60 }, { ingredient: 'lemon_juice', amount: 25 }];
    const colors = computeLiquidColors(layers, !!friendData.hasFoam);
    const liqTopY = spec.bottomY + (spec.topY - spec.bottomY - 0.025) * 0.92;

    const segs = 28;
    const pts = [new THREE.Vector2(0, spec.bottomY + 0.01)];
    for (let i = 0; i <= segs; i++) {
      const y = spec.bottomY + 0.01 + (liqTopY - spec.bottomY - 0.01) * (i / segs);
      pts.push(new THREE.Vector2(Math.max(0.01, spec.innerR(y) - 0.012), y));
    }
    pts.push(new THREE.Vector2(0, liqTopY));
    const liqGeo = new THREE.LatheGeometry(pts, 48);

    // Vertex-colored stratification matching friend's real cocktail
    const pos = liqGeo.attributes.position;
    const colArr = new Float32Array(pos.count * 3);
    const tmpC = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = clamp((y - spec.bottomY) / Math.max(0.01, liqTopY - spec.bottomY), 0, 1);
      if (colors.strata && colors.strata.length >= 2) {
        let s0 = colors.strata[0];
        let s1 = colors.strata[colors.strata.length - 1];
        for (let k = 0; k < colors.strata.length - 1; k++) {
          if (t >= colors.strata[k].t && t <= colors.strata[k + 1].t) {
            s0 = colors.strata[k];
            s1 = colors.strata[k + 1];
            break;
          }
        }
        const localT = s1.t > s0.t ? clamp((t - s0.t) / (s1.t - s0.t), 0, 1) : 0;
        tmpC.copy(s0.c).lerp(s1.c, localT);
      } else {
        tmpC.copy(colors.bottomColor).lerp(colors.color, Math.pow(t, 0.72));
      }
      colArr[i * 3] = tmpC.r;
      colArr[i * 3 + 1] = tmpC.g;
      colArr[i * 3 + 2] = tmpC.b;
    }
    liqGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));

    const liqMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      transparent: true,
      opacity: colors.opacity,
      roughness: colors.roughness,
      metalness: 0.02,
      clearcoat: 0.85,
      emissive: colors.emissiveColor,
      emissiveIntensity: 0.25,
      depthWrite: false,
    });
    const liqMesh = new THREE.Mesh(liqGeo, liqMat);
    liqMesh.renderOrder = 4;
    this.friendHeroGroup.add(liqMesh);

    // Optional silky foam crown
    if (friendData.hasFoam) {
      const topR = Math.max(0.05, spec.innerR(liqTopY) - 0.014);
      const foam = new THREE.Mesh(
        new THREE.CylinderGeometry(topR, topR * 0.98, 0.11, 36),
        new THREE.MeshStandardMaterial({ color: 0xfff8ec, roughness: 0.82 })
      );
      foam.position.y = liqTopY + 0.055;
      foam.renderOrder = 6;
      this.friendHeroGroup.add(foam);
    }

    // Add 3 decorative crystal ice blocks inside non-stemmed-up glasses
    if (!['coupe', 'margarita', 'martini'].includes(glassKey)) {
      const iceSize = glassKey === 'rocks' ? 0.44 : 0.34;
      const iceGeo = createChamferedIceGeo(iceSize);
      for (let i = 0; i < 3; i++) {
        const cube = new THREE.Mesh(iceGeo, this.iceMat);
        const y = spec.bottomY + (liqTopY - spec.bottomY) * (0.28 + i * 0.28);
        const off = Math.max(0.02, spec.innerR(y) - iceSize * 0.82);
        cube.position.set(Math.cos(i * 2.2) * off * 0.55, y, Math.sin(i * 2.2) * off * 0.55);
        cube.rotation.set(i * 0.45, i * 0.9, i * 0.35);
        cube.renderOrder = 5;
        this.friendHeroGroup.add(cube);
      }
    }

    this.friendHeroGroup.visible = true;
  }

  triggerCheersClink(onClink = null) {
    this.cheersAnim = { active: true, t: 0, clinked: false, onClink };
  }

  /**
   * Professional Matte-Black Silicone Bartender Spill Mat (专业调酒吸水硅胶吧台垫)
   * with raised beveled perimeter border and an InstancedMesh grid of cylindrical rubber nubs!
   */
  _setupSiliconeBarMat() {
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 10),
      new THREE.ShadowMaterial({ opacity: 0.52 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.receiveShadow = true;
    this.scene.add(shadowPlane);

    const matGroup = new THREE.Group();
    const matW = 3.55;
    const matD = 2.05;
    const baseH = 0.042;
    const siliconeMat = new THREE.MeshStandardMaterial({
      color: 0x161618,
      roughness: 0.86,
      metalness: 0.04,
    });
    const nubMat = new THREE.MeshStandardMaterial({
      color: 0x1e1e21,
      roughness: 0.78,
      metalness: 0.06,
    });

    // Base recessed rubber sheet
    const baseSheet = new THREE.Mesh(new THREE.BoxGeometry(matW, baseH, matD), siliconeMat);
    baseSheet.position.y = baseH * 0.5;
    baseSheet.receiveShadow = true;
    baseSheet.castShadow = true;
    matGroup.add(baseSheet);

    // Raised perimeter spill-catching rim walls
    const rimH = 0.088;
    const rimT = 0.075;
    const north = new THREE.Mesh(new THREE.BoxGeometry(matW, rimH, rimT), siliconeMat);
    north.position.set(0, rimH * 0.5, -matD / 2 + rimT / 2);
    const south = north.clone();
    south.position.z = matD / 2 - rimT / 2;
    const west = new THREE.Mesh(new THREE.BoxGeometry(rimT, rimH, matD - rimT * 2), siliconeMat);
    west.position.set(-matW / 2 + rimT / 2, rimH * 0.5, 0);
    const east = west.clone();
    east.position.x = matW / 2 - rimT / 2;
    [north, south, west, east].forEach((w) => {
      w.receiveShadow = true;
      w.castShadow = true;
      matGroup.add(w);
    });

    // Grid of raised cylindrical silicone drainage nubs (InstancedMesh = 1 draw call!)
    const cols = 22;
    const rows = 12;
    const nubGeo = new THREE.CylinderGeometry(0.036, 0.042, 0.052, 10);
    const inst = new THREE.InstancedMesh(nubGeo, nubMat, cols * rows);
    inst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    let idx = 0;
    const usableW = matW - 0.28;
    const usableD = matD - 0.28;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = -usableW / 2 + (c / (cols - 1)) * usableW;
        const z = -usableD / 2 + (r / (rows - 1)) * usableD;
        dummy.position.set(x, baseH + 0.024, z);
        dummy.updateMatrix();
        inst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    matGroup.add(inst);

    this.scene.add(matGroup);

    // Hero turntable group sitting squarely on top of the silicone bar mat nubs!
    this.heroGroup = new THREE.Group();
    this.heroGroup.position.y = MAT_TOP_Y;
    this.scene.add(this.heroGroup);

    // Colored optical caustic light cast through glass base onto the silicone mat
    this.causticMat = new THREE.MeshBasicMaterial({
      map: this.causticTex,
      color: 0xe6a855,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const causticPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), this.causticMat);
    causticPlane.rotation.x = -Math.PI / 2;
    causticPlane.position.set(0.14, 0.004, 0.06);
    this.heroGroup.add(causticPlane);

    this.vesselRoot = new THREE.Group();
    this.heroGroup.add(this.vesselRoot);
  }

  /**
   * Crystal-clear studio glass material (ultra-clear center opacity 0.10 so it NEVER washes out
   * rich liquid colors inside, while keeping crisp sparkling crystal reflections & rim!)
   */
  _createClearCrystalMaterial() {
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.10,
      roughness: 0.025,
      metalness: 0.06,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.8,
      side: THREE.FrontSide,
      depthWrite: false,
    });
  }

  _createThickBaseGlassMaterial() {
    return new THREE.MeshPhysicalMaterial({
      color: 0xeaf4fc,
      transparent: true,
      opacity: 0.24,
      roughness: 0.035,
      metalness: 0.10,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.4,
      depthWrite: false,
    });
  }

  _buildGlassFromSpec(spec, wallThickness, includeStem = false, stemType = 'coupe') {
    const group = new THREE.Group();
    const crystalMat = this._createClearCrystalMaterial();
    const baseMat = this._createThickBaseGlassMaterial();

    // Sample smooth outer + inner crystal profile directly from spec.innerR(y)!
    const pts = [];
    const steps = 28;

    if (includeStem) {
      // One single seamless, smoothly flared crystal foot -> slender stem -> bowl neck (ZERO separate overlapping cylinder!)
      const neckY = spec.bottomY;
      if (stemType === 'hurricane') {
        // Short sculpted tropical pedestal stem with crystal knop
        pts.push(new THREE.Vector2(0.0, 0.0));
        pts.push(new THREE.Vector2(0.48, 0.0));
        pts.push(new THREE.Vector2(0.50, 0.025));
        pts.push(new THREE.Vector2(0.42, 0.055));
        pts.push(new THREE.Vector2(0.18, 0.095));
        pts.push(new THREE.Vector2(0.09, 0.16));
        pts.push(new THREE.Vector2(0.135, 0.27));
        pts.push(new THREE.Vector2(0.095, 0.38));
        pts.push(new THREE.Vector2(0.16, 0.46));
        pts.push(new THREE.Vector2(spec.innerR(neckY) + wallThickness, neckY));
      } else {
        pts.push(new THREE.Vector2(0.0, 0.0));
        pts.push(new THREE.Vector2(0.50, 0.0));
        pts.push(new THREE.Vector2(0.52, 0.025));
        pts.push(new THREE.Vector2(0.46, 0.05));
        pts.push(new THREE.Vector2(0.24, 0.075));
        pts.push(new THREE.Vector2(0.11, 0.12));
        pts.push(new THREE.Vector2(0.062, 0.20));
        pts.push(new THREE.Vector2(0.044, 0.34));
        pts.push(new THREE.Vector2(0.040, Math.max(0.38, neckY - 0.24)));
        pts.push(new THREE.Vector2(0.052, Math.max(0.42, neckY - 0.12)));
        pts.push(new THREE.Vector2(0.095, Math.max(0.46, neckY - 0.04)));
        pts.push(new THREE.Vector2(spec.innerR(neckY) + wallThickness, neckY));
      }
    } else {
      // Heavy thick crystal base
      const botOuterR = spec.innerR(spec.bottomY) + wallThickness;
      pts.push(new THREE.Vector2(0.0, 0.0));
      pts.push(new THREE.Vector2(botOuterR - 0.02, 0.0));
      pts.push(new THREE.Vector2(botOuterR, 0.04));
      pts.push(new THREE.Vector2(botOuterR, spec.bottomY));
    }

    // Outer wall up to rim
    for (let i = 0; i <= steps; i++) {
      const y = spec.bottomY + (spec.topY - spec.bottomY) * (i / steps);
      pts.push(new THREE.Vector2(spec.innerR(y) + wallThickness, y));
    }
    // Rounded crystal lip
    const rimOuter = spec.innerR(spec.topY) + wallThickness;
    const rimInner = spec.innerR(spec.topY);
    pts.push(new THREE.Vector2((rimOuter + rimInner) * 0.5, spec.topY + 0.014));
    // Inner wall back down to bottomY
    for (let i = steps; i >= 0; i--) {
      const y = spec.bottomY + (spec.topY - spec.bottomY) * (i / steps);
      pts.push(new THREE.Vector2(spec.innerR(y), y));
    }
    pts.push(new THREE.Vector2(0.0, spec.bottomY));

    const mesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), crystalMat);
    mesh.castShadow = true;
    mesh.renderOrder = 8;
    group.add(mesh);

    // Extra luminous crystal rim catchlight ring
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry((rimOuter + rimInner) * 0.5, 0.009, 14, 96),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.62,
        roughness: 0.02,
        metalness: 0.15,
        envMapIntensity: 2.9,
        depthWrite: false,
      })
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = spec.topY + 0.008;
    rimRing.renderOrder = 9;
    group.add(rimRing);

    // Heavy optical crystal base disc + subtle cut-crystal fluting for Rocks / Highball
    if (!includeStem) {
      const r0 = spec.innerR(spec.bottomY) + wallThickness * 0.72;
      const baseBlock = new THREE.Mesh(new THREE.CylinderGeometry(r0, r0 - 0.02, spec.bottomY - 0.02, 64), baseMat);
      baseBlock.position.y = spec.bottomY * 0.5;
      baseBlock.renderOrder = 2;
      group.add(baseBlock);

      // Subtle vertical cut-crystal facet ribs around the lower half of Rocks glass
      if (spec === VESSEL_SPECS.rocks) {
        const fluteMat = new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.16,
          roughness: 0.03,
          metalness: 0.12,
          clearcoat: 1.0,
          depthWrite: false,
        });
        const flutes = 16;
        for (let i = 0; i < flutes; i++) {
          const a = (i / flutes) * Math.PI * 2;
          const rFlute = spec.innerR(0.65) + wallThickness * 0.92;
          const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.72, 6), fluteMat);
          rib.position.set(Math.cos(a) * rFlute, 0.56, Math.sin(a) * rFlute);
          rib.renderOrder = 7;
          group.add(rib);
        }
      }
    }

    return group;
  }

  _setupVessels() {
    this.vessels = {};

    // 9 Authentic Transparent Crystal Glassware Styles
    this.vessels.rocks = this._buildGlassFromSpec(VESSEL_SPECS.rocks, 0.042, false);
    this.vessels.highball = this._buildGlassFromSpec(VESSEL_SPECS.highball, 0.036, false);
    this.vessels.coupe = this._buildGlassFromSpec(VESSEL_SPECS.coupe, 0.026, true, 'coupe');
    this.vessels.margarita = this._buildGlassFromSpec(VESSEL_SPECS.margarita, 0.026, true, 'margarita');
    this.vessels.martini = this._buildGlassFromSpec(VESSEL_SPECS.martini, 0.024, true, 'martini');
    this.vessels.copa = this._buildGlassFromSpec(VESSEL_SPECS.copa, 0.028, true, 'copa');
    this.vessels.hurricane = this._buildGlassFromSpec(VESSEL_SPECS.hurricane, 0.030, true, 'hurricane');
    this.vessels.poco = this._buildGlassFromSpec(VESSEL_SPECS.poco, 0.028, true, 'poco');
    this.vessels.flute = this._buildGlassFromSpec(VESSEL_SPECS.flute, 0.026, true, 'flute');

    // Bare Brushed 304 Stainless-Steel Shaker (metalness: 1.0, ZERO plastic clearcoat!)
    const shakerGroup = new THREE.Group();
    this.shakerSteelMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2e9,
      metalness: 1.0,
      roughness: 0.19,
      roughnessMap: this.brushedTex,
      bumpMap: this.brushedTex,
      bumpScale: 0.005,
      envMapIntensity: 1.55,
    });
    const shakerPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.41, 0.0),
      new THREE.Vector2(0.565, 2.24),
      new THREE.Vector2(0.54, 2.24),
      new THREE.Vector2(0.39, 0.10),
      new THREE.Vector2(0.0, 0.10),
    ];
    const shakerBody = new THREE.Mesh(new THREE.LatheGeometry(shakerPts, 64), this.shakerSteelMat);
    shakerBody.castShadow = true;
    shakerGroup.add(shakerBody);

    // Polished stainless rolled lip rim
    const shakerRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.556, 0.018, 12, 56),
      new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.96, roughness: 0.1 })
    );
    shakerRim.rotation.x = Math.PI / 2;
    shakerRim.position.y = 2.24;
    shakerGroup.add(shakerRim);

    // Removable Stainless-Steel Cobbler Lid & Strainer Cap
    const lidPts = [
      new THREE.Vector2(0.57, 2.23),
      new THREE.Vector2(0.545, 2.44),
      new THREE.Vector2(0.33, 2.70),
      new THREE.Vector2(0.23, 2.76),
      new THREE.Vector2(0.23, 3.00),
      new THREE.Vector2(0.17, 3.04),
      new THREE.Vector2(0.0, 3.04),
    ];
    this.shakerLid = new THREE.Mesh(new THREE.LatheGeometry(lidPts, 56), this.shakerSteelMat);
    this.shakerLid.castShadow = true;
    this.shakerLid.visible = false;
    shakerGroup.add(this.shakerLid);

    this.vessels.shaker = shakerGroup;

    Object.values(this.vessels).forEach((v) => {
      v.visible = false;
      this.vesselRoot.add(v);
    });
  }

  _setupLiquidAndFoam() {
    this.liquidMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0.32,
      transparent: true,
      opacity: 0.92,
      roughness: 0.12,
      metalness: 0.0,
      clearcoat: 0.16,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.liquidMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.liquidMat);
    this.liquidMesh.visible = false;
    this.liquidMesh.renderOrder = 4;
    this.vesselRoot.add(this.liquidMesh);

    // Velvety shaken micro-foam crown
    this.foamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 0.99, 0.13, 56),
      new THREE.MeshStandardMaterial({
        color: 0xfbf5ea,
        roughness: 0.86,
        metalness: 0.0,
        transparent: true,
        opacity: 0.96,
      })
    );
    this.foamMesh.visible = false;
    this.foamMesh.renderOrder = 6;
    this.vesselRoot.add(this.foamMesh);
  }

  /**
   * Builds a 100% flush LatheGeometry liquid volume matching the active glass's exact innerR(y)!
   */
  _rebuildLiquidGeometry(vesselType, liqTopY, colors) {
    const spec = VESSEL_SPECS[vesselType];
    if (!spec) return;
    const y0 = spec.bottomY + 0.008;
    const y1 = Math.max(y0 + 0.02, liqTopY);

    const pts = [new THREE.Vector2(0.0, y0)];
    const segs = 18;
    for (let i = 0; i <= segs; i++) {
      const y = y0 + (y1 - y0) * (i / segs);
      pts.push(new THREE.Vector2(Math.max(0.01, spec.innerR(y) - 0.014), y));
    }
    pts.push(new THREE.Vector2(0.0, y1));

    const geo = new THREE.LatheGeometry(pts, 48);
    const pos = geo.attributes.position;
    const colArr = new Float32Array(pos.count * 3);
    const tmpC = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const yNorm = clamp((y - y0) / Math.max(0.01, y1 - y0), 0, 1);
      if (colors.strata && colors.strata.length >= 2) {
        // Multi-band Rainbow / Red-Violet-Blue interpolation!
        const stops = colors.strata;
        let idx = 0;
        while (idx < stops.length - 2 && yNorm > stops[idx + 1].t) idx++;
        const a = stops[idx];
        const b = stops[idx + 1];
        const localT = clamp((yNorm - a.t) / Math.max(0.001, b.t - a.t), 0, 1);
        tmpC.copy(a.c).lerp(b.c, localT);
      } else if (colors.hasSink) {
        const mix = clamp((yNorm - colors.sinkRatio * 0.35) / Math.max(0.15, colors.sinkRatio * 1.1), 0, 1);
        tmpC.copy(colors.bottomColor).lerp(colors.color, mix);
      } else {
        tmpC.copy(colors.bottomColor).lerp(colors.color, 0.32 + yNorm * 0.68);
      }
      colArr[i * 3] = tmpC.r;
      colArr[i * 3 + 1] = tmpC.g;
      colArr[i * 3 + 2] = tmpC.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));

    if (this.liquidMesh.geometry) this.liquidMesh.geometry.dispose();
    this.liquidMesh.geometry = geo;
  }

  _setupIceAndBubbles() {
    this.iceGroup = new THREE.Group();
    this.vesselRoot.add(this.iceGroup);
    this.iceCubes = [];

    // Crisp translucent hand-carved crystal ice material (clear, glossy, sparkling edges!)
    this.iceMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0f8ff,
      transparent: true,
      opacity: 0.46,
      roughness: 0.06,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 2.5,
      depthWrite: false,
    });
    this.iceEdgeMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.28,
    });

    // Effervescent 3D bubbles
    this.bubbleGroup = new THREE.Group();
    this.vesselRoot.add(this.bubbleGroup);
    this.bubbles = [];
    const bGeo = new THREE.SphereGeometry(0.017, 8, 8);
    const bMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.05,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
    });
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(bGeo, bMat);
      m.visible = false;
      m.renderOrder = 6;
      this.bubbleGroup.add(m);
      this.bubbles.push({ mesh: m, x: 0, y: 0, z: 0, vy: 0, wobble: i * 1.1, active: false });
    }
  }

  /**
   * 3D Brushed Stainless-Steel Ice Tongs holding a fresh crystal ice block above the glass mouth
   */
  _setupIceTongs() {
    this.tongsGroup = new THREE.Group();
    this.tongsGroup.visible = false;
    this.scene.add(this.tongsGroup);

    const tongSteel = new THREE.MeshStandardMaterial({
      color: 0xdbe2e9,
      metalness: 1.0,
      roughness: 0.18,
      roughnessMap: this.brushedTex,
      bumpMap: this.brushedTex,
      bumpScale: 0.005,
      envMapIntensity: 1.55,
    });

    // Top U-spring bridge of the tongs
    const bridge = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.024, 12, 24, Math.PI),
      tongSteel
    );
    bridge.position.y = 0.88;
    this.tongsGroup.add(bridge);

    // Left & right hinged stainless tong arms
    const buildArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.12, 0.88, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.92, 0.095), tongSteel);
      arm.position.set(side * 0.07, -0.46, 0);
      arm.rotation.z = side * 0.12;
      arm.castShadow = true;
      pivot.add(arm);

      // Serrated gripper claw tip curving inward to hold the ice cube
      const claw = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.11), tongSteel);
      claw.position.set(side * 0.08, -0.90, 0);
      claw.rotation.z = -side * 0.25;
      pivot.add(claw);
      return pivot;
    };

    this.tongLeftArm = buildArm(-1);
    this.tongRightArm = buildArm(1);
    this.tongsGroup.add(this.tongLeftArm);
    this.tongsGroup.add(this.tongRightArm);

    // Preview crystal ice cube gripped between the jaws
    this.tongsIceMesh = new THREE.Mesh(createChamferedIceGeo(0.42), this.iceMat);
    this.tongsIceMesh.position.set(0, -0.02, 0);
    this.tongsIceMesh.renderOrder = 7;
    this.tongsGroup.add(this.tongsIceMesh);
  }

  _setupJiggerAndSqueezer() {
    // 1. 3D Brushed Stainless & Champagne-Bronze Double Jigger with real pouring-lip anchor!
    this.jiggerGroup = new THREE.Group();
    this.jiggerGroup.visible = false;
    this.scene.add(this.jiggerGroup);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2e9,
      metalness: 1.0,
      roughness: 0.18,
      roughnessMap: this.brushedTex,
      bumpMap: this.brushedTex,
      bumpScale: 0.005,
      envMapIntensity: 1.55,
    });
    const bronzeAccent = new THREE.MeshStandardMaterial({
      color: 0xd2b68c,
      metalness: 0.9,
      roughness: 0.22,
    });
    const jiggerCupMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f8fc,
      transparent: true,
      opacity: 0.28,
      roughness: 0.05,
      metalness: 0.12,
      clearcoat: 1.0,
      envMapIntensity: 2.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Bottom 30ml curved Japanese Bell stainless base (smooth lathe profile!)
    const bellBotPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.26, 0.0),
      new THREE.Vector2(0.275, 0.04),
      new THREE.Vector2(0.23, 0.24),
      new THREE.Vector2(0.145, 0.44),
      new THREE.Vector2(0.11, 0.54),
    ];
    const botCone = new THREE.Mesh(new THREE.LatheGeometry(bellBotPts, 56), steelMat);
    botCone.castShadow = true;
    this.jiggerGroup.add(botCone);

    // Center brushed brass double-band waist collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.020, 14, 48), bronzeAccent);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.54;
    this.jiggerGroup.add(collar);

    // Top 60ml crystal-cutaway measurement cup + engraved graduation rings (15ml, 30ml, 45ml)
    const topCup = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.11, 0.84, 56, 1, true), jiggerCupMat);
    topCup.position.y = 0.96;
    topCup.renderOrder = 8;
    this.jiggerGroup.add(topCup);

    const gradRingMat = new THREE.MeshBasicMaterial({ color: 0xd8c8ae, transparent: true, opacity: 0.42 });
    [15, 30, 45].forEach((ml) => {
      const r01 = ml / 60;
      const gy = 0.55 + r01 * 0.81;
      const gr = 0.108 + (0.348 - 0.108) * r01;
      const gRing = new THREE.Mesh(new THREE.TorusGeometry(gr, 0.004, 8, 48), gradRingMat);
      gRing.rotation.x = Math.PI / 2;
      gRing.position.y = gy;
      this.jiggerGroup.add(gRing);
    });

    const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.015, 12, 40), steelMat);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = 1.38;
    this.jiggerGroup.add(topRim);

    // EXACT pouring lip anchor on left rim of jigger!
    this.jiggerRimAnchor = new THREE.Object3D();
    this.jiggerRimAnchor.position.set(-0.34, 1.38, 0);
    this.jiggerGroup.add(this.jiggerRimAnchor);

    // Target graduation gold ring
    this.jiggerTargetRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.011, 10, 40),
      new THREE.MeshBasicMaterial({ color: 0xf6df9b })
    );
    this.jiggerTargetRing.rotation.x = Math.PI / 2;
    this.jiggerGroup.add(this.jiggerTargetRing);

    // Exact tapered liquid inside jigger (built via LatheGeometry!)
    this.jiggerLiqMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6a855,
      transparent: true,
      opacity: 0.88,
      roughness: 0.08,
      clearcoat: 0.8,
      depthWrite: false,
    });
    this.jiggerLiqMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.jiggerLiqMat);
    this.jiggerLiqMesh.visible = false;
    this.jiggerLiqMesh.renderOrder = 5;
    this.jiggerGroup.add(this.jiggerLiqMesh);

    // 2. Gleaming Brushed 304 Stainless-Steel Manual Citrus Squeezer (不锈钢压汁器!)
    this.squeezerGroup = new THREE.Group();
    this.squeezerGroup.visible = false;
    this.scene.add(this.squeezerGroup);

    const darkHoleMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.9 });

    // Lower perforated stainless-steel hemisphere press bowl
    const lowerBowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 36, 18, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      steelMat
    );
    lowerBowl.castShadow = true;
    this.squeezerGroup.add(lowerBowl);

    const bowlLip = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.028, 12, 40), steelMat);
    bowlLip.rotation.x = Math.PI / 2;
    this.squeezerGroup.add(bowlLip);

    // 5 drainage holes + EXACT world-space drain anchor
    [[-0.09, 0], [0.09, 0], [0, -0.09], [0, 0.09], [0, 0]].forEach(([hx, hz]) => {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 10), darkHoleMat);
      hole.position.set(hx, -0.33, hz);
      this.squeezerGroup.add(hole);
    });
    this.squeezerDrainAnchor = new THREE.Object3D();
    this.squeezerDrainAnchor.position.set(0, -0.35, 0);
    this.squeezerGroup.add(this.squeezerDrainAnchor);

    // Ergonomic contoured beveled lower stainless handle
    const lowerHandle = new THREE.Mesh(createContouredHandleGeo(1.12, 0.085, 0.11), steelMat);
    lowerHandle.position.set(0.31, -0.02, 0);
    lowerHandle.rotation.z = -0.08;
    lowerHandle.castShadow = true;
    this.squeezerGroup.add(lowerHandle);

    // Fresh Halved Lemon or Lime nestled inside bowl
    this.citrusHalfGroup = new THREE.Group();
    this.citrusRindMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.36 });
    this.citrusCutMat = new THREE.MeshStandardMaterial({ map: this.lemonTex, roughness: 0.20 });

    const citrusDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.29, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2),
      this.citrusRindMat
    );
    this.citrusHalfGroup.add(citrusDome);
    const citrusCutFace = new THREE.Mesh(new THREE.CircleGeometry(0.29, 36), this.citrusCutMat);
    citrusCutFace.rotation.x = Math.PI / 2;
    this.citrusHalfGroup.add(citrusCutFace);
    this.citrusHalfGroup.position.y = 0.01;
    this.squeezerGroup.add(this.citrusHalfGroup);

    // Machined stainless hinge bracket, pin & washer on left
    const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.24, 24), steelMat);
    hingePin.rotation.x = Math.PI / 2;
    hingePin.position.set(-0.40, 0.02, 0);
    this.squeezerGroup.add(hingePin);

    const hingeBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.27, 16), bronzeAccent);
    hingeBolt.rotation.x = Math.PI / 2;
    hingeBolt.position.set(-0.40, 0.02, 0);
    this.squeezerGroup.add(hingeBolt);

    // Upper hinged stainless presser dome & contoured ergonomic lever handle
    this.squeezerUpperPivot = new THREE.Group();
    this.squeezerUpperPivot.position.set(-0.40, 0.02, 0);
    this.squeezerGroup.add(this.squeezerUpperPivot);

    const upperDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.30, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      steelMat
    );
    upperDome.position.set(0.40, 0.02, 0);
    upperDome.castShadow = true;
    this.squeezerUpperPivot.add(upperDome);

    const upperHandle = new THREE.Mesh(createContouredHandleGeo(1.52, 0.088, 0.11), steelMat);
    upperHandle.position.set(0.02, 0.08, 0);
    upperHandle.castShadow = true;
    this.squeezerUpperPivot.add(upperHandle);
  }

  _rebuildJiggerLiquid(fillMl) {
    const r01 = clamp(fillMl / 60, 0.02, 1);
    const y0 = 0.55;
    const y1 = 0.55 + r01 * 0.81;
    const rBot = 0.102;
    const rTop = 0.102 + (0.335 - 0.102) * r01;
    const pts = [
      new THREE.Vector2(0, y0),
      new THREE.Vector2(rBot, y0),
      new THREE.Vector2(rTop, y1),
      new THREE.Vector2(0, y1),
    ];
    if (this.jiggerLiqMesh.geometry) this.jiggerLiqMesh.geometry.dispose();
    this.jiggerLiqMesh.geometry = new THREE.LatheGeometry(pts, 36);
  }

  _setupBottleAndBarSpoon() {
    // 1. 3D Spirit / Mixer Bottle with EXACT Spout Tip World Anchor!
    this.bottleGroup = new THREE.Group();
    this.bottleGroup.visible = false;
    this.scene.add(this.bottleGroup);

    const bPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.34, 0.08),
      new THREE.Vector2(0.34, 1.12),
      new THREE.Vector2(0.30, 1.34),
      new THREE.Vector2(0.13, 1.52),
      new THREE.Vector2(0.125, 1.94),
      new THREE.Vector2(0.145, 1.98),
      new THREE.Vector2(0.105, 1.98),
    ];
    this.bottleGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x8b4513,
      transparent: true,
      opacity: 0.78,
      roughness: 0.06,
      metalness: 0.08,
      clearcoat: 1.0,
      envMapIntensity: 1.8,
    });
    const bottleMesh = new THREE.Mesh(new THREE.LatheGeometry(bPts, 44), this.bottleGlassMat);
    bottleMesh.castShadow = true;
    this.bottleGroup.add(bottleMesh);

    this.bottleLabelMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
    const labelMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.346, 0.346, 0.64, 48, 1, true, -1.25, 2.5), this.bottleLabelMat);
    labelMesh.position.y = 0.62;
    this.bottleGroup.add(labelMesh);

    const steelSpoutMat = new THREE.MeshPhysicalMaterial({
      color: 0xc2cbd4,
      metalness: 0.98,
      roughness: 0.20,
      clearcoat: 0.4,
      envMapIntensity: 1.5,
    });
    const rubberCollarMat = new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.85 });
    const foil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.136, 0.138, 0.25, 32),
      new THREE.MeshStandardMaterial({ color: 0xcbb492, metalness: 0.88, roughness: 0.22 })
    );
    foil.position.y = 1.86;
    this.bottleGroup.add(foil);

    // Authentic black rubber speed-pourer cork + tapered stainless spout + air breather tube
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.10, 24), rubberCollarMat);
    cork.position.y = 2.02;
    this.bottleGroup.add(cork);

    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.048, 0.26, 20), steelSpoutMat);
    spout.position.y = 2.16;
    this.bottleGroup.add(spout);

    const breather = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 10), steelSpoutMat);
    breather.position.set(0.045, 2.10, 0);
    breather.rotation.z = -0.25;
    this.bottleGroup.add(breather);

    // EXACT spout tip anchor!
    this.bottleSpoutAnchor = new THREE.Object3D();
    this.bottleSpoutAnchor.position.set(0, 2.29, 0);
    this.bottleGroup.add(this.bottleSpoutAnchor);

    // 2. 3D Tilted Stainless-Steel Shaker + Hawthorne Strainer for Strain step
    this.strainShakerGroup = new THREE.Group();
    this.strainShakerGroup.visible = false;
    const sPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.38, 0.0),
      new THREE.Vector2(0.54, 1.85),
      new THREE.Vector2(0.51, 1.85),
      new THREE.Vector2(0.35, 0.1),
      new THREE.Vector2(0.0, 0.1),
    ];
    this.strainShakerGroup.add(new THREE.Mesh(new THREE.LatheGeometry(sPts, 48), this.shakerSteelMat));
    const strainer = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.038, 12, 40),
      new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.95, roughness: 0.14 })
    );
    strainer.rotation.x = Math.PI / 2;
    strainer.position.y = 1.86;
    this.strainShakerGroup.add(strainer);

    // EXACT shaker pouring mouth anchor!
    this.shakerMouthAnchor = new THREE.Object3D();
    this.shakerMouthAnchor.position.set(-0.50, 1.88, 0);
    this.strainShakerGroup.add(this.shakerMouthAnchor);
    this.scene.add(this.strainShakerGroup);

    // 3. 3D Brushed Stainless Bar Spoon (Stir)
    this.barSpoon = new THREE.Group();
    this.barSpoon.visible = false;
    const spoonMat = new THREE.MeshStandardMaterial({ color: 0xf0f4f8, metalness: 0.95, roughness: 0.14 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.7, 14), spoonMat);
    shaft.position.y = 1.35;
    this.barSpoon.add(shaft);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 14), spoonMat);
    finial.position.y = 2.72;
    this.barSpoon.add(finial);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 10), spoonMat);
    bowl.scale.set(1, 0.35, 1.4);
    bowl.position.y = 0.05;
    this.barSpoon.add(bowl);
    this.vesselRoot.add(this.barSpoon);
  }

  _setupGarnishGroup() {
    this.garnishRoot = new THREE.Group();
    this.vesselRoot.add(this.garnishRoot);
    this.garnishMeshes = {};

    // 1. Fine Botanical 3D Mint Sprig (luminous backlit leaves, zero dark grazing edges!)
    const mint = new THREE.Group();
    const leafGeo = createMintLeafGeo();
    const leafMat = new THREE.MeshStandardMaterial({
      map: this.mintLeafTex,
      emissive: new THREE.Color(0x1e4d28),
      emissiveIntensity: 0.42,
      roughness: 0.48,
      metalness: 0.0,
      envMapIntensity: 0.35,
      side: THREE.DoubleSide,
    });
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.15, 0),
      new THREE.Vector3(0.02, 0.12, 0.01),
      new THREE.Vector3(-0.02, 0.36, -0.01),
      new THREE.Vector3(0.01, 0.52, 0.01),
    ]);
    const stem = new THREE.Mesh(
      new THREE.TubeGeometry(stemCurve, 12, 0.014, 8, false),
      new THREE.MeshStandardMaterial({ color: 0x3b7a49, emissive: 0x16381e, emissiveIntensity: 0.35, roughness: 0.6, envMapIntensity: 0.3 })
    );
    mint.add(stem);

    // Whorled pairs of realistic arched mint leaves from base to fresh top buds
    const leafSpecs = [
      // [y, yaw, pitch, scale]
      [0.08, 0.2, 1.05, 1.08],
      [0.08, 3.3, 1.02, 1.04],
      [0.18, 1.65, 0.96, 1.0],
      [0.18, 4.78, 0.94, 0.98],
      [0.29, 0.55, 0.84, 0.9],
      [0.29, 3.7, 0.82, 0.88],
      [0.39, 2.05, 0.7, 0.74],
      [0.39, 5.18, 0.68, 0.72],
      [0.48, 0.9, 0.48, 0.54],
      [0.48, 4.0, 0.46, 0.52],
    ];
    leafSpecs.forEach(([y, yaw, pitch, sc]) => {
      const holder = new THREE.Group();
      holder.position.set(0, y, 0);
      holder.rotation.y = yaw;
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.rotation.x = pitch;
      leaf.scale.setScalar(sc);
      holder.add(leaf);
      mint.add(holder);
    });
    this.garnishMeshes.mint_sprig = mint;

    // 2. Refined Notched 3D Lime Wheel (translucent glowing citrus pulp, soft green rind!)
    const lime = new THREE.Mesh(
      new THREE.CylinderGeometry(0.30, 0.30, 0.045, 48, 1, false, 0.14, Math.PI * 2 - 0.28),
      [
        new THREE.MeshStandardMaterial({ color: 0x5c9428, emissive: 0x24420c, emissiveIntensity: 0.4, roughness: 0.42, envMapIntensity: 0.35 }),
        new THREE.MeshStandardMaterial({ map: this.limeTex, emissive: 0x3b5c18, emissiveIntensity: 0.38, roughness: 0.22, envMapIntensity: 0.45 }),
        new THREE.MeshStandardMaterial({ map: this.limeTex, emissive: 0x3b5c18, emissiveIntensity: 0.38, roughness: 0.22, envMapIntensity: 0.45 }),
      ]
    );
    lime.rotation.set(0.32, 0.18, Math.PI / 2.15);
    this.garnishMeshes.lime_wheel = lime;

    // 3. Wide Flat Ribbon-Cut Expressed Orange Peel Twist (warm glowing orange zest, no black edges!)
    const orangeGroup = new THREE.Group();
    const twistCurvePts = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const a = t * Math.PI * 2.25;
      twistCurvePts.push(new THREE.Vector3(Math.cos(a) * 0.15, t * 0.42 - 0.12, Math.sin(a) * 0.15));
    }
    const peelShape = new THREE.Shape();
    peelShape.moveTo(-0.045, -0.011);
    peelShape.lineTo(0.045, -0.011);
    peelShape.quadraticCurveTo(0.055, 0, 0.045, 0.011);
    peelShape.lineTo(-0.045, 0.011);
    peelShape.quadraticCurveTo(-0.055, 0, -0.045, -0.011);

    const peelGeo = new THREE.ExtrudeGeometry(peelShape, {
      steps: 44,
      bevelEnabled: false,
      extrudePath: new THREE.CatmullRomCurve3(twistCurvePts),
    });
    const orangeMesh = new THREE.Mesh(
      peelGeo,
      new THREE.MeshStandardMaterial({
        color: 0xf28229,
        emissive: 0x702d06,
        emissiveIntensity: 0.42,
        roughness: 0.28,
        envMapIntensity: 0.4,
      })
    );
    orangeGroup.add(orangeMesh);
    this.garnishMeshes.orange_twist = orangeGroup;

    // 4. Sculpted Dimpled Luxardo Maraschino Cherry on Machined Stainless Cocktail Pick
    const cherryGroup = new THREE.Group();
    const pickMat = new THREE.MeshStandardMaterial({ color: 0xdbe2e9, metalness: 1.0, roughness: 0.16, envMapIntensity: 1.55 });
    const pick = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.013, 1.38, 14), pickMat);
    pick.rotation.z = 1.04;
    cherryGroup.add(pick);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 12, 28), pickMat);
    ring.position.set(-0.62, 0.37, 0);
    cherryGroup.add(ring);

    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 14), pickMat);
    bead.position.set(-0.56, 0.33, 0);
    cherryGroup.add(bead);

    const chPts = [
      new THREE.Vector2(0.0, -0.135),
      new THREE.Vector2(0.085, -0.125),
      new THREE.Vector2(0.148, -0.055),
      new THREE.Vector2(0.156, 0.03),
      new THREE.Vector2(0.122, 0.115),
      new THREE.Vector2(0.055, 0.14),
      new THREE.Vector2(0.012, 0.112),
      new THREE.Vector2(0.0, 0.105),
    ];
    const cherry = new THREE.Mesh(
      new THREE.LatheGeometry(chPts, 36),
      new THREE.MeshPhysicalMaterial({
        color: 0x8f111d,
        emissive: 0x3b050a,
        emissiveIntensity: 0.45,
        roughness: 0.12,
        clearcoat: 0.85,
        clearcoatRoughness: 0.08,
        envMapIntensity: 0.65,
      })
    );
    cherry.position.set(0.08, -0.04, 0);
    cherry.rotation.z = -0.3;
    cherryGroup.add(cherry);
    this.garnishMeshes.cherry = cherryGroup;

    // 5. Lush 36-Needle Curved 3D Rosemary Sprig (soft sage-pine green, zero dark edges!)
    const rosemary = new THREE.Group();
    const rCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.30, 0),
      new THREE.Vector3(0.03, 0.05, 0.01),
      new THREE.Vector3(-0.02, 0.42, -0.01),
      new THREE.Vector3(0.02, 0.68, 0.01),
    ]);
    const rStem = new THREE.Mesh(
      new THREE.TubeGeometry(rCurve, 14, 0.016, 8, false),
      new THREE.MeshStandardMaterial({ color: 0x626e3f, emissive: 0x222914, emissiveIntensity: 0.35, roughness: 0.7, envMapIntensity: 0.3 })
    );
    rosemary.add(rStem);
    const needleMat = new THREE.MeshStandardMaterial({
      color: 0x73994b,
      emissive: 0x263b16,
      emissiveIntensity: 0.42,
      roughness: 0.5,
      envMapIntensity: 0.3,
    });
    const needleGeo = new THREE.CylinderGeometry(0.004, 0.014, 0.21, 6);
    needleGeo.translate(0, 0.105, 0);
    for (let i = 0; i < 36; i++) {
      const n = new THREE.Mesh(needleGeo, needleMat);
      const t = i / 36;
      const a = i * 2.15;
      const y = -0.18 + t * 0.84;
      n.position.set(Math.cos(a) * 0.014, y, Math.sin(a) * 0.014);
      const tilt = 0.52 + (1 - t) * 0.35;
      n.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
      rosemary.add(n);
    }
    this.garnishMeshes.rosemary = rosemary;

    // 6. Fine Flaky Maldon Sea-Salt Half-Rim (bright crystalline flakes, zero dark shadow!)
    const salt = new THREE.Group();
    const grainGeo = new THREE.OctahedronGeometry(0.013, 0);
    const grainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x55524c,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      envMapIntensity: 0.5,
    });
    for (let i = 0; i < 140; i++) {
      const a = (i / 140) * Math.PI;
      const g = new THREE.Mesh(grainGeo, grainMat);
      const radialJitter = 0.97 + Math.random() * 0.06;
      const yJitter = -0.045 + Math.random() * 0.065;
      g.position.set(Math.cos(a) * radialJitter, yJitter, Math.sin(a) * radialJitter);
      g.scale.set(0.7 + Math.random() * 0.8, 0.5 + Math.random() * 0.6, 0.7 + Math.random() * 0.8);
      g.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      salt.add(g);
    }
    this.garnishMeshes.salt_rim = salt;

    Object.values(this.garnishMeshes).forEach((m) => {
      m.visible = false;
      m.renderOrder = 9;
      this.garnishRoot.add(m);
    });
  }

  _setupStreamAndParticles() {
    this.streamMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6a855,
      transparent: true,
      opacity: 0.88,
      roughness: 0.06,
      clearcoat: 0.9,
      depthWrite: false,
    });
    this.streamMeshes = [];

    this.dropGroup = new THREE.Group();
    this.scene.add(this.dropGroup);
    this.drops = [];
    const dGeo = new THREE.SphereGeometry(0.024, 8, 8);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xffe4a0, roughness: 0.14, transparent: true, opacity: 0.85 });
      const mesh = new THREE.Mesh(dGeo, mat);
      mesh.visible = false;
      this.dropGroup.add(mesh);
      this.drops.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0 });
    }
  }

  _setStreams(streamList) {
    // Clear previous frame streams
    for (const m of this.streamMeshes) {
      this.scene.remove(m);
      m.geometry.dispose();
    }
    this.streamMeshes = [];
    if (!streamList || streamList.length === 0) return;

    for (const s of streamList) {
      const curve = new THREE.QuadraticBezierCurve3(s.start, s.mid, s.end);
      const geo = new THREE.TubeGeometry(curve, 16, s.radius, 8, false);
      this.streamMat.color.setHex(s.colorHex);
      const mesh = new THREE.Mesh(geo, this.streamMat);
      mesh.renderOrder = 7;
      this.scene.add(mesh);
      this.streamMeshes.push(mesh);
    }
  }

  resetVesselParticles() {
    for (const c of this.iceCubes) {
      this.iceGroup.remove(c.mesh);
    }
    this.iceCubes = [];
    this.bubbles.forEach((b) => { b.active = false; b.mesh.visible = false; });
    this.drops.forEach((d) => { d.life = 0; d.mesh.visible = false; });
    this.waveAmp = 0;
    this.orbitAngle = 0;
    this.orbitTarget = 0;
    this._lastLiqKey = '';
  }

  /**
   * Spawn Large Hand-Carved Crystal Clear Ice Blocks from the exact tongs release position!
   */
  spawnIceCube(vesselType, idx, dropPos = null) {
    const spec = VESSEL_SPECS[vesselType] || VESSEL_SPECS.rocks;
    const size =
      vesselType === 'rocks' ? 0.50 :
      vesselType === 'flute' ? 0.34 :
      vesselType === 'hurricane' || vesselType === 'poco' ? 0.36 :
      vesselType === 'copa' ? 0.39 : 0.40;

    const cubeGroup = new THREE.Group();
    const geo = createChamferedIceGeo(size);
    const body = new THREE.Mesh(geo, this.iceMat);
    body.renderOrder = 5;
    cubeGroup.add(body);

    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 32), this.iceEdgeMat);
    edges.renderOrder = 5;
    cubeGroup.add(edges);

    const maxOffset = Math.max(0.06, spec.innerR(spec.topY - size * 0.5) - size * 0.58);
    const x = dropPos
      ? clamp(dropPos.x, -maxOffset, maxOffset)
      : (Math.random() - 0.5) * maxOffset * 1.3;
    const z = (Math.random() - 0.5) * maxOffset * 1.2;
    const startY = dropPos ? Math.max(spec.topY + 0.12, dropPos.y - MAT_TOP_Y) : spec.topY + 0.9;

    cubeGroup.position.set(x, startY, z);
    cubeGroup.rotation.set(Math.random() * 0.7, Math.random() * 1.4, Math.random() * 0.6);
    this.iceGroup.add(cubeGroup);

    this.iceCubes.push({
      mesh: cubeGroup,
      x,
      y: startY,
      z,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -0.6,
      vz: (Math.random() - 0.5) * 0.25,
      rx: (Math.random() - 0.5) * 2.8,
      ry: (Math.random() - 0.5) * 2.8,
      size,
      settled: false,
      seed: idx * 1.7 + Math.random(),
    });
  }

  addSplash(x, y, colorHex = 0xfff0d0, count = 6) {
    let spawned = 0;
    for (const d of this.drops) {
      if (d.life <= 0) {
        d.life = 1.0;
        d.mesh.visible = true;
        d.mesh.material.color.setHex(colorHex);
        d.mesh.position.set(x + (Math.random() - 0.5) * 0.16, y, (Math.random() - 0.5) * 0.16);
        d.vx = (Math.random() - 0.5) * 1.4;
        d.vy = 1.0 + Math.random() * 1.4;
        d.vz = (Math.random() - 0.5) * 1.1;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  addAromaSparkles(_x, _y, count = 12) {
    this.addSplash(0, 2.0, 0xf2d9a0, Math.min(12, count));
  }

  pulseWave(amount = 6) {
    this.waveAmp = Math.min(0.05, this.waveAmp + amount * 0.004);
  }

  addOrbitDelta(dx) {
    this.orbitTarget += dx * 0.012;
  }

  /**
   * Renders a dedicated wide-editorial studio snapshot at exact poster frame dimensions
   * so the full cocktail (from garnish tip to crystal base & bar mat) is never cropped,
   * regardless of whether the user is on a tall mobile screen or wide desktop.
   */
  capturePosterSnapshot(targetW = 896, targetH = 740) {
    const prevWidth = this.width;
    const prevHeight = this.height;
    const prevDpr = this.renderer.getPixelRatio();
    const prevAspect = this.camera.aspect;
    const prevFov = this.camera.fov;
    const prevPos = this.camera.position.clone();
    const prevQuat = this.camera.quaternion.clone();

    this.width = targetW;
    this.height = targetH;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(targetW, targetH, false);
    this._fitBackgroundTexture();

    const spec = VESSEL_SPECS[this.currentVesselType] || VESSEL_SPECS.highball;
    const isDualCheers = !!this.friendHeroGroup?.visible;
    const spanY = spec.topY + 0.68;
    const fov = isDualCheers ? 40 : 36;
    const desiredH = spanY / (isDualCheers ? 0.74 : 0.82);
    const camZ = clamp(desiredH / (2 * Math.tan(THREE.MathUtils.degToRad(fov * 0.5))), isDualCheers ? 6.55 : 5.15, isDualCheers ? 7.45 : 6.25);
    const lookY = spec.topY * 0.54 + 0.08;

    this.camera.aspect = targetW / targetH;
    this.camera.fov = fov;
    this.camera.position.set(0, lookY + 0.56, camZ);
    this.camera.lookAt(0, lookY, 0);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);

    const snap = document.createElement('canvas');
    snap.width = targetW;
    snap.height = targetH;
    const sctx = snap.getContext('2d');
    sctx.drawImage(this.canvas, 0, 0, targetW, targetH);

    // Restore live viewport immediately
    this.width = prevWidth;
    this.height = prevHeight;
    this.renderer.setPixelRatio(prevDpr);
    this.renderer.setSize(prevWidth, prevHeight, false);
    this._fitBackgroundTexture();
    this.camera.aspect = prevAspect;
    this.camera.fov = prevFov;
    this.camera.position.copy(prevPos);
    this.camera.quaternion.copy(prevQuat);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);

    return snap;
  }

  update(dt, state) {
    this._lastDt = dt;
    this.time += dt;
    this.waveAmp *= Math.pow(0.06, dt);

    const vesselType = state.activeVessel;
    const spec = VESSEL_SPECS[vesselType] || VESSEL_SPECS.rocks;
    // Shaken drinks (after shake) & stirred drinks (once stirred > 45%) blend homogeneously;
    // build/layered drinks stratify LIVE with every single pour!
    const isBlended = state.hasFoam || (state.recipe?.method === 'stir' && state.stirProgress > 45);
    const colors = computeLiquidColors(state.vesselLayers, isBlended);
    let effectiveCap = spec.capacity;
    if (vesselType !== 'shaker' && state.recipe) {
      const recipeTotal =
        (state.recipe.jiggerSteps || []).reduce((s, x) => s + x.amount, 0) +
        (state.recipe.mixerSteps || []).reduce((s, x) => s + x.amount, 0);
      if (recipeTotal > 0) {
        // Fill generously to ~93.5% of the glass height on exact recipe spec, leaving just a neat garnish rim margin
        effectiveCap = recipeTotal / 0.935;
      }
    }
    const fillRatio = clamp(colors.totalMl / effectiveCap, 0, 0.96);
    const liqHeight = fillRatio * (spec.topY - spec.bottomY - 0.025);
    const liqTopY = spec.bottomY + liqHeight;

    // 1. Switch active 3D vessel
    if (this.currentVesselType !== vesselType) {
      Object.entries(this.vessels).forEach(([k, v]) => { v.visible = k === vesselType; });
      this.currentVesselType = vesselType;
      this._lastLiqKey = '';
    }

    // 2. Position hero vessel cleanly on the silicone bar mat (or dual-glass Cheers clink!)
    const isCheers = state.step === 'cheers' && this.friendHeroGroup?.visible;
    if (this.cheersPropsGroup) this.cheersPropsGroup.visible = isCheers;
    if (this.candleLightL && this.candleLightR) {
      if (isCheers) {
        this.candleLightL.intensity = 2.6 + Math.sin(this.time * 9.3) * 0.35 + Math.cos(this.time * 15.1) * 0.18;
        this.candleLightR.intensity = 2.4 + Math.cos(this.time * 8.7) * 0.35 + Math.sin(this.time * 14.3) * 0.18;
      } else {
        this.candleLightL.intensity = 0;
        this.candleLightR.intensity = 0;
      }
    }
    if (isCheers) {
      const coasterOffsetY = 0.056; // sit cleanly on top of the Blender marble coasters!
      const S = 0.90;
      const maxLean = 0.14; // dignified ~8° crystal clink tilt
      const specL = VESSEL_SPECS[this.friendGlassType || 'rocks'] || VESSEL_SPECS.rocks;
      const specR = spec;
      const hContact = Math.min(specL.topY, specR.topY);
      const rL = (specL.innerR(hContact) || specL.rimR) + 0.045;
      const rR = (specR.innerR(hContact) || specR.rimR) + 0.045;
      // Exact geometric rim-to-rim kiss distance at peak tilt (ZERO glass clipping!)
      const reachL = S * (hContact * Math.sin(maxLean) + rL * Math.cos(maxLean));
      const reachR = S * (hContact * Math.sin(maxLean) + rR * Math.cos(maxLean));
      const clinkSepX = (reachL + reachR) * 0.5 + 0.015;
      const restSepX = Math.max(clinkSepX + 0.24, 1.04);

      let lift = 0;
      let lean = 0;
      let sepX = restSepX;
      if (this.cheersAnim?.active) {
        this.cheersAnim.t += dt;
        const p = this.cheersAnim.t;
        // 0..0.48s: lift & glide inward to exact rim kiss; 0.48..0.66s: gentle recoil; 0.66..1.38s: settle back
        if (p < 0.48) {
          const e = 1 - Math.pow(1 - p / 0.48, 3);
          lift = e * 0.44;
          lean = e * maxLean;
          sepX = restSepX - e * (restSepX - clinkSepX);
        } else if (p < 0.66) {
          const contactWorldY = MAT_TOP_Y + coasterOffsetY + 0.44 + S * hContact * Math.cos(maxLean);
          if (!this.cheersAnim.clinked) {
            this.cheersAnim.clinked = true;
            this.addSplash(0, contactWorldY, 0xfff0c8, 12);
            this.pulseWave(6);
            this.clinkHaloLife = 1.0;
            if (this.clinkHalo) {
              this.clinkHalo.position.set(0, contactWorldY, 0.15);
              this.clinkHalo.visible = true;
            }
            if (typeof this.cheersAnim.onClink === 'function') this.cheersAnim.onClink();
          }
          const b = (p - 0.48) / 0.18;
          lift = 0.44 - b * 0.05;
          lean = maxLean - Math.sin(b * Math.PI) * 0.035;
          sepX = clinkSepX + b * 0.06;
        } else if (p < 1.38) {
          const r = (p - 0.66) / 0.72;
          const ease = 1 - Math.pow(1 - r, 2);
          lift = 0.39 * (1 - ease);
          lean = maxLean * (1 - ease);
          sepX = clinkSepX + 0.06 + ease * (restSepX - clinkSepX - 0.06);
        } else {
          this.cheersAnim.active = false;
        }
      }
      this.friendHeroGroup.position.set(-sepX, MAT_TOP_Y + coasterOffsetY + lift, 0);
      this.friendHeroGroup.scale.setScalar(S);
      this.friendHeroGroup.rotation.z = -lean;
      this.friendHeroGroup.rotation.y = Math.sin(this.time * 0.55) * 0.14;

      this.heroGroup.position.set(sepX, MAT_TOP_Y + coasterOffsetY + lift, 0);
      this.heroGroup.scale.setScalar(S);
      this.heroGroup.rotation.z = lean;
      this.heroGroup.rotation.y = -Math.sin(this.time * 0.55) * 0.14;

      // Smoothly pull camera back in Dual-Glass Cheers mode so BOTH glasses, coasters & candles have generous breathing room!
      const aspect = Math.max(0.42, this.camera.aspect || 0.5);
      const cheersZ = clamp(2.12 / (Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * aspect), 9.2, 13.4);
      const cheersY = aspect < 0.8 ? 2.85 : 2.68;
      this.camera.position.x += (0 - this.camera.position.x) * Math.min(1, dt * 6);
      this.camera.position.y += (cheersY - this.camera.position.y) * Math.min(1, dt * 6);
      this.camera.position.z += (cheersZ - this.camera.position.z) * Math.min(1, dt * 6);
      this.camera.lookAt(0, 1.12, 0);
    } else {
      if (this.friendHeroGroup) {
        this.friendHeroGroup.visible = false;
        this.friendHeroGroup.scale.setScalar(1);
      }
      if (this._baseCamPos) {
        this.camera.position.lerp(this._baseCamPos, Math.min(1, dt * 6));
        this.camera.lookAt(this._baseCamPos.x, this._baseLookY ?? 1.24, 0);
      }
      const targetHeroX = state.step === 'jigger' ? -0.68 : 0;
      this.heroGroup.position.x += (targetHeroX - this.heroGroup.position.x) * Math.min(1, dt * 8);
      this.heroGroup.position.y = MAT_TOP_Y;
      this.heroGroup.rotation.z = 0;

      if (state.step === 'complete') {
        this.orbitTarget += dt * 0.34;
        this.orbitAngle += (this.orbitTarget - this.orbitAngle) * Math.min(1, dt * 6);
        this.heroGroup.rotation.y = this.orbitAngle;
      } else {
        this.heroGroup.rotation.y += (0 - this.heroGroup.rotation.y) * Math.min(1, dt * 6);
      }
    }

    // Stainless Shaker lid & frost transition (pure metallic 1.0 at 0 frost!)
    if (vesselType === 'shaker') {
      this.shakerLid.visible = state.step === 'shake' || state.shakerClosed;
      const frost = state.frostLevel || 0;
      this.shakerSteelMat.roughness = 0.19 + frost * 0.56;
      this.shakerSteelMat.metalness = 1.0 - frost * 0.45;
      this.shakerSteelMat.color.setRGB(0.86 + frost * 0.1, 0.89 + frost * 0.08, 0.91 + frost * 0.07);
      if (state.step === 'shake') {
        const energy = state.shakeEnergy || 0;
        const liftY = energy > 0.04 ? 0.36 + energy * 0.22 : 0;
        this.vesselRoot.position.x = (state.shakeOffsetX || 0) * 0.024;
        this.vesselRoot.position.y += (liftY + (state.shakeOffsetY || 0) * 0.022 - this.vesselRoot.position.y) * Math.min(1, dt * 18);
        this.vesselRoot.rotation.z = -(state.shakeAngle || 0) * 1.85;
        this.vesselRoot.rotation.x = Math.sin(this.time * 22) * energy * 0.16;
      } else {
        this.vesselRoot.position.set(0, 0, 0);
        this.vesselRoot.rotation.set(0, 0, 0);
      }
    } else {
      this.vesselRoot.position.set(0, 0, 0);
      this.vesselRoot.rotation.set(0, 0, 0);
    }

    // 3. Exact Flush 3D Liquid Volume & Foam Crown
    if (vesselType !== 'shaker' && colors.totalMl > 0.5 && liqHeight > 0.02) {
      this.liquidMesh.visible = true;
      const liqKey = `${vesselType}:${liqTopY.toFixed(3)}:${colors.streamHex}:${colors.strataKey || 's'}:${colors.hasSink ? colors.sinkRatio.toFixed(2) : '0'}`;
      if (liqKey !== this._lastLiqKey) {
        this._rebuildLiquidGeometry(vesselType, liqTopY, colors);
        this._lastLiqKey = liqKey;
      }
      this.liquidMat.opacity = colors.opacity;
      this.liquidMat.roughness = colors.roughness;
      this.liquidMat.emissive.copy(colors.emissiveColor);
      this.liquidMesh.position.y = Math.sin(this.time * 6) * this.waveAmp * 0.35;

      // Update caustic light & backlight
      this.causticMat.color.copy(colors.color);
      this.causticMat.opacity = clamp(fillRatio * 0.52, 0, 0.44);
      this.backLight.color.copy(colors.color).lerp(new THREE.Color(0xffe6ba), 0.5);

      if (state.hasFoam && fillRatio > 0.14) {
        const topR = Math.max(0.05, spec.innerR(liqTopY) - 0.014);
        this.foamMesh.visible = true;
        this.foamMesh.scale.set(topR, 1, topR);
        this.foamMesh.position.y = liqTopY + 0.058;
      } else {
        this.foamMesh.visible = false;
      }

      // Custom Latte Art Surface Texture mapped directly on top of finished 3D coffee cup!
      if (this.latteArtDisc) {
        const showLatteArt = !!(state.coffee?.latteArtApplied && this.latteArtTex && fillRatio > 0.14);
        this.latteArtDisc.visible = showLatteArt;
        if (showLatteArt) {
          const topR = Math.max(0.05, spec.innerR(liqTopY) - 0.012);
          this.latteArtDisc.scale.set(topR, topR, 1);
          this.latteArtDisc.position.y = liqTopY + (state.hasFoam ? 0.122 : 0.016);
        }
      }
    } else {
      if (this.latteArtDisc) this.latteArtDisc.visible = false;
      this.liquidMesh.visible = false;
      this.foamMesh.visible = false;
      this.causticMat.opacity = 0;
    }

    // 4. Real 3D Rigid-Body Stacking & Subtle Archimedes Buoyancy Physics!
    const showIce =
      vesselType !== 'coupe' &&
      vesselType !== 'margarita' &&
      vesselType !== 'martini' &&
      vesselType !== 'shaker';
    this.iceGroup.visible = showIce;
    const hasLiq = colors.totalMl > 8;

    // 4a. Integrate gravity, realistic Archimedes buoyancy (ice density 0.92), and calm rest-damping (zero jitter!)
    const liqChanged = Math.abs(liqTopY - (this._lastIceLiqY ?? -1)) > 0.004;
    this._lastIceLiqY = liqTopY;
    const isStirring = (state.stirVelocity || 0) > 0.08;

    for (const cube of this.iceCubes) {
      if (liqChanged || isStirring) cube.settled = false;
      const half = cube.size * 0.5;
      const submerged01 = hasLiq ? clamp((liqTopY - (cube.y - half)) / cube.size, 0, 1) : 0;

      // Gravity downward (-10.8); submerged ice gets gentle Archimedes lift (+11.75 * sub01)
      const gravity = -10.8;
      const buoyancy = submerged01 * 11.75;
      const netAccY = gravity + buoyancy;

      // Only integrate forces when awake or net vertical acceleration is meaningful
      if (!cube.settled || Math.abs(netAccY) > 1.2) {
        cube.vy += netAccY * dt;
      }

      // Strong viscous liquid damping & dry floor friction so ice settles calmly with zero oscillation
      const horizDamp = submerged01 > 0.05 ? Math.pow(0.015, dt) : Math.pow(0.18, dt);
      const vertDamp = submerged01 > 0.05 ? Math.pow(0.02, dt) : Math.pow(0.72, dt);
      cube.vx *= horizDamp;
      cube.vz *= horizDamp;
      cube.vy *= vertDamp;

      // Silky, dignified bartender tangential swirl during Stir
      if (isStirring) {
        const stir = Math.min(1.0, state.stirVelocity * 0.30);
        const r = Math.hypot(cube.x, cube.z);
        if (r > 0.03) {
          const tx = -cube.z / r;
          const tz = cube.x / r;
          cube.vx += tx * stir * dt * 1.25;
          cube.vz += tz * stir * dt * 1.25;
        }
        const hSpeed = Math.hypot(cube.vx, cube.vz);
        if (hSpeed > 0.52) {
          const s = 0.52 / hSpeed;
          cube.vx *= s;
          cube.vz *= s;
        }
        cube.mesh.rotation.y += stir * dt * 0.48;
      }

      // Velocity sleep deadzone: eliminates micro-jitter when ice has come to rest!
      if (!isStirring && !liqChanged && Math.hypot(cube.vx, cube.vy, cube.vz) < 0.09) {
        cube.vx = 0;
        cube.vy = 0;
        cube.vz = 0;
        cube.settled = true;
      }

      cube.x += cube.vx * dt;
      cube.y += cube.vy * dt;
      cube.z += cube.vz * dt;

      // Tumble gently while falling; once settled, completely still
      const speed = Math.hypot(cube.vx, cube.vy, cube.vz);
      if (!cube.settled && speed > 0.30) {
        cube.mesh.rotation.x += cube.rx * dt * Math.min(0.55, speed * 0.35);
        cube.mesh.rotation.y += cube.ry * dt * Math.min(0.55, speed * 0.35);
      }
    }

    // 4b. Calm 3D pairwise stacking separation (with resting slop to prevent jitter!)
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < this.iceCubes.length; i++) {
        const a = this.iceCubes[i];
        for (let j = i + 1; j < this.iceCubes.length; j++) {
          const b = this.iceCubes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const distSq = dx * dx + dy * dy + dz * dz;
          const minDist = (a.size + b.size) * 0.51;
          if (distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq) || 0.001;
            const rawOverlap = minDist - dist;
            if (rawOverlap <= 0.008) continue; // resting slop: zero micro-jitter!
            const overlap = (rawOverlap - 0.008) * 0.38;
            const nx = dx / dist;
            const ny = dy / dist;
            const nz = dz / dist;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            a.z -= nz * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;
            b.z += nz * overlap;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const rvz = b.vz - a.vz;
            const relNorm = rvx * nx + rvy * ny + rvz * nz;
            if (relNorm < -0.14) {
              const impulse = -relNorm * 0.42;
              a.vx -= nx * impulse;
              a.vy -= ny * impulse;
              a.vz -= nz * impulse;
              b.vx += nx * impulse;
              b.vy += ny * impulse;
              b.vz += nz * impulse;
            } else if (relNorm < 0) {
              // Quietly cancel tiny approach velocity without bouncing
              const cancel = -relNorm * 0.5;
              a.vx -= nx * cancel;
              a.vy -= ny * cancel;
              a.vz -= nz * cancel;
              b.vx += nx * cancel;
              b.vy += ny * cancel;
              b.vz += nz * cancel;
            }
          }
        }
      }

      // Enforce exact 3D rotated OBB (all 8 corners) vs glass floor, rim ceiling, and curved inner wall
      const rotMat = new THREE.Matrix4();
      const CORNERS = [
        [-1, -1, -1], [-1, -1, 1], [-1, 1, -1], [-1, 1, 1],
        [1, -1, -1], [1, -1, 1], [1, 1, -1], [1, 1, 1],
      ];

      for (const cube of this.iceCubes) {
        const half = cube.size * 0.485;
        const floorY =
          vesselType === 'copa' ? spec.bottomY + 0.30 :
          vesselType === 'poco' || vesselType === 'flute' ? spec.bottomY + 0.22 :
          vesselType === 'hurricane' ? spec.bottomY + 0.10 :
          spec.bottomY + 0.015;
        const maxSafeY = spec.topY - cube.size * 0.10;

        rotMat.makeRotationFromEuler(cube.mesh.rotation);
        const e = rotMat.elements;

        // 1. Exact rotated floor containment (lowest corner never penetrates glass base)
        let minCornerY = Infinity;
        for (let k = 0; k < 8; k++) {
          const [sx, sy, sz] = CORNERS[k];
          const wy = cube.y + (e[1] * sx + e[5] * sy + e[9] * sz) * half;
          if (wy < minCornerY) minCornerY = wy;
        }
        if (minCornerY < floorY) {
          cube.y += floorY - minCornerY;
          if (!cube.settled && cube.vy < -1.2) {
            this.pulseWave(5);
            this.addSplash(this.heroGroup.position.x + cube.x, MAT_TOP_Y + liqTopY + 0.04, colors.streamHex, 4);
          }
          cube.vy = Math.max(0, -cube.vy * 0.12);
          cube.vx *= 0.75;
          cube.vz *= 0.75;
          cube.settled = true;
        } else if (cube.y > maxSafeY && cube.settled) {
          cube.y = maxSafeY;
          cube.vy = Math.min(0, cube.vy);
        }

        // 2. Exact 8-corner curved glass wall containment (no rotated corner can EVER poke outside the glass!)
        for (let pass = 0; pass < 2; pass++) {
          let maxOverflow = 0;
          let pushX = 0;
          let pushZ = 0;
          for (let k = 0; k < 8; k++) {
            const [sx, sy, sz] = CORNERS[k];
            const wx = cube.x + (e[0] * sx + e[4] * sy + e[8] * sz) * half;
            const wy = cube.y + (e[1] * sx + e[5] * sy + e[9] * sz) * half;
            const wz = cube.z + (e[2] * sx + e[6] * sy + e[10] * sz) * half;
            const r = Math.hypot(wx, wz);
            const allowR = Math.max(0.02, spec.innerR(clamp(wy, spec.bottomY, spec.topY)) - 0.024);
            if (r > allowR && r > 1e-5) {
              const ov = r - allowR;
              if (ov > maxOverflow) {
                maxOverflow = ov;
                pushX = -(wx / r) * ov;
                pushZ = -(wz / r) * ov;
              }
            }
          }
          if (maxOverflow > 0) {
            cube.x += pushX;
            cube.z += pushZ;
            const pl = Math.hypot(pushX, pushZ);
            if (pl > 1e-5) {
              const nx = -pushX / pl;
              const nz = -pushZ / pl;
              const outDot = cube.vx * nx + cube.vz * nz;
              if (outDot > 0) {
                cube.vx -= nx * outDot * 1.15;
                cube.vz -= nz * outDot * 1.15;
              }
            }
          } else {
            break;
          }
        }
      }
    }

    for (const cube of this.iceCubes) {
      cube.mesh.position.set(cube.x, cube.y, cube.z);
    }

    // 5. Effervescent Carbonation Bubbles strictly inside innerR(y)
    this.bubbleGroup.visible = colors.carbonated && colors.totalMl > 10 && vesselType !== 'shaker';
    if (this.bubbleGroup.visible) {
      for (const b of this.bubbles) {
        if (!b.active && Math.random() < 0.09) {
          b.active = true;
          const a = Math.random() * Math.PI * 2;
          const rad = Math.random() * Math.max(0.05, spec.innerR(spec.bottomY + 0.1) - 0.08);
          b.x = Math.cos(a) * rad;
          b.z = Math.sin(a) * rad;
          b.y = spec.bottomY + 0.05;
          b.vy = 0.45 + Math.random() * 0.65;
          b.mesh.visible = true;
        }
        if (b.active) {
          b.y += b.vy * dt;
          b.mesh.position.set(b.x + Math.sin(this.time * 5 + b.wobble) * 0.014, b.y, b.z);
          if (b.y >= liqTopY - 0.02) {
            b.active = false;
            b.mesh.visible = false;
          }
        }
      }
    }

    // Animate Dynamic Showcase Backdrop FX (Bokeh / Stardust / Rain)
    if (this.bokehGroup?.visible) {
      for (const o of this.bokehOrbs) {
        o.sp.position.x = o.bx + Math.sin(this.time * o.spd + o.phase) * 0.42;
        o.sp.position.y = o.by + Math.cos(this.time * o.spd * 0.8 + o.phase) * 0.28;
        o.sp.material.opacity = o.baseOp * (0.65 + 0.35 * Math.sin(this.time * 1.1 + o.phase));
      }
    }
    if (this.stardustGroup?.visible) {
      for (const m of this.stardustMotes) {
        m.y += m.spd * dt;
        if (m.y > 4.2) m.y = 0.05;
        m.sp.position.set(m.x + Math.sin(this.time * 0.9 + m.phase) * 0.16, m.y, m.z);
        m.sp.material.opacity = 0.28 + 0.42 * (0.5 + 0.5 * Math.sin(this.time * 2.4 + m.phase));
      }
    }
    if (this.rainGroup?.visible) {
      for (const r of this.rainStreaks) {
        r.y -= r.spd * dt;
        r.x -= r.spd * 0.14 * dt;
        if (r.y < -0.2) {
          r.y = 5.2;
          r.x = r.x < -4.2 ? r.x + 8.0 : r.x;
        }
        r.mesh.position.set(r.x, r.y, r.z);
      }
    }

    // Animate Expanding Golden Clink-Halo Ring
    if (this.clinkHaloLife > 0 && this.clinkHalo) {
      this.clinkHaloLife = Math.max(0, this.clinkHaloLife - dt * 1.45);
      const prog = 1 - this.clinkHaloLife;
      const sc = 0.7 + prog * 3.8;
      this.clinkHalo.scale.set(sc, sc, 1);
      this.clinkHaloMat.opacity = this.clinkHaloLife * 0.68;
      if (this.clinkHaloLife <= 0) this.clinkHalo.visible = false;
    }

    // Animate 3D Festival Ambiance (Fireworks / Snowflakes / Confetti)
    if (this.fireworksGroup?.visible) {
      for (const sh of this.fwShells) {
        sh.age = (sh.age + dt) % sh.period;
        const p = sh.age / sh.period;
        const fade = p < 0.09 ? p / 0.09 : Math.max(0, 1 - Math.pow((p - 0.09) / 0.91, 1.35));
        if (sh.flashSp) {
          const fl = p < 0.18 ? Math.sin((p / 0.18) * Math.PI) : 0;
          sh.flashSp.material.opacity = fl * 0.68;
          const fsc = 0.8 + p * 7.5;
          sh.flashSp.scale.set(fsc, fsc, 1);
        }
        for (const pt of sh.particles) {
          const drag = 1 - p * 0.46;
          const x = sh.cx + pt.vx * sh.age * drag;
          const y = sh.cy + pt.vy * sh.age * drag - 0.44 * sh.age * sh.age;
          const z = sh.cz + pt.vz * sh.age;
          pt.sp.position.set(x, y, z);
          const glitter = p > 0.32 ? (0.55 + 0.45 * Math.sin(this.time * 26 + pt.twinkle)) : 1.0;
          pt.sp.material.opacity = fade * glitter * 0.96;
          const sc = pt.baseSz * (1.18 - p * 0.42);
          pt.sp.scale.set(sc, sc, 1);
        }
      }
    }
    if (this.snowGroup?.visible) {
      for (const f of this.snowFlakes) {
        f.y -= f.spd * dt;
        if (f.y < -0.2) f.y = 5.2;
        f.sp.position.set(f.x + Math.sin(this.time * 0.9 + f.phase) * 0.28, f.y, f.z);
      }
    }
    if (this.confettiGroup?.visible) {
      for (const c of this.confettiPieces) {
        c.y -= c.spd * dt;
        if (c.y < -0.2) c.y = 5.2;
        c.m.position.set(c.x + Math.sin(this.time * 1.4 + c.phase) * 0.22, c.y, c.z);
        c.m.rotation.x += c.rx * dt;
        c.m.rotation.y += c.ry * dt;
      }
    }

    // 6. Bar Spoon (Stir)
    if (state.step === 'stir') {
      this.barSpoon.visible = true;
      const a = state.stirAngle || 0;
      const r = Math.max(0.1, spec.innerR(spec.bottomY + 0.3) - 0.14);
      this.barSpoon.position.set(Math.cos(a) * r, spec.bottomY + 0.04, Math.sin(a) * r);
      this.barSpoon.rotation.z = -Math.cos(a) * 0.12;
      this.barSpoon.rotation.x = Math.sin(a) * 0.12;
    } else {
      this.barSpoon.visible = false;
    }

    // 7. World-Space Anchor Aligned Tools & Pouring Streams
    this._updateIceTongs(state, spec);
    this._updateToolsAndStreams(dt, state, spec, colors, liqTopY);

    // 8. 3D Garnishes aligned precisely to spec.rimR & spec.topY
    this._updateGarnishes(state, spec, liqTopY);

    // 9. Splash droplets
    for (const d of this.drops) {
      if (d.life > 0) {
        d.vy -= 5.8 * dt;
        d.mesh.position.x += d.vx * dt;
        d.mesh.position.y += d.vy * dt;
        d.mesh.position.z += d.vz * dt;
        d.life -= dt * 1.9;
        d.mesh.material.opacity = Math.max(0, d.life * 0.85);
        if (d.life <= 0) d.mesh.visible = false;
      }
    }
  }

  _updateIceTongs(state, spec) {
    const canAddMore = state.iceCount < state.recipe.targetIce + 5;
    if (state.step !== 'ice' || !canAddMore) {
      this.tongsGroup.visible = false;
      return;
    }

    const t = state.iceTongs || { dragDown01: 0, aimX: 0, open01: 0, hasCube: true };
    this.tongsGroup.visible = true;

    const hoverY = MAT_TOP_Y + spec.topY + 0.76;
    const lowY = MAT_TOP_Y + spec.topY + 0.24;
    const bob = t.dragDown01 > 0.02 ? 0 : Math.sin(this.time * 2.6) * 0.04;
    const currY = hoverY + (lowY - hoverY) * clamp(t.dragDown01, 0, 1) + bob;
    const maxAim = Math.max(0.15, spec.rimR * 0.55);
    const currX = clamp(t.aimX || 0, -maxAim, maxAim);

    this.tongsGroup.position.set(currX, currY, 0.04);
    this.tongsGroup.rotation.z = -currX * 0.25;

    // Jaw opening angle when releasing the ice cube!
    const open = clamp(t.open01 || 0, 0, 1);
    this.tongLeftArm.rotation.z = -open * 0.32;
    this.tongRightArm.rotation.z = open * 0.32;

    const size = state.activeVessel === 'rocks' ? 0.50 : state.activeVessel === 'copa' ? 0.34 : 0.36;
    const scaleFactor = size / 0.42;
    this.tongsIceMesh.scale.setScalar(scaleFactor);
    this.tongsIceMesh.visible = !!t.hasCube;
  }

  getIceTongsWorldPos() {
    const v = new THREE.Vector3();
    this.tongsIceMesh.getWorldPosition(v);
    return v;
  }

  _updateToolsAndStreams(_dt, state, spec, _colors, liqTopY) {
    this.jiggerGroup.visible = false;
    this.squeezerGroup.visible = false;
    this.bottleGroup.visible = false;
    this.strainShakerGroup.visible = false;
    const streams = [];

    if (state.step === 'jigger') {
      const j = state.jigger;
      const ing = INGREDIENTS[j.ingredient];
      const isCitrus = j.ingredient === 'lemon_juice' || j.ingredient === 'lime_juice';
      const tip = j.tipProgress || 0;

      // Jigger rests on silicone bar mat at x=0.72; when tipping, solve EXACT pivot position
      // so the rotated pouring lip (-0.34, 1.38) hovers cleanly over the vessel mouth (x = vesselCenterX + 0.16)
      // instead of overshooting past the shaker!
      this.jiggerGroup.visible = true;
      const rotZ = tip * 1.52;
      const cosR = Math.cos(rotZ);
      const sinR = Math.sin(rotZ);
      const rimLocalX = -0.34;
      const rimLocalY = 1.38;
      const rotRimX = rimLocalX * cosR - rimLocalY * sinR;
      const rotRimY = rimLocalX * sinR + rimLocalY * cosR;

      const startPivotX = 0.72;
      const startPivotY = MAT_TOP_Y;
      const vesselCenterX = this.heroGroup.position.x;
      const endRimWorldX = vesselCenterX + 0.16;
      const endRimWorldY = MAT_TOP_Y + spec.topY + 0.34;
      const endPivotX = endRimWorldX - (-0.34 * Math.cos(1.52) - 1.38 * Math.sin(1.52));
      const endPivotY = endRimWorldY - (-0.34 * Math.sin(1.52) + 1.38 * Math.cos(1.52));

      // Smooth ease-in-out lift & tilt
      const liftT = Math.min(1, tip * 1.35);
      const smoothLift = liftT * liftT * (3 - 2 * liftT);
      const jx = startPivotX + (endPivotX - startPivotX) * smoothLift;
      const jy = startPivotY + (endPivotY - startPivotY) * smoothLift;

      // Clamp so pouring lip never drifts left of vessel center during mid-tilt
      const worldRimX = jx + rotRimX;
      const clampShiftX = tip > 0.05 && worldRimX < vesselCenterX + 0.05 ? (vesselCenterX + 0.05 - worldRimX) : 0;

      this.jiggerGroup.position.set(jx + clampShiftX, jy, 0.08);
      this.jiggerGroup.rotation.z = rotZ;
      this.jiggerGroup.updateMatrixWorld(true);

      // Target graduation ring
      const targetRatio = clamp(j.targetMl / 60, 0.1, 1);
      const tY = 0.55 + targetRatio * 0.81;
      const tR = 0.105 + (0.345 - 0.105) * targetRatio;
      this.jiggerTargetRing.position.y = tY;
      this.jiggerTargetRing.scale.set(tR / 0.24, tR / 0.24, 1);
      this.jiggerTargetRing.visible = tip < 0.05;

      // Exact tapered liquid inside jigger
      const fillMl = Math.max(0, j.currentMl * (1 - tip));
      if (fillMl > 0.3 && ing) {
        this.jiggerLiqMesh.visible = true;
        this._rebuildJiggerLiquid(fillMl);
        this.jiggerLiqMat.color.set(ing.hex);
      } else {
        this.jiggerLiqMesh.visible = false;
      }

      const jiggerFillTopWorldY = MAT_TOP_Y + 0.56 + clamp(j.currentMl / 60, 0, 1) * 0.80;

      if (isCitrus && tip < 0.05) {
        // 3D Stainless-Steel Citrus Squeezer centered DIRECTLY above Jigger (x = 0.72)!
        this.squeezerGroup.visible = true;
        this.squeezerGroup.position.set(0.72, MAT_TOP_Y + 2.08, 0.08);
        const isLime = j.ingredient === 'lime_juice';
        this.citrusRindMat.color.setHex(isLime ? 0x4d7c0f : 0xeab308);
        this.citrusCutMat.map = isLime ? this.limeTex : this.lemonTex;

        const sq = j.squeezeProgress || 0;
        this.squeezerUpperPivot.rotation.z = 0.58 - sq * 0.54;
        this.citrusHalfGroup.scale.set(1 + sq * 0.14, 1 - sq * 0.55, 1 + sq * 0.14);
        this.squeezerGroup.updateMatrixWorld(true);

        if (j.isPouring && sq > 0.18) {
          const drainPos = new THREE.Vector3();
          this.squeezerDrainAnchor.getWorldPosition(drainPos);
          const jColor = isLime ? 0xcde688 : 0xf7e47c;
          // 3 parallel fresh juice streams directly from the stainless bowl's bottom holes!
          [-0.07, 0, 0.07].forEach((ox, idx) => {
            const sVec = new THREE.Vector3(drainPos.x + ox, drainPos.y, drainPos.z);
            const eVec = new THREE.Vector3(0.72 + ox * 0.45, jiggerFillTopWorldY, 0.08);
            const mVec = new THREE.Vector3(
              (sVec.x + eVec.x) * 0.5 + Math.sin(this.time * 18 + idx) * 0.012,
              (sVec.y + eVec.y) * 0.5,
              0.08
            );
            streams.push({ start: sVec, mid: mVec, end: eVec, colorHex: jColor, radius: 0.016 });
          });
          if (Math.random() < 0.35) {
            this.addSplash(0.72, jiggerFillTopWorldY + 0.04, jColor, 2);
          }
        }
      } else if (ing && tip < 0.05) {
        // 3D Bottle positioned so its spout tip hovers RIGHT above the jigger center (x = 0.72)!
        this.bottleGroup.visible = true;
        this.bottleGlassMat.color.set(ing.bottleColor);
        this._applyBottleLabel(ing);

        const tilt01 = j.isPouring ? Math.max(0.4, state.pourFlow01 || 0.78) : (state.pourFlow01 || 0);
        const rotZ = 0.48 + tilt01 * 1.48; // 0.48..1.96 rad
        // Position bottle pivot dynamically so spout stays neatly above jigger x=0.72!
        const spoutLen = 2.26;
        const targetSpoutX = 0.78;
        const targetSpoutY = MAT_TOP_Y + 2.02;
        this.bottleGroup.rotation.z = rotZ;
        this.bottleGroup.position.set(
          targetSpoutX + Math.sin(rotZ) * spoutLen,
          targetSpoutY - Math.cos(rotZ) * spoutLen,
          0.08
        );
        this.bottleGroup.updateMatrixWorld(true);

        if (j.isPouring) {
          const spoutWorld = new THREE.Vector3();
          this.bottleSpoutAnchor.getWorldPosition(spoutWorld);
          const endWorld = new THREE.Vector3(0.72, jiggerFillTopWorldY, 0.08);
          const midWorld = new THREE.Vector3(
            (spoutWorld.x + endWorld.x) * 0.5 - 0.04,
            (spoutWorld.y + endWorld.y) * 0.5 + 0.08,
            0.08
          );
          streams.push({
            start: spoutWorld,
            mid: midWorld,
            end: endWorld,
            colorHex: new THREE.Color(ing.hex).getHex(),
            radius: 0.018 + tilt01 * 0.014,
          });
        }
      }

      // Stream from tipping Jigger Rim Anchor directly into Vessel center!
      if (tip > 0.28 && tip < 0.96 && ing) {
        const rimWorld = new THREE.Vector3();
        this.jiggerRimAnchor.getWorldPosition(rimWorld);
        const vesselCenterX = this.heroGroup.position.x;
        const targetY = state.activeVessel === 'shaker'
          ? MAT_TOP_Y + spec.topY - 0.18
          : MAT_TOP_Y + Math.max(spec.bottomY + 0.15, liqTopY);
        const endWorld = new THREE.Vector3(vesselCenterX, targetY, 0);
        const midWorld = new THREE.Vector3(
          (rimWorld.x + endWorld.x) * 0.5 - 0.05,
          Math.max(rimWorld.y, MAT_TOP_Y + spec.topY) + 0.04,
          0.04
        );
        streams.push({
          start: rimWorld,
          mid: midWorld,
          end: endWorld,
          colorHex: new THREE.Color(ing.hex).getHex(),
          radius: 0.026,
        });
      }
    } else if (state.step === 'strain') {
      // Tilted Stainless-Steel Shaker solved in closed form so shakerMouthAnchor ALWAYS aims cleanly into glass center!
      this.strainShakerGroup.visible = true;
      const pouring = state.isStraining;
      const tilt01 = pouring ? Math.max(0.58, state.pourFlow01 || 0.82) : 0.12;
      const rotZ = 0.52 + tilt01 * 1.02;
      const ax = -0.50;
      const ay = 1.88;
      const rx = ax * Math.cos(rotZ) - ay * Math.sin(rotZ);
      const ry = ax * Math.sin(rotZ) + ay * Math.cos(rotZ);
      const targetMouthX = pouring ? 0.16 : 0.46;
      const targetMouthY = MAT_TOP_Y + spec.topY + (pouring ? 0.44 : 0.62);

      this.strainShakerGroup.rotation.z = rotZ;
      this.strainShakerGroup.position.set(targetMouthX - rx, targetMouthY - ry, 0.04);
      this.strainShakerGroup.updateMatrixWorld(true);

      if (pouring) {
        const mouthWorld = new THREE.Vector3();
        this.shakerMouthAnchor.getWorldPosition(mouthWorld);
        const sColors = computeLiquidColors(state.shakerLayers.length ? state.shakerLayers : state.vesselLayers);
        const endWorld = new THREE.Vector3(0, MAT_TOP_Y + Math.max(spec.bottomY + 0.12, liqTopY), 0);
        const midWorld = new THREE.Vector3(
          (mouthWorld.x + endWorld.x) * 0.5 - 0.03,
          (mouthWorld.y + endWorld.y) * 0.5 + 0.10,
          0.02
        );
        streams.push({ start: mouthWorld, mid: midWorld, end: endWorld, colorHex: sColors.streamHex, radius: 0.030 });
      }
    } else if (state.step === 'mixer') {
      const ing = INGREDIENTS[state.activeMixer];
      if (ing) {
        this.bottleGroup.visible = true;
        this.bottleGlassMat.color.set(ing.bottleColor);
        this._applyBottleLabel(ing);

        const tilt01 = state.isPouringMixer ? Math.max(0.4, state.pourFlow01 || 0.78) : (state.pourFlow01 || 0);
        const rotZ = 0.48 + tilt01 * 1.48;
        const spoutLen = 2.26;
        const targetSpoutX = 0.20;
        const targetSpoutY = MAT_TOP_Y + spec.topY + 0.42;
        this.bottleGroup.rotation.z = rotZ;
        this.bottleGroup.position.set(
          targetSpoutX + Math.sin(rotZ) * spoutLen,
          targetSpoutY - Math.cos(rotZ) * spoutLen,
          0.05
        );
        this.bottleGroup.updateMatrixWorld(true);

        if (state.isPouringMixer) {
          const spoutWorld = new THREE.Vector3();
          this.bottleSpoutAnchor.getWorldPosition(spoutWorld);
          const endWorld = new THREE.Vector3(0.05, MAT_TOP_Y + Math.max(spec.bottomY + 0.1, liqTopY), 0);
          const midWorld = new THREE.Vector3(
            (spoutWorld.x + endWorld.x) * 0.5 - 0.04,
            (spoutWorld.y + endWorld.y) * 0.5 + 0.08,
            0.03
          );
          streams.push({
            start: spoutWorld,
            mid: midWorld,
            end: endWorld,
            colorHex: new THREE.Color(ing.hex).getHex(),
            radius: 0.02 + tilt01 * 0.015,
          });
        }
      }
    }

    const stepDt = this._lastDt || 0.016;
    this._updateCoffeeStation(stepDt, state, streams);
    this._updateBakeryStation(stepDt, state);
    this._setStreams(streams);
  }

  /* ============================================================
     3D Artisan Bakery Station (Mix / Knead / Proof / Score / Oven Bake / Showcase)
     ============================================================ */
  _setupBakeryStation() {
    this.bakeryStationGroup = new THREE.Group();
    this.bakeryStationGroup.visible = false;
    this.scene.add(this.bakeryStationGroup);
    this.ovenHeatMats = [];

    // Shared walnut wooden bakery board
    const boardMat = new THREE.MeshStandardMaterial({ color: 0x3b2414, roughness: 0.56, metalness: 0.04 });
    this.bakeryBoard = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.22, 0.09, 40), boardMat);
    this.bakeryBoard.position.set(0, MAT_TOP_Y + 0.045, 0.05);
    this.bakeryStationGroup.add(this.bakeryBoard);

    // 1. MIXING BOWL STATION
    this.bakeryMixGroup = new THREE.Group();
    this.bakeryMixGroup.position.set(0, MAT_TOP_Y, 0.05);
    this.bakeryBowlSlot = new THREE.Group();
    this.bakeryBowlSlot.scale.setScalar(1.38);
    this.bakeryMixGroup.add(this.bakeryBowlSlot);

    this.doughMat = new THREE.MeshStandardMaterial({ color: 0xf4e8cf, roughness: 0.72, metalness: 0.02 });
    this.mixDoughMesh = new THREE.Mesh(new THREE.SphereGeometry(0.46, 28, 20), this.doughMat);
    this.mixDoughMesh.scale.set(1.1, 0.65, 1.1);
    this.mixDoughMesh.position.set(0, 0.44, 0);
    this.bakeryMixGroup.add(this.mixDoughMesh);
    this.bakeryStationGroup.add(this.bakeryMixGroup);

    // 2. KNEAD / PROOF / SCORE / COMPLETE BREAD HERO GROUP
    this.bakeryDoughGroup = new THREE.Group();
    this.bakeryDoughGroup.position.set(0, MAT_TOP_Y + 0.1, 0.05);

    this.breadHeroMat = new THREE.MeshStandardMaterial({ color: 0xf4e8cf, roughness: 0.68, metalness: 0.02 });
    this.breadMeshHolder = new THREE.Group();

    // Sculpted artisan bread loaf / boule / croissant mesh (morphed by shape!)
    const bouleGeo = new THREE.SphereGeometry(0.58, 36, 24);
    bouleGeo.scale(1.15, 0.66, 0.96);
    this.breadMainMesh = new THREE.Mesh(bouleGeo, this.breadHeroMat);
    this.breadMainMesh.position.y = 0.34;
    this.breadMeshHolder.add(this.breadMainMesh);

    // 3 Artisan score slashes on top of the bread (revealed during score & bake!)
    const slashMat = new THREE.MeshStandardMaterial({ color: 0xffe6b8, roughness: 0.8 });
    this.breadSlashes = [];
    for (let i = -1; i <= 1; i++) {
      const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.46, 6, 12), slashMat);
      s.rotation.set(Math.PI / 2, 0, 0.45);
      s.position.set(i * 0.22, 0.69, 0);
      s.visible = false;
      this.breadMeshHolder.add(s);
      this.breadSlashes.push(s);
    }
    this.bakeryDoughGroup.add(this.breadMeshHolder);

    // Rolling pin & scoring lame slots
    this.bakeryPinSlot = new THREE.Group();
    this.bakeryPinSlot.scale.setScalar(1.28);
    this.bakeryPinSlot.position.set(0, 0.85, 0.18);
    this.bakeryDoughGroup.add(this.bakeryPinSlot);

    this.bakeryLameSlot = new THREE.Group();
    this.bakeryLameSlot.scale.setScalar(1.35);
    this.bakeryLameSlot.position.set(0.45, 0.95, 0.22);
    this.bakeryLameSlot.rotation.set(0.3, 0, 2.35);
    this.bakeryDoughGroup.add(this.bakeryLameSlot);

    // Warm freshly-baked steam wisps
    this.breadSteamPuffs = [];
    const bpGeo = new THREE.SphereGeometry(0.12, 10, 8);
    const bpMat = new THREE.MeshBasicMaterial({ color: 0xfff5e4, transparent: true, opacity: 0.22, depthWrite: false });
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Mesh(bpGeo, bpMat.clone());
      sp.visible = false;
      this.bakeryDoughGroup.add(sp);
      this.breadSteamPuffs.push({ mesh: sp, phase: i / 8 });
    }
    this.bakeryStationGroup.add(this.bakeryDoughGroup);

    // 3. BAKERY OVEN STATION (3D Blender Oven with internal warm light + bread rising inside!)
    this.bakeryOvenGroup = new THREE.Group();
    this.bakeryOvenGroup.position.set(0, MAT_TOP_Y, -0.18);
    this.bakeryOvenSlot = new THREE.Group();
    this.bakeryOvenSlot.scale.setScalar(1.48);
    this.bakeryOvenGroup.add(this.bakeryOvenSlot);

    this.ovenLight = new THREE.PointLight(0xff7a22, 0.0, 5.5, 1.5);
    this.ovenLight.position.set(-0.18, 1.05, 0.12);
    this.bakeryOvenGroup.add(this.ovenLight);
    this.bakeryStationGroup.add(this.bakeryOvenGroup);
  }

  _updateBakeryStation(dt, state) {
    const bSteps = ['mix_dough', 'knead', 'proof', 'score', 'bake'];
    const isBakeryComplete = state.step === 'complete' && state.recipe?.venue === 'bakery';
    const active = bSteps.includes(state.step) || isBakeryComplete;
    this.bakeryStationGroup.visible = active;

    if (!active) return;

    // Hide cocktail glass whenever we are in Bakery workflow or Bakery showcase
    this.heroGroup.visible = false;

    const b = state.bakery || {};
    const isMatcha = state.recipe?.id === 'matcha_shokupan';
    const rawColor = new THREE.Color(isMatcha ? 0xa4c486 : 0xf4e8cf);
    const bakedColor = new THREE.Color(isMatcha ? 0x698842 : 0xb8641c);

    // Shape bread proportions by recipe
    const shape = state.recipe?.breadShape || 'boule';
    if (shape === 'croissant' || shape === 'roll') {
      this.breadMainMesh.scale.set(1.38, 0.68, 0.72);
    } else if (shape === 'loaf') {
      this.breadMainMesh.scale.set(1.42, 0.92, 0.78);
    } else {
      this.breadMainMesh.scale.set(1.15, 0.72, 1.02);
    }

    this.bakeryBoard.visible = state.step !== 'mix_dough' && state.step !== 'bake';
    this.bakeryMixGroup.visible = state.step === 'mix_dough';
    this.bakeryOvenGroup.visible = state.step === 'bake';
    this.bakeryDoughGroup.visible = state.step !== 'mix_dough';
    this.bakeryPinSlot.visible = state.step === 'knead';
    this.bakeryLameSlot.visible = state.step === 'score';

    // Show score slashes after scoring
    const scCount = b.scoreCount || 0;
    this.breadSlashes.forEach((s, idx) => {
      s.visible = idx < scCount;
    });

    // Steam wisps only when freshly baked!
    this.breadSteamPuffs.forEach((sp) => {
      sp.mesh.visible = isBakeryComplete;
      if (isBakeryComplete) {
        const t = (this.time * 0.9 + sp.phase) % 1;
        sp.mesh.position.set(Math.sin(sp.phase * 15 + this.time) * 0.28, 0.85 + t * 1.05, Math.cos(sp.phase * 9) * 0.16);
        sp.mesh.scale.setScalar(0.5 + t * 1.3);
        sp.mesh.material.opacity = (1 - t) * 0.26;
      }
    });

    if (state.step === 'mix_dough') {
      this.doughMat.color.copy(rawColor);
      const p = clamp((b.mixProgress || 0) / 100, 0, 1);
      this.mixDoughMesh.scale.set(0.75 + p * 0.35, 0.45 + p * 0.35, 0.75 + p * 0.35);
      if (b.isMixing) {
        this.mixDoughMesh.rotation.y += dt * 5.2;
        this.bakeryMixGroup.rotation.y = Math.sin(this.time * 6) * 0.08;
      }
    } else if (state.step === 'knead') {
      this.bakeryDoughGroup.position.set(0, MAT_TOP_Y + 0.1, 0.05);
      this.bakeryDoughGroup.scale.setScalar(1.0);
      this.breadHeroMat.color.copy(rawColor);
      const pulse = b.isKneading ? Math.sin(this.time * 12) : 0;
      this.breadMeshHolder.scale.set(1 + pulse * 0.14, 1 - pulse * 0.16, 1 + pulse * 0.12);
      this.bakeryPinSlot.position.set(Math.sin(this.time * 7) * (b.isKneading ? 0.38 : 0.05), 0.76 - Math.abs(pulse) * 0.08, 0.08);
    } else if (state.step === 'proof') {
      this.bakeryDoughGroup.position.set(0, MAT_TOP_Y + 0.1, 0.05);
      const p = clamp((b.proofProgress || 0) / 100, 0, 1);
      const rise = 0.78 + p * 0.48 + Math.sin(this.time * 2.4) * 0.015;
      this.bakeryDoughGroup.scale.setScalar(rise);
      this.breadMeshHolder.scale.set(1, 1, 1);
      this.breadHeroMat.color.copy(rawColor);
    } else if (state.step === 'score') {
      this.bakeryDoughGroup.position.set(0, MAT_TOP_Y + 0.1, 0.05);
      this.bakeryDoughGroup.scale.setScalar(1.24);
      this.breadMeshHolder.scale.set(1, 1, 1);
      this.breadHeroMat.color.copy(rawColor);
      this.bakeryLameSlot.position.x = -0.35 + ((this.time * 0.7) % 1) * 0.7;
    } else if (state.step === 'bake') {
      const p = clamp((b.bakeProgress || 0) / 100, 0, 1);
      // Place the bread directly inside the 3D oven cavity on the baking rack!
      this.bakeryDoughGroup.position.set(-0.18, MAT_TOP_Y + 0.47, -0.14);
      this.bakeryDoughGroup.scale.setScalar(0.68 + p * 0.24);
      this.breadMeshHolder.scale.set(1, 1, 1);
      // Real-time Maillard caramelization browning from pale dough -> golden amber crust!
      this.breadHeroMat.color.copy(rawColor).lerp(bakedColor, Math.pow(p, 0.85));
      this.breadHeroMat.roughness = 0.72 - p * 0.24;
      const glow = b.isBaking ? 2.6 + Math.sin(this.time * 8) * 0.35 : 0.4;
      this.ovenLight.intensity = glow;
      this.ovenHeatMats.forEach((m) => { m.emissiveIntensity = b.isBaking ? 2.8 : 0.35; });
    } else if (isBakeryComplete) {
      this.bakeryDoughGroup.position.set(0, MAT_TOP_Y + 0.1, 0.05);
      this.bakeryDoughGroup.scale.setScalar(1.28);
      this.breadMeshHolder.scale.set(1, 1, 1);
      this.breadHeroMat.color.copy(bakedColor);
      this.breadHeroMat.roughness = 0.46;
      this.bakeryDoughGroup.rotation.y += dt * 0.42;
    }
  }

  /* ============================================================
     3D Specialty Barista Coffee Station (Weigh / Grind / Tamp / Extract / Steam / Latte Art)
     ============================================================ */
  _setupCoffeeStation() {
    this.coffeeStationGroup = new THREE.Group();
    this.coffeeStationGroup.visible = false;
    this.scene.add(this.coffeeStationGroup);

    // 1. WEIGHING STATION (Precision Scale + Dosing Cup + Roasted Coffee Beans)
    this.cafeWeighGroup = new THREE.Group();
    this.cafeWeighGroup.position.set(0, MAT_TOP_Y, 0.1);
    this.cafeScaleSlot = new THREE.Group();
    this.cafeScaleSlot.scale.setScalar(1.38);
    this.cafeWeighGroup.add(this.cafeScaleSlot);

    // Matte ceramic dosing cup on top of scale
    const cupGeo = new THREE.CylinderGeometry(0.42, 0.34, 0.52, 32, 1, true);
    const cupMat = new THREE.MeshStandardMaterial({
      color: 0x26211d,
      roughness: 0.42,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });
    const dosingCup = new THREE.Mesh(cupGeo, cupMat);
    dosingCup.position.set(0, 0.42, -0.06);
    this.cafeWeighGroup.add(dosingCup);
    const cupBottom = new THREE.Mesh(new THREE.CircleGeometry(0.34, 32), cupMat);
    cupBottom.rotation.x = -Math.PI / 2;
    cupBottom.position.set(0, 0.17, -0.06);
    this.cafeWeighGroup.add(cupBottom);

    // 36 sculpted roasted coffee beans piled inside dosing cup (revealed by grams!)
    const beanGeo = new THREE.SphereGeometry(0.062, 10, 8);
    beanGeo.scale(1.0, 0.62, 1.38);
    const beanMat = new THREE.MeshStandardMaterial({ color: 0x3b2010, roughness: 0.36, metalness: 0.08 });
    this.cafeBeans = [];
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(beanGeo, beanMat);
      const layer = Math.floor(i / 10);
      const ang = (i * 2.39996) % (Math.PI * 2);
      const rad = ((i % 10) / 10) * 0.25;
      m.position.set(Math.cos(ang) * rad, 0.22 + layer * 0.075, -0.06 + Math.sin(ang) * rad);
      m.rotation.set((i * 1.1) % 3, (i * 1.7) % 6, (i * 0.9) % 3);
      m.visible = false;
      this.cafeWeighGroup.add(m);
      this.cafeBeans.push(m);
    }
    this.coffeeStationGroup.add(this.cafeWeighGroup);

    // 2. GRINDING STATION (Single-Dose Burr Grinder + Bottomless Portafilter + Fluffy Grounds Mound)
    this.cafeGrindGroup = new THREE.Group();
    this.cafeGrindGroup.position.set(0, MAT_TOP_Y, 0.05);
    this.cafeGrinderMeshSlot = new THREE.Group();
    this.cafeGrinderMeshSlot.scale.setScalar(1.42);
    this.cafeGrinderMeshSlot.position.set(0, 0, -0.35);
    this.cafeGrindGroup.add(this.cafeGrinderMeshSlot);

    this.cafeGrindPfSlot = new THREE.Group();
    this.cafeGrindPfSlot.scale.setScalar(1.15);
    this.cafeGrindPfSlot.position.set(0, 0.42, 0.36);
    this.cafeGrindGroup.add(this.cafeGrindPfSlot);

    const groundsMat = new THREE.MeshStandardMaterial({ color: 0x3a2011, roughness: 0.94, metalness: 0.02 });
    this.cafeGrindMound = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 16), groundsMat);
    this.cafeGrindMound.position.set(0, 0.56, 0.36);
    this.cafeGrindMound.scale.set(1, 0.05, 1);
    this.cafeGrindMound.visible = false;
    this.cafeGrindGroup.add(this.cafeGrindMound);

    // Falling coffee grounds stream particles
    this.grindParticles = [];
    const gpGeo = new THREE.SphereGeometry(0.018, 6, 6);
    for (let i = 0; i < 18; i++) {
      const p = new THREE.Mesh(gpGeo, groundsMat);
      p.visible = false;
      this.cafeGrindGroup.add(p);
      this.grindParticles.push({ mesh: p, phase: i / 18 });
    }
    this.coffeeStationGroup.add(this.cafeGrindGroup);

    // 3. TAMPING STATION (Portafilter + Fluffy -> Compacted Puck + Calibrated Tamper)
    this.cafeTampGroup = new THREE.Group();
    this.cafeTampGroup.position.set(0, MAT_TOP_Y, 0.1);
    this.cafeTampPfSlot = new THREE.Group();
    this.cafeTampPfSlot.scale.setScalar(1.65);
    this.cafeTampPfSlot.position.set(-0.22, 0.08, 0);
    this.cafeTampGroup.add(this.cafeTampPfSlot);

    this.cafeTampMound = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.37, 0.22, 32), groundsMat);
    this.cafeTampMound.position.set(-0.22, 0.32, 0);
    this.cafeTampGroup.add(this.cafeTampMound);

    this.cafeTamperSlot = new THREE.Group();
    this.cafeTamperSlot.scale.setScalar(1.65);
    this.cafeTamperSlot.position.set(-0.22, 1.05, 0);
    this.cafeTampGroup.add(this.cafeTamperSlot);
    this.coffeeStationGroup.add(this.cafeTampGroup);

    // 4. ESPRESSO MACHINE & STEAM STATION (Semi-Automatic E61 Machine + Locked Portafilter + Milk Pitcher)
    this.cafeMachineGroup = new THREE.Group();
    this.cafeMachineGroup.position.set(0, MAT_TOP_Y, -0.32);
    this.cafeMachineMeshSlot = new THREE.Group();
    this.cafeMachineMeshSlot.scale.setScalar(1.42);
    this.cafeMachineGroup.add(this.cafeMachineMeshSlot);

    this.cafeExtractPfSlot = new THREE.Group();
    this.cafeExtractPfSlot.scale.setScalar(1.0);
    this.cafeExtractPfSlot.position.set(0, 1.24, 0.40);
    this.cafeExtractPfSlot.rotation.y = -0.32;
    this.cafeMachineGroup.add(this.cafeExtractPfSlot);

    this.cafePitcherSlot = new THREE.Group();
    this.cafePitcherSlot.scale.setScalar(1.18);
    this.cafePitcherSlot.position.set(0.76, 0.56, 0.52);
    this.cafePitcherSlot.rotation.z = 0.22;
    this.cafePitcherSlot.visible = false;
    this.cafeMachineGroup.add(this.cafePitcherSlot);

    // Steaming milk surface inside pitcher
    const milkSurfMat = new THREE.MeshStandardMaterial({ color: 0xf7f2e6, roughness: 0.16, metalness: 0.04 });
    this.cafePitcherMilk = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 24), milkSurfMat);
    this.cafePitcherMilk.position.set(0, 0.42, 0);
    this.cafePitcherSlot.add(this.cafePitcherMilk);

    // Volumetric steam puffs around steam wand
    const puffGeo = new THREE.SphereGeometry(0.11, 10, 8);
    const puffMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24, depthWrite: false });
    this.steamPuffs = [];
    for (let i = 0; i < 12; i++) {
      const p = new THREE.Mesh(puffGeo, puffMat.clone());
      p.visible = false;
      this.cafeMachineGroup.add(p);
      this.steamPuffs.push({ mesh: p, phase: i / 12 });
    }
    this.coffeeStationGroup.add(this.cafeMachineGroup);

    // 5. Custom Latte Art Top Surface Disc attached inside heroGroup
    this.latteArtTex = null;
    this.latteArtMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.02,
      transparent: true,
      opacity: 0.98,
    });
    this.latteArtDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 48), this.latteArtMat);
    this.latteArtDisc.rotation.x = -Math.PI / 2;
    this.latteArtDisc.visible = false;
    this.latteArtDisc.renderOrder = 6;
    this.heroGroup.add(this.latteArtDisc);
  }

  setLatteArtTexture(sourceCanvas) {
    if (!sourceCanvas) {
      if (this.latteArtTex) {
        this.latteArtTex.dispose();
        this.latteArtTex = null;
      }
      if (this.latteArtDisc) this.latteArtDisc.visible = false;
      return;
    }
    if (this.latteArtTex) this.latteArtTex.dispose();
    const tex = new THREE.CanvasTexture(sourceCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.latteArtTex = tex;
    this.latteArtMat.map = tex;
    this.latteArtMat.needsUpdate = true;
  }

  _updateCoffeeStation(dt, state, streams) {
    const cSteps = ['weigh', 'grind', 'tamp', 'extract', 'steam', 'latte_art'];
    const isCafeStep = cSteps.includes(state.step);
    this.coffeeStationGroup.visible = isCafeStep;

    if (!isCafeStep) {
      this.heroGroup.visible = true;
      if (state.step !== 'cheers') {
        this.heroGroup.scale.setScalar(1);
      }
      return;
    }

    const c = state.coffee || {};
    this.cafeWeighGroup.visible = state.step === 'weigh';
    this.cafeGrindGroup.visible = state.step === 'grind';
    this.cafeTampGroup.visible = state.step === 'tamp';
    this.cafeMachineGroup.visible = state.step === 'extract' || state.step === 'steam';

    if (state.step === 'weigh') {
      this.heroGroup.visible = false;
      const g = c.beansGrams || 0;
      const count = Math.min(this.cafeBeans.length, Math.round((g / 20) * this.cafeBeans.length));
      for (let i = 0; i < this.cafeBeans.length; i++) {
        this.cafeBeans[i].visible = i < count;
      }
      this.cafeWeighGroup.rotation.y = Math.sin(this.time * 0.4) * 0.08;
    } else if (state.step === 'grind') {
      this.heroGroup.visible = false;
      const prog = clamp((c.grindProgress || 0) / 100, 0, 1);
      this.cafeGrindMound.visible = prog > 0.03;
      this.cafeGrindMound.scale.set(0.6 + prog * 0.46, 0.15 + prog * 0.85, 0.6 + prog * 0.46);
      // Subtle vibration while grinding
      const vib = c.isGrinding ? Math.sin(this.time * 62) * 0.008 : 0;
      this.cafeGrinderMeshSlot.position.x = vib;
      for (const gp of this.grindParticles) {
        gp.mesh.visible = !!c.isGrinding;
        if (c.isGrinding) {
          const t = (this.time * 2.8 + gp.phase) % 1;
          gp.mesh.position.set(
            Math.sin(gp.phase * 31) * 0.04,
            1.02 - t * 0.44,
            0.22 + t * 0.14
          );
        }
      }
    } else if (state.step === 'tamp') {
      this.heroGroup.visible = false;
      const tp = clamp(c.tampProgress || 0, 0, 1);
      // Tamper descends smoothly into portafilter basket and compresses coffee puck
      this.cafeTamperSlot.position.y = 1.12 - tp * 0.68;
      this.cafeTampMound.scale.set(1, 1.0 - tp * 0.42, 1);
      this.cafeTampMound.position.y = 0.32 - tp * 0.05;
    } else if (state.step === 'extract') {
      this.cafePitcherSlot.visible = false;
      this.cafeExtractPfSlot.visible = true;
      this.steamPuffs.forEach((p) => { p.mesh.visible = false; });
      // Show the actual serving glass sitting right on the espresso machine's drip tray!
      this.heroGroup.visible = true;
      this.heroGroup.scale.setScalar(0.46);
      this.heroGroup.position.set(0, MAT_TOP_Y + 0.31, 0.08);
      if (c.isExtracting) {
        const sVec = new THREE.Vector3(0, MAT_TOP_Y + 1.24, 0.08);
        const eVec = new THREE.Vector3(0, MAT_TOP_Y + 0.56, 0.08);
        const mVec = new THREE.Vector3(Math.sin(this.time * 22) * 0.008, MAT_TOP_Y + 0.90, 0.08);
        streams.push({ start: sVec, mid: mVec, end: eVec, colorHex: 0x5c2d12, radius: 0.022 });
        if (Math.random() < 0.25) {
          this.addSplash(0, MAT_TOP_Y + 0.58, 0x7c3e18, 1);
        }
      }
    } else if (state.step === 'steam') {
      this.heroGroup.visible = false;
      this.cafeExtractPfSlot.visible = false;
      this.cafePitcherSlot.visible = true;
      const depth = clamp(c.steamDepth ?? 0.5, 0, 1);
      const prog = clamp((c.steamTemp - 10) / 55, 0, 1);
      // Pitcher height responds directly to user's wand depth slider/drag!
      this.cafePitcherSlot.position.set(0.76, 0.42 + depth * 0.34, 0.52);
      this.cafePitcherSlot.rotation.z = 0.24 + (c.isSteaming ? Math.sin(this.time * 18) * 0.025 : 0);
      this.cafePitcherMilk.position.y = 0.34 + prog * 0.16;
      for (const sp of this.steamPuffs) {
        sp.mesh.visible = !!c.isSteaming;
        if (c.isSteaming) {
          const t = (this.time * 1.9 + sp.phase) % 1;
          sp.mesh.position.set(
            0.72 + Math.sin(this.time * 3 + sp.phase * 14) * (0.08 + t * 0.22),
            0.95 + t * 0.72,
            0.52 + Math.cos(sp.phase * 11) * 0.12
          );
          sp.mesh.scale.setScalar(0.6 + t * 1.4);
          sp.mesh.material.opacity = (1 - t) * 0.34;
        }
      }
    } else if (state.step === 'latte_art') {
      this.heroGroup.visible = false;
    }
  }

  _updateGarnishes(state, spec, liqTopY) {
    const active = state.garnishes || [];
    const rimY = spec.topY;
    const rimR = spec.rimR;

    Object.entries(this.garnishMeshes).forEach(([id, mesh]) => {
      const on = active.includes(id) && state.activeVessel !== 'shaker';
      mesh.visible = on;
      if (!on) return;

      if (id === 'mint_sprig') {
        mesh.position.set(-rimR * 0.34, Math.min(rimY - 0.06, liqTopY + 0.04), 0.10);
      } else if (id === 'lime_wheel') {
        mesh.position.set(rimR * 0.94, rimY + 0.02, 0.05);
      } else if (id === 'orange_twist') {
        mesh.position.set(-rimR * 0.80, rimY - 0.04, 0.16);
      } else if (id === 'cherry') {
        mesh.position.set(0.08, Math.min(rimY + 0.04, liqTopY + 0.10), 0.08);
      } else if (id === 'rosemary') {
        mesh.position.set(-rimR * 0.38, rimY - 0.22, -0.08);
        mesh.rotation.z = 0.24;
      } else if (id === 'salt_rim') {
        mesh.position.set(0, rimY + 0.012, 0);
        mesh.scale.set(rimR, 1, rimR);
      }
    });
  }

  _applyBottleLabel(ing) {
    if (!ing) return;
    let tex = this.bottleLabelCache.get(ing.id);
    if (!tex) {
      tex = createBottleLabelTexture(ing);
      this.bottleLabelCache.set(ing.id, tex);
    }
    if (this.bottleLabelMat.map !== tex) {
      this.bottleLabelMat.map = tex;
      this.bottleLabelMat.color.setHex(0xffffff);
      this.bottleLabelMat.needsUpdate = true;
    }
  }

  render(_state) {
    this.renderer.render(this.scene, this.camera);
  }
}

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
import { INGREDIENTS } from './recipes.js';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function computeLiquidColors(layers) {
  if (!layers || layers.length === 0) {
    return {
      color: new THREE.Color().setHex(0xeef6fa, THREE.SRGBColorSpace),
      bottomColor: new THREE.Color().setHex(0xd8e8f0, THREE.SRGBColorSpace),
      emissiveColor: new THREE.Color().setHex(0x20262a, THREE.SRGBColorSpace),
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

  let hasFloatBlue = false;
  let hasOrange = false;
  let hasLime = false;

  for (const item of layers) {
    const ing = INGREDIENTS[item.ingredient];
    if (!ing || item.amount <= 0) continue;
    totalMl += item.amount;
    if (ing.carbonated) carbonated = true;
    if (ing.category === 'citrus' || ing.id === 'orange_juice') hasCitrus = true;
    if (ing.id === 'blue_curacao') hasFloatBlue = true;
    if (ing.id === 'orange_juice') hasOrange = true;
    if (ing.id === 'lime_juice') hasLime = true;

    const rgb = hexToRgb(ing.hex);
    const isColorless = COLORLESS_IDS.has(ing.id);
    if (isColorless) clearMl += item.amount;

    if (ing.sinks) {
      sinkMl += item.amount;
      sinkRgb = rgb;
    } else {
      // Real optics: colorless spirits/soda/syrup dilute clarity, NOT pigment hue!
      const pigmentWeight = isColorless ? item.amount * 0.06 : item.amount * 1.4;
      r += rgb.r * pigmentWeight;
      g += rgb.g * pigmentWeight;
      b += rgb.b * pigmentWeight;
      pigmentWeightSum += pigmentWeight;
    }
  }

  const baseRgb = pigmentWeightSum > 0
    ? { r: r / pigmentWeightSum, g: g / pigmentWeightSum, b: b / pigmentWeightSum }
    : (sinkRgb || { r: 230, g: 242, b: 248 });

  // Convert properly from sRGB -> Three.js Linear working space so colors stay rich & true!
  const color = new THREE.Color().setRGB(baseRgb.r / 255, baseRgb.g / 255, baseRgb.b / 255, THREE.SRGBColorSpace);
  const bottomColor = sinkRgb && sinkMl > 0
    ? new THREE.Color().setRGB(sinkRgb.r / 255, sinkRgb.g / 255, sinkRgb.b / 255, THREE.SRGBColorSpace)
    : color.clone().multiplyScalar(0.68);
  const emissiveColor = color.clone().multiplyScalar(0.32);

  // Build multi-stop vertical strata for Rainbow (4 layers), Red+Blue (3 layers), or Sunrise (2 layers)!
  let strata = null;
  let strataKey = 'single';
  if (sinkMl > 0 && hasFloatBlue && hasOrange) {
    // 4-Layer Rainbow: Ruby Red -> Golden Orange -> Bright Lime Green -> Electric Ocean Blue!
    strata = [
      { t: 0.0, c: new THREE.Color().setHex(0xd91636, THREE.SRGBColorSpace) },
      { t: 0.24, c: new THREE.Color().setHex(0xe83b28, THREE.SRGBColorSpace) },
      { t: 0.46, c: new THREE.Color().setHex(0xf59e0b, THREE.SRGBColorSpace) },
      { t: 0.72, c: new THREE.Color().setHex(hasLime ? 0x65c938 : 0x84cc16, THREE.SRGBColorSpace) },
      { t: 0.90, c: new THREE.Color().setHex(0x0284c7, THREE.SRGBColorSpace) },
      { t: 1.0, c: new THREE.Color().setHex(0x0369a1, THREE.SRGBColorSpace) },
    ];
    strataKey = 'rainbow';
  } else if (sinkMl > 0 && hasFloatBlue) {
    // Red + Blue Neon: Ruby Crimson bottom -> Royal Violet-Purple middle -> Electric Sapphire Blue top!
    strata = [
      { t: 0.0, c: new THREE.Color().setHex(0xd61834, THREE.SRGBColorSpace) },
      { t: 0.30, c: new THREE.Color().setHex(0xb81d5c, THREE.SRGBColorSpace) },
      { t: 0.56, c: new THREE.Color().setHex(0x6d28d9, THREE.SRGBColorSpace) },
      { t: 0.80, c: new THREE.Color().setHex(0x0284c7, THREE.SRGBColorSpace) },
      { t: 1.0, c: new THREE.Color().setHex(0x06b6d4, THREE.SRGBColorSpace) },
    ];
    strataKey = 'redblue';
  }

  const clarity = totalMl > 0 ? clearMl / totalMl : 0.7;
  const opacity = strata
    ? 0.84
    : hasCitrus
    ? clamp(0.86 - clarity * 0.28, 0.52, 0.88)
    : clamp(0.88 - clarity * 0.56, 0.30, 0.88);
  const roughness = hasCitrus ? 0.16 : 0.06;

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
    bottomY: 0.34,
    topY: 1.84,
    capacity: 112,
    innerR(y) {
      const t = clamp((y - 0.34) / (1.84 - 0.34), 0, 1);
      return 0.61 + (0.71 - 0.61) * t;
    },
    rimR: 0.73,
  },
  highball: {
    bottomY: 0.30,
    topY: 2.52,
    capacity: 172,
    innerR(y) {
      const t = clamp((y - 0.30) / (2.52 - 0.30), 0, 1);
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

    const texLoader = new THREE.TextureLoader();
    texLoader.load('./assets/bar-bg.jpg', (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      this.bgTexture = tex;
      this._fitBackgroundTexture();
    });

    this._setupLights();
    this._setupSiliconeBarMat();
    this._setupVessels();
    this._setupLiquidAndFoam();
    this._setupIceAndBubbles();
    this._setupIceTongs();
    this._setupJiggerAndSqueezer();
    this._setupBottleAndBarSpoon();
    this._setupGarnishGroup();
    this._setupStreamAndParticles();

    this.currentVesselType = null;
    this.resize();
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
    this.width = Math.max(300, rect.width);
    this.height = Math.max(320, rect.height);
    this.renderer.setSize(this.width, this.height, false);
    const aspect = this.width / this.height;
    this.camera.aspect = aspect;
    // Responsive full-screen immersive framing: fits entire bar mat + vessel + hovering ice tongs cleanly
    if (aspect >= 1.15) {
      this.camera.fov = 38;
      this.camera.position.set(0, 2.45, 7.05);
      this.camera.lookAt(0, 1.52, 0);
    } else {
      this.camera.fov = 38;
      this.camera.position.set(0, 2.35, 6.85);
      this.camera.lookAt(0, 1.38, 0);
    }
    this.camera.updateProjectionMatrix();
    this._fitBackgroundTexture();
  }

  _setupLights() {
    const amb = new THREE.AmbientLight(0xfff1dc, 0.55);
    this.scene.add(amb);

    // Main warm key light
    const key = new THREE.DirectionalLight(0xfff6e8, 2.3);
    key.position.set(-3.2, 6.2, 4.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 4;
    key.shadow.bias = -0.0005;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 14;
    const d = 3.5;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    this.scene.add(key);

    // Warm jewel backlight behind glass
    this.backLight = new THREE.PointLight(0xffd28e, 4.8, 9);
    this.backLight.position.set(0.2, 1.5, -2.0);
    this.scene.add(this.backLight);

    // Crisp right silver rim light for stainless steel & glass edges
    const rim = new THREE.DirectionalLight(0xeef6ff, 1.5);
    rim.position.set(4.0, 3.2, 2.2);
    this.scene.add(rim);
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
   * Crystal-clear studio glass material (NEVER hides transparent liquid or ice inside!)
   */
  _createClearCrystalMaterial() {
    return new THREE.MeshPhysicalMaterial({
      color: 0xf4faff,
      transparent: true,
      opacity: 0.22,
      roughness: 0.03,
      metalness: 0.08,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.4,
      side: THREE.FrontSide,
      depthWrite: false,
    });
  }

  _createThickBaseGlassMaterial() {
    return new THREE.MeshPhysicalMaterial({
      color: 0xeaf4fc,
      transparent: true,
      opacity: 0.38,
      roughness: 0.04,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.6,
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
      // Foot + slender crystal stem
      pts.push(new THREE.Vector2(0.0, 0.0));
      pts.push(new THREE.Vector2(0.52, 0.0));
      pts.push(new THREE.Vector2(0.50, 0.045));
      pts.push(new THREE.Vector2(0.11, 0.11));
      pts.push(new THREE.Vector2(0.048, 0.26));
      pts.push(new THREE.Vector2(0.044, spec.bottomY - 0.14));
      pts.push(new THREE.Vector2(0.11, spec.bottomY - 0.03));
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
    } else if (stemType === 'coupe' || stemType === 'copa') {
      // Slightly denser crystal foot & stem reflection
      const stemMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, spec.bottomY - 0.18, 32), baseMat);
      stemMesh.position.y = (spec.bottomY - 0.05) * 0.5;
      stemMesh.renderOrder = 2;
      group.add(stemMesh);
    }

    return group;
  }

  _setupVessels() {
    this.vessels = {};

    // 4 Authentic Transparent Crystal Glassware Styles
    this.vessels.rocks = this._buildGlassFromSpec(VESSEL_SPECS.rocks, 0.042, false);
    this.vessels.highball = this._buildGlassFromSpec(VESSEL_SPECS.highball, 0.036, false);
    this.vessels.coupe = this._buildGlassFromSpec(VESSEL_SPECS.coupe, 0.026, true, 'coupe');
    this.vessels.copa = this._buildGlassFromSpec(VESSEL_SPECS.copa, 0.028, true, 'copa');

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
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.82,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 0.32,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.55,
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
    const size = vesselType === 'rocks' ? 0.50 : vesselType === 'copa' ? 0.34 : 0.36;

    const cubeGroup = new THREE.Group();
    const geo = createChamferedIceGeo(size);
    const body = new THREE.Mesh(geo, this.iceMat);
    body.renderOrder = 5;
    cubeGroup.add(body);

    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 32), this.iceEdgeMat);
    edges.renderOrder = 5;
    cubeGroup.add(edges);

    const maxOffset = Math.max(0.05, spec.innerR(spec.bottomY + size * 0.5) - size * 0.68);
    const x = dropPos
      ? clamp(dropPos.x, -maxOffset, maxOffset)
      : vesselType === 'rocks' && idx <= 1
      ? (idx === 0 ? -0.05 : 0.06)
      : (Math.random() - 0.5) * maxOffset * 1.4;
    const z = (Math.random() - 0.5) * maxOffset * 1.1;
    const startY = dropPos ? Math.max(spec.topY + 0.15, dropPos.y - MAT_TOP_Y) : spec.topY + 0.95;

    cubeGroup.position.set(x, startY, z);
    cubeGroup.rotation.set(Math.random() * 0.6, Math.random() * 1.2, Math.random() * 0.5);
    this.iceGroup.add(cubeGroup);

    this.iceCubes.push({
      mesh: cubeGroup,
      x,
      y: startY,
      z,
      vy: -0.6,
      rx: (Math.random() - 0.5) * 3.2,
      ry: (Math.random() - 0.5) * 3.2,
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

  update(dt, state) {
    this.time += dt;
    this.waveAmp *= Math.pow(0.06, dt);

    const vesselType = state.activeVessel;
    const spec = VESSEL_SPECS[vesselType] || VESSEL_SPECS.rocks;
    const colors = computeLiquidColors(state.vesselLayers);
    const fillRatio = clamp(colors.totalMl / spec.capacity, 0, 0.91);
    const liqHeight = fillRatio * (spec.topY - spec.bottomY - 0.05);
    const liqTopY = spec.bottomY + liqHeight;

    // 1. Switch active 3D vessel
    if (this.currentVesselType !== vesselType) {
      Object.entries(this.vessels).forEach(([k, v]) => { v.visible = k === vesselType; });
      this.currentVesselType = vesselType;
      this._lastLiqKey = '';
    }

    // 2. Position hero vessel cleanly on the silicone bar mat
    const targetHeroX = state.step === 'jigger' ? -0.68 : 0;
    this.heroGroup.position.x += (targetHeroX - this.heroGroup.position.x) * Math.min(1, dt * 8);

    if (state.step === 'complete') {
      this.orbitTarget += dt * 0.34;
      this.orbitAngle += (this.orbitTarget - this.orbitAngle) * Math.min(1, dt * 6);
      this.heroGroup.rotation.y = this.orbitAngle;
    } else {
      this.heroGroup.rotation.y += (0 - this.heroGroup.rotation.y) * Math.min(1, dt * 6);
    }

    // Stainless Shaker lid & frost transition (pure metallic 1.0 at 0 frost!)
    if (vesselType === 'shaker') {
      this.shakerLid.visible = state.step === 'shake' || state.shakerClosed;
      const frost = state.frostLevel || 0;
      this.shakerSteelMat.roughness = 0.19 + frost * 0.56;
      this.shakerSteelMat.metalness = 1.0 - frost * 0.45;
      this.shakerSteelMat.color.setRGB(0.86 + frost * 0.1, 0.89 + frost * 0.08, 0.91 + frost * 0.07);
      if (state.step === 'shake') {
        this.vesselRoot.position.x = (state.shakeOffsetX || 0) * 0.018;
        this.vesselRoot.position.y = (state.shakeOffsetY || 0) * 0.018;
        this.vesselRoot.rotation.z = -(state.shakeAngle || 0) * 1.05;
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
    } else {
      this.liquidMesh.visible = false;
      this.foamMesh.visible = false;
      this.causticMat.opacity = 0;
    }

    // 4. Generous Clear Crystal Ice Physics (stacks richly up to the waterline, STRICT 3D containment!)
    const showIce = vesselType !== 'coupe' && vesselType !== 'shaker';
    this.iceGroup.visible = showIce;
    this.iceCubes.forEach((cube, i) => {
      const boundR = cube.size * 0.68;
      const minSafeY = vesselType === 'copa' ? spec.bottomY + 0.36 + boundR * 0.3 : spec.bottomY + boundR * 0.78;
      const perLayer = vesselType === 'highball' ? 1.5 : 2;
      const layerIdx = Math.floor(i / perLayer);
      const stepY = vesselType === 'rocks' ? cube.size * 0.62 : cube.size * 0.68;
      const stackFloor = Math.min(spec.topY - boundR * 0.55, minSafeY + layerIdx * stepY);
      const buoyantFloor = fillRatio > 0.22
        ? Math.max(minSafeY, Math.min(spec.topY - boundR * 0.45, liqTopY - cube.size * 0.14 - (i % 3) * (cube.size * 0.36)))
        : stackFloor;
      const floor = Math.max(stackFloor, buoyantFloor);

      if (cube.y > floor) {
        cube.vy -= 9.5 * dt;
        cube.y += cube.vy * dt;
        cube.mesh.rotation.x += cube.rx * dt;
        cube.mesh.rotation.y += cube.ry * dt;
        if (cube.y <= floor) {
          cube.y = floor;
          if (!cube.settled && cube.vy < -1.4) {
            this.pulseWave(6);
            this.addSplash(this.heroGroup.position.x + cube.x, MAT_TOP_Y + liqTopY + 0.05, colors.streamHex, 5);
          }
          cube.vy *= -0.16;
          if (Math.abs(cube.vy) < 0.2) {
            cube.vy = 0;
            cube.settled = true;
          }
        }
      } else {
        const bob = Math.sin(this.time * 2.0 + cube.seed) * (fillRatio > 0.15 ? 0.018 : 0);
        cube.y += (Math.max(minSafeY, floor + bob) - cube.y) * Math.min(1, dt * 6);
      }

      if (state.stirVelocity > 0.1) {
        const oa = this.time * (2.6 + state.stirVelocity * 2.5) + cube.seed;
        const safeR = Math.max(0.02, spec.innerR(cube.y - cube.size * 0.45) - boundR);
        cube.x += (Math.cos(oa) * safeR - cube.x) * Math.min(1, dt * 5);
        cube.z += (Math.sin(oa) * safeR - cube.z) * Math.min(1, dt * 5);
        cube.mesh.rotation.y += state.stirVelocity * dt * 2.0;
      }

      // Hard clamp at BOTH bottom corner and mid-height so ice NEVER pokes out of curved glass!
      const rLow = spec.innerR(Math.max(spec.bottomY, cube.y - cube.size * 0.48));
      const rMid = spec.innerR(cube.y);
      const maxR = Math.max(0.0, Math.min(rLow, rMid) - boundR * 0.96);
      const currR = Math.hypot(cube.x, cube.z);
      if (currR > maxR) {
        if (maxR <= 0.005) {
          cube.x = 0;
          cube.z = 0;
        } else {
          cube.x = (cube.x / currR) * maxR;
          cube.z = (cube.z / currR) * maxR;
        }
      }

      cube.mesh.position.set(cube.x, cube.y, cube.z);
    });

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
    const canAddMore = state.iceCount < state.recipe.targetIce + 2;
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
      // Tilted Stainless-Steel Shaker aligned via exact shakerMouthAnchor!
      this.strainShakerGroup.visible = true;
      const pouring = state.isStraining;
      const tilt01 = pouring ? Math.max(0.55, state.pourFlow01 || 0.8) : 0.15;
      const rotZ = 0.42 + tilt01 * 1.25;
      this.strainShakerGroup.rotation.z = rotZ;
      this.strainShakerGroup.position.set(1.18, MAT_TOP_Y + spec.topY + 0.52, 0.04);
      this.strainShakerGroup.updateMatrixWorld(true);

      if (pouring) {
        const mouthWorld = new THREE.Vector3();
        this.shakerMouthAnchor.getWorldPosition(mouthWorld);
        const sColors = computeLiquidColors(state.shakerLayers.length ? state.shakerLayers : state.vesselLayers);
        const endWorld = new THREE.Vector3(0, MAT_TOP_Y + Math.max(spec.bottomY + 0.1, liqTopY), 0);
        const midWorld = new THREE.Vector3(
          (mouthWorld.x + endWorld.x) * 0.5,
          Math.max(mouthWorld.y, MAT_TOP_Y + spec.topY) - 0.05,
          0.02
        );
        streams.push({ start: mouthWorld, mid: midWorld, end: endWorld, colorHex: sColors.streamHex, radius: 0.032 });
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

    this._setStreams(streams);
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

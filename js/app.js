/**
 * Cocktail Atelier — Interactive Bartending State Machine & Controller
 */

import { RECIPES, INGREDIENTS, GARNISHES, GLASSWARE, mlToOz } from './recipes.js';
import { sound } from './audio.js';
import { BarRenderer3D, BAR_THEMES, SHOWCASE_LIGHTS, DYNAMIC_FX } from './renderer3d.js';
import { SensorManager } from './sensors.js';
import { generateMomentsPoster } from './poster.js';

const POETIC_NOTES = [
  '今晚的月色很温柔，适合自己调一杯微醺。',
  '加冰、量酒、摇晃，把一天的疲惫融进琥珀色里。',
  '敬自由、敬微风，也敬刚刚好的 45ml。',
  '生活偶尔需要一点酸甜平衡，就像今晚这一杯。',
  '不出门也能拥有的 Speakeasy 深夜小酒馆。',
];

const STEP_LABELS = {
  ice: '1.加冰',
  jigger: '2.量酒',
  shake: '3.摇和',
  stir: '3.搅拌',
  strain: '4.滤酒',
  mixer: '4.倒饮',
  garnish: '5.装饰',
  complete: '6.成品',
};

const els = {
  canvas: document.getElementById('bar-canvas'),
  stageWrap: document.getElementById('stage-wrap'),
  stepper: document.getElementById('stepper'),
  hudName: document.getElementById('hud-name'),
  hudMeta: document.getElementById('hud-meta'),
  telemetryLabel: document.getElementById('telemetry-label'),
  telemetryValue: document.getElementById('telemetry-value'),
  stageToast: document.getElementById('stage-toast'),
  gestureHint: document.getElementById('gesture-hint'),
  gestureHintText: document.getElementById('gesture-hint-text'),
  dock: document.getElementById('control-dock'),
  btnTheme: document.getElementById('btn-theme'),
  btnMenu: document.getElementById('btn-menu'),
  btnSensor: document.getElementById('btn-sensor'),
  btnSound: document.getElementById('btn-sound'),
  soundIconOn: document.getElementById('sound-icon-on'),
  soundIconOff: document.getElementById('sound-icon-off'),
  menuModal: document.getElementById('menu-modal'),
  menuAmbientBg: document.getElementById('menu-ambient-bg'),
  menuFilters: document.getElementById('menu-fs-filters'),
  menuStage: document.getElementById('menu-stage'),
  menuListView: document.getElementById('menu-list-view'),
  menuFsFooter: document.querySelector('.menu-fs-footer'),
  btnMenuView: document.getElementById('btn-menu-view'),
  menuViewIconList: document.getElementById('menu-view-icon-list'),
  menuViewIconCards: document.getElementById('menu-view-icon-cards'),
  menuSearchInput: document.getElementById('menu-search-input'),
  btnMenuSearchClear: document.getElementById('btn-menu-search-clear'),
  menuThumbs: document.getElementById('menu-thumbs'),
  btnMenuPrev: document.getElementById('btn-menu-prev'),
  btnMenuNext: document.getElementById('btn-menu-next'),
  menuModalTitle: document.getElementById('menu-modal-title'),
  menuModalBody: document.getElementById('menu-modal-body'),
  btnCloseMenu: document.getElementById('btn-close-menu'),
  shareModal: document.getElementById('share-modal'),
  btnCloseShare: document.getElementById('btn-close-share'),
  posterImg: document.getElementById('poster-img'),
  inputBartender: document.getElementById('input-bartender'),
  inputNote: document.getElementById('input-note'),
  btnRandomNote: document.getElementById('btn-random-note'),
  btnDownloadPoster: document.getElementById('btn-download-poster'),
  btnCopyCaption: document.getElementById('btn-copy-caption'),
  videoModal: document.getElementById('video-modal'),
  videoModalTitle: document.getElementById('video-modal-title'),
  videoModalSub: document.getElementById('video-modal-sub'),
  videoIframe: document.getElementById('video-iframe'),
  btnCloseVideo: document.getElementById('btn-close-video'),
  btnVideoAppDy: document.getElementById('btn-video-app-dy'),
  btnVideoAppBili: document.getElementById('btn-video-app-bili'),
  btnVideoAppXhs: document.getElementById('btn-video-app-xhs'),
};

const renderer = new BarRenderer3D(els.canvas);
const sensors = new SensorManager();

const state = {
  recipe: RECIPES[0],
  stepsOrder: [],
  step: 'ice',
  activeVessel: 'shaker',
  iceCount: 0,
  vesselLayers: [],
  shakerLayers: [],
  completedJiggerIndices: new Set(),
  completedMixerIndices: new Set(),
  accuracyScores: [],

  // Jigger interactive state
  jigger: {
    stepIndex: 0,
    ingredient: null,
    targetMl: 45,
    currentMl: 0,
    isPouring: false,
    squeezeProgress: 0, // 0..1 lever compression for stainless-steel citrus squeezer
    tipProgress: 0,
    isTipping: false,
  },

  // Shake state
  shakerClosed: false,
  shakeProgress: 0, // 0..100
  frostLevel: 0,    // 0..1
  shakeOffsetX: 0,
  shakeOffsetY: 0,
  shakeAngle: 0,
  autoShaking: false,

  // Stir state
  stirProgress: 0, // 0..100
  stirAngle: 0,
  stirVelocity: 0,
  autoStirring: false,

  // Strain state
  isStraining: false,
  strainProgress: 0, // 0..100
  hasFoam: false,

  // Mixer state
  activeMixerIndex: 0,
  activeMixer: null,
  mixerTargetMl: 0,
  mixerCurrentMl: 0,
  isPouringMixer: false,
  pourFlow01: 0,      // 0..1 dynamic flow rate driven by gravity tilt or drag
  dragPourActive: false,
  sensorPourActive: false,
  gentlePourScore: 100,

  // Garnish
  garnishes: [],
  scoreData: null,

  // Interactive stainless ice tongs state (drag down from above & release!)
  iceTongs: {
    dragDown01: 0,
    aimX: 0,
    open01: 0,
    hasCube: true,
    reloading: false,
  },
};

let toastTimer = null;
function showToast(msg) {
  els.stageToast.textContent = msg;
  els.stageToast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.stageToast.classList.remove('show');
  }, 1600);
}

function buildStepsOrder(recipe) {
  const steps = ['ice', 'jigger'];
  if (recipe.method === 'shake') {
    steps.push('shake', 'strain');
  } else if (recipe.method === 'stir') {
    steps.push('stir');
  }
  if (recipe.mixerSteps && recipe.mixerSteps.length > 0) {
    steps.push('mixer');
  }
  steps.push('garnish', 'complete');
  return steps;
}

function startRecipe(recipe) {
  sound.stopPour();
  state.recipe = recipe;
  state.stepsOrder = buildStepsOrder(recipe);
  state.step = 'ice';
  state.activeVessel = recipe.method === 'shake' ? 'shaker' : recipe.glass;
  state.iceCount = 0;
  state.vesselLayers = [];
  state.shakerLayers = [];
  state.completedJiggerIndices = new Set();
  state.completedMixerIndices = new Set();
  state.accuracyScores = [];
  state.shakerClosed = false;
  state.shakeProgress = 0;
  state.frostLevel = 0;
  state.shakeOffsetX = 0;
  state.shakeOffsetY = 0;
  state.shakeAngle = 0;
  state.autoShaking = false;
  state.stirProgress = 0;
  state.stirAngle = 0;
  state.stirVelocity = 0;
  state.autoStirring = false;
  state.isStraining = false;
  state.strainProgress = 0;
  state.hasFoam = false;
  state.garnishes = [];
  state.scoreData = null;

  renderer.resetVesselParticles();
  els.hudName.textContent = recipe.name;
  els.hudMeta.textContent = `${recipe.en} · ${recipe.methodLabel}`;

  enterStep('ice');
}

function enterStep(stepName) {
  sound.stopPour();
  state.step = stepName;
  els.gestureHint.classList.add('hidden');

  if (stepName === 'ice') {
    state._fxManuallyCleared = false;
    state.completePanelOpen = false;
    renderer.setShowcaseLight('warm');
    renderer.setDynamicFx('none');
    state.iceTongs = { dragDown01: 0, aimX: 0, open01: 0, hasCube: true, reloading: false };
    els.gestureHintText.textContent = '向下轻拉或轻点，松开不锈钢冰夹投入老冰';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'jigger') {
    selectJiggerStep(0);
    els.gestureHintText.textContent = sensors.active
      ? '倾斜手机控速倒酒 · 鲜榨柠檬时下拉压柄'
      : '长按或下拉画面倒酒 / 压榨鲜柠檬';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'shake') {
    state.shakerClosed = true;
    sound.playSnap();
    els.gestureHintText.textContent = '摇一摇手机或在摇酒壶上快速上下滑动';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'stir') {
    els.gestureHintText.textContent = '在 3D 杯口画圈搅拌，冰块随旋涡降温';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'strain') {
    // Switch to serving glass!
    state.shakerLayers = state.vesselLayers.map((l) => ({ ...l }));
    state.vesselLayers = [];
    state.activeVessel = state.recipe.glass;
    state.strainProgress = 0;
    renderer.resetVesselParticles();
    if (!['coupe', 'margarita', 'martini'].includes(state.recipe.glass)) {
      const serveIceCount = state.recipe.glass === 'rocks' ? 4 : 6;
      for (let i = 0; i < serveIceCount; i++) {
        renderer.spawnIceCube(state.activeVessel, i);
      }
      sound.playIceClink(0.75, false);
    }
    els.gestureHintText.textContent = sensors.active
      ? '向左倾斜手机或按住，滤冰缓注入杯'
      : '按住滤冰器缓缓倒入预冷水晶杯';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'mixer') {
    selectMixerStep(0);
    els.gestureHintText.textContent = sensors.active
      ? '轻倾手机慢倒，可拉出细腻分层与气泡'
      : '按住或轻拖贴壁缓注饮料';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'complete') {
    computeFinalScore();
    sound.playSuccessChord();
    renderer.addAromaSparkles(0, 2.0, 14);
    els.gestureHintText.textContent = '左右滑动可 360° 转动欣赏成品';
    els.gestureHint.classList.remove('hidden');
  }

  renderStepper();
  renderDock();
  updateTelemetry();
}

function renderStepper() {
  if (!els.stepper) return;
  const currIdx = state.stepsOrder.indexOf(state.step);
  els.stepper.innerHTML = state.stepsOrder
    .map((s, idx) => {
      const cls = idx === currIdx ? 'active' : idx < currIdx ? 'done' : '';
      return `<div class="step-pill ${cls}">${STEP_LABELS[s] || s}</div>`;
    })
    .join('');
}

function updateTelemetry() {
  const r = state.recipe;
  if (state.step === 'ice') {
    els.telemetryLabel.textContent = state.activeVessel === 'shaker' ? '摇壶冰块' : '杯中冰块';
    els.telemetryValue.textContent = `${state.iceCount} / ${r.targetIce} 颗`;
  } else if (state.step === 'jigger') {
    const j = state.jigger;
    els.telemetryLabel.textContent = `目标 ${j.targetMl}ml (${mlToOz(j.targetMl)}oz)`;
    els.telemetryValue.textContent = `${j.currentMl.toFixed(1)} ml`;
  } else if (state.step === 'shake') {
    const temp = Math.round(18 - (state.shakeProgress / 100) * 20);
    els.telemetryLabel.textContent = '壶体温度 / 结霜';
    els.telemetryValue.textContent = `${temp}°C · ${Math.round(state.shakeProgress)}%`;
  } else if (state.step === 'stir') {
    const temp = Math.round(16 - (state.stirProgress / 100) * 15);
    els.telemetryLabel.textContent = '搅拌降温进度';
    els.telemetryValue.textContent = `${temp}°C · ${Math.round(state.stirProgress)}%`;
  } else if (state.step === 'strain') {
    els.telemetryLabel.textContent = '滤冰注入进度';
    els.telemetryValue.textContent = `${Math.round(state.strainProgress)}%`;
  } else if (state.step === 'mixer') {
    els.telemetryLabel.textContent = `目标 ${state.mixerTargetMl} ml`;
    els.telemetryValue.textContent = `${Math.round(state.mixerCurrentMl)} ml`;
  } else if (state.step === 'garnish') {
    els.telemetryLabel.textContent = '已选装饰';
    els.telemetryValue.textContent = `${state.garnishes.length} 项`;
  } else if (state.step === 'complete' && state.scoreData) {
    els.telemetryLabel.textContent = '调酒师评级';
    els.telemetryValue.textContent = `${state.scoreData.rank} · ${state.scoreData.total}分`;
  }
}

/* ============================================================
   Step 1: Add Ice
   ============================================================ */
function addOneIce() {
  if (state.step !== 'ice') return;
  if (state.iceTongs.reloading) return;
  if (state.iceCount >= state.recipe.targetIce + 5) {
    showToast('杯中老冰已经装满啦');
    return;
  }
  state.iceCount += 1;
  state.iceTongs.reloading = true;
  state.iceTongs.hasCube = false;
  state.iceTongs.open01 = 1;

  // Drop the crystal ice cube from the exact 3D tongs position above the glass!
  const dropPos = renderer.getIceTongsWorldPos();
  renderer.spawnIceCube(state.activeVessel, state.iceCount, dropPos);
  sound.playSnap();
  sensors.haptic(12);
  setTimeout(() => {
    sound.playIceClink(0.95, state.activeVessel === 'shaker');
  }, 170);

  // Snappy reload for next crystal ice block in the tongs from above
  setTimeout(() => {
    state.iceTongs.open01 = 0;
    state.iceTongs.dragDown01 = 0;
    state.iceTongs.aimX = 0;
    state.iceTongs.hasCube = true;
    state.iceTongs.reloading = false;
  }, 260);

  updateTelemetry();
  if (state.iceCount === state.recipe.targetIce) {
    showToast('满杯老冰就位 · 可开始量酒');
    renderDock();
  } else {
    const btnNext = document.getElementById('btn-ice-next');
    if (btnNext) btnNext.disabled = state.iceCount < Math.min(3, state.recipe.targetIce);
  }
}

/* ============================================================
   Step 2: Jigger Measurement & Tipping
   ============================================================ */
function isCitrusSqueezeIngredient(ingId) {
  return ingId === 'lemon_juice' || ingId === 'lime_juice';
}

function selectJiggerStep(idx) {
  const item = state.recipe.jiggerSteps[idx];
  if (!item) return;
  state.jigger = {
    stepIndex: idx,
    ingredient: item.ingredient,
    targetMl: item.amount,
    currentMl: 0,
    isPouring: false,
    squeezeProgress: 0,
    tipProgress: 0,
    isTipping: false,
  };
  renderDock();
  updateTelemetry();
}

function startJiggerPour() {
  if (state.step !== 'jigger' || state.jigger.isTipping) return;
  if (state.jigger.currentMl >= 60) return;
  state.jigger.isPouring = true;
  if (isCitrusSqueezeIngredient(state.jigger.ingredient)) {
    sound.startCitrusSqueeze();
  } else {
    sound.startPour(false);
  }
  const btn = document.getElementById('btn-jigger-pour');
  if (btn) btn.classList.add('holding');
}

function stopJiggerPour() {
  if (!state.jigger.isPouring) return;
  state.jigger.isPouring = false;
  sound.stopPour();
  sound.stopCitrusSqueeze();
  const btn = document.getElementById('btn-jigger-pour');
  if (btn) btn.classList.remove('holding');

  const diff = Math.abs(state.jigger.currentMl - state.jigger.targetMl);
  if (state.jigger.currentMl >= 5) {
    if (diff <= 3.5) {
      showToast(isCitrusSqueezeIngredient(state.jigger.ingredient) ? '鲜榨完成 · 精准酸度' : 'Perfect Pour · 精准量取');
    } else if (diff <= 8) {
      showToast('很接近！可以倾倒入壶');
    } else if (state.jigger.currentMl > state.jigger.targetMl) {
      showToast('稍微多了一点，也可点击重倒');
    }
    renderDock();
  }
}

function tipJiggerIntoVessel() {
  if (state.jigger.isTipping || state.jigger.currentMl < 3) return;
  state.jigger.isTipping = true;
  state.jigger.tipProgress = 0;
  sound.startPour(false);

  // Record precision score for this ingredient
  const diff = Math.abs(state.jigger.currentMl - state.jigger.targetMl);
  const acc = Math.max(60, Math.round(100 - (diff / Math.max(15, state.jigger.targetMl)) * 75));
  state.accuracyScores.push(acc);

  const pouredAmount = state.jigger.currentMl;
  const pouredIng = state.jigger.ingredient;
  const stepIdx = state.jigger.stepIndex;

  const start = performance.now();
  const duration = 680;

  function animateTip(now) {
    const t = Math.min(1, (now - start) / duration);
    state.jigger.tipProgress = t;
    sound.updatePourPitch(t);

    if (t > 0.35 && t < 0.92 && Math.random() < 0.45) {
      renderer.pulseWave(1.6);
    }

    if (t < 1) {
      requestAnimationFrame(animateTip);
    } else {
      sound.stopPour();
      state.vesselLayers.push({ ingredient: pouredIng, amount: pouredAmount });
      state.completedJiggerIndices.add(stepIdx);
      state.jigger.isTipping = false;
      state.jigger.tipProgress = 0;
      state.jigger.currentMl = 0;
      renderer.pulseWave(5);

      // Advance to next unfinished jigger ingredient or next main step
      const nextIdx = state.recipe.jiggerSteps.findIndex((_, i) => !state.completedJiggerIndices.has(i));
      if (nextIdx !== -1) {
        selectJiggerStep(nextIdx);
      } else {
        showToast('所有基酒与风味量取完成！');
        const nextStep = state.stepsOrder[state.stepsOrder.indexOf('jigger') + 1];
        setTimeout(() => enterStep(nextStep), 450);
      }
    }
  }
  requestAnimationFrame(animateTip);
}

/* ============================================================
   Step 3A / 3B: Shake & Stir Gesture Handling
   ============================================================ */
let pointerDown = false;
let lastPointer = null;
let lastImpactTime = 0;
let shakeMilestone = 0;

function applyShakeImpulse(dx, dy, fromAuto = false) {
  if (state.step !== 'shake' || state.shakeProgress >= 100) return;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;

  // Energetic, wide bartender shake kinematics
  state.shakeOffsetX = Math.max(-34, Math.min(34, dx * 0.72));
  state.shakeOffsetY = Math.max(-42, Math.min(42, dy * 0.82));
  state.shakeAngle = Math.max(-0.36, Math.min(0.36, dx * 0.013));
  state.shakeEnergy = Math.min(1, (state.shakeEnergy || 0) * 0.65 + Math.min(1, dist / 26) * 0.55);

  // Calibrated ~5.5-6.5s deeply tactile shake duration (never finishes too fast!)
  const gain = fromAuto ? Math.min(0.32, dist * 0.012) : Math.min(1.15, dist * 0.022);
  state.shakeProgress = Math.min(100, state.shakeProgress + gain);
  state.frostLevel = Math.min(1, state.shakeProgress / 100);

  const now = performance.now();
  if (now - lastImpactTime > 125 && dist > 10) {
    sound.playShakeImpact(Math.min(1.25, 0.45 + dist / 26));
    sensors.haptic(18);
    // Burst icy frost mist droplets off the shaker wall on crisp snaps
    if (state.frostLevel > 0.25 && renderer.addSplash) {
      renderer.addSplash(state.shakeOffsetX * 0.02, 1.85 + state.shakeOffsetY * 0.018, 0xe8f6ff, 3);
    }
    lastImpactTime = now;
  }

  // Tactile progression milestones so the user feels the chill & foam building
  if (state.shakeProgress >= 30 && shakeMilestone < 1) {
    shakeMilestone = 1;
    showToast('冰块剧烈撞击 · 酒液急速降温');
    sensors.haptic(22);
  } else if (state.shakeProgress >= 65 && shakeMilestone < 2) {
    shakeMilestone = 2;
    showToast('壶身凝结细密白霜 · 香气融合');
    sensors.haptic(24);
  } else if (state.shakeProgress >= 90 && shakeMilestone < 3) {
    shakeMilestone = 3;
    showToast(state.recipe.hasFoam ? '绵密微泡成型 · 最后冲刺！' : '极致冰冽 · 即将完成！');
    sensors.haptic(26);
  }

  updateShakeUI();
  if (state.shakeProgress >= 100) {
    finishShake();
  }
}

function finishShake() {
  state.autoShaking = false;
  state.shakeOffsetX = 0;
  state.shakeOffsetY = 0;
  state.shakeAngle = 0;
  state.shakeEnergy = 0;
  shakeMilestone = 0;
  state.hasFoam = state.recipe.hasFoam;
  sound.playSnap();
  sensors.haptic([24, 45, 32]);
  showToast('完美冰霜摇和完成 · 准备滤冰缓注');
  setTimeout(() => {
    if (state.step === 'shake') enterStep('strain');
  }, 900);
}

function applyStirImpulse(dx, dy) {
  if (state.step !== 'stir' || state.stirProgress >= 100) return;
  const dist = Math.hypot(dx, dy);
  if (dist < 3) return;

  state.stirVelocity = Math.min(3.5, state.stirVelocity + dist * 0.04);
  state.stirAngle += dist * 0.065;
  state.stirProgress = Math.min(100, state.stirProgress + dist * 0.095);
  renderer.pulseWave(1.2);

  const now = performance.now();
  if (now - lastImpactTime > 260 && dist > 8) {
    sound.playStirClink();
    lastImpactTime = now;
  }

  updateStirUI();
  if (state.stirProgress >= 100) {
    finishStir();
  }
}

function finishStir() {
  state.autoStirring = false;
  showToast('冰凉丝滑 · 酒体已充分融合');
  const nextStep = state.stepsOrder[state.stepsOrder.indexOf('stir') + 1];
  setTimeout(() => {
    if (state.step === 'stir') enterStep(nextStep);
  }, 650);
}

function updateShakeUI() {
  const fill = document.getElementById('shake-meter-fill');
  if (fill) fill.style.width = `${state.shakeProgress}%`;
  updateTelemetry();
}

function updateStirUI() {
  const fill = document.getElementById('stir-meter-fill');
  if (fill) fill.style.width = `${state.stirProgress}%`;
  updateTelemetry();
}

/* ============================================================
   Step 4B: Mixer Pouring
   ============================================================ */
function selectMixerStep(idx) {
  const item = state.recipe.mixerSteps[idx];
  if (!item) return;
  state.activeMixerIndex = idx;
  state.activeMixer = item.ingredient;
  state.mixerTargetMl = item.amount;
  state.mixerCurrentMl = 0;
  state.isPouringMixer = false;
  renderDock();
  updateTelemetry();
}

function startMixerPour() {
  if (state.step !== 'mixer') return;
  const ing = INGREDIENTS[state.activeMixer];
  state.isPouringMixer = true;
  sound.startPour(!!(ing && ing.carbonated));
  const btn = document.getElementById('btn-mixer-pour');
  if (btn) btn.classList.add('holding');
}

function stopMixerPour() {
  if (!state.isPouringMixer) return;
  state.isPouringMixer = false;
  sound.stopPour();
  const btn = document.getElementById('btn-mixer-pour');
  if (btn) btn.classList.remove('holding');

  if (state.mixerCurrentMl >= state.mixerTargetMl * 0.72) {
    const diff = Math.abs(state.mixerCurrentMl - state.mixerTargetMl);
    const acc = Math.max(65, Math.round(100 - (diff / Math.max(20, state.mixerTargetMl)) * 60));
    state.accuracyScores.push(acc);
    state.completedMixerIndices.add(state.activeMixerIndex);
    showToast(diff <= 8 ? '恰到好处的黄金比例' : '注入完成');

    const nextIdx = state.recipe.mixerSteps.findIndex((_, i) => !state.completedMixerIndices.has(i));
    if (nextIdx !== -1) {
      setTimeout(() => selectMixerStep(nextIdx), 350);
    } else {
      const nextStep = state.stepsOrder[state.stepsOrder.indexOf('mixer') + 1];
      setTimeout(() => enterStep(nextStep), 500);
    }
  }
}

/* ============================================================
   Step 5: Garnish & Final Score
   ============================================================ */
function toggleGarnish(garnishId) {
  const idx = state.garnishes.indexOf(garnishId);
  if (idx >= 0) {
    state.garnishes.splice(idx, 1);
  } else {
    state.garnishes.push(garnishId);
    sound.playSnap();
    renderer.addAromaSparkles(renderer.width * 0.5, renderer.height * 0.36, 12);
    const g = GARNISHES[garnishId];
    if (g) showToast(`${g.name} · ${g.tip.slice(0, 14)}…`);
  }
  renderDock();
  updateTelemetry();
}

function computeFinalScore() {
  const avgAcc = state.accuracyScores.length
    ? Math.round(state.accuracyScores.reduce((a, b) => a + b, 0) / state.accuracyScores.length)
    : 94;
  const chill = state.iceCount >= state.recipe.targetIce ? 98 : 86;
  const recMatches = state.recipe.recommendedGarnishes.filter((g) => state.garnishes.includes(g)).length;
  const garnishBonus = recMatches > 0 ? 96 + Math.min(4, recMatches * 2) : 85;
  const total = Math.round(avgAcc * 0.5 + chill * 0.25 + garnishBonus * 0.25);
  const rank = total >= 95 ? 'S' : total >= 88 ? 'A+' : total >= 80 ? 'A' : 'B';

  const title = avgAcc >= 95
    ? '黄金控流主理人'
    : state.recipe.id === 'tequila_sunrise' && state.gentlePourScore >= 85
    ? '晚霞分层艺术家'
    : avgAcc < 82
    ? '豪迈重手调酒师'
    : '深夜微醺风味匠人';

  state.scoreData = { total, accuracy: avgAcc, chill, garnishBonus, rank, title };
}

/* ============================================================
   Bottom Interactive Dock Renderer
   ============================================================ */
function renderDock() {
  const r = state.recipe;
  els.dock.classList.toggle('pill-mode', state.step === 'ice');

  if (state.step === 'ice') {
    const ready = state.iceCount >= Math.min(3, r.targetIce);
    els.dock.innerHTML = `
      <div class="btn-row">
        <button id="btn-add-ice" class="btn-secondary" type="button">投冰</button>
        <button id="btn-ice-next" class="btn-primary" type="button" ${ready ? '' : 'disabled'}>下一步</button>
      </div>
    `;
    document.getElementById('btn-add-ice').addEventListener('click', addOneIce);
    document.getElementById('btn-ice-next').addEventListener('click', () => enterStep('jigger'));
    return;
  }

  if (state.step === 'jigger') {
    const j = state.jigger;
    const ing = INGREDIENTS[j.ingredient];
    const targetPct = Math.min(95, (j.targetMl / 60) * 100);
    const fillPct = Math.min(100, (j.currentMl / 60) * 100);
    const isOver = j.currentMl > j.targetMl + 6;
    const hasLiquid = j.currentMl >= 5;

    const shelfHtml = r.jiggerSteps
      .map((s, idx) => {
        const info = INGREDIENTS[s.ingredient];
        const done = state.completedJiggerIndices.has(idx);
        const active = idx === j.stepIndex;
        return `
          <button class="bottle-chip ${active ? 'active' : ''} ${done ? 'done' : ''}" data-jidx="${idx}" type="button">
            <span class="bottle-name"><i class="bottle-dot" style="background:${info.hex}"></i>${info.name}</span>
            <span class="bottle-target">${done ? '✓ 完成' : `${s.amount}ml`}</span>
          </button>
        `;
      })
      .join('');

    els.dock.innerHTML = `
      <div class="shelf-scroll">${shelfHtml}</div>
      <div class="precision-bar-wrap">
        <div class="precision-target-zone" style="left:${Math.max(0, targetPct - 5)}%;width:10%"></div>
        <div class="precision-fill ${isOver ? 'over' : ''}" id="jigger-fill-bar" style="width:${fillPct}%"></div>
      </div>
      <div class="btn-row">
        ${
          hasLiquid
            ? `
          <button id="btn-jigger-reset" class="btn-ghost-link" type="button">重倒</button>
          <button id="btn-jigger-tip" class="btn-primary" type="button">注入${state.activeVessel === 'shaker' ? '摇壶' : '酒杯'} · ${j.currentMl.toFixed(0)}ml</button>
        `
            : isCitrusSqueezeIngredient(j.ingredient)
            ? `
          <button id="btn-jigger-pour" class="btn-hold" type="button">按住鲜榨 · ${j.ingredient === 'lemon_juice' ? '黄柠檬' : '青柠'}</button>
        `
            : `
          <button id="btn-jigger-pour" class="btn-hold" type="button">按住量酒 · ${ing ? ing.name : ''}</button>
        `
        }
      </div>
    `;

    els.dock.querySelectorAll('.bottle-chip').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.jidx);
        if (!state.completedJiggerIndices.has(idx)) selectJiggerStep(idx);
      });
    });

    const pourBtn = document.getElementById('btn-jigger-pour');
    if (pourBtn) {
      pourBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        startJiggerPour();
      });
      window.addEventListener('pointerup', stopJiggerPour, { once: true });
    }

    const tipBtn = document.getElementById('btn-jigger-tip');
    if (tipBtn) tipBtn.addEventListener('click', tipJiggerIntoVessel);

    const resetBtn = document.getElementById('btn-jigger-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        state.jigger.currentMl = 0;
        renderDock();
        updateTelemetry();
      });
    }
    return;
  }

  if (state.step === 'shake') {
    els.dock.innerHTML = `
      <div class="meter-track"><div class="meter-fill" id="shake-meter-fill" style="width:${state.shakeProgress}%"></div></div>
      <div class="btn-row">
        <button id="btn-hold-shake" class="btn-hold" type="button">按住摇和 · Shake</button>
      </div>
    `;
    const btn = document.getElementById('btn-hold-shake');
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      state.autoShaking = true;
      btn.classList.add('holding');
    });
    const stopAuto = () => {
      state.autoShaking = false;
      btn.classList.remove('holding');
    };
    btn.addEventListener('pointerup', stopAuto);
    btn.addEventListener('pointerleave', stopAuto);
    btn.addEventListener('pointercancel', stopAuto);
    return;
  }

  if (state.step === 'stir') {
    els.dock.innerHTML = `
      <div class="meter-track"><div class="meter-fill" id="stir-meter-fill" style="width:${state.stirProgress}%"></div></div>
      <div class="btn-row">
        <button id="btn-hold-stir" class="btn-hold" type="button">按住搅拌 · Stir</button>
      </div>
    `;
    const btn = document.getElementById('btn-hold-stir');
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      state.autoStirring = true;
      btn.classList.add('holding');
    });
    const stopAuto = () => {
      state.autoStirring = false;
      btn.classList.remove('holding');
    };
    btn.addEventListener('pointerup', stopAuto);
    btn.addEventListener('pointerleave', stopAuto);
    btn.addEventListener('pointercancel', stopAuto);
    return;
  }

  if (state.step === 'strain') {
    els.dock.innerHTML = `
      <div class="meter-track"><div class="meter-fill" id="strain-meter-fill" style="width:${state.strainProgress}%"></div></div>
      <div class="btn-row">
        <button id="btn-hold-strain" class="btn-hold" type="button">按住滤冰入杯</button>
      </div>
    `;
    const btn = document.getElementById('btn-hold-strain');
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      state.isStraining = true;
      sound.startPour(false);
      btn.classList.add('holding');
    });
    const stopStrain = () => {
      if (!state.isStraining) return;
      state.isStraining = false;
      sound.stopPour();
      btn.classList.remove('holding');
    };
    btn.addEventListener('pointerup', stopStrain);
    btn.addEventListener('pointerleave', stopStrain);
    btn.addEventListener('pointercancel', stopStrain);
    return;
  }

  if (state.step === 'mixer') {
    const ing = INGREDIENTS[state.activeMixer];
    const pct = Math.min(100, (state.mixerCurrentMl / Math.max(1, state.mixerTargetMl)) * 100);
    const chips = r.mixerSteps
      .map((m, idx) => {
        const info = INGREDIENTS[m.ingredient];
        const done = state.completedMixerIndices.has(idx);
        const active = idx === state.activeMixerIndex;
        return `
          <button class="bottle-chip ${active ? 'active' : ''} ${done ? 'done' : ''}" data-midx="${idx}" type="button">
            <span class="bottle-name"><i class="bottle-dot" style="background:${info.hex}"></i>${info.name}</span>
            <span class="bottle-target">${done ? '✓ 完成' : `${m.amount}ml`}</span>
          </button>
        `;
      })
      .join('');

    els.dock.innerHTML = `
      <div class="shelf-scroll">${chips}</div>
      <div class="meter-track"><div class="meter-fill" id="mixer-meter-fill" style="width:${pct}%"></div></div>
      <div class="btn-row">
        <button id="btn-mixer-pour" class="btn-hold" type="button">按住注入 · ${ing ? ing.name : ''}</button>
      </div>
    `;
    els.dock.querySelectorAll('.bottle-chip').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.midx);
        if (!state.completedMixerIndices.has(idx)) selectMixerStep(idx);
      });
    });
    const btn = document.getElementById('btn-mixer-pour');
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      startMixerPour();
    });
    const stop = () => stopMixerPour();
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointerleave', stop);
    btn.addEventListener('pointercancel', stop);
    return;
  }

  if (state.step === 'garnish') {
    const cards = Object.values(GARNISHES)
      .map((g) => {
        const selected = state.garnishes.includes(g.id);
        const rec = r.recommendedGarnishes.includes(g.id);
        return `
          <button class="garnish-card ${selected ? 'selected' : ''} ${rec ? 'recommended' : ''}" data-gid="${g.id}" type="button">
            <span class="g-icon">${g.svg}</span>
            <span>${g.name}</span>
          </button>
        `;
      })
      .join('');

    els.dock.innerHTML = `
      <div class="garnish-grid">${cards}</div>
      <div class="btn-row">
        <button id="btn-finish-cocktail" class="btn-primary" type="button">完成特调</button>
      </div>
    `;
    els.dock.querySelectorAll('.garnish-card').forEach((el) => {
      el.addEventListener('click', () => toggleGarnish(el.dataset.gid));
    });
    document.getElementById('btn-finish-cocktail').addEventListener('click', () => enterStep('complete'));
    return;
  }

  if (state.step === 'complete' && state.scoreData) {
    const s = state.scoreData;
    const curLight = renderer.showcaseLightId || 'warm';
    if (renderer.dynamicFxId === 'none' && !state._fxManuallyCleared) {
      renderer.setDynamicFx('bokeh');
    }
    const activeFx = renderer.dynamicFxId;
    const panelOpen = !!state.completePanelOpen;

    const lightPills = SHOWCASE_LIGHTS.map((l) =>
      `<button class="studio-pill ${curLight === l.id ? 'active' : ''}" data-slight="${l.id}" type="button">${l.name}</button>`
    ).join('');
    const fxPills = DYNAMIC_FX.map((f) =>
      `<button class="studio-pill ${activeFx === f.id ? 'active' : ''}" data-sfx="${f.id}" type="button">${f.name}</button>`
    ).join('');

    els.dock.innerHTML = `
      ${panelOpen ? `
      <div class="score-summary">
        <div class="score-grade-block">
          <div class="score-rank-editorial">${s.rank}</div>
          <div class="score-pts-sub">${s.total} PTS</div>
        </div>
        <div class="score-metrics">
          <div class="score-title-row">
            <span class="score-title">${s.title || r.name}</span>
            <span class="score-en-tag">Tasting Note</span>
          </div>
          <div class="score-pills-row">
            <div class="score-metric-col">
              <div class="score-metric-head"><span>控流</span><strong>${s.accuracy}</strong></div>
              <div class="score-mini-bar"><i style="width:${s.accuracy}%"></i></div>
            </div>
            <div class="score-metric-col">
              <div class="score-metric-head"><span>冰爽</span><strong>${s.chill}</strong></div>
              <div class="score-mini-bar"><i style="width:${s.chill}%"></i></div>
            </div>
            <div class="score-metric-col">
              <div class="score-metric-head"><span>平衡</span><strong>${s.garnishBonus}</strong></div>
              <div class="score-mini-bar"><i style="width:${s.garnishBonus}%"></i></div>
            </div>
          </div>
        </div>
      </div>
      <div class="studio-fx-panel">
        <div class="studio-fx-row"><span class="studio-fx-label">灯光</span><div class="studio-fx-pills">${lightPills}</div></div>
        <div class="studio-fx-row"><span class="studio-fx-label">氛围</span><div class="studio-fx-pills">${fxPills}</div></div>
      </div>
      ` : ''}
      <div class="btn-row">
        <button id="btn-toggle-studio" class="btn-secondary" style="flex:0.78" type="button">${panelOpen ? '收起' : '品鉴·灯光'}</button>
        <button id="btn-open-share" class="btn-primary" style="flex:1.15" type="button">生成手记海报</button>
        <button id="btn-next-drink" class="btn-secondary" style="flex:0.58" type="button">换一杯</button>
      </div>
    `;
    document.getElementById('btn-toggle-studio').addEventListener('click', () => {
      state.completePanelOpen = !state.completePanelOpen;
      sound.playTap();
      renderDock();
    });
    els.dock.querySelectorAll('[data-slight]').forEach((btn) => {
      btn.addEventListener('click', () => {
        renderer.setShowcaseLight(btn.dataset.slight);
        sound.playTap();
        renderDock();
      });
    });
    els.dock.querySelectorAll('[data-sfx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state._fxManuallyCleared = btn.dataset.sfx === 'none';
        renderer.setDynamicFx(btn.dataset.sfx);
        sound.playTap();
        renderDock();
      });
    });
    document.getElementById('btn-open-share').addEventListener('click', openShareModal);
    document.getElementById('btn-next-drink').addEventListener('click', () => openMenuModal());
  }
}

/* ============================================================
   Full-Screen Immersive Interactive 3D Coverflow Cocktail Menu
   Continuous 1:1 drag-follow + flick momentum + silky spring physics + trackpad wheel
   ============================================================ */
let activeMenuFilter = 'all';
let menuSearchQuery = '';
let menuActiveIdx = 0;
let menuFilteredList = [...RECIPES];
let menuCardNodes = [];
let menuViewMode = (() => {
  try { return localStorage.getItem('atelier_menu_view') || 'gallery'; } catch (_) { return 'gallery'; }
})();

function syncMenuViewMode() {
  const isList = menuViewMode === 'list';
  if (els.menuStage) els.menuStage.classList.toggle('hidden', isList);
  if (els.menuFsFooter) els.menuFsFooter.classList.toggle('hidden', isList);
  if (els.menuListView) els.menuListView.classList.toggle('hidden', !isList);
  if (els.menuViewIconList) els.menuViewIconList.classList.toggle('hidden', isList);
  if (els.menuViewIconCards) els.menuViewIconCards.classList.toggle('hidden', !isList);
  if (els.btnMenuView) {
    els.btnMenuView.title = isList ? '切换画廊视图' : '切换列表视图';
    els.btnMenuView.classList.toggle('active', isList);
  }
}

if (els.btnMenuView) {
  els.btnMenuView.addEventListener('click', () => {
    menuViewMode = menuViewMode === 'list' ? 'gallery' : 'list';
    try { localStorage.setItem('atelier_menu_view', menuViewMode); } catch (_) {}
    syncMenuViewMode();
    sound.playTap();
  });
}

if (els.menuSearchInput) {
  els.menuSearchInput.addEventListener('input', () => {
    menuSearchQuery = els.menuSearchInput.value.trim();
    if (els.btnMenuSearchClear) {
      els.btnMenuSearchClear.classList.toggle('hidden', menuSearchQuery.length === 0);
    }
    menuActiveIdx = 0;
    menuPos = 0;
    menuTarget = 0;
    menuVel = 0;
    renderRecipeList();
  });
}

if (els.btnMenuSearchClear) {
  els.btnMenuSearchClear.addEventListener('click', () => {
    menuSearchQuery = '';
    if (els.menuSearchInput) {
      els.menuSearchInput.value = '';
      els.menuSearchInput.focus();
    }
    els.btnMenuSearchClear.classList.add('hidden');
    menuActiveIdx = 0;
    menuPos = 0;
    menuTarget = 0;
    menuVel = 0;
    renderRecipeList();
    sound.playTap();
  });
}

// Continuous spring physics state
let menuPos = 0;       // current floating-point card position
let menuTarget = 0;    // target integer or dragged position
let menuVel = 0;       // velocity for buttery spring physics
let menuDragging = false;
let menuDragStartX = 0;
let menuDragStartPos = 0;
let menuDragLastX = 0;
let menuDragLastT = 0;
let menuDragVx = 0;
let menuDidDrag = false;
let menuWheelTimer = null;
let lastAmbientId = '';

// Verified real Bilibili tutorial videos with exact official aid + bvid + cid (8/10 from 红斌-调酒的아저씨!)
const RECIPE_VIDEOS = {
  whiskey_sour:     { bvid: 'BV1RT4y1T7DD', aid: 928019836,       cid: 263382088,   author: '红斌-调酒的아저씨', duration: '03:07' },
  mojito:           { bvid: 'BV1jg4y187kB', aid: 837653740,       cid: 177607234,   author: '红斌-调酒的아저씨', duration: '03:58' },
  negroni:          { bvid: 'BV1BQ4y1S7hx', aid: 718981570,       cid: 433709887,   author: 'BoyanSHI',         duration: '10:09' },
  margarita:        { bvid: 'BV1pK411p7F2', aid: 498435278,       cid: 199158386,   author: '红斌-调酒的아저씨', duration: '01:36' },
  tequila_sunrise:  { bvid: 'BV1zV411d7y9', aid: 413067345,       cid: 186378024,   author: '红斌-调酒的아저씨', duration: '03:01' },
  gin_tonic:        { bvid: 'BV1dZ4y1x7yj', aid: 370323701,       cid: 180397466,   author: '红斌-调酒的아저씨', duration: '02:36' },
  blue_lagoon:      { bvid: 'BV1n3Yb6PEob', aid: 117240947019881, cid: 41727034963, author: 'The25thGlass',     duration: '00:38' },
  red_blue_neon:    { bvid: 'BV1DT411i7Lc', aid: 482526184,       cid: 1027490277,  author: '红斌-调酒的아저씨', duration: '01:11' },
  rainbow_paradise: { bvid: 'BV1Ga41127ni', aid: 211215752,       cid: 497651464,   author: '红斌-调酒的아저씨', duration: '05:04' },
  dry_martini:      { bvid: 'BV1G5411a7Tf', aid: 456472300,       cid: 214736494,   author: '红斌-调酒的아저씨', duration: '03:37' },
};

let activeVideoRecipe = null;

function openInlineVideoModal(recipe) {
  const v = RECIPE_VIDEOS[recipe.id];
  if (!v || !els.videoModal || !els.videoIframe) {
    openVideoTutorial('bili', recipe);
    return;
  }
  activeVideoRecipe = recipe;
  if (els.videoModalTitle) els.videoModalTitle.textContent = `${recipe.name} · 真人视频教学`;
  if (els.videoModalSub) els.videoModalSub.textContent = `${v.author}  ·  ${v.duration}  ·  Bilibili 站内直放`;
  els.videoIframe.src = `https://player.bilibili.com/player.html?isOutside=true&aid=${v.aid}&bvid=${v.bvid}&cid=${v.cid}&p=1&danmaku=0`;
  els.videoModal.classList.remove('hidden');
  sound.playTap();
}

function closeInlineVideoModal() {
  if (!els.videoModal) return;
  els.videoModal.classList.add('hidden');
  if (els.videoIframe) els.videoIframe.src = '';
  activeVideoRecipe = null;
}

if (els.btnCloseVideo) els.btnCloseVideo.addEventListener('click', closeInlineVideoModal);
if (els.videoModal) {
  els.videoModal.addEventListener('click', (e) => {
    if (e.target === els.videoModal) closeInlineVideoModal();
  });
}
if (els.btnVideoAppDy) els.btnVideoAppDy.addEventListener('click', () => activeVideoRecipe && openVideoTutorial('douyin', activeVideoRecipe));
if (els.btnVideoAppBili) els.btnVideoAppBili.addEventListener('click', () => activeVideoRecipe && openVideoTutorial('bili', activeVideoRecipe));
if (els.btnVideoAppXhs) els.btnVideoAppXhs.addEventListener('click', () => activeVideoRecipe && openVideoTutorial('xhs', activeVideoRecipe));

function openVideoTutorial(platform, recipe) {
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  const v = RECIPE_VIDEOS[recipe.id];
  const kw =
    platform === 'douyin'
      ? `红斌 调酒 ${recipe.name}`
      : `${recipe.name} 鸡尾酒 调酒教程`;
  const enc = encodeURIComponent(kw);

  let webUrl = '';
  let appUrl = '';
  if (platform === 'douyin') {
    webUrl = `https://www.douyin.com/search/${enc}?type=video`;
    appUrl = `snssdk1128://search?keyword=${enc}`;
  } else if (platform === 'bili') {
    webUrl = v ? `https://www.bilibili.com/video/${v.bvid}` : `https://search.bilibili.com/video?keyword=${enc}`;
    appUrl = v ? `bilibili://video/${v.bvid}` : `bilibili://search?keyword=${enc}`;
  } else {
    webUrl = `https://www.xiaohongshu.com/search_result?keyword=${enc}&type=51`;
    appUrl = `xhsdiscover://search/result?keyword=${enc}`;
  }

  sound.playTap();
  if (!isMobile) {
    window.open(webUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  // Try launching native Douyin / Bilibili / Xiaohongshu App first; fall back to mobile web if not installed
  let appOpened = false;
  const onVis = () => {
    if (document.hidden) appOpened = true;
  };
  document.addEventListener('visibilitychange', onVis, { once: true });
  window.location.href = appUrl;
  setTimeout(() => {
    document.removeEventListener('visibilitychange', onVis);
    if (!appOpened && !document.hidden) {
      window.open(webUrl, '_blank', 'noopener,noreferrer');
    }
  }, 1150);
}

function renderVideoTutorialCard(r) {
  const v = RECIPE_VIDEOS[r.id] || { author: '调酒师实拍', duration: '' };
  return `
    <div class="video-tutorial-box">
      <div class="video-tut-head" data-video-play="${r.id}">
        <div class="video-tut-thumb">
          <img src="${r.image}" alt="${r.name} 视频教学" loading="lazy" />
          <span class="video-play-badge">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8.5 6.2v11.6c0 .7.8 1.2 1.4.8l9.2-5.8a.95.95 0 0 0 0-1.6L9.9 5.4c-.6-.4-1.4.1-1.4.8Z"/></svg>
          </span>
        </div>
        <div class="video-tut-meta">
          <div class="video-tut-title">${r.name} · 点击直接播放</div>
          <div class="video-tut-sub">${v.author} · ${v.duration} · 支持站内播放或 App 打开</div>
        </div>
      </div>
      <div class="video-platform-row">
        <button class="video-platform-btn is-dy" data-video-open="douyin" data-video-rid="${r.id}" type="button">
          <span class="vp-dot"></span>
          <span>抖音·红斌</span>
        </button>
        <button class="video-platform-btn is-bili" data-video-open="bili" data-video-rid="${r.id}" type="button">
          <span class="vp-dot"></span>
          <span>B站 App</span>
        </button>
        <button class="video-platform-btn is-xhs" data-video-open="xhs" data-video-rid="${r.id}" type="button">
          <span class="vp-dot"></span>
          <span>小红书</span>
        </button>
      </div>
    </div>
  `;
}

function openMenuModal() {
  els.menuModal.classList.remove('hidden');
  syncMenuViewMode();
  renderRecipeList();
}

function getFilteredRecipes() {
  const q = menuSearchQuery.toLowerCase();
  return RECIPES.filter((r) => {
    const matchFilter =
      activeMenuFilter === 'all'
        ? true
        : activeMenuFilter === 'color'
        ? ['blue_lagoon', 'red_blue_neon', 'rainbow_paradise', 'tequila_sunrise'].includes(r.id)
        : r.method === activeMenuFilter;
    if (!matchFilter) return false;
    if (!q) return true;

    const glassName = GLASSWARE[r.glass]?.name || '';
    const ingText = [...r.jiggerSteps, ...r.mixerSteps]
      .map((s) => `${INGREDIENTS[s.ingredient]?.name || ''} ${INGREDIENTS[s.ingredient]?.en || ''}`)
      .join(' ');
    const haystack = [
      r.no, r.name, r.en, r.baseSpirit, r.methodLabel, r.origin, r.tagline,
      glassName, (r.tastingNotes || []).join(' '), ingText,
    ].join(' ').toLowerCase();
    return haystack.includes(q);
  });
}

function wrapDelta(i, pos, len) {
  let d = i - pos;
  if (len > 2) {
    while (d > len / 2) d -= len;
    while (d < -len / 2) d += len;
  }
  return d;
}

function setMenuIndex(newIdx) {
  const len = menuFilteredList.length;
  if (!len) return;
  const wrapped = ((newIdx % len) + len) % len;
  // Shortest-path target adjustment so wrapping from last -> first glides smoothly!
  const currWrapped = ((Math.round(menuTarget) % len) + len) % len;
  let diff = wrapped - currWrapped;
  if (len > 2) {
    if (diff > len / 2) diff -= len;
    if (diff < -len / 2) diff += len;
  }
  menuTarget = Math.round(menuTarget) + diff;
  menuActiveIdx = wrapped;
  syncMenuHighlights();
}

function syncMenuHighlights() {
  const len = menuFilteredList.length;
  if (!len) return;
  const idx = ((menuActiveIdx % len) + len) % len;
  const activeRecipe = menuFilteredList[idx];
  if (activeRecipe && els.menuAmbientBg && lastAmbientId !== activeRecipe.id) {
    lastAmbientId = activeRecipe.id;
    els.menuAmbientBg.style.backgroundImage = `url('${activeRecipe.image}')`;
  }
  if (els.menuThumbs) {
    els.menuThumbs.querySelectorAll('.menu-thumb').forEach((t, i) => {
      t.classList.toggle('active', i === idx);
    });
  }
  menuCardNodes.forEach((card, i) => {
    if (i !== idx) card.classList.remove('flipped');
  });
}

function updateMenuCarouselPhysics(dt) {
  if (els.menuModal.classList.contains('hidden') || !menuCardNodes.length) return;
  const len = menuCardNodes.length;

  if (!menuDragging) {
    // Critically damped silky spring toward menuTarget
    const stiffness = 175;
    const damping = 22;
    const force = (menuTarget - menuPos) * stiffness;
    menuVel += force * dt;
    menuVel *= Math.exp(-damping * dt);
    menuPos += menuVel * dt;
    if (Math.abs(menuTarget - menuPos) < 0.0008 && Math.abs(menuVel) < 0.002) {
      menuPos = menuTarget;
      menuVel = 0;
    }
  }

  // Update active index & ambient glow dynamically as you drag across cards!
  const nearest = ((Math.round(menuPos) % len) + len) % len;
  if (nearest !== menuActiveIdx) {
    menuActiveIdx = nearest;
    syncMenuHighlights();
  }

  const cardWidth = Math.min(370, window.innerWidth * 0.84);
  const spacing = cardWidth * 0.84;

  for (let i = 0; i < len; i++) {
    const card = menuCardNodes[i];
    const d = wrapDelta(i, ((menuPos % len) + len) % len, len);
    const absD = Math.abs(d);

    if (absD > 2.15) {
      card.style.opacity = '0';
      card.style.pointerEvents = 'none';
      card.style.zIndex = '0';
      continue;
    }

    const tx = d * spacing;
    const tz = -absD * 110;
    const scale = Math.max(0.74, 1 - absD * 0.17);
    const rotY = Math.max(-24, Math.min(24, -d * 17));
    const opacity = Math.max(0, 1 - absD * 0.56);
    const zIndex = Math.round(10 - absD * 4);

    card.style.transform = `translate3d(${tx.toFixed(1)}px, 0, ${tz.toFixed(1)}px) scale(${scale.toFixed(4)}) rotateY(${rotY.toFixed(2)}deg)`;
    card.style.opacity = opacity.toFixed(3);
    card.style.zIndex = String(zIndex);
    card.style.pointerEvents = absD < 1.35 ? 'auto' : 'none';
  }
}

function renderRecipeList() {
  const filters = [
    { id: 'all', label: `全部 ${RECIPES.length}` },
    { id: 'color', label: '炫彩分层' },
    { id: 'shake', label: '摇和' },
    { id: 'build', label: '直调' },
    { id: 'stir', label: '搅拌' },
  ];

  menuFilteredList = getFilteredRecipes();
  if (menuActiveIdx >= menuFilteredList.length) menuActiveIdx = 0;
  menuPos = menuActiveIdx;
  menuTarget = menuActiveIdx;
  menuVel = 0;
  lastAmbientId = '';

  if (els.menuFilters) {
    els.menuFilters.innerHTML = filters
      .map((f) => `<button class="filter-pill ${activeMenuFilter === f.id ? 'active' : ''}" data-filter="${f.id}" type="button">${f.label}</button>`)
      .join('');
    els.menuFilters.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeMenuFilter = btn.dataset.filter;
        menuActiveIdx = 0;
        renderRecipeList();
      });
    });
  }

  els.menuModalBody.innerHTML = menuFilteredList.map((r, idx) => {
    const glassInfo = GLASSWARE[r.glass];
    const allIngs = [...r.jiggerSteps, ...r.mixerSteps];
    const garnishNames = r.recommendedGarnishes.map((id) => GARNISHES[id]?.name).filter(Boolean).join('、');

    const formulaHtml = allIngs
      .map((s) => {
        const info = INGREDIENTS[s.ingredient];
        return `<span class="formula-item">${info.name}<strong>${s.amount}ml</strong></span>`;
      })
      .join('');

    const flavorHtml = [
      ['甜度', r.flavor.sweet],
      ['酸度', r.flavor.sour],
      ['烈度', r.flavor.strong],
      ['清爽', r.flavor.refresh],
    ]
      .map(([lbl, val]) => `
        <div class="flavor-col">
          <span>${lbl}</span>
          <div class="flavor-track"><div class="flavor-fill" style="width:${(val / 5) * 100}%"></div></div>
        </div>
      `)
      .join('');

    return `
      <article class="gallery-card" data-idx="${idx}">
        <div class="gallery-card-inner">
          <!-- Front Face: Editorial Hero Cocktail Card -->
          <div class="gallery-face gallery-face-front">
            <div class="recipe-hero" data-flip="${idx}">
              <img src="${r.image}" alt="${r.name} ${r.en}" draggable="false" />
              <div class="recipe-hero-overlay">
                <div class="recipe-hero-top">
                  <span class="recipe-no">${r.no || ''}</span>
                  <span class="recipe-badge">${r.methodLabel} · ${glassInfo ? glassInfo.name.split(' ')[0] : ''}</span>
                </div>
                <div class="recipe-hero-title">
                  <div>
                    <span class="recipe-name">${r.name}</span>
                    <span class="recipe-en">${r.en}</span>
                  </div>
                  <span class="recipe-abv">ABV ${r.abvEstimate}</span>
                </div>
              </div>
            </div>
            <div class="recipe-content">
              <div class="recipe-origin">${r.origin || ''}</div>
              <p class="recipe-tagline">${r.tagline}</p>
              <div class="recipe-formula-box">${formulaHtml}</div>
              <div class="flavor-bars">${flavorHtml}</div>
              <div class="recipe-actions">
                <button class="btn-secondary" data-flip="${idx}" type="button">翻转看教学</button>
                <button class="btn-primary" data-play="${r.id}" type="button">开始调制</button>
              </div>
            </div>
          </div>

          <!-- Back Face: Full Real-World Recipe & Bartender Tutorial -->
          <div class="gallery-face gallery-face-back">
            <div class="recipe-hero-title">
              <div>
                <span class="recipe-name">${r.name}</span>
                <span class="recipe-en">${r.en}</span>
              </div>
              <span class="recipe-no">${r.no || ''}</span>
            </div>
            <div class="back-scroll">
              <div class="tutorial-section">
                <h3>精准配方比例（现实可用）</h3>
                <ul class="ingredient-list">
                  ${allIngs
                    .map((s) => {
                      const info = INGREDIENTS[s.ingredient];
                      return `<li><span>${info.name}</span><strong>${s.amount}ml / ${mlToOz(s.amount)}oz</strong></li>`;
                    })
                    .join('')}
                  <li><span>推荐杯型</span><strong>${glassInfo ? glassInfo.name : ''}</strong></li>
                  <li><span>推荐装饰</span><strong>${garnishNames}</strong></li>
                </ul>
              </div>
              <div class="tutorial-section">
                <h3>标准调酒步骤</h3>
                <ol class="tutorial-steps">
                  ${r.tutorial.map((t) => `<li>${t}</li>`).join('')}
                </ol>
              </div>
              <div class="tutorial-section">
                <h3>视频教学（抖音 · B站 · 小红书）</h3>
                ${renderVideoTutorialCard(r)}
              </div>
              <div class="tip-box">
                <strong>调酒师手记：</strong>${r.bartenderTip}
              </div>
            </div>
            <div class="recipe-actions">
              <button class="btn-secondary" data-flip="${idx}" type="button">← 返回封面</button>
              <button class="btn-primary" data-play="${r.id}" type="button">立即试调</button>
            </div>
          </div>
        </div>
      </article>
    `;
  }).join('');

  menuCardNodes = Array.from(els.menuModalBody.querySelectorAll('.gallery-card'));

  // Also populate sleek Editorial List View
  if (els.menuListView) {
    if (menuFilteredList.length === 0) {
      els.menuListView.innerHTML = `
        <div class="menu-empty-state">
          <div class="menu-empty-title">未找到匹配的微醺配方</div>
          <div class="menu-empty-sub">试试搜索「威士忌」「蓝柑」「马天尼」或「青柠」</div>
          <button class="btn-secondary menu-empty-reset" type="button">清空搜索条件</button>
        </div>
      `;
      const resetBtn = els.menuListView.querySelector('.menu-empty-reset');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          menuSearchQuery = '';
          activeMenuFilter = 'all';
          if (els.menuSearchInput) els.menuSearchInput.value = '';
          if (els.btnMenuSearchClear) els.btnMenuSearchClear.classList.add('hidden');
          renderRecipeList();
        });
      }
      if (els.menuModalBody) {
        els.menuModalBody.innerHTML = `
          <div class="menu-empty-state">
            <div class="menu-empty-title">未找到匹配的微醺配方</div>
            <div class="menu-empty-sub">试试搜索「威士忌」「蓝柑」「马天尼」或「青柠」</div>
            <button class="btn-secondary menu-empty-reset" type="button">清空搜索条件</button>
          </div>
        `;
        const gReset = els.menuModalBody.querySelector('.menu-empty-reset');
        if (gReset) {
          gReset.addEventListener('click', () => {
            menuSearchQuery = '';
            activeMenuFilter = 'all';
            if (els.menuSearchInput) els.menuSearchInput.value = '';
            if (els.btnMenuSearchClear) els.btnMenuSearchClear.classList.add('hidden');
            renderRecipeList();
          });
        }
      }
    } else {
    els.menuListView.innerHTML = `<div class="menu-list-grid">${menuFilteredList.map((r) => {
      const glassInfo = GLASSWARE[r.glass];
      const allIngs = [...r.jiggerSteps, ...r.mixerSteps];
      const formulaLine = allIngs
        .map((s) => `${INGREDIENTS[s.ingredient]?.name || ''} ${s.amount}ml`)
        .join(' · ');
      const garnishNames = r.recommendedGarnishes.map((id) => GARNISHES[id]?.name || '').filter(Boolean).join(' · ');
      const isCurrent = state.recipe.id === r.id;
      return `
        <article class="menu-list-item ${isCurrent ? 'is-current' : ''}" data-list-rid="${r.id}">
          <div class="menu-list-main">
            <div class="menu-list-thumb">
              <img src="${r.image}" alt="${r.name}" loading="lazy" />
              <span class="menu-list-no">${r.no || ''}</span>
            </div>
            <div class="menu-list-info">
              <div class="menu-list-top">
                <div class="menu-list-titles">
                  <span class="menu-list-name">${r.name}</span>
                  <span class="menu-list-en">${r.en}</span>
                </div>
                <span class="menu-list-abv">ABV ${r.abvEstimate}</span>
              </div>
              <div class="menu-list-meta">${r.methodLabel} · ${glassInfo ? glassInfo.name.split(' ')[0] : ''}</div>
              <div class="menu-list-formula">${formulaLine}</div>
              <div class="menu-list-actions">
                <button class="btn-secondary menu-list-btn" data-list-tut="${r.id}" type="button">配方教学</button>
                <button class="btn-primary menu-list-btn" data-play="${r.id}" type="button">${isCurrent ? '重调此杯' : '开始调制'}</button>
              </div>
            </div>
          </div>
          <div class="menu-list-tutorial hidden" id="list-tut-${r.id}">
            <div class="menu-list-tut-origin">${r.origin || ''} · 推荐装饰：${garnishNames}</div>
            <ol class="tutorial-steps">
              ${r.tutorial.map((t) => `<li>${t}</li>`).join('')}
            </ol>
            ${renderVideoTutorialCard(r)}
            <div class="tip-box"><strong>调酒师手记：</strong>${r.bartenderTip}</div>
          </div>
        </article>
      `;
    }).join('')}</div>`;

    els.menuListView.querySelectorAll('[data-list-tut]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const panel = document.getElementById(`list-tut-${btn.dataset.listTut}`);
        if (!panel) return;
        const willShow = panel.classList.contains('hidden');
        panel.classList.toggle('hidden', !willShow);
        btn.textContent = willShow ? '收起教学' : '配方教学';
        sound.playTap();
      });
    });

    els.menuListView.querySelectorAll('[data-play]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = RECIPES.find((item) => item.id === btn.dataset.play);
        if (target) {
          els.menuModal.classList.add('hidden');
          selectRecipe(target);
        }
      });
    });

    els.menuListView.querySelectorAll('[data-video-play]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = RECIPES.find((item) => item.id === el.dataset.videoPlay);
        if (target) openInlineVideoModal(target);
      });
    });

    els.menuListView.querySelectorAll('[data-video-open]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = RECIPES.find((item) => item.id === el.dataset.videoRid);
        if (target) openVideoTutorial(el.dataset.videoOpen, target);
      });
    });

    els.menuListView.querySelectorAll('.menu-list-item').forEach((item) => {
      item.addEventListener('click', () => {
        const target = RECIPES.find((r) => r.id === item.dataset.listRid);
        if (target && els.menuAmbientBg && lastAmbientId !== target.id) {
          lastAmbientId = target.id;
          els.menuAmbientBg.style.backgroundImage = `url('${target.image}')`;
        }
      });
    });
    }
  }

  if (els.menuThumbs) {
    els.menuThumbs.innerHTML = menuFilteredList
      .map((r, i) => `<button class="menu-thumb ${i === menuActiveIdx ? 'active' : ''}" data-thumb="${i}" type="button" title="${r.name}"><img src="${r.image}" alt="${r.name}" draggable="false" /></button>`)
      .join('');
    els.menuThumbs.querySelectorAll('[data-thumb]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setMenuIndex(Number(btn.dataset.thumb));
        sound.playSnap();
      });
    });
  }

  menuCardNodes.forEach((card) => {
    card.querySelectorAll('[data-video-play]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = RECIPES.find((item) => item.id === el.dataset.videoPlay);
        if (target) openInlineVideoModal(target);
      });
    });
    card.querySelectorAll('[data-video-open]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = RECIPES.find((item) => item.id === el.dataset.videoRid);
        if (target) openVideoTutorial(el.dataset.videoOpen, target);
      });
    });
    card.addEventListener('click', (e) => {
      if (menuDidDrag) return;
      const idx = Number(card.dataset.idx);
      if (idx !== menuActiveIdx) {
        setMenuIndex(idx);
        sound.playSnap();
        return;
      }
      if (e.target.closest('[data-play]')) return;
      if (e.target.closest('[data-flip]')) {
        card.classList.toggle('flipped');
        sound.playSnap();
      }
    });
  });

  els.menuModalBody.querySelectorAll('[data-play]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const rec = RECIPES.find((x) => x.id === btn.dataset.play);
      if (rec) {
        els.menuModal.classList.add('hidden');
        startRecipe(rec);
      }
    });
  });

  syncMenuHighlights();
  updateMenuCarouselPhysics(0.016);
}

// 1:1 Live Follow Touch/Mouse Drag + Flick Momentum + Trackpad Wheel!
if (els.menuStage) {
  els.menuStage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || e.target.closest('.back-scroll')) return;
    menuDragging = true;
    menuDidDrag = false;
    menuDragStartX = e.clientX;
    menuDragStartPos = menuPos;
    menuDragLastX = e.clientX;
    menuDragLastT = performance.now();
    menuDragVx = 0;
    menuVel = 0;
    els.menuStage.classList.add('dragging');
  });

  window.addEventListener('pointermove', (e) => {
    if (!menuDragging) return;
    const dx = e.clientX - menuDragStartX;
    if (Math.abs(dx) > 6) menuDidDrag = true;
    const cardWidth = Math.min(370, window.innerWidth * 0.84);
    menuPos = menuDragStartPos - dx / (cardWidth * 0.88);
    menuTarget = menuPos;

    const now = performance.now();
    const dtMs = Math.max(8, now - menuDragLastT);
    const instantVx = -(e.clientX - menuDragLastX) / (cardWidth * 0.88) / (dtMs / 1000);
    menuDragVx = menuDragVx * 0.5 + instantVx * 0.5;
    menuDragLastX = e.clientX;
    menuDragLastT = now;
  });

  window.addEventListener('pointerup', () => {
    if (!menuDragging) return;
    menuDragging = false;
    els.menuStage.classList.remove('dragging');
    // Project flick velocity so a quick swipe smoothly glides to the next card!
    const projected = menuPos + Math.max(-0.85, Math.min(0.85, menuDragVx * 0.22));
    menuTarget = Math.round(projected);
    menuVel = menuDragVx * 0.45;
    if (menuDidDrag) {
      sound.playSnap();
      setTimeout(() => { menuDidDrag = false; }, 60);
    }
  });

  // Smooth MacBook trackpad & mouse wheel horizontal swiping
  els.menuStage.addEventListener('wheel', (e) => {
    if (e.target.closest('.back-scroll')) return;
    e.preventDefault();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    menuPos += delta / 360;
    menuTarget = menuPos;
    clearTimeout(menuWheelTimer);
    menuWheelTimer = setTimeout(() => {
      menuTarget = Math.round(menuPos);
    }, 95);
  }, { passive: false });
}

if (els.btnMenuPrev) {
  els.btnMenuPrev.addEventListener('click', () => {
    setMenuIndex(menuActiveIdx - 1);
    sound.playSnap();
  });
}
if (els.btnMenuNext) {
  els.btnMenuNext.addEventListener('click', () => {
    setMenuIndex(menuActiveIdx + 1);
    sound.playSnap();
  });
}
window.addEventListener('keydown', (e) => {
  if (els.menuModal.classList.contains('hidden')) return;
  if (document.activeElement === els.menuSearchInput) {
    if (e.key === 'Escape') els.menuSearchInput.blur();
    return;
  }
  if (e.key === 'ArrowLeft') setMenuIndex(menuActiveIdx - 1);
  if (e.key === 'ArrowRight') setMenuIndex(menuActiveIdx + 1);
  if (e.key === 'Escape') els.menuModal.classList.add('hidden');
});

/* ============================================================
   WeChat Moments Share Poster Modal
   ============================================================ */
let latestPosterDataUrl = '';

function collectPosterChineseText(recipe, bartenderName, customNote) {
  const ingNames = [...(recipe.jiggerSteps || []), ...(recipe.mixerSteps || [])]
    .map((s) => INGREDIENTS[s.ingredient]?.name || '')
    .join('');
  const gNames = (recipe.recommendedGarnishes || []).map((id) => GARNISHES[id]?.name || '').join('');
  const glassName = GLASSWARE[recipe.glass]?.name || '';
  return [
    '微醺手记深夜特调档案配方风味图谱甜度酸度烈度清爽控流冰爽平衡调酒手记今晚主理人',
    recipe.name || '',
    recipe.tagline || '',
    (recipe.tastingNotes || []).join(''),
    recipe.bartenderTip || '',
    ingNames,
    gNames,
    glassName,
    bartenderName || '',
    customNote || '',
  ].join('');
}

function ensurePosterFonts(sampleText) {
  if (!document.fonts?.load) return Promise.resolve();
  // Pass exact Chinese text so unicode-range sliced webfonts actually download the needed CJK glyphs on mobile!
  return Promise.race([
    Promise.allSettled([
      document.fonts.load('400 72px "Ma Shan Zheng"', sampleText),
      document.fonts.load('400 28px "Long Cang"', sampleText),
      document.fonts.load('italic 500 54px "Cormorant Garamond"', 'SA+POINTS'),
    ]),
    new Promise((resolve) => setTimeout(resolve, 4500)),
  ]);
}

function refreshPoster() {
  const posterSnap = renderer.capturePosterSnapshot(896, 740);
  const bartenderName = els.inputBartender.value.trim() || '主理人';
  const customNote = els.inputNote.value.trim();
  const renderNow = () => {
    latestPosterDataUrl = generateMomentsPoster({
      stageCanvas: posterSnap,
      recipe: state.recipe,
      scoreData: state.scoreData || { rank: 'S', total: 96, accuracy: 96, chill: 98 },
      bartenderName,
      customNote,
    });
    els.posterImg.src = latestPosterDataUrl;
  };
  renderNow();
  const sampleText = collectPosterChineseText(state.recipe, bartenderName, customNote);
  ensurePosterFonts(sampleText).then(renderNow);
}

function openShareModal() {
  if (!els.inputNote.value) {
    els.inputNote.value = POETIC_NOTES[Math.floor(Math.random() * POETIC_NOTES.length)];
  }
  refreshPoster();
  els.shareModal.classList.remove('hidden');
}

/* ============================================================
   Stage Pointer & Device Motion Events
   ============================================================ */
let pointerStart = null;

els.stageWrap.addEventListener('pointerdown', (e) => {
  pointerDown = true;
  lastPointer = { x: e.clientX, y: e.clientY };
  pointerStart = { x: e.clientX, y: e.clientY };
});

window.addEventListener('pointermove', (e) => {
  if (!pointerDown || !lastPointer) return;
  const dx = e.clientX - lastPointer.x;
  const dy = e.clientY - lastPointer.y;
  lastPointer = { x: e.clientX, y: e.clientY };

  if (state.step === 'ice' && pointerStart && !state.iceTongs.reloading) {
    const totalDown = e.clientY - pointerStart.y;
    const totalRight = e.clientX - pointerStart.x;
    state.iceTongs.dragDown01 = Math.max(0, Math.min(1, totalDown / 120));
    state.iceTongs.aimX = Math.max(-0.4, Math.min(0.4, totalRight / 180));
  } else if (state.step === 'shake') {
    applyShakeImpulse(dx, dy);
  } else if (state.step === 'stir') {
    applyStirImpulse(dx, dy);
  } else if (state.step === 'complete') {
    renderer.addOrbitDelta(dx);
  } else if (state.step === 'jigger' && pointerStart && !state.jigger.isTipping) {
    // Drag downward to squeeze stainless citrus press, or drag left/down to tilt-pour bottle!
    const totalDown = e.clientY - pointerStart.y;
    const totalLeft = pointerStart.x - e.clientX;
    const intensity = Math.max(0, Math.min(1, Math.max(totalDown, totalLeft) / 110));
    if (intensity > 0.14) {
      state.dragPourActive = true;
      state.pourFlow01 = intensity;
      if (!state.jigger.isPouring) startJiggerPour();
    }
  } else if (state.step === 'mixer' && pointerStart) {
    const totalDown = e.clientY - pointerStart.y;
    const totalLeft = pointerStart.x - e.clientX;
    const intensity = Math.max(0, Math.min(1, Math.max(totalDown, totalLeft) / 110));
    if (intensity > 0.14) {
      state.dragPourActive = true;
      state.pourFlow01 = intensity;
      if (!state.isPouringMixer) startMixerPour();
    }
  }
});

window.addEventListener('pointerup', () => {
  const wasIcePointer = pointerDown && state.step === 'ice' && pointerStart;
  pointerDown = false;
  lastPointer = null;
  pointerStart = null;
  if (wasIcePointer) {
    addOneIce();
  }
  if (state.dragPourActive) {
    state.dragPourActive = false;
    state.pourFlow01 = 0;
    if (state.step === 'jigger') stopJiggerPour();
    if (state.step === 'mixer') stopMixerPour();
  }
});

// Connect Mobile Accelerometer Shake via SensorManager
sensors.onShakeImpulse = (dx, dy) => {
  if (state.step === 'shake') {
    applyShakeImpulse(dx * 3.5, dy * 3.5);
  }
};

function updateSensorBadge() {
  if (!els.btnSensor) return;
  els.btnSensor.classList.toggle('active', !!sensors.active);
  els.btnSensor.title = sensors.active ? '重力倾倒与摇一摇体感已开启' : '开启手机重力倾倒与摇一摇';
}
updateSensorBadge();

if (els.btnTheme) {
  let themeIdx = Math.max(0, BAR_THEMES.findIndex((t) => t.id === localStorage.getItem('atelier_bar_theme')));
  if (themeIdx > 0) renderer.setBarTheme(BAR_THEMES[themeIdx].id);
  els.btnTheme.addEventListener('click', () => {
    themeIdx = (themeIdx + 1) % BAR_THEMES.length;
    const next = renderer.setBarTheme(BAR_THEMES[themeIdx].id);
    try { localStorage.setItem('atelier_bar_theme', next.id); } catch (_) {}
    sound.playTap();
    showToast(`吧台氛围 · ${next.name}`);
  });
}

// Default-ON sensors: on iOS 13+ HTTPS, automatically request permission on the user's very first tap
// (e.g. tapping "开始调制" in the menu) so mobile tilt-pour & shake work seamlessly without extra clicks!
let autoSensorTried = false;
if (sensors.supported && sensors.needsPermission && !sensors.active && window.isSecureContext !== false) {
  const autoActivateOnFirstTap = async () => {
    if (autoSensorTried || sensors.active) return;
    autoSensorTried = true;
    const res = await sensors.requestAccess();
    updateSensorBadge();
    if (res.ok) {
      showToast('已自动开启手机重力倾倒与摇一摇体感');
      sensors.haptic(16);
    }
  };
  window.addEventListener('click', autoActivateOnFirstTap, { once: true, capture: true });
}

if (els.btnSensor) {
  els.btnSensor.addEventListener('click', async () => {
    if (sensors.active) {
      sensors.disable();
      updateSensorBadge();
      showToast('已暂停手机体感（再点可重新开启）');
      return;
    }
    const res = await sensors.requestAccess();
    updateSensorBadge();
    if (res.ok) {
      showToast('体感已激活：歪手机可倒酒，摇一摇可 Shake');
      sensors.haptic(20);
    } else if (res.reason === 'insecure') {
      showToast('手机重力体感需 HTTPS 环境，请用 GitHub Pages 链接打开');
    } else if (res.reason === 'denied') {
      showToast('未授予体感权限，请在浏览器设置中允许动作与方向访问');
    } else {
      showToast('当前设备未检测到陀螺仪，可直接拖动/按住交互');
    }
  });
}

/* ============================================================
   Header & Modal Button Bindings
   ============================================================ */
els.btnMenu.addEventListener('click', () => openMenuModal());
els.btnCloseMenu.addEventListener('click', () => els.menuModal.classList.add('hidden'));
els.menuModal.addEventListener('click', (e) => {
  if (e.target === els.menuModal) els.menuModal.classList.add('hidden');
});

els.btnSound.addEventListener('click', () => {
  sound.setMuted(!sound.muted);
  els.soundIconOn?.classList.toggle('hidden', sound.muted);
  els.soundIconOff?.classList.toggle('hidden', !sound.muted);
});

els.btnCloseShare.addEventListener('click', () => els.shareModal.classList.add('hidden'));
els.shareModal.addEventListener('click', (e) => {
  if (e.target === els.shareModal) els.shareModal.classList.add('hidden');
});

els.inputBartender.addEventListener('input', refreshPoster);
els.inputNote.addEventListener('input', refreshPoster);
els.btnRandomNote.addEventListener('click', () => {
  els.inputNote.value = POETIC_NOTES[Math.floor(Math.random() * POETIC_NOTES.length)];
  refreshPoster();
});

els.btnDownloadPoster.addEventListener('click', () => {
  if (!latestPosterDataUrl) return;
  const a = document.createElement('a');
  a.href = latestPosterDataUrl;
  a.download = `cocktail-${state.recipe.id}-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast('已保存高清海报，快去发朋友圈吧！');
});

els.btnCopyCaption.addEventListener('click', async () => {
  const note = els.inputNote.value.trim() || state.recipe.tagline;
  const caption = `今晚特调：${state.recipe.name} (${state.recipe.en})\n${note}\n评级：${state.scoreData?.rank || 'S'} (${state.scoreData?.total || 96}分) · #微醺手记 #家庭调酒`;
  try {
    await navigator.clipboard.writeText(caption);
    showToast('已复制朋友圈文案');
  } catch {
    showToast('请长按海报直接保存分享');
  }
});

const handleViewportChange = () => {
  renderer.resize();
  setTimeout(() => renderer.resize(), 160);
};
window.addEventListener('resize', handleViewportChange);
window.addEventListener('orientationchange', handleViewportChange);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', () => renderer.resize());
}

/* ============================================================
   60fps Main Animation & Physics Loop
   ============================================================ */
let lastTime = performance.now();

function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Mobile Gravity Tilt-to-Pour integration (DeviceOrientationEvent)
  if (sensors.active && !state.dragPourActive) {
    const tilt = sensors.tiltPour01;
    if (state.step === 'jigger' && !isCitrusSqueezeIngredient(state.jigger.ingredient) && !state.jigger.isTipping) {
      if (tilt > 0.08 && state.jigger.currentMl < 60) {
        state.sensorPourActive = true;
        state.pourFlow01 = tilt;
        if (!state.jigger.isPouring) startJiggerPour();
      } else if (state.sensorPourActive && tilt <= 0.05) {
        state.sensorPourActive = false;
        state.pourFlow01 = 0;
        stopJiggerPour();
      }
    } else if (state.step === 'strain') {
      if (tilt > 0.12 && state.strainProgress < 100) {
        state.sensorPourActive = true;
        state.pourFlow01 = tilt;
        if (!state.isStraining) {
          state.isStraining = true;
          sound.startPour(false);
        }
      } else if (state.sensorPourActive && tilt <= 0.06) {
        state.sensorPourActive = false;
        state.pourFlow01 = 0;
        state.isStraining = false;
        sound.stopPour();
      }
    } else if (state.step === 'mixer') {
      if (tilt > 0.08 && state.mixerCurrentMl < state.mixerTargetMl) {
        state.sensorPourActive = true;
        state.pourFlow01 = tilt;
        if (!state.isPouringMixer) startMixerPour();
      } else if (state.sensorPourActive && tilt <= 0.05) {
        state.sensorPourActive = false;
        state.pourFlow01 = 0;
        stopMixerPour();
      }
    }
  }

  // Jigger pouring / stainless-steel citrus pressing loop
  if (state.step === 'jigger') {
    const isCitrus = isCitrusSqueezeIngredient(state.jigger.ingredient);
    if (state.jigger.isPouring) {
      const flowScale = state.pourFlow01 > 0.05 ? (0.45 + state.pourFlow01 * 1.15) : 1.0;
      const rate = (isCitrus ? 19 : 24) * flowScale;
      state.jigger.currentMl = Math.min(60, state.jigger.currentMl + rate * dt);
      if (isCitrus) {
        state.jigger.squeezeProgress = Math.min(1, state.jigger.squeezeProgress + 2.4 * dt);
        sound.updateCitrusSqueeze(state.jigger.currentMl / Math.max(15, state.jigger.targetMl));
      } else {
        sound.updatePourPitch(state.jigger.currentMl / 60);
      }
      const bar = document.getElementById('jigger-fill-bar');
      if (bar) {
        bar.style.width = `${(state.jigger.currentMl / 60) * 100}%`;
        bar.classList.toggle('over', state.jigger.currentMl > state.jigger.targetMl + 6);
      }
      updateTelemetry();
      if (state.jigger.currentMl >= 60) {
        stopJiggerPour();
      }
    } else if (state.jigger.squeezeProgress > 0) {
      state.jigger.squeezeProgress = Math.max(0, state.jigger.squeezeProgress - 3.2 * dt);
    }
  }

  // Auto-shake button loop (~5.8s energetic Japanese 3-beat hard-shake rhythm!)
  if (state.step === 'shake') {
    if (state.autoShaking && state.shakeProgress < 100) {
      const t = now * 0.022;
      const snapX = Math.sin(t) * 28 + Math.sin(t * 2) * 8;
      const snapY = Math.cos(t) * 34;
      applyShakeImpulse(snapX, snapY, true);
    } else {
      state.shakeOffsetX *= Math.pow(0.001, dt);
      state.shakeOffsetY *= Math.pow(0.001, dt);
      state.shakeAngle *= Math.pow(0.001, dt);
      state.shakeEnergy = (state.shakeEnergy || 0) * Math.pow(0.01, dt);
    }
  }

  // Auto-stir button loop
  if (state.step === 'stir') {
    if (state.autoStirring && state.stirProgress < 100) {
      applyStirImpulse(14, 14);
    } else {
      state.stirVelocity *= Math.pow(0.04, dt);
    }
  }

  // Straining from shaker into serving glass
  if (state.step === 'strain' && state.isStraining && state.strainProgress < 100) {
    state.strainProgress = Math.min(100, state.strainProgress + 48 * dt);
    const ratio = state.strainProgress / 100;
    state.vesselLayers = state.shakerLayers.map((l) => ({
      ingredient: l.ingredient,
      amount: l.amount * ratio,
    }));
    sound.updatePourPitch(ratio);
    renderer.pulseWave(1.5);

    const fill = document.getElementById('strain-meter-fill');
    if (fill) fill.style.width = `${state.strainProgress}%`;
    updateTelemetry();

    if (state.strainProgress >= 100) {
      state.isStraining = false;
      sound.stopPour();
      showToast('滤冰缓注完成 · 丝滑酒体呈现');
      const nextStep = state.stepsOrder[state.stepsOrder.indexOf('strain') + 1];
      setTimeout(() => enterStep(nextStep), 500);
    }
  }

  // Mixer pouring loop
  if (state.step === 'mixer' && state.isPouringMixer) {
    const stepAdd = 42 * dt;
    state.mixerCurrentMl = Math.min(state.mixerTargetMl * 1.15, state.mixerCurrentMl + stepAdd);

    // Update or append active mixer in vesselLayers
    let layer = state.vesselLayers.find((l) => l.ingredient === state.activeMixer && l._mixerIdx === state.activeMixerIndex);
    if (!layer) {
      layer = { ingredient: state.activeMixer, amount: 0, _mixerIdx: state.activeMixerIndex };
      state.vesselLayers.push(layer);
    }
    layer.amount = state.mixerCurrentMl;

    sound.updatePourPitch(Math.min(1, state.mixerCurrentMl / Math.max(1, state.mixerTargetMl)));
    renderer.pulseWave(1.4);

    const fill = document.getElementById('mixer-meter-fill');
    if (fill) fill.style.width = `${Math.min(100, (state.mixerCurrentMl / Math.max(1, state.mixerTargetMl)) * 100)}%`;
    updateTelemetry();

    if (state.mixerCurrentMl >= state.mixerTargetMl) {
      stopMixerPour();
    }
  }

  updateMenuCarouselPhysics(dt);
  renderer.update(dt, state);
  renderer.render(state);
  requestAnimationFrame(tick);
}

// Register PWA Service Worker on production / HTTPS (skip localhost live-reload server)
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  });
}

// Initialize scene and present the Luxury Cocktail Menu first so the guest chooses their drink!
startRecipe(RECIPES[0]);
openMenuModal();
requestAnimationFrame(tick);

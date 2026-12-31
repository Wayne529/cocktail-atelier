/**
 * Cocktail Atelier — Interactive Bartending State Machine & Controller
 */

import { RECIPES, INGREDIENTS, GARNISHES, GLASSWARE, mlToOz } from './recipes.js';
import { composeBespokeRecipe, buildCustomRecipe, BESPOKE_PRESETS } from './bespoke.js';
import { sound } from './audio.js';
import { BarRenderer3D, BAR_THEMES, SHOWCASE_LIGHTS, DYNAMIC_FX, CHEERS_FESTIVALS } from './renderer3d.js';
import { SensorManager } from './sensors.js';
import { generateMomentsPoster } from './poster.js';
import { generateInviteCardCanvas } from './inviteCard.js';

const POETIC_NOTES = [
  '今晚的月色很温柔，适合自己调一杯微醺。',
  '加冰、量酒、摇晃，把一天的疲惫融进琥珀色里。',
  '敬自由、敬微风，也敬刚刚好的 45ml。',
  '生活偶尔需要一点酸甜平衡，就像今晚这一杯。',
  '不出门也能拥有的 Speakeasy 深夜小酒馆。',
  '下班后的黄金一小时，留给冰块撞击水晶杯的声音。',
  '人间烟火太吵，今晚躲进这一杯慢摇的微醺里。',
  '不买醉，只买一点刚刚好让心跳慢下来的松弛感。',
  '把烦恼交给冰块慢慢融化，把好心情留给第一口香气。',
  '今晚不谈工作，只谈柑橘、杜松子与晚风。',
  '微醺是成年人最体面的情绪开关。',
  '月色打烊前，先为自己点亮这一杯琥珀微光。',
  '快乐很简单：一块老冰、两盎司烈酒、三分钟放空。',
  '日子总有起落，幸好随时能亲手调一杯甜。',
  '给忙碌的自己颁一枚深夜微醺勋章。',
  '风吹过吧台的时候，这一杯刚好醒到最佳温度。',
  '愿所有未说出口的心事，都化作杯口那一缕橙皮清香。',
  '今天也辛苦了，敬依然热爱生活的自己。',
];

function pickDifferent(list, current) {
  if (!list || list.length <= 1) return list?.[0] || '';
  const candidates = list.filter((item) => item !== current);
  return candidates[Math.floor(Math.random() * candidates.length)] || list[0];
}

const STEP_LABELS = {
  ice: '1.加冰',
  jigger: '2.量酒',
  shake: '3.摇和',
  stir: '3.搅拌',
  strain: '4.滤酒',
  mixer: '4.倒饮',
  garnish: '5.装饰',
  complete: '6.成品',
  weigh: '1.称豆',
  grind: '2.磨豆',
  tamp: '3.压粉',
  extract: '4.萃取',
  steam: '5.打奶泡',
  latte_art: '6.拉花',
  mix_dough: '1.和面',
  knead: '2.揉面',
  proof: '3.发酵',
  score: '4.割包',
  bake: '5.烘烤',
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
  btnMenuSearchToggle: document.getElementById('btn-menu-search-toggle'),
  menuSearchBox: document.getElementById('menu-search-box'),
  menuSearchInput: document.getElementById('menu-search-input'),
  btnMenuSearchClear: document.getElementById('btn-menu-search-clear'),
  menuThumbs: document.getElementById('menu-thumbs'),
  btnMenuPrev: document.getElementById('btn-menu-prev'),
  btnMenuNext: document.getElementById('btn-menu-next'),
  menuModalTitle: document.getElementById('menu-modal-title'),
  menuBrandEn: document.getElementById('menu-brand-en'),
  venueSwitch: document.getElementById('venue-switch'),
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
  cheersInviteBanner: document.getElementById('cheers-invite-banner'),
  cheersBannerText: document.getElementById('cheers-banner-text'),
  cheersStageOverlay: document.getElementById('cheers-stage-overlay'),
  cheersLeftTag: document.getElementById('cheers-left-tag'),
  cheersRightTag: document.getElementById('cheers-right-tag'),
  cheersQuotePill: document.getElementById('cheers-quote-pill'),
  cheersModal: document.getElementById('cheers-modal'),
  btnCloseCheers: document.getElementById('btn-close-cheers'),
  cheersSummaryCard: document.getElementById('cheers-summary-card'),
  cheersDrinkThumb: document.getElementById('cheers-drink-thumb'),
  cheersFormulaMini: document.getElementById('cheers-formula-mini'),
  inputCheersName: document.getElementById('input-cheers-name'),
  inputCheersMsg: document.getElementById('input-cheers-msg'),
  btnRandomCheersMsg: document.getElementById('btn-random-cheers-msg'),
  btnCopyCheersLink: document.getElementById('btn-copy-cheers-link'),
  btnCheersCard: document.getElementById('btn-cheers-card'),
  btnPreviewCheers: document.getElementById('btn-preview-cheers'),
  btnOrderCard: document.getElementById('btn-order-card'),
  inviteCardModal: document.getElementById('invite-card-modal'),
  btnCloseInviteCard: document.getElementById('btn-close-invite-card'),
  inviteCardTitle: document.getElementById('invite-card-title'),
  inviteCardImg: document.getElementById('invite-card-img'),
  btnDownloadInviteCard: document.getElementById('btn-download-invite-card'),
  btnCopyInviteCardUrl: document.getElementById('btn-copy-invite-card-url'),
  btnOpenBespoke: document.getElementById('btn-open-bespoke'),
  bespokeModal: document.getElementById('bespoke-modal'),
  btnCloseBespoke: document.getElementById('btn-close-bespoke'),
  inputBespokePrompt: document.getElementById('input-bespoke-prompt'),
  bespokePresets: document.getElementById('bespoke-presets'),
  btnGenerateBespoke: document.getElementById('btn-generate-bespoke'),
  bespokeResult: document.getElementById('bespoke-result'),
  bespokeTabs: document.getElementById('bespoke-tabs'),
  bespokePanelPrompt: document.getElementById('bespoke-panel-prompt'),
  bespokePanelDiy: document.getElementById('bespoke-panel-diy'),
  bespokePanelOrder: document.getElementById('bespoke-panel-order'),
  orderInviteBanner: document.getElementById('order-invite-banner'),
  orderBannerFrom: document.getElementById('order-banner-from'),
  orderBannerQuote: document.getElementById('order-banner-quote'),
  btnOrderAutoMake: document.getElementById('btn-order-auto-make'),
  btnOrderDiyMake: document.getElementById('btn-order-diy-make'),
  inputOrderName: document.getElementById('input-order-name'),
  orderPrefRow: document.getElementById('order-pref-row'),
  inputOrderPrompt: document.getElementById('input-order-prompt'),
  orderPresets: document.getElementById('order-presets'),
  btnOrderPreview: document.getElementById('btn-order-preview'),
  btnOrderShare: document.getElementById('btn-order-share'),
  feedbackReceivedBanner: document.getElementById('feedback-received-banner'),
  fbRecvTitle: document.getElementById('fb-recv-title'),
  fbRecvStars: document.getElementById('fb-recv-stars'),
  fbRecvTags: document.getElementById('fb-recv-tags'),
  fbRecvComment: document.getElementById('fb-recv-comment'),
  btnFbRecvClose: document.getElementById('btn-fb-recv-close'),
  btnFbRecvAgain: document.getElementById('btn-fb-recv-again'),
  serveFeedbackModal: document.getElementById('serve-feedback-modal'),
  btnCloseServe: document.getElementById('btn-close-serve'),
  serveModalTitle: document.getElementById('serve-modal-title'),
  serveModalSub: document.getElementById('serve-modal-sub'),
  serveDrinkCard: document.getElementById('serve-drink-card'),
  btnServeSip: document.getElementById('btn-serve-sip'),
  serveSipStatus: document.getElementById('serve-sip-status'),
  serveStarRow: document.getElementById('serve-star-row'),
  serveStarLabel: document.getElementById('serve-star-label'),
  serveTagsGrid: document.getElementById('serve-tags-grid'),
  inputServeComment: document.getElementById('input-serve-comment'),
  btnServeSendFb: document.getElementById('btn-serve-send-fb'),
  btnServeCheersBack: document.getElementById('btn-serve-cheers-back'),
  btnServePreviewFb: document.getElementById('btn-serve-preview-fb'),
  inputDiyName: document.getElementById('input-diy-name'),
  diyLiveSummary: document.getElementById('diy-live-summary'),
  diyPreviewCup: document.getElementById('diy-preview-cup'),
  btnDiyRandom: document.getElementById('btn-diy-random'),
  diyGlassGrid: document.getElementById('diy-glass-grid'),
  diyMethodRow: document.getElementById('diy-method-row'),
  btnDiyFoam: document.getElementById('btn-diy-foam'),
  diyJiggerGrid: document.getElementById('diy-jigger-grid'),
  diyJiggerSelected: document.getElementById('diy-jigger-selected'),
  diyMixerGrid: document.getElementById('diy-mixer-grid'),
  diyMixerSelected: document.getElementById('diy-mixer-selected'),
  diyGarnishGrid: document.getElementById('diy-garnish-grid'),
  btnDiyReset: document.getElementById('btn-diy-reset'),
  btnDiyStart: document.getElementById('btn-diy-start'),
  latteArtStage: document.getElementById('latte-art-stage'),
  latteArtCanvas: document.getElementById('latte-art-canvas'),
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
  if (recipe.venue === 'bakery') {
    return ['mix_dough', 'knead', 'proof', 'score', 'bake', 'complete'];
  }
  if (recipe.venue === 'cafe') {
    const hasMilk = (recipe.mixerSteps || []).some((m) =>
      ['fresh_milk', 'coconut_milk', 'oat_milk'].includes(m.ingredient)
    );
    if (hasMilk) {
      return ['weigh', 'grind', 'tamp', 'extract', 'steam', 'latte_art', 'complete'];
    }
    if (recipe.method === 'shake') {
      return ['weigh', 'grind', 'tamp', 'extract', 'shake', 'strain', 'garnish', 'complete'];
    }
    return ['weigh', 'grind', 'tamp', 'extract', 'mixer', 'garnish', 'complete'];
  }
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
  if (sound.stopAllBarista) sound.stopAllBarista();
  state.recipe = recipe;
  state.stepsOrder = buildStepsOrder(recipe);
  state.step = state.stepsOrder[0] || 'ice';
  state.activeVessel = recipe.method === 'shake' && recipe.venue !== 'cafe' ? 'shaker' : recipe.glass;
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
  state.coffee = {
    beansGrams: 0,
    targetGrams: 18.0,
    isDosing: false,
    grindProgress: 0,
    isGrinding: false,
    tampProgress: 0,
    isTamping: false,
    tampClicked: false,
    extractProgress: 0,
    extractBar: 0,
    isExtracting: false,
    steamTemp: 12,
    steamDepth: 0.5,
    steamQualitySum: 0,
    steamTicks: 0,
    isSteaming: false,
    lattePattern: 'heart',
    latteStrokes: 0,
    latteArtApplied: false,
  };
  state.bakery = {
    mixProgress: 0,
    isMixing: false,
    kneadProgress: 0,
    isKneading: false,
    proofProgress: 0,
    isProofing: false,
    scoreCount: 0,
    bakeTemp: recipe.targetTemp || 210,
    bakeProgress: 0,
    isBaking: false,
  };

  renderer.resetVesselParticles();
  renderer.setLatteArtTexture(null);
  if (els.latteArtStage) els.latteArtStage.classList.add('hidden');
  els.hudName.textContent = recipe.name;
  els.hudMeta.textContent = `${recipe.en} · ${recipe.methodLabel}`;

  enterStep(state.stepsOrder[0] || 'ice');
}

function enterStep(stepName) {
  sound.stopPour();
  if (sound.stopAllBarista) sound.stopAllBarista();
  state.step = stepName;
  els.gestureHint.classList.add('hidden');
  if (els.latteArtStage) els.latteArtStage.classList.toggle('hidden', stepName !== 'latte_art');

  if (stepName === 'mix_dough') {
    state._fxManuallyCleared = false;
    state.completePanelOpen = false;
    if (els.cheersStageOverlay) els.cheersStageOverlay.classList.add('hidden');
    renderer.setFriendDrink(null);
    renderer.clearCheersFestival();
    renderer.setShowcaseLight('warm');
    renderer.setDynamicFx('none');
    els.gestureHintText.textContent = '按住搅拌面粉、牛奶、酵母与黄油成团';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'knead') {
    els.gestureHintText.textContent = '按住或轻拍揉面，揉出光滑弹性手套膜';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'proof') {
    els.gestureHintText.textContent = '按住保持 28°C 温暖湿润，静看面团蓬松发酵至 2 倍大';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'score') {
    els.gestureHintText.textContent = '点击或轻划 3 刀，用胡桃木割包刀划出经典面包割口';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'bake') {
    els.gestureHintText.textContent = `调好炉温 ${state.recipe.targetTemp || 210}°C，按住烘烤至焦糖金黄出炉`;
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'weigh') {
    state._fxManuallyCleared = false;
    state.completePanelOpen = false;
    if (els.cheersStageOverlay) els.cheersStageOverlay.classList.add('hidden');
    renderer.setFriendDrink(null);
    renderer.clearCheersFestival();
    renderer.setShowcaseLight('warm');
    renderer.setDynamicFx('none');
    els.gestureHintText.textContent = '按住落豆称取 18.0g 精品咖啡豆';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'grind') {
    els.gestureHintText.textContent = '按住开启单剂量锥刀磨豆机，均匀落粉';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'tamp') {
    els.gestureHintText.textContent = '按住或向下拖动压粉锤至 30 lb 咔哒校准';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'extract') {
    state.activeVessel = state.recipe.glass;
    renderer.resetVesselParticles();
    // Pre-populate base milk/ice for layered drinks or keep clear for pure espresso
    state.vesselLayers = [];
    const baseIce = state.recipe.targetIce || 4;
    if (!['coupe', 'martini'].includes(state.recipe.glass)) {
      for (let i = 0; i < baseIce; i++) renderer.spawnIceCube(state.activeVessel, i);
      state.iceCount = baseIce;
    }
    for (const step of state.recipe.jiggerSteps || []) {
      if (step.ingredient !== 'espresso' && step.ingredient !== 'cold_brew') {
        state.vesselLayers.push({ ingredient: step.ingredient, amount: step.amount });
      }
    }
    for (const step of state.recipe.mixerSteps || []) {
      if (['fresh_milk', 'coconut_milk', 'oat_milk'].includes(step.ingredient)) {
        state.vesselLayers.push({ ingredient: step.ingredient, amount: step.amount * 0.72 });
      }
    }
    els.gestureHintText.textContent = '按住拉下 E61 萃取杆，9 Bar 萃取黄金浓缩';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'steam') {
    els.gestureHintText.textContent = '调节蒸汽棒深度进入绿色甜区，打发至 62°C 绵密微米奶泡';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'latte_art') {
    initLatteArtCanvas();
    els.gestureHintText.textContent = '在杯面拖动倾倒奶泡拉花，或点击大师示范';
    els.gestureHint.classList.remove('hidden');
  } else if (stepName === 'ice') {
    state._fxManuallyCleared = false;
    state.completePanelOpen = false;
    if (els.cheersStageOverlay) els.cheersStageOverlay.classList.add('hidden');
    renderer.setFriendDrink(null);
    renderer.clearCheersFestival();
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
  const c = state.coffee || {};
  const b = state.bakery || {};
  if (state.step === 'mix_dough') {
    els.telemetryLabel.textContent = '手工称粉和面';
    els.telemetryValue.textContent = `${Math.round(b.mixProgress || 0)}%`;
  } else if (state.step === 'knead') {
    els.telemetryLabel.textContent = '揉面手套膜进度';
    els.telemetryValue.textContent = `${Math.round(b.kneadProgress || 0)}%`;
  } else if (state.step === 'proof') {
    const scale = (1 + ((b.proofProgress || 0) / 100)).toFixed(1);
    els.telemetryLabel.textContent = '28°C 温暖发酵';
    els.telemetryValue.textContent = `${scale}x · ${Math.round(b.proofProgress || 0)}%`;
  } else if (state.step === 'score') {
    els.telemetryLabel.textContent = '法式割包刀割口';
    els.telemetryValue.textContent = `${b.scoreCount || 0} / 3 刀`;
  } else if (state.step === 'bake') {
    const min = Math.round(((b.bakeProgress || 0) / 100) * (r.targetBakeMin || 18));
    els.telemetryLabel.textContent = `炉温 ${b.bakeTemp || 210}°C`;
    els.telemetryValue.textContent = `${min} / ${r.targetBakeMin || 18} min`;
  } else if (state.step === 'weigh') {
    els.telemetryLabel.textContent = '目标豆重 18.0 g';
    els.telemetryValue.textContent = `${(c.beansGrams || 0).toFixed(1)} g`;
  } else if (state.step === 'grind') {
    els.telemetryLabel.textContent = '意式极细研磨';
    els.telemetryValue.textContent = `${Math.round(c.grindProgress || 0)}%`;
  } else if (state.step === 'tamp') {
    const lbs = Math.round((c.tampProgress || 0) * 30);
    els.telemetryLabel.textContent = '压粉校准 30 lb';
    els.telemetryValue.textContent = `${lbs} lb`;
  } else if (state.step === 'extract') {
    const sec = Math.round(((c.extractProgress || 0) / 100) * 28);
    els.telemetryLabel.textContent = `${(c.extractBar || 0).toFixed(1)} Bar · 28s`;
    els.telemetryValue.textContent = `${sec}s · ${Math.round(((c.extractProgress || 0) / 100) * 36)}ml`;
  } else if (state.step === 'steam') {
    els.telemetryLabel.textContent = '目标 62°C 微米奶泡';
    els.telemetryValue.textContent = `${Math.round(c.steamTemp || 12)}°C`;
  } else if (state.step === 'latte_art') {
    els.telemetryLabel.textContent = '手工拉花创作';
    els.telemetryValue.textContent = `${c.latteStrokes || 0} 笔`;
  } else if (state.step === 'ice') {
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
  const isCitrus = isCitrusSqueezeIngredient(state.jigger.ingredient);
  if (state.jigger.currentMl >= 5) {
    if (diff <= 3.5) {
      showToast(isCitrus ? '鲜榨完成 · 精准酸度！可注入' : 'Perfect Pour · 精准量取！可注入');
    } else if (state.jigger.currentMl < state.jigger.targetMl) {
      const lack = Math.max(1, Math.round(state.jigger.targetMl - state.jigger.currentMl));
      showToast(`还差约 ${lack}ml，按住「${isCitrus ? '续榨' : '补倒'}」可继续微调`);
    } else if (diff <= 8) {
      showToast('很接近！可以直接倾倒入杯');
    } else {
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
  const c = state.coffee || {};
  const b = state.bakery || {};
  els.dock.classList.toggle('pill-mode', state.step === 'ice');

  // === BAKERY STEP 1: MIX DOUGH ===
  if (state.step === 'mix_dough') {
    const pct = Math.min(100, b.mixProgress || 0);
    els.dock.innerHTML = `
      <div class="barista-metrics-row">
        <span>手工陶盆和面 · 高筋面粉 / 酵母 / 发酵黄油</span>
        <strong id="bake-mix-val">${Math.round(pct)}%</strong>
      </div>
      <div class="meter-track"><div class="meter-fill" id="bake-mix-bar" style="width:${pct}%"></div></div>
      <div class="btn-row">
        <button id="btn-bake-mix" class="btn-hold" type="button">按住搅拌和面</button>
      </div>
    `;
    const btn = document.getElementById('btn-bake-mix');
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); state.bakery.isMixing = true; btn.classList.add('holding'); sound.playDoughSquish(); });
    const stop = () => { state.bakery.isMixing = false; btn.classList.remove('holding'); };
    btn.addEventListener('pointerup', stop); btn.addEventListener('pointerleave', stop); btn.addEventListener('pointercancel', stop);
    return;
  }

  // === BAKERY STEP 2: KNEAD DOUGH ===
  if (state.step === 'knead') {
    const pct = Math.min(100, b.kneadProgress || 0);
    els.dock.innerHTML = `
      <div class="barista-metrics-row">
        <span>胡桃木案板揉面 · 目标揉出透光手套膜</span>
        <strong id="bake-knead-val">${Math.round(pct)}%</strong>
      </div>
      <div class="meter-track"><div class="meter-fill" id="bake-knead-bar" style="width:${pct}%"></div></div>
      <div class="btn-row">
        <button id="btn-bake-knead" class="btn-hold" type="button">按住揉压折叠面团</button>
      </div>
    `;
    const btn = document.getElementById('btn-bake-knead');
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); state.bakery.isKneading = true; btn.classList.add('holding'); sound.playDoughSquish(); });
    const stop = () => { state.bakery.isKneading = false; btn.classList.remove('holding'); };
    btn.addEventListener('pointerup', stop); btn.addEventListener('pointerleave', stop); btn.addEventListener('pointercancel', stop);
    return;
  }

  // === BAKERY STEP 3: WARM PROOFING ===
  if (state.step === 'proof') {
    const pct = Math.min(100, b.proofProgress || 0);
    els.dock.innerHTML = `
      <div class="barista-metrics-row">
        <span>28°C · 75% 湿度温暖发酵 · 体积膨胀至 2.0x</span>
        <strong id="bake-proof-val">${(1 + pct / 100).toFixed(1)}x</strong>
      </div>
      <div class="meter-track"><div class="meter-fill" id="bake-proof-bar" style="width:${pct}%"></div></div>
      <div class="btn-row">
        <button id="btn-bake-proof" class="btn-hold" type="button">按住恒温发酵醒发</button>
      </div>
    `;
    const btn = document.getElementById('btn-bake-proof');
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); state.bakery.isProofing = true; btn.classList.add('holding'); });
    const stop = () => { state.bakery.isProofing = false; btn.classList.remove('holding'); };
    btn.addEventListener('pointerup', stop); btn.addEventListener('pointerleave', stop); btn.addEventListener('pointercancel', stop);
    return;
  }

  // === BAKERY STEP 4: ARTISAN SCORING (LAME KNIFE) ===
  if (state.step === 'score') {
    const cnt = b.scoreCount || 0;
    els.dock.innerHTML = `
      <div class="barista-metrics-row">
        <span>法式胡桃木割包刀 · 45° 利落划出 3 道割口</span>
        <strong>${cnt} / 3 刀</strong>
      </div>
      <div class="btn-row">
        <button id="btn-bake-slash" class="btn-primary" type="button">${cnt < 3 ? `划第 ${cnt + 1} 刀割口` : '送入复古烤箱'}</button>
      </div>
    `;
    document.getElementById('btn-bake-slash').addEventListener('click', () => {
      if (state.bakery.scoreCount < 3) {
        state.bakery.scoreCount += 1;
        sound.playScoreSlash();
        sensors.haptic([16]);
        updateTelemetry();
        if (state.bakery.scoreCount >= 3) {
          showToast('割包完成 · 准备入炉烘烤！');
          setTimeout(() => enterStep('bake'), 520);
        } else {
          renderDock();
        }
      } else {
        enterStep('bake');
      }
    });
    return;
  }

  // === BAKERY STEP 5: OVEN BAKING ===
  if (state.step === 'bake') {
    const pct = Math.min(100, b.bakeProgress || 0);
    const targetT = r.targetTemp || 210;
    const curT = b.bakeTemp || targetT;
    const diffT = Math.abs(curT - targetT);
    els.dock.innerHTML = `
      <div class="barista-metrics-row">
        <span>${diffT <= 10 ? `黄金炉温 ${targetT}°C · 完美美拉德上色` : `建议调至 ${targetT}°C 左右`}</span>
        <strong id="bake-oven-val">${curT}°C · ${Math.round(pct)}%</strong>
      </div>
      <div class="steam-slider-row">
        <span>170°C</span>
        <input id="input-oven-temp" type="range" min="170" max="240" step="5" value="${curT}" />
        <span>240°C</span>
      </div>
      <div class="meter-track"><div class="meter-fill" id="bake-oven-bar" style="width:${pct}%"></div></div>
      <div class="btn-row">
        <button id="btn-bake-oven" class="btn-hold" type="button">按住开启烤箱烘烤</button>
      </div>
    `;
    const slider = document.getElementById('input-oven-temp');
    slider.addEventListener('input', () => {
      state.bakery.bakeTemp = Number(slider.value);
      updateTelemetry();
      renderDock();
    });
    const btn = document.getElementById('btn-bake-oven');
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      state.bakery.isBaking = true;
      btn.classList.add('holding');
      sound.startOvenHum();
    });
    const stop = () => {
      state.bakery.isBaking = false;
      btn.classList.remove('holding');
      sound.stopOvenHum();
    };
    btn.addEventListener('pointerup', stop); btn.addEventListener('pointerleave', stop); btn.addEventListener('pointercancel', stop);
    return;
  }

  // === BARISTA STEP 1: WEIGH COFFEE BEANS (18.0g) ===
  if (state.step === 'weigh') {
    const pct = Math.min(100, ((c.beansGrams || 0) / 22) * 100);
    const ready = (c.beansGrams || 0) >= 16.5;
    els.dock.innerHTML = `
      <div class="barista-metrics-row">
        <span>精准电子秤 · 黄金粉量 18.0g</span>
        <strong id="cafe-weigh-val">${(c.beansGrams || 0).toFixed(1)} g</strong>
      </div>
      <div class="precision-bar-wrap">
        <div class="precision-target-zone" style="left:77%;width:10%"></div>
        <div class="precision-fill ${(c.beansGrams || 0) > 19.2 ? 'over' : ''}" id="cafe-weigh-bar" style="width:${pct}%"></div>
      </div>
      <div class="btn-row">
        <button id="btn-cafe-dose" class="btn-hold" style="flex:1.15" type="button">按住落豆</button>
        <button id="btn-cafe-nudge" class="btn-secondary" style="flex:0.55" type="button">+0.3g</button>
        <button id="btn-cafe-weigh-next" class="btn-primary" style="flex:0.8" type="button" ${ready ? '' : 'disabled'}>去磨豆</button>
      </div>
    `;
    const btnDose = document.getElementById('btn-cafe-dose');
    btnDose.addEventListener('pointerdown', (e) => { e.preventDefault(); state.coffee.isDosing = true; btnDose.classList.add('holding'); });
    const stopDose = () => { state.coffee.isDosing = false; btnDose.classList.remove('holding'); };
    btnDose.addEventListener('pointerup', stopDose);
    btnDose.addEventListener('pointerleave', stopDose);
    btnDose.addEventListener('pointercancel', stopDose);
    document.getElementById('btn-cafe-nudge').addEventListener('click', () => {
      state.coffee.beansGrams = Math.min(22, +(state.coffee.beansGrams + 0.3).toFixed(1));
      sound.playBeanDrop();
      updateTelemetry();
      renderDock();
    });
    document.getElementById('btn-cafe-weigh-next').addEventListener('click', () => {
      const diff = Math.abs(state.coffee.beansGrams - 18.0);
      state.accuracyScores.push(Math.max(76, Math.round(100 - diff * 12)));
      showToast(diff <= 0.4 ? '18.0g 黄金称豆 · 精准无比' : '称豆完成 · 进入单剂量研磨');
      enterStep('grind');
    });
    return;
  }

  // === BARISTA STEP 2: GRIND COFFEE BEANS ===
  if (state.step === 'grind') {
    const pct = Math.min(100, c.grindProgress || 0);
    els.dock.innerHTML = `
      <div class="barista-metrics-row">
        <span>单剂量锥刀磨豆机 · 意式极细度</span>
        <strong id="cafe-grind-val">${Math.round(pct)}%</strong>
      </div>
      <div class="meter-track"><div class="meter-fill" id="cafe-grind-bar" style="width:${pct}%"></div></div>
      <div class="btn-row">
        <button id="btn-cafe-grind" class="btn-hold" type="button">按住研磨落粉</button>
      </div>
    `;
    const btnGrind = document.getElementById('btn-cafe-grind');
    btnGrind.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      state.coffee.isGrinding = true;
      btnGrind.classList.add('holding');
      sound.startGrind();
    });
    const stopGrind = () => {
      state.coffee.isGrinding = false;
      btnGrind.classList.remove('holding');
      sound.stopGrind();
    };
    btnGrind.addEventListener('pointerup', stopGrind);
    btnGrind.addEventListener('pointerleave', stopGrind);
    btnGrind.addEventListener('pointercancel', stopGrind);
    return;
  }

  // === BARISTA STEP 3: CALIBRATED TAMPING (30 lb) ===
  if (state.step === 'tamp') {
    const pct = Math.min(100, (c.tampProgress || 0) * 100);
    els.dock.innerHTML = `
      <div class="barista-metrics-row">
        <span>58mm 校准压粉锤 · 目标 30 lb 水平压实</span>
        <strong id="cafe-tamp-val">${Math.round((c.tampProgress || 0) * 30)} lb</strong>
      </div>
      <div class="meter-track"><div class="meter-fill" id="cafe-tamp-bar" style="width:${pct}%"></div></div>
      <div class="btn-row">
        <button id="btn-cafe-tamp" class="btn-hold" type="button">按住垂直压粉</button>
      </div>
    `;
    const btnTamp = document.getElementById('btn-cafe-tamp');
    btnTamp.addEventListener('pointerdown', (e) => { e.preventDefault(); state.coffee.isTamping = true; btnTamp.classList.add('holding'); });
    const stopTamp = () => { state.coffee.isTamping = false; btnTamp.classList.remove('holding'); };
    btnTamp.addEventListener('pointerup', stopTamp);
    btnTamp.addEventListener('pointerleave', stopTamp);
    btnTamp.addEventListener('pointercancel', stopTamp);
    return;
  }

  // === BARISTA STEP 4: SEMI-AUTOMATIC ESPRESSO EXTRACTION (9 Bar) ===
  if (state.step === 'extract') {
    const pct = Math.min(100, c.extractProgress || 0);
    els.dock.innerHTML = `
      <div class="barista-metrics-row">
        <span>E61 半自动咖啡机 · 9 Bar 黄金萃取</span>
        <strong id="cafe-extract-val">${(c.extractBar || 0).toFixed(1)} Bar · ${Math.round((pct / 100) * 36)}ml</strong>
      </div>
      <div class="meter-track"><div class="meter-fill" id="cafe-extract-bar" style="width:${pct}%"></div></div>
      <div class="btn-row">
        <button id="btn-cafe-extract" class="btn-hold" type="button">按住拉杆萃取浓缩</button>
      </div>
    `;
    const btnExt = document.getElementById('btn-cafe-extract');
    btnExt.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      state.coffee.isExtracting = true;
      btnExt.classList.add('holding');
      sound.startExtract();
    });
    const stopExt = () => {
      state.coffee.isExtracting = false;
      btnExt.classList.remove('holding');
      sound.stopExtract();
    };
    btnExt.addEventListener('pointerup', stopExt);
    btnExt.addEventListener('pointerleave', stopExt);
    btnExt.addEventListener('pointercancel', stopExt);
    return;
  }

  // === BARISTA STEP 5: MILK STEAMING (62°C MICROFOAM) ===
  if (state.step === 'steam') {
    const pct = Math.min(100, Math.max(0, ((c.steamTemp - 12) / 52) * 100));
    const inSweet = Math.abs((c.steamDepth ?? 0.5) - 0.52) <= 0.18;
    els.dock.innerHTML = `
      <div class="barista-metrics-row">
        <span>${inSweet ? '微米奶泡甜区 · 绵密旋涡中' : '调整蒸汽棒深度靠近中间甜区'}</span>
        <strong id="cafe-steam-val">${Math.round(c.steamTemp || 12)}°C / 62°C</strong>
      </div>
      <div class="steam-slider-row">
        <span>浅(进气)</span>
        <input id="input-steam-depth" type="range" min="0" max="100" value="${Math.round((c.steamDepth ?? 0.5) * 100)}" />
        <span>深(打绵)</span>
      </div>
      <div class="meter-track"><div class="meter-fill" id="cafe-steam-bar" style="width:${pct}%"></div></div>
      <div class="btn-row">
        <button id="btn-cafe-steam" class="btn-hold" type="button">按住开启蒸汽打奶泡</button>
      </div>
    `;
    const slider = document.getElementById('input-steam-depth');
    slider.addEventListener('input', () => {
      state.coffee.steamDepth = Number(slider.value) / 100;
    });
    const btnSteam = document.getElementById('btn-cafe-steam');
    btnSteam.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      state.coffee.isSteaming = true;
      btnSteam.classList.add('holding');
      sound.startSteam();
    });
    const stopSteam = () => {
      state.coffee.isSteaming = false;
      btnSteam.classList.remove('holding');
      sound.stopSteam();
    };
    btnSteam.addEventListener('pointerup', stopSteam);
    btnSteam.addEventListener('pointerleave', stopSteam);
    btnSteam.addEventListener('pointercancel', stopSteam);
    return;
  }

  // === BARISTA STEP 6: INTERACTIVE LATTE ART POURING ===
  if (state.step === 'latte_art') {
    const pat = c.lattePattern || 'heart';
    els.dock.innerHTML = `
      <div class="studio-fx-row">
        <span class="studio-fx-label">纹样</span>
        <div class="studio-fx-pills" style="grid-template-columns:repeat(3,minmax(0,1fr))">
          <button class="studio-pill ${pat === 'heart' ? 'active' : ''}" data-lpat="heart" type="button">爱心 Heart</button>
          <button class="studio-pill ${pat === 'tulip' ? 'active' : ''}" data-lpat="tulip" type="button">郁金香 Tulip</button>
          <button class="studio-pill ${pat === 'rosetta' ? 'active' : ''}" data-lpat="rosetta" type="button">树叶 Rosetta</button>
        </div>
      </div>
      <div class="btn-row">
        <button id="btn-latte-demo" class="btn-secondary" style="flex:0.9" type="button">大师示范</button>
        <button id="btn-latte-clear" class="btn-secondary" style="flex:0.55" type="button">重画</button>
        <button id="btn-latte-finish" class="btn-primary" style="flex:1.15" type="button">完成拉花出品</button>
      </div>
    `;
    els.dock.querySelectorAll('[data-lpat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.coffee.lattePattern = btn.dataset.lpat;
        sound.playTap();
        renderDock();
      });
    });
    document.getElementById('btn-latte-demo').addEventListener('click', () => {
      sound.playTap();
      drawMasterLatteArt(state.coffee.lattePattern || 'heart');
    });
    document.getElementById('btn-latte-clear').addEventListener('click', () => {
      sound.playTap();
      initLatteArtCanvas();
    });
    document.getElementById('btn-latte-finish').addEventListener('click', () => {
      if (state.coffee.latteStrokes === 0) {
        drawMasterLatteArt(state.coffee.lattePattern || 'heart');
      }
      state.coffee.latteArtApplied = true;
      state.hasFoam = true;
      // Top up milk volume in 3D glass so finished cup looks generously full with latte art on top!
      for (const m of state.recipe.mixerSteps || []) {
        const existing = state.vesselLayers.find((l) => l.ingredient === m.ingredient);
        if (existing) existing.amount = m.amount;
        else state.vesselLayers.push({ ingredient: m.ingredient, amount: m.amount });
      }
      if (els.latteArtCanvas) renderer.setLatteArtTexture(els.latteArtCanvas);
      state.accuracyScores.push(96);
      enterStep('complete');
    });
    return;
  }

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
          <button id="btn-jigger-reset" class="btn-ghost-link" style="flex:0.34;padding:8px 4px;white-space:nowrap" type="button">重倒</button>
          ${j.currentMl < 59.5 ? `<button id="btn-jigger-pour" class="btn-hold" style="flex:0.88;padding:10px 6px;white-space:nowrap" type="button">${isCitrusSqueezeIngredient(j.ingredient) ? '按住续榨' : '按住补倒'}</button>` : ''}
          <button id="btn-jigger-tip" class="btn-primary" style="flex:1.08;padding:10px 6px;white-space:nowrap" type="button">注入${state.activeVessel === 'shaker' ? '摇壶' : '酒杯'} · ${j.currentMl.toFixed(0)}ml</button>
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
        window.addEventListener('pointerup', stopJiggerPour, { once: true });
        window.addEventListener('pointercancel', stopJiggerPour, { once: true });
      });
      pourBtn.addEventListener('pointerup', stopJiggerPour);
      pourBtn.addEventListener('pointerleave', stopJiggerPour);
      pourBtn.addEventListener('pointercancel', stopJiggerPour);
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
        <button id="btn-toggle-studio" class="btn-secondary" style="flex:0.72" type="button">${panelOpen ? '收起' : '品鉴·灯光'}</button>
        ${state.incomingCheers
          ? `<button id="btn-go-cheers" class="btn-primary" style="flex:1.15" type="button">与「${state.incomingCheers.from}」干杯</button>`
          : state.incomingOrder
          ? `<button id="btn-deliver-order" class="btn-primary" style="flex:1.15" type="button">端给「${state.incomingOrder.from}」</button>`
          : `<button id="btn-invite-cheers" class="btn-primary" style="flex:1.05" type="button">邀友干杯</button>`}
        <button id="btn-open-share" class="btn-secondary" style="flex:0.72" type="button">海报</button>
        <button id="btn-next-drink" class="btn-secondary" style="flex:0.55" type="button">换杯</button>
      </div>
    `;
    document.getElementById('btn-toggle-studio').addEventListener('click', () => {
      state.completePanelOpen = !state.completePanelOpen;
      sound.playTap();
      renderDock();
    });
    const goCheersBtn = document.getElementById('btn-go-cheers');
    if (goCheersBtn) goCheersBtn.addEventListener('click', () => enterCheersStage(state.incomingCheers));
    const deliverOrderBtn = document.getElementById('btn-deliver-order');
    if (deliverOrderBtn) deliverOrderBtn.addEventListener('click', deliverFulfilledOrder);
    const inviteCheersBtn = document.getElementById('btn-invite-cheers');
    if (inviteCheersBtn) inviteCheersBtn.addEventListener('click', openCheersInviteModal);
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
    return;
  }

  if (state.step === 'cheers' && state.activeCheersPartner) {
    const curFest = renderer.cheersFestivalId || 'ny';
    const festPills = CHEERS_FESTIVALS.map((f) =>
      `<button class="studio-pill ${curFest === f.id ? 'active' : ''}" data-cfest="${f.id}" type="button">${f.name}</button>`
    ).join('');
    els.dock.innerHTML = `
      <div class="studio-fx-row" style="margin-bottom:2px">
        <span class="studio-fx-label">节日</span>
        <div class="studio-fx-pills" style="grid-template-columns:repeat(5,minmax(0,1fr))">${festPills}</div>
      </div>
      <div class="btn-row">
        <button id="btn-clink-now" class="btn-primary" style="flex:1.15;padding:10px 6px;white-space:nowrap" type="button">碰杯 · Cheers!</button>
        <button id="btn-cheers-poster" class="btn-secondary" style="flex:0.85;padding:10px 6px;white-space:nowrap" type="button">干杯海报</button>
        <button id="btn-cheers-back" class="btn-secondary" style="flex:0.55;padding:10px 6px;white-space:nowrap" type="button">返回</button>
      </div>
    `;
    els.dock.querySelectorAll('[data-cfest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        renderer.setCheersFestival(btn.dataset.cfest);
        sound.playTap();
        renderDock();
      });
    });
    document.getElementById('btn-clink-now').addEventListener('click', fireCheersClink);
    document.getElementById('btn-cheers-poster').addEventListener('click', openShareModal);
    document.getElementById('btn-cheers-back').addEventListener('click', () => {
      if (els.cheersStageOverlay) els.cheersStageOverlay.classList.add('hidden');
      renderer.setFriendDrink(null);
      renderer.clearCheersFestival();
      state.activeCheersPartner = null;
      openCheersInviteModal();
    });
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

if (els.btnMenuSearchToggle && els.menuSearchBox) {
  els.btnMenuSearchToggle.addEventListener('click', () => {
    const willShow = els.menuSearchBox.classList.contains('hidden');
    els.menuSearchBox.classList.toggle('hidden', !willShow);
    els.btnMenuSearchToggle.classList.toggle('active', willShow);
    sound.playTap();
    if (willShow && els.menuSearchInput) {
      setTimeout(() => els.menuSearchInput.focus(), 40);
    } else if (!willShow && menuSearchQuery) {
      menuSearchQuery = '';
      if (els.menuSearchInput) els.menuSearchInput.value = '';
      if (els.btnMenuSearchClear) els.btnMenuSearchClear.classList.add('hidden');
      menuActiveIdx = 0;
      renderRecipeList();
    }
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

let activeVenue = 'bar'; // 'bar' (微醺酒吧) | 'cafe' (手作咖啡厅)

function setActiveVenue(venue) {
  if (!['bar', 'cafe', 'bakery'].includes(venue)) return;
  if (activeVenue === venue) return;
  activeVenue = venue;
  activeMenuFilter = 'all';
  menuActiveIdx = 0;
  if (els.venueSwitch) {
    els.venueSwitch.querySelectorAll('[data-venue]').forEach((btn) => {
      const isAct = btn.dataset.venue === activeVenue;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
  }
  if (els.menuBrandEn) {
    els.menuBrandEn.textContent =
      activeVenue === 'bakery' ? 'L’ATELIER BOULANGERIE' : activeVenue === 'cafe' ? 'L’ATELIER DU CAFÉ' : 'L’ATELIER DU BAR';
  }
  if (els.menuModalTitle) {
    els.menuModalTitle.textContent =
      activeVenue === 'bakery' ? '法式烘焙坊' : activeVenue === 'cafe' ? '手作咖啡厅' : '微醺酒单';
  }
  if (els.menuSearchInput) {
    els.menuSearchInput.placeholder =
      activeVenue === 'bakery'
        ? '搜索面包与烘焙风味（如 可颂 / 酸种欧包 / 抹茶吐司 / 海盐卷）'
        : activeVenue === 'cafe'
        ? '搜索咖啡、奶底或风味（如 脏咖啡 / 生椰 / 汤力 / 抹茶）'
        : '搜索酒名、基酒、杯型或原料（如 威士忌 / 无酒精 / 蓝柑）';
  }
  renderRecipeList();
}

if (els.venueSwitch) {
  els.venueSwitch.querySelectorAll('[data-venue]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playTap();
      setActiveVenue(btn.dataset.venue);
    });
  });
}

function getFilteredRecipes() {
  const q = menuSearchQuery.toLowerCase();
  const venueRecipes = RECIPES.filter((r) => (r.venue || 'bar') === activeVenue);
  return venueRecipes.filter((r) => {
    const matchFilter =
      activeMenuFilter === 'all'
        ? true
        : activeVenue === 'bakery'
        ? r.bakeryCategory === activeMenuFilter
        : activeVenue === 'cafe'
        ? r.cafeCategory === activeMenuFilter
        : activeMenuFilter === 'zero'
        ? !!r.nonAlcoholic
        : activeMenuFilter === 'color'
        ? ['blue_lagoon', 'red_blue_neon', 'rainbow_paradise', 'tequila_sunrise'].includes(r.id)
        : r.method === activeMenuFilter;
    if (!matchFilter) return false;
    if (!q) return true;

    const glassName = GLASSWARE[r.glass]?.name || '';
    const ingText = [...r.jiggerSteps, ...r.mixerSteps]
      .map((s) => `${INGREDIENTS[s.ingredient]?.name || ''} ${INGREDIENTS[s.ingredient]?.en || ''}`)
      .join(' ');
    const zeroKeywords = r.nonAlcoholic ? '无酒精 零度 0度 开车 驾车 驾车友好 mocktail zero-proof 软饮' : '';
    const cafeKeywords = r.venue === 'cafe' ? '咖啡 手作咖啡 咖啡厅 拿铁 美式 提神 早c cafe coffee' : '';
    const haystack = [
      r.no, r.name, r.en, r.baseSpirit, r.methodLabel, r.origin, r.tagline,
      glassName, (r.tastingNotes || []).join(' '), ingText, zeroKeywords, cafeKeywords,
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
  const venueRecipes = RECIPES.filter((r) => (r.venue || 'bar') === activeVenue);
  const zeroCount = venueRecipes.filter((r) => r.nonAlcoholic).length;
  const filters =
    activeVenue === 'bakery'
      ? [
          { id: 'all', label: `全部面包 ${venueRecipes.length}` },
          { id: 'pastry', label: '黄油酥皮' },
          { id: 'artisan', label: '酸种欧包' },
          { id: 'soft', label: '日式生吐司' },
        ]
      : activeVenue === 'cafe'
      ? [
          { id: 'all', label: `全部咖啡 ${venueRecipes.length}` },
          { id: 'layered', label: '瀑布分层' },
          { id: 'milk', label: '特调奶咖' },
          { id: 'americano', label: '气泡/果咖' },
          { id: 'shaken', label: '手摇冰咖' },
        ]
      : [
          { id: 'all', label: `全部 ${venueRecipes.length}` },
          { id: 'zero', label: `无酒精 · 驾车 ${zeroCount}`, isZero: true },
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
      .map((f) => `<button class="filter-pill ${f.isZero ? 'is-zero' : ''} ${activeMenuFilter === f.id ? 'active' : ''}" data-filter="${f.id}" type="button">${f.label}</button>`)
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
                  ${r.venue === 'bakery'
                    ? `<span class="recipe-abv is-bakery">烤箱 ${r.abvEstimate}</span>`
                    : r.venue === 'cafe'
                    ? `<span class="recipe-abv is-cafe">手作咖啡 · 0%</span>`
                    : r.nonAlcoholic
                    ? `<span class="recipe-abv is-zero">0.0% 驾车友好</span>`
                    : `<span class="recipe-abv">ABV ${r.abvEstimate}</span>`}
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
                ${r.venue === 'bakery'
                  ? `<span class="menu-list-abv is-bakery">烤箱 ${r.abvEstimate}</span>`
                  : r.venue === 'cafe'
                  ? `<span class="menu-list-abv is-cafe">手作咖啡 · 0%</span>`
                  : r.nonAlcoholic
                  ? `<span class="menu-list-abv is-zero">0.0% 驾车友好</span>`
                  : `<span class="menu-list-abv">ABV ${r.abvEstimate}</span>`}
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
          startRecipe(target);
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
  if (els.bespokeModal && !els.bespokeModal.classList.contains('hidden')) {
    if (e.key === 'Escape') els.bespokeModal.classList.add('hidden');
    return;
  }
  if (els.menuModal.classList.contains('hidden')) return;
  if (document.activeElement === els.menuSearchInput || document.activeElement === els.inputBespokePrompt) {
    if (e.key === 'Escape') document.activeElement.blur();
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
  const activeFest = CHEERS_FESTIVALS.find((f) => f.id === renderer.cheersFestivalId);
  const cheersInfo =
    state.step === 'cheers' && state.activeCheersPartner
      ? {
          friendName: state.activeCheersPartner.from || '好友',
          friendRecipeName: state.activeCheersPartner.recipeName || '特调',
          toastMsg: state.activeCheersPartner.msg || '',
          badge: activeFest ? activeFest.badge : '今夜干杯纪念',
        }
      : null;
  const renderNow = () => {
    latestPosterDataUrl = generateMomentsPoster({
      stageCanvas: posterSnap,
      recipe: state.recipe,
      scoreData: state.scoreData || { rank: 'S', total: 96, accuracy: 96, chill: 98 },
      bartenderName,
      customNote: customNote || (cheersInfo?.toastMsg ? `「${cheersInfo.toastMsg}」` : ''),
      cheersInfo,
    });
    els.posterImg.src = latestPosterDataUrl;
  };
  renderNow();
  const sampleText =
    collectPosterChineseText(state.recipe, bartenderName, customNote) +
    (cheersInfo ? `${cheersInfo.friendName}${cheersInfo.friendRecipeName}${cheersInfo.toastMsg}干杯纪念` : '');
  ensurePosterFonts(sampleText).then(renderNow);
}

/* ============================================================
   Social Cheers ("干杯之约") URL Codec, Invite Modal & Dual-Glass Clink
   ============================================================ */
const CHEERS_TOASTS = [
  '今晚月色刚好，我调好了这杯酒，邀你云干杯！',
  '忙完这一天，各自调一杯敬自由与微风。',
  '隔着屏幕也要碰个杯，干了今晚的微醺！',
  '微醺不独享，调一杯你最爱的跟我碰杯吧！',
  '今天辛苦啦，云端举杯，敬我们都没被生活打倒！',
  '好久不见，先隔空碰一杯，下次见面再续杯！',
  '夜色温柔，缺一个陪我听冰块撞击声的酒友。',
  '把所有坏情绪都摇碎在冰里，来跟我碰个杯！',
  '不管明天星期几，今晚先敬快乐和松弛感！',
  '我这边已经出杯了，就差你的这一声清脆 Cheers！',
  '跨城也能同桌微醺，快调一杯来跟我干杯吧！',
  '敬今晚的好天气、好心情，也敬屏幕对面的你。',
  '不想一个人喝闷酒，快来云端陪我微醺五分钟！',
  '生活已经够苦了，今晚我们各自调一杯甜的碰杯！',
  '开车也没关系，调杯 0 度无酒精照样跟我干杯！',
  '这一杯敬过往不回头，敬未来万事顺意！',
  '深夜小酒馆已为你留座，调好酒就来碰杯吧。',
  '干杯不需要理由，想见你的时候就是最好的微醺时刻！',
];

function encodeCheersPayload(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeCheersPayload(str) {
  try {
    const pad = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const bin = atob(pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

function parseIncomingCheersFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('cheers');
    if (!raw) return null;
    const data = decodeCheersPayload(raw);
    if (!data || !data.glass) return null;
    return {
      from: String(data.f || '好友').slice(0, 12),
      msg: String(data.m || CHEERS_TOASTS[0]).slice(0, 42),
      recipeId: data.r || 'whiskey_sour',
      recipeName: String(data.rn || '深夜特调').slice(0, 14),
      glass: data.glass,
      hasFoam: !!data.fm,
      layers: Array.isArray(data.l) ? data.l.map(([ingredient, amount]) => ({ ingredient, amount })) : [],
    };
  } catch {
    return null;
  }
}

function buildMyCheersInviteUrl() {
  const from = (els.inputCheersName?.value || els.inputBartender?.value || '主理人').trim() || '主理人';
  const msg = (els.inputCheersMsg?.value || CHEERS_TOASTS[0]).trim();
  const compactLayers = (state.vesselLayers || [])
    .filter((l) => l.amount > 0.5)
    .slice(0, 6)
    .map((l) => [l.ingredient, Math.round(l.amount)]);
  const payload = {
    f: from,
    m: msg,
    r: state.recipe.id,
    rn: state.recipe.name,
    glass: state.recipe.glass,
    fm: state.hasFoam ? 1 : 0,
    l: compactLayers,
  };
  const base = `${window.location.origin}${window.location.pathname}`;
  return { url: `${base}?cheers=${encodeCheersPayload(payload)}`, from, msg };
}

function openCheersInviteModal() {
  if (!els.cheersModal) return;
  if (els.inputCheersName && els.inputBartender?.value) {
    els.inputCheersName.value = els.inputBartender.value.trim() || '主理人';
  }
  if (els.inputCheersMsg && !els.inputCheersMsg.value) {
    els.inputCheersMsg.value = CHEERS_TOASTS[Math.floor(Math.random() * CHEERS_TOASTS.length)];
  }
  if (els.cheersSummaryCard) {
    const sc = state.scoreData ? `<strong>${state.scoreData.rank} · ${state.scoreData.total}</strong>` : '';
    els.cheersSummaryCard.innerHTML = `<span>${state.recipe.name}</span>${sc ? `<span>·</span>${sc}` : ''}`;
  }
  if (els.cheersDrinkThumb) {
    try {
      const snap = renderer.capturePosterSnapshot(300, 300);
      els.cheersDrinkThumb.src = snap.toDataURL('image/png');
    } catch (_) {}
  }
  if (els.cheersFormulaMini) {
    const parts = (state.vesselLayers || [])
      .filter((l) => l.amount > 0.5)
      .map((l) => `${INGREDIENTS[l.ingredient]?.name || l.ingredient} ${Math.round(l.amount)}ml`);
    els.cheersFormulaMini.textContent = parts.length ? parts.join(' · ') : `${state.recipe.en} · ${state.recipe.abvEstimate || ''}`;
  }
  els.cheersModal.classList.remove('hidden');
  sound.playTap();
}

function closeCheersInviteModal() {
  if (els.cheersModal) els.cheersModal.classList.add('hidden');
}

function fireCheersClink() {
  renderer.triggerCheersClink(() => {
    sound.playCrystalClink();
    sensors.haptic([28, 35, 22]);
    showToast('Cheers! 干杯 · 今夜微醺快乐');
  });
}

function enterCheersStage(partner) {
  closeCheersInviteModal();
  state.step = 'cheers';
  state.activeCheersPartner = partner;
  renderer.setFriendDrink(partner);
  renderer.setCheersFestival(renderer.cheersFestivalId || 'ny');
  if (els.cheersLeftTag) els.cheersLeftTag.textContent = `${partner.from} · ${partner.recipeName}`;
  if (els.cheersRightTag) els.cheersRightTag.textContent = `${els.inputBartender?.value?.trim() || '我'} · ${state.recipe.name}`;
  if (els.cheersQuotePill) els.cheersQuotePill.textContent = `「${partner.msg}」`;
  if (els.cheersStageOverlay) els.cheersStageOverlay.classList.remove('hidden');
  renderDock();
  setTimeout(fireCheersClink, 360);
}

if (els.btnCloseCheers) els.btnCloseCheers.addEventListener('click', closeCheersInviteModal);
if (els.cheersModal) {
  els.cheersModal.addEventListener('click', (e) => {
    if (e.target === els.cheersModal) closeCheersInviteModal();
  });
}
if (els.btnRandomCheersMsg) {
  els.btnRandomCheersMsg.addEventListener('click', () => {
    els.inputCheersMsg.value = pickDifferent(CHEERS_TOASTS, els.inputCheersMsg.value.trim());
    sound.playTap();
  });
}
let latestInviteCardDataUrl = '';
let latestInviteCardShareText = '';

async function openInviteCardPreview({ mode, from, title, subtitle, formulaLine = '', quote, url, shareText }) {
  if (!els.inviteCardModal || !els.inviteCardImg) return;
  sound.playTap();
  latestInviteCardShareText = shareText || url;
  if (els.inviteCardTitle) els.inviteCardTitle.textContent = title;
  showToast('正在生成专属二维码邀请卡...');
  const snap = mode === 'cheers' ? renderer.capturePosterSnapshot(520, 680) : null;
  const sampleText = `${title}${subtitle}${formulaLine}${quote}${from}微醺长按扫码专属邀请`;
  await ensurePosterFonts(sampleText);
  latestInviteCardDataUrl = await generateInviteCardCanvas({
    mode,
    from,
    title,
    subtitle,
    formulaLine,
    quote,
    url,
    stageCanvas: snap,
  });
  els.inviteCardImg.src = latestInviteCardDataUrl;
  els.inviteCardModal.classList.remove('hidden');
}

if (els.btnCloseInviteCard) {
  els.btnCloseInviteCard.addEventListener('click', () => els.inviteCardModal.classList.add('hidden'));
}
if (els.inviteCardModal) {
  els.inviteCardModal.addEventListener('click', (e) => {
    if (e.target === els.inviteCardModal) els.inviteCardModal.classList.add('hidden');
  });
}
if (els.btnDownloadInviteCard) {
  els.btnDownloadInviteCard.addEventListener('click', () => {
    if (!latestInviteCardDataUrl) return;
    const a = document.createElement('a');
    a.href = latestInviteCardDataUrl;
    a.download = `LAtelier-Invite-${Date.now()}.png`;
    a.click();
    showToast('邀请卡已保存，直接发给微信好友即可扫码！');
  });
}
if (els.btnCopyInviteCardUrl) {
  els.btnCopyInviteCardUrl.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(latestInviteCardShareText);
      showToast('邀请链接已复制！');
    } catch {
      window.prompt('复制以下链接发送给好友：', latestInviteCardShareText);
    }
  });
}
if (els.btnCheersCard) {
  els.btnCheersCard.addEventListener('click', () => {
    const { url, from, msg } = buildMyCheersInviteUrl();
    const sc = state.scoreData ? `${state.scoreData.rank} · ${state.scoreData.total}分` : '';
    const formulaLine = (state.vesselLayers || [])
      .filter((l) => l.amount > 0.5)
      .map((l) => `${INGREDIENTS[l.ingredient]?.name || l.ingredient} ${Math.round(l.amount)}ml`)
      .join(' · ');
    closeCheersInviteModal();
    openInviteCardPreview({
      mode: 'cheers',
      from,
      title: '邀你云干杯',
      subtitle: `${state.recipe.name}${sc ? ` · ${sc}` : ''}`,
      formulaLine,
      quote: msg,
      url,
      shareText: `「${from}」刚在 L’Atelier 调了一杯【${state.recipe.name}】邀你云干杯：「${msg}」\n${url}`,
    });
  });
}
if (els.btnOrderCard) {
  els.btnOrderCard.addEventListener('click', () => {
    const { url, from, prompt, pref } = buildOrderShareUrl();
    const prefName = pref === 'cafe' ? '手作精品咖啡' : pref === 'zero' ? '0% 驾车无酒精特调' : '微醺鸡尾酒';
    closeBespokeModal();
    openInviteCardPreview({
      mode: 'order',
      from,
      title: '我想喝一杯',
      subtitle: `向你点单 · ${prefName}`,
      quote: prompt,
      url,
      shareText: `「${from}」向你点了一杯${prefName}：「${prompt}」\n${url}`,
    });
  });
}

if (els.btnCopyCheersLink) {
  els.btnCopyCheersLink.addEventListener('click', async () => {
    const { url, from, msg } = buildMyCheersInviteUrl();
    const shareText = `「${from}」刚在 L’Atelier 微醺手记调了一杯【${state.recipe.name}】邀你云干杯：「${msg}」\n点击调制你的专属鸡尾酒并和我碰杯：${url}`;
    sound.playTap();
    if (navigator.share) {
      try {
        await navigator.share({ title: `邀你云干杯 · ${state.recipe.name}`, text: shareText, url });
        showToast('已打开系统分享 · 等待好友来碰杯！');
        return;
      } catch (_) {}
    }
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('干杯邀请链接已复制，快发微信给好友吧！');
    } catch {
      window.prompt('复制以下干杯邀请链接发送给好友：', shareText);
    }
  });
}
if (els.btnPreviewCheers) {
  els.btnPreviewCheers.addEventListener('click', () => {
    // Pick a contrasting companion house cocktail so the user can experience the 3D dual-glass clink right away!
    const alt = RECIPES.find((r) => r.id !== state.recipe.id && r.glass !== state.recipe.glass) || RECIPES[1];
    const altLayers = [...alt.jiggerSteps, ...alt.mixerSteps].map((s) => ({ ingredient: s.ingredient, amount: s.amount }));
    enterCheersStage({
      from: '深夜酒友',
      msg: els.inputCheersMsg?.value?.trim() || CHEERS_TOASTS[0],
      recipeId: alt.id,
      recipeName: alt.name,
      glass: alt.glass,
      hasFoam: !!alt.hasFoam,
      layers: altLayers,
    });
  });
}

// Check on boot if opened via a friend's Cheers invite link (?cheers=...)
state.incomingCheers = parseIncomingCheersFromUrl();
if (state.incomingCheers && els.cheersInviteBanner && els.cheersBannerText) {
  const c = state.incomingCheers;
  els.cheersBannerText.textContent = `「${c.from}」已调好一杯【${c.recipeName}】并留言：「${c.msg}」— 选一杯酒调完即可与 TA 碰杯！`;
  els.cheersInviteBanner.classList.remove('hidden');
}

function openShareModal() {
  if (!els.inputNote.value) {
    els.inputNote.value = POETIC_NOTES[Math.floor(Math.random() * POETIC_NOTES.length)];
  }
  refreshPoster();
  els.shareModal.classList.remove('hidden');
}

/* ============================================================
   Bespoke Mood-to-Cocktail Mixology ("灵感特调")
   ============================================================ */
let bespokeVariantSeed = 0;
let currentBespokeRecipe = null;

function renderBespokeProposal(promptText, seed = 0) {
  if (!els.bespokeResult) return;
  const recipe = composeBespokeRecipe(promptText, seed, activeVenue);
  currentBespokeRecipe = recipe;
  const glassInfo = GLASSWARE[recipe.glass];
  const glassShort = glassInfo ? glassInfo.name.split(' ')[0] : '水晶杯';
  const allSteps = [...recipe.jiggerSteps, ...recipe.mixerSteps];
  const formulaHtml = allSteps
    .map((s) => {
      const ing = INGREDIENTS[s.ingredient];
      return `<span>${ing ? ing.name : s.ingredient} ${s.amount}ml (${mlToOz(s.amount)}oz)</span>`;
    })
    .join('');
  const garnishNames = (recipe.recommendedGarnishes || [])
    .map((gid) => GARNISHES[gid]?.name || '')
    .filter(Boolean)
    .join(' · ');

  els.bespokeResult.innerHTML = `
    <div class="bespoke-result-head">
      <div>
        <div class="bespoke-result-name">${recipe.name}</div>
        <div class="bespoke-result-en">${recipe.en}</div>
      </div>
      <span class="bespoke-result-badge">${recipe.methodLabel.split(' ')[0]} · ${glassShort} · ABV ${recipe.abvEstimate}</span>
    </div>
    <div class="bespoke-result-tagline">${recipe.tagline}</div>
    <div class="bespoke-result-formula">${formulaHtml}</div>
    <div class="bespoke-result-tip"><strong>推荐装饰：</strong>${garnishNames || '鲜切青柠片'} · ${recipe.bartenderTip}</div>
    <div class="btn-row">
      <button id="btn-reroll-bespoke" class="btn-secondary" style="flex:0.65" type="button">换个方案</button>
      <button id="btn-start-bespoke" class="btn-primary" style="flex:1.35" type="button">立即开调这杯！</button>
    </div>
  `;
  els.bespokeResult.classList.remove('hidden');
  if (els.btnGenerateBespoke) {
    els.btnGenerateBespoke.textContent = '按当前输入重新生成';
    els.btnGenerateBespoke.className = 'btn-secondary';
  }

  const btnReroll = document.getElementById('btn-reroll-bespoke');
  if (btnReroll) {
    btnReroll.addEventListener('click', () => {
      bespokeVariantSeed += 1;
      sound.playTap();
      renderBespokeProposal(els.inputBespokePrompt?.value || promptText, bespokeVariantSeed);
    });
  }
  const btnStart = document.getElementById('btn-start-bespoke');
  if (btnStart) {
    btnStart.addEventListener('click', () => {
      if (!currentBespokeRecipe) return;
      sound.playSnap();
      if (els.bespokeModal) els.bespokeModal.classList.add('hidden');
      if (els.menuModal) els.menuModal.classList.add('hidden');
      if (els.inputNote) els.inputNote.value = `「${currentBespokeRecipe.userPrompt}」`;
      startRecipe(currentBespokeRecipe);
      showToast(`专属特调「${currentBespokeRecipe.name}」已开台`);
    });
  }
}

function openBespokeModal() {
  if (!els.bespokeModal) return;
  els.bespokeModal.classList.remove('hidden');
  sound.playTap();
  if (els.inputBespokePrompt) {
    setTimeout(() => els.inputBespokePrompt.focus(), 60);
  }
}

function closeBespokeModal() {
  if (els.bespokeModal) els.bespokeModal.classList.add('hidden');
}

if (els.bespokePresets) {
  els.bespokePresets.innerHTML = BESPOKE_PRESETS
    .map((text, idx) => `<button class="bespoke-chip" data-bpreset="${idx}" type="button">${text}</button>`)
    .join('');
  els.bespokePresets.querySelectorAll('[data-bpreset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const text = BESPOKE_PRESETS[Number(btn.dataset.bpreset)] || '';
      if (els.inputBespokePrompt) els.inputBespokePrompt.value = text;
      bespokeVariantSeed = 0;
      sound.playTap();
      renderBespokeProposal(text, 0);
    });
  });
}
if (els.btnOpenBespoke) els.btnOpenBespoke.addEventListener('click', openBespokeModal);
if (els.btnCloseBespoke) els.btnCloseBespoke.addEventListener('click', closeBespokeModal);
if (els.bespokeModal) {
  els.bespokeModal.addEventListener('click', (e) => {
    if (e.target === els.bespokeModal) closeBespokeModal();
  });
}
if (els.btnGenerateBespoke) {
  els.btnGenerateBespoke.addEventListener('click', () => {
    bespokeVariantSeed = 0;
    sound.playTap();
    renderBespokeProposal(els.inputBespokePrompt?.value || '', 0);
  });
}

/* ============================================================
   Custom DIY Cocktail Builder ("自由配方 DIY")
   ============================================================ */
const DIY_JIGGER_IDS = [
  'gin', 'white_rum', 'bourbon', 'tequila', 'vodka',
  'blue_curacao', 'cointreau', 'campari', 'sweet_vermouth', 'dry_vermouth',
  'lime_juice', 'lemon_juice', 'simple_syrup', 'elderflower_syrup', 'blue_curacao_syrup',
  'espresso', 'matcha_shot', 'caramel_syrup',
];
const DIY_MIXER_IDS = [
  'soda_water', 'tonic_water', 'orange_juice', 'grenadine',
  'hibiscus_tea', 'ginger_beer', 'fresh_milk', 'coconut_milk', 'oat_milk',
];

const diyState = {
  glass: 'highball',
  method: 'build',
  hasFoam: false,
  jiggerMap: new Map([['gin', 45], ['lime_juice', 20]]),
  mixerMap: new Map([['tonic_water', 90]]),
  garnishes: new Set(['lime_wheel', 'rosemary']),
};

const DIY_GLASS_PATHS = {
  rocks: 'M24 22 L76 22 L72 86 Q71 92 64 92 L36 92 Q29 92 28 86 Z',
  highball: 'M30 14 L70 14 L67 90 Q66 94 61 94 L39 94 Q34 94 33 90 Z',
  coupe: 'M18 24 Q20 52 50 54 Q80 52 82 24 Z',
  margarita: 'M16 20 Q20 38 35 42 Q38 52 50 54 Q62 52 65 42 Q80 38 84 20 Z',
  martini: 'M18 20 L50 58 L82 20 Z',
  copa: 'M26 18 Q18 46 50 56 Q82 46 74 18 Z',
  hurricane: 'M28 14 Q22 36 32 54 Q26 70 50 74 Q74 70 68 54 Q78 36 72 14 Z',
  poco: 'M28 16 Q22 44 36 62 Q50 68 64 62 Q78 44 72 16 Z',
  flute: 'M35 12 L65 12 L60 66 Q55 72 50 72 Q45 72 40 66 Z',
};

const DIY_STEM_GLASSES = new Set(['coupe', 'margarita', 'martini', 'copa', 'hurricane', 'poco', 'flute']);

function buildMiniGlassSvg(glassId) {
  const path = DIY_GLASS_PATHS[glassId] || DIY_GLASS_PATHS.rocks;
  const hasStem = DIY_STEM_GLASSES.has(glassId);
  const stemY = glassId === 'hurricane' ? 74 : glassId === 'flute' ? 72 : glassId === 'poco' ? 66 : 54;
  return `
    <svg viewBox="0 0 100 104" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="${path}" fill="rgba(255,250,242,0.06)"/>
      ${hasStem ? `<path d="M50 ${stemY} L50 93 M32 95 L68 95"/>` : ''}
    </svg>
  `;
}

function buildMiniBottleSvg(ing) {
  const col = ing.hex || '#d8c4a0';
  const isMixer = ing.category === 'mixer';
  if (isMixer) {
    return `
      <svg class="diy-bottle-svg" viewBox="0 0 40 52" fill="none">
        <rect x="11" y="10" width="18" height="36" rx="5" fill="${col}" fill-opacity="0.82" stroke="rgba(255,250,240,0.45)" stroke-width="1.5"/>
        <rect x="14" y="6" width="12" height="4" rx="1.5" fill="rgba(230,218,198,0.75)"/>
        <rect x="13" y="21" width="14" height="12" rx="2" fill="rgba(18,14,10,0.45)"/>
        <path d="M16 14 L16 42" stroke="rgba(255,255,255,0.38)" stroke-width="1.6" stroke-linecap="round"/>
      </svg>
    `;
  }
  return `
    <svg class="diy-bottle-svg" viewBox="0 0 40 52" fill="none">
      <path d="M16 5 H24 V14 L29 21 V44 Q29 47 26 47 H14 Q11 47 11 44 V21 L16 14 Z" fill="${col}" fill-opacity="0.86" stroke="rgba(255,250,240,0.48)" stroke-width="1.5"/>
      <rect x="16" y="4" width="8" height="4" rx="1" fill="#d8b982"/>
      <rect x="13.5" y="25" width="13" height="13" rx="2" fill="rgba(20,16,12,0.52)"/>
      <path d="M15 22 L15 43" stroke="rgba(255,255,255,0.36)" stroke-width="1.5" stroke-linecap="round"/>
    </svg>
  `;
}

function renderDiyPreviewCup(pop = false) {
  if (!els.diyPreviewCup) return;
  const gId = diyState.glass;
  const path = DIY_GLASS_PATHS[gId] || DIY_GLASS_PATHS.rocks;
  const hasStem = DIY_STEM_GLASSES.has(gId);
  const stemY = gId === 'hurricane' ? 74 : gId === 'flute' ? 72 : gId === 'poco' ? 66 : 54;
  const bowlTop = gId === 'highball' || gId === 'hurricane' ? 14 : gId === 'flute' ? 12 : 20;
  const bowlBot = hasStem ? stemY : 90;
  const bowlH = Math.max(24, bowlBot - bowlTop);

  // Order layers by real physical density (heavy syrups at bottom, light spirits/curacao on top!)
  const all = [...diyState.jiggerMap.entries(), ...diyState.mixerMap.entries()]
    .map(([id, ml]) => ({ id, ml, ing: INGREDIENTS[id] }))
    .filter((x) => x.ing && x.ml > 0)
    .sort((a, b) => (b.ing.density || 1) - (a.ing.density || 1));

  const totalMl = all.reduce((s, x) => s + x.ml, 0);
  const fillRatio = Math.min(0.88, totalMl / 165);
  const liqH = bowlH * fillRatio;
  const liqTopY = bowlBot - liqH;
  const hasFizz = all.some((x) => x.ing.carbonated);

  let curY = bowlBot;
  const layerRects = all.map((item) => {
    const h = (item.ml / Math.max(1, totalMl)) * liqH;
    curY -= h;
    return `<rect x="10" y="${curY.toFixed(1)}" width="80" height="${(h + 1).toFixed(1)}" fill="${item.ing.hex}" fill-opacity="0.88"/>`;
  }).join('');

  const foamBar = diyState.hasFoam && totalMl > 0
    ? `<rect x="10" y="${Math.max(bowlTop, liqTopY - 7).toFixed(1)}" width="80" height="9" rx="4" fill="#fbf6ec" fill-opacity="0.94"/>`
    : '';

  const bubbles = hasFizz && totalMl > 0
    ? `<g fill="rgba(255,255,255,0.65)"><circle cx="42" cy="${bowlBot - liqH * 0.3}" r="1.4"/><circle cx="56" cy="${bowlBot - liqH * 0.55}" r="1.6"/><circle cx="48" cy="${bowlBot - liqH * 0.78}" r="1.2"/><circle cx="60" cy="${bowlBot - liqH * 0.25}" r="1.1"/></g>`
    : '';

  const garnishDots = [];
  if (diyState.garnishes.has('lime_wheel')) {
    garnishDots.push(`<circle cx="76" cy="${bowlTop + 2}" r="10" fill="#7ca632" stroke="#edf5da" stroke-width="2"/>`);
  }
  if (diyState.garnishes.has('cherry')) {
    garnishDots.push(`<circle cx="56" cy="${Math.max(bowlTop + 2, liqTopY - 2)}" r="6" fill="#b91c1c"/><path d="M56 ${Math.max(bowlTop + 2, liqTopY - 2)} L72 ${bowlTop - 6}" stroke="#d8b982" stroke-width="1.6"/>`);
  }
  if (diyState.garnishes.has('mint_sprig') || diyState.garnishes.has('rosemary')) {
    garnishDots.push(`<ellipse cx="36" cy="${bowlTop + 1}" rx="7" ry="4" transform="rotate(-28 36 ${bowlTop + 1})" fill="#4b8b4f"/><ellipse cx="44" cy="${bowlTop - 3}" rx="6" ry="3.5" transform="rotate(20 44 ${bowlTop - 3})" fill="#6bb06e"/>`);
  }
  if (diyState.garnishes.has('orange_twist')) {
    garnishDots.push(`<path d="M22 ${bowlTop + 4} Q18 ${bowlTop - 8} 32 ${bowlTop - 4}" stroke="#ea8225" stroke-width="3.2" stroke-linecap="round" fill="none"/>`);
  }
  if (diyState.garnishes.has('salt_rim')) {
    garnishDots.push(`<path d="M22 ${bowlTop} L78 ${bowlTop}" stroke="#faf6ee" stroke-width="3" stroke-dasharray="1.5 3.2" stroke-linecap="round"/>`);
  }

  els.diyPreviewCup.innerHTML = `
    <svg viewBox="0 0 100 104" fill="none">
      <defs>
        <clipPath id="diy-cup-clip"><path d="${path}"/></clipPath>
      </defs>
      <g clip-path="url(#diy-cup-clip)">
        ${layerRects}
        ${bubbles}
        ${foamBar}
      </g>
      <path d="${path}" stroke="rgba(246,238,224,0.82)" stroke-width="2.4" fill="rgba(255,255,255,0.05)" stroke-linejoin="round"/>
      ${hasStem ? `<path d="M50 ${stemY} L50 93 M32 95 L68 95" stroke="rgba(246,238,224,0.78)" stroke-width="2.6" stroke-linecap="round"/>` : ''}
      ${garnishDots.join('')}
    </svg>
  `;
  if (pop) {
    els.diyPreviewCup.classList.remove('pop');
    void els.diyPreviewCup.offsetWidth;
    els.diyPreviewCup.classList.add('pop');
  }
}

function renderDiyBuilder(popPreview = false) {
  if (!els.diyGlassGrid) return;

  // 1. Visual Crystal Glassware Silhouette Shelf
  els.diyGlassGrid.innerHTML = Object.values(GLASSWARE)
    .map((g) => `
      <button class="diy-glass-tile ${diyState.glass === g.id ? 'active' : ''}" data-dglass="${g.id}" type="button">
        ${buildMiniGlassSvg(g.id)}
        <span>${g.name.split(' ')[0].replace('杯', '')}</span>
      </button>
    `)
    .join('');
  els.diyGlassGrid.querySelectorAll('[data-dglass]').forEach((btn) => {
    btn.addEventListener('click', () => {
      diyState.glass = btn.dataset.dglass;
      sound.playTap();
      renderDiyBuilder(true);
    });
  });

  // 2. Method & Foam state
  if (els.diyMethodRow) {
    els.diyMethodRow.querySelectorAll('[data-dmethod]').forEach((btn) => {
      btn.classList.toggle('active', diyState.method === btn.dataset.dmethod);
    });
  }
  if (els.btnDiyFoam) els.btnDiyFoam.classList.toggle('active', diyState.hasFoam);

  // 3. Visual Craft Bottle Shelf (Tap to pour +15ml, tap − badge to subtract!)
  els.diyJiggerGrid.innerHTML = DIY_JIGGER_IDS.map((id) => {
    const ing = INGREDIENTS[id];
    if (!ing) return '';
    const ml = diyState.jiggerMap.get(id) || 0;
    const shortName = ing.name.replace('鲜榨', '').replace('伦敦干', '').replace('纯净', '').replace('冰滴', '');
    return `
      <div class="diy-bottle-card ${ml > 0 ? 'active' : ''}" data-dj="${id}" role="button" tabindex="0">
        ${ml > 0 ? `<button class="diy-bottle-minus" data-dj-dec="${id}" type="button" aria-label="减少">−</button><span class="diy-bottle-badge">${ml}ml</span>` : ''}
        ${buildMiniBottleSvg(ing)}
        <span class="diy-bottle-name">${shortName}</span>
      </div>
    `;
  }).join('');
  els.diyJiggerGrid.querySelectorAll('[data-dj]').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-dj-dec]')) return;
      const id = card.dataset.dj;
      const cur = diyState.jiggerMap.get(id) || 0;
      const step = INGREDIENTS[id]?.category === 'spirit' ? 15 : 10;
      const next = cur === 0 ? (INGREDIENTS[id]?.category === 'spirit' ? 30 : 20) : Math.min(60, cur + step);
      diyState.jiggerMap.set(id, next);
      sound.playTap();
      renderDiyBuilder(true);
    });
  });
  els.diyJiggerGrid.querySelectorAll('[data-dj-dec]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.djDec;
      const cur = diyState.jiggerMap.get(id) || 0;
      if (cur <= 15) diyState.jiggerMap.delete(id);
      else diyState.jiggerMap.set(id, cur - 10);
      sound.playTap();
      renderDiyBuilder(true);
    });
  });

  // 4. Visual Mixer / Juice / Milk Shelf (Tap to pour +30ml!)
  els.diyMixerGrid.innerHTML = DIY_MIXER_IDS.map((id) => {
    const ing = INGREDIENTS[id];
    if (!ing) return '';
    const ml = diyState.mixerMap.get(id) || 0;
    const shortName = ing.name.replace('冰镇', '').replace('鲜榨', '').replace('无酒精', '').replace('咖啡师', '').replace('冷萃', '');
    return `
      <div class="diy-bottle-card ${ml > 0 ? 'active' : ''}" data-dm="${id}" role="button" tabindex="0">
        ${ml > 0 ? `<button class="diy-bottle-minus" data-dm-dec="${id}" type="button" aria-label="减少">−</button><span class="diy-bottle-badge">${ml}ml</span>` : ''}
        ${buildMiniBottleSvg(ing)}
        <span class="diy-bottle-name">${shortName}</span>
      </div>
    `;
  }).join('');
  els.diyMixerGrid.querySelectorAll('[data-dm]').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-dm-dec]')) return;
      const id = card.dataset.dm;
      const cur = diyState.mixerMap.get(id) || 0;
      const initMl = id === 'grenadine' ? 15 : 60;
      const step = id === 'grenadine' ? 10 : 30;
      diyState.mixerMap.set(id, cur === 0 ? initMl : Math.min(150, cur + step));
      sound.playTap();
      renderDiyBuilder(true);
    });
  });
  els.diyMixerGrid.querySelectorAll('[data-dm-dec]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.dmDec;
      const cur = diyState.mixerMap.get(id) || 0;
      if (cur <= 20) diyState.mixerMap.delete(id);
      else diyState.mixerMap.set(id, cur - 20);
      sound.playTap();
      renderDiyBuilder(true);
    });
  });

  // 5. Visual SVG Garnish Tray
  els.diyGarnishGrid.innerHTML = Object.values(GARNISHES)
    .map((g) => `
      <button class="diy-garnish-tile ${diyState.garnishes.has(g.id) ? 'active' : ''}" data-dg="${g.id}" type="button">
        ${g.svg}
        <span>${g.name.replace('新鲜', '').replace('炙烤', '').replace('酒渍', '')}</span>
      </button>
    `)
    .join('');
  els.diyGarnishGrid.querySelectorAll('[data-dg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.dg;
      if (diyState.garnishes.has(id)) diyState.garnishes.delete(id);
      else diyState.garnishes.add(id);
      sound.playTap();
      renderDiyBuilder(true);
    });
  });

  // Live Summary & Animated Live Cup Preview!
  const all = [...diyState.jiggerMap.entries(), ...diyState.mixerMap.entries()];
  const totalMl = all.reduce((s, [, ml]) => s + ml, 0);
  const alcMl = all.reduce((s, [id, ml]) => s + ml * ((INGREDIENTS[id]?.abv || 0) / 100), 0);
  const abv = totalMl > 0 ? Math.round((alcMl / totalMl) * 100) : 0;
  if (els.diyLiveSummary) {
    els.diyLiveSummary.innerHTML = `<span>${totalMl} ml · ${all.length} 种风味</span><strong>${alcMl < 0.01 ? '0.0% 驾车友好' : `ABV ${abv}%`}</strong>`;
  }
  renderDiyPreviewCup(popPreview);
}

if (els.btnDiyRandom) {
  els.btnDiyRandom.addEventListener('click', () => {
    const glasses = Object.keys(GLASSWARE);
    const spirits = ['gin', 'white_rum', 'bourbon', 'tequila', 'vodka', 'blue_curacao_syrup'];
    const accents = ['blue_curacao', 'lime_juice', 'lemon_juice', 'elderflower_syrup', 'campari', 'cointreau'];
    const mixers = ['tonic_water', 'soda_water', 'orange_juice', 'grenadine', 'ginger_beer', 'hibiscus_tea'];
    const gIds = Object.keys(GARNISHES);
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

    diyState.glass = pick(glasses);
    diyState.method = pick(['build', 'shake', 'stir']);
    diyState.hasFoam = diyState.method === 'shake' && Math.random() > 0.45;
    diyState.jiggerMap = new Map([[pick(spirits), 45], [pick(accents), 20]]);
    diyState.mixerMap = new Map([[pick(mixers), 80]]);
    if (Math.random() > 0.5) diyState.mixerMap.set('grenadine', 15);
    diyState.garnishes = new Set([pick(gIds), pick(gIds)]);
    sound.playCrystalClink();
    renderDiyBuilder(true);
  });
}

if (els.bespokeTabs) {
  els.bespokeTabs.querySelectorAll('[data-btab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const mode = tab.dataset.btab;
      els.bespokeTabs.querySelectorAll('[data-btab]').forEach((t) => t.classList.toggle('active', t === tab));
      if (els.bespokePanelPrompt) els.bespokePanelPrompt.classList.toggle('hidden', mode !== 'prompt');
      if (els.bespokePanelDiy) els.bespokePanelDiy.classList.toggle('hidden', mode !== 'diy');
      if (els.bespokePanelOrder) els.bespokePanelOrder.classList.toggle('hidden', mode !== 'order');
      if (mode === 'diy') renderDiyBuilder();
      sound.playTap();
    });
  });
}

/* ============================================================
   Social "Order a Drink from a Friend" ("向好友点一杯" ?order=...)
   ============================================================ */
const ORDER_PRESETS = [
  '刚加完班累瘫了，求给我调一杯酸甜解腻带气泡的！',
  '今晚我要开车，请我喝一杯高颜值 0% 无酒精特调吧～',
  '心情有点复杂，想要一杯烈一点、带微苦回甘的深夜酒',
  '下午犯困没精神，求一杯丝绒拉花手作咖啡续命！',
  '想要一杯红蓝或日落渐变的梦幻特调，用来发朋友圈～',
  '周末彻底放空，来一杯热带海岛风情的小甜水！',
  '刚刚完成了一个大项目，求一杯有仪式感的庆功特调！',
  '下雨天有点冷，想要一杯琥珀色暖暖的威士忌风味',
  '想要一杯薄荷青柠味十足的冰爽特调，越清爽越好！',
  '不太能喝酒但想微醺一下，帮我配一杯温柔低度果酒～',
];

let selectedOrderPref = 'bar'; // 'bar' | 'zero' | 'cafe'

function parseIncomingOrderFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('order');
    if (!raw) return null;
    const data = decodeCheersPayload(raw);
    if (!data || !data.p) return null;
    return {
      from: String(data.f || '好友').slice(0, 12),
      prompt: String(data.p).slice(0, 100),
      pref: ['bar', 'zero', 'cafe'].includes(data.t) ? data.t : 'bar',
    };
  } catch {
    return null;
  }
}

function showIncomingOrderBanner(order) {
  state.incomingOrder = order;
  if (!order || !els.orderInviteBanner) return;
  const prefLabel = order.pref === 'cafe' ? '手作咖啡' : order.pref === 'zero' ? '0% 无酒精特调' : '微醺鸡尾酒';
  if (els.orderBannerFrom) els.orderBannerFrom.textContent = `「${order.from}」向你点了一杯${prefLabel}`;
  if (els.orderBannerQuote) els.orderBannerQuote.textContent = `「${order.prompt}」`;
  els.orderInviteBanner.classList.remove('hidden');
}

function buildOrderShareUrl() {
  const from = (els.inputOrderName?.value || els.inputBartender?.value || '好友').trim() || '好友';
  const prompt = (els.inputOrderPrompt?.value || ORDER_PRESETS[0]).trim();
  const payload = { f: from, p: prompt, t: selectedOrderPref };
  const base = `${window.location.origin}${window.location.pathname}`;
  return { url: `${base}?order=${encodeCheersPayload(payload)}`, from, prompt, pref: selectedOrderPref };
}

async function deliverFulfilledOrder() {
  const ord = state.incomingOrder;
  if (!ord) return;
  const from = (els.inputBartender?.value || '专属调酒师').trim() || '专属调酒师';
  const compactLayers = (state.vesselLayers || [])
    .filter((l) => l.amount > 0.5)
    .slice(0, 6)
    .map((l) => [l.ingredient, Math.round(l.amount)]);
  const servePayload = {
    f: from,
    to: ord.from,
    op: ord.prompt.slice(0, 48),
    rn: state.recipe.name,
    abv: state.recipe.abvEstimate || '0.0%',
    glass: state.recipe.glass,
    fm: state.hasFoam ? 1 : 0,
    sc: state.scoreData ? `${state.scoreData.rank} · ${state.scoreData.total}分` : 'S · 96分',
    l: compactLayers,
    g: (state.garnishes || []).slice(0, 3),
  };
  const base = `${window.location.origin}${window.location.pathname}`;
  const serveUrl = `${base}?serve=${encodeCheersPayload(servePayload)}`;
  const replyText = `「${from}」接单出杯啦！已按你的诉求为你亲手调制【${state.recipe.name}】（${servePayload.abv} · ${servePayload.sc}）：「${ord.prompt}」\n点击接杯试喝并给我打分反馈：${serveUrl}`;
  sound.playTap();
  // Also store locally so the user can preview the recipient's tasting & feedback modal immediately!
  state.lastServedPayload = {
    from,
    to: ord.from,
    orderPrompt: ord.prompt,
    recipeName: state.recipe.name,
    abv: servePayload.abv,
    glass: servePayload.glass,
    hasFoam: !!servePayload.fm,
    scoreText: servePayload.sc,
    layers: compactLayers.map(([ingredient, amount]) => ({ ingredient, amount })),
    garnishes: servePayload.g,
  };
  if (navigator.share) {
    try {
      await navigator.share({ title: `你的特调「${state.recipe.name}」已出杯！`, text: replyText, url: serveUrl });
      showToast(`已端给「${ord.from}」· 等待 TA 品鉴打分！`);
      return;
    } catch (_) {}
  }
  try {
    await navigator.clipboard.writeText(replyText);
    showToast(`出杯链接已复制！已同步打开品鉴反馈预览`);
    setTimeout(() => openServedDrinkFeedback(state.lastServedPayload), 650);
  } catch {
    window.prompt('复制以下出杯链接发给好友品鉴：', replyText);
  }
}

if (els.orderPresets) {
  els.orderPresets.innerHTML = ORDER_PRESETS
    .map((txt, idx) => `<button class="bespoke-chip" data-opreset="${idx}" type="button">${txt}</button>`)
    .join('');
  els.orderPresets.querySelectorAll('[data-opreset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (els.inputOrderPrompt) els.inputOrderPrompt.value = ORDER_PRESETS[Number(btn.dataset.opreset)] || '';
      sound.playTap();
    });
  });
}

if (els.orderPrefRow) {
  els.orderPrefRow.querySelectorAll('[data-opref]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedOrderPref = btn.dataset.opref;
      els.orderPrefRow.querySelectorAll('[data-opref]').forEach((b) => b.classList.toggle('active', b === btn));
      sound.playTap();
    });
  });
}

if (els.btnOrderShare) {
  els.btnOrderShare.addEventListener('click', async () => {
    const { url, from, prompt, pref } = buildOrderShareUrl();
    const prefName = pref === 'cafe' ? '手作咖啡' : pref === 'zero' ? '无酒精特调' : '微醺鸡尾酒';
    const shareText = `「${from}」向你点了一杯${prefName}：「${prompt}」\n点击化身我的专属调酒师帮我亲手调一杯：${url}`;
    sound.playTap();
    if (navigator.share) {
      try {
        await navigator.share({ title: `${from} 想喝一杯 · 求你帮我调`, text: shareText, url });
        showToast('点单已发出 · 等待好友为你出杯！');
        return;
      } catch (_) {}
    }
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('点单链接已复制，快发微信让好友帮你调酒！');
    } catch {
      window.prompt('复制以下点单链接发给好友：', shareText);
    }
  });
}

if (els.btnOrderPreview) {
  els.btnOrderPreview.addEventListener('click', () => {
    const { from, prompt, pref } = buildOrderShareUrl();
    sound.playTap();
    closeBespokeModal();
    showIncomingOrderBanner({ from, prompt, pref });
    showToast('已切换为好友接单视角，试试帮 TA 调这杯酒！');
  });
}

if (els.btnOrderAutoMake) {
  els.btnOrderAutoMake.addEventListener('click', () => {
    const ord = state.incomingOrder;
    if (!ord) return;
    const promptWithPref = ord.pref === 'zero' ? `${ord.prompt} 无酒精 驾车` : ord.prompt;
    const recipe = composeBespokeRecipe(promptWithPref, 0, ord.pref === 'cafe' ? 'cafe' : 'bar');
    sound.playSnap();
    if (els.menuModal) els.menuModal.classList.add('hidden');
    if (els.inputNote) els.inputNote.value = `致「${ord.from}」：${ord.prompt}`;
    startRecipe(recipe);
    showToast(`已接单！正在为「${ord.from}」调制「${recipe.name}」`);
  });
}

if (els.btnOrderDiyMake) {
  els.btnOrderDiyMake.addEventListener('click', () => {
    const ord = state.incomingOrder;
    sound.playTap();
    openBespokeModal();
    if (els.bespokeTabs) {
      const diyTab = els.bespokeTabs.querySelector('[data-btab="diy"]');
      if (diyTab) diyTab.click();
    }
    if (ord && els.inputDiyName) {
      els.inputDiyName.value = `致${ord.from}的特调`;
    }
  });
}

// Boot check: did a friend send us a Drink Order link (?order=...) or Served Drink (?serve=...) or Tasting Feedback (?fb=...)?
const SERVE_STAR_LABELS = {
  1: '1星 · 黑暗料理但心意满分',
  2: '2星 · 味道有点奇特，下次轻点倒',
  3: '3星 · 不错哦，微醺刚刚好',
  4: '4星 · 惊艳好喝，直追清吧水准',
  5: '5星 · 封神特调，立刻再给我调一杯！',
};
const SERVE_FEEDBACK_TAGS = [
  '颜值封神', '酸甜刚好', '直击灵魂', '微醺上头', '比酒吧还好喝', '驾车安心', '下次还点你',
];
const serveFbState = {
  served: null,
  stars: 5,
  tags: new Set(['颜值封神', '直击灵魂']),
  sipped: false,
};

function parseIncomingServeFromUrl() {
  try {
    const raw = new URLSearchParams(window.location.search).get('serve');
    if (!raw) return null;
    const d = decodeCheersPayload(raw);
    if (!d || !d.glass) return null;
    return {
      from: String(d.f || '好友').slice(0, 12),
      to: String(d.to || '你').slice(0, 12),
      orderPrompt: String(d.op || '').slice(0, 80),
      recipeName: String(d.rn || '专属特调').slice(0, 18),
      abv: String(d.abv || '0.0%'),
      glass: d.glass,
      hasFoam: !!d.fm,
      scoreText: String(d.sc || 'S'),
      layers: Array.isArray(d.l) ? d.l.map(([ingredient, amount]) => ({ ingredient, amount })) : [],
      garnishes: Array.isArray(d.g) ? d.g : [],
    };
  } catch {
    return null;
  }
}

function parseIncomingFeedbackFromUrl() {
  try {
    const raw = new URLSearchParams(window.location.search).get('fb');
    if (!raw) return null;
    const d = decodeCheersPayload(raw);
    if (!d || !d.s) return null;
    return {
      from: String(d.f || '好友').slice(0, 12),
      recipeName: String(d.rn || '特调').slice(0, 18),
      stars: Math.max(1, Math.min(5, Number(d.s) || 5)),
      tags: Array.isArray(d.tg) ? d.tg.slice(0, 5) : [],
      comment: String(d.c || '太好喝啦，谢谢你的专属特调！').slice(0, 80),
    };
  } catch {
    return null;
  }
}

function renderServeFeedbackControls() {
  if (els.serveStarRow) {
    els.serveStarRow.querySelectorAll('[data-star]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.star) <= serveFbState.stars);
    });
  }
  if (els.serveStarLabel) {
    els.serveStarLabel.textContent = SERVE_STAR_LABELS[serveFbState.stars] || '5星 · 封神特调';
  }
  if (els.serveTagsGrid) {
    els.serveTagsGrid.innerHTML = SERVE_FEEDBACK_TAGS.map(
      (tag) => `<button class="diy-chip ${serveFbState.tags.has(tag) ? 'active' : ''}" data-stag="${tag}" type="button">${tag}</button>`
    ).join('');
    els.serveTagsGrid.querySelectorAll('[data-stag]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tag = btn.dataset.stag;
        if (serveFbState.tags.has(tag)) serveFbState.tags.delete(tag);
        else serveFbState.tags.add(tag);
        sound.playTap();
        renderServeFeedbackControls();
      });
    });
  }
}

function openServedDrinkFeedback(served) {
  if (!served || !els.serveFeedbackModal) return;
  serveFbState.served = served;
  serveFbState.stars = 5;
  serveFbState.sipped = false;
  if (els.menuModal) els.menuModal.classList.add('hidden');

  // Render the friend's exact 3D drink live on the bar stage behind the modal!
  state.activeVessel = GLASSWARE[served.glass] ? served.glass : 'rocks';
  state.vesselLayers = served.layers.length ? served.layers : [{ ingredient: 'gin', amount: 45 }, { ingredient: 'tonic_water', amount: 90 }];
  state.hasFoam = !!served.hasFoam;
  state.garnishes = served.garnishes || [];
  state.step = 'complete';
  renderer.resetVesselParticles();
  if (!['coupe', 'margarita', 'martini'].includes(state.activeVessel)) {
    for (let i = 0; i < 5; i++) renderer.spawnIceCube(state.activeVessel, i);
  }
  els.hudName.textContent = served.recipeName;
  els.hudMeta.textContent = `由「${served.from}」为你亲手调制 · ${served.abv}`;

  if (els.serveModalTitle) els.serveModalTitle.textContent = `「${served.from}」端来一杯【${served.recipeName}】`;
  if (els.serveModalSub) els.serveModalSub.textContent = `调酒评级 ${served.scoreText} · ${served.abv} · 请品尝并回赠你的评价`;
  if (els.serveDrinkCard) {
    els.serveDrinkCard.innerHTML = served.orderPrompt
      ? `<strong>回应你的点单诉求：</strong>「${served.orderPrompt}」<br/>TA 已为你完成 3D 现调，点下方试喝并把你的品鉴反馈发回给 TA 吧！`
      : `「${served.from}」为你亲手调制了这杯【${served.recipeName}】，点下方试喝并给 TA 写一句微醺反馈！`;
  }
  if (els.serveSipStatus) els.serveSipStatus.textContent = '轻点试喝，感受冰块与香气';
  renderServeFeedbackControls();
  els.serveFeedbackModal.classList.remove('hidden');
}

function showReceivedFeedbackBanner(fb) {
  if (!fb || !els.feedbackReceivedBanner) return;
  if (els.fbRecvTitle) els.fbRecvTitle.textContent = `「${fb.from}」品鉴了你的【${fb.recipeName}】`;
  if (els.fbRecvStars) els.fbRecvStars.textContent = '★'.repeat(fb.stars) + '☆'.repeat(5 - fb.stars);
  if (els.fbRecvTags) {
    els.fbRecvTags.innerHTML = (fb.tags || []).map((t) => `<span>${t}</span>`).join('');
  }
  if (els.fbRecvComment) els.fbRecvComment.textContent = `「${fb.comment}」`;
  els.feedbackReceivedBanner.classList.remove('hidden');
}

function buildFeedbackSharePayload() {
  const s = serveFbState.served;
  const from = s?.to && s.to !== '你' ? s.to : (els.inputBartender?.value?.trim() || '点单好友');
  const comment = (els.inputServeComment?.value || SERVE_STAR_LABELS[serveFbState.stars]).trim();
  const payload = {
    f: from,
    rn: s?.recipeName || '专属特调',
    s: serveFbState.stars,
    tg: Array.from(serveFbState.tags),
    c: comment,
  };
  const base = `${window.location.origin}${window.location.pathname}`;
  return { url: `${base}?fb=${encodeCheersPayload(payload)}`, fb: { from, recipeName: payload.rn, stars: payload.s, tags: payload.tg, comment } };
}

if (els.serveStarRow) {
  els.serveStarRow.querySelectorAll('[data-star]').forEach((btn) => {
    btn.addEventListener('click', () => {
      serveFbState.stars = Number(btn.dataset.star) || 5;
      sound.playTap();
      renderServeFeedbackControls();
    });
  });
}
if (els.btnServeSip) {
  els.btnServeSip.addEventListener('click', () => {
    serveFbState.sipped = true;
    sound.playCrystalClink();
    sensors.haptic([18, 24, 14]);
    renderer.addAromaSparkles(0, 1.9, 14);
    if (els.serveSipStatus) {
      els.serveSipStatus.textContent = '已轻抿一口 · 冰爽香气在舌尖散开！';
    }
    showToast('Mmm… 冰爽顺滑，太对味了！');
  });
}
if (els.btnCloseServe) {
  els.btnCloseServe.addEventListener('click', () => els.serveFeedbackModal.classList.add('hidden'));
}
if (els.btnServeSendFb) {
  els.btnServeSendFb.addEventListener('click', async () => {
    const { url, fb } = buildFeedbackSharePayload();
    const starsStr = '★'.repeat(fb.stars);
    const tagsStr = fb.tags.length ? `[${fb.tags.join(' · ')}]` : '';
    const shareText = `「${fb.from}」刚品尝了你调的【${fb.recipeName}】并给出 ${starsStr} 好评 ${tagsStr}：「${fb.comment}」\n点击查收你的专属五星反馈卡：${url}`;
    sound.playSuccessChord();
    if (navigator.share) {
      try {
        await navigator.share({ title: `收到 ${fb.from} 的 ${fb.stars} 星品鉴反馈！`, text: shareText, url });
        showToast('品鉴反馈已发回给好友！');
        return;
      } catch (_) {}
    }
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('品鉴反馈链接已复制，快发微信夸夸 TA 吧！');
    } catch {
      window.prompt('复制以下品鉴反馈发给好友：', shareText);
    }
  });
}
if (els.btnServePreviewFb) {
  els.btnServePreviewFb.addEventListener('click', () => {
    const { fb } = buildFeedbackSharePayload();
    sound.playSuccessChord();
    if (els.serveFeedbackModal) els.serveFeedbackModal.classList.add('hidden');
    openMenuModal();
    showReceivedFeedbackBanner(fb);
    showToast('已切换为调酒好友视角，查收你的品鉴反馈卡！');
  });
}
if (els.btnServeCheersBack) {
  els.btnServeCheersBack.addEventListener('click', () => {
    const s = serveFbState.served;
    if (s) {
      state.incomingCheers = {
        from: s.from,
        msg: `我为你调了【${s.recipeName}】，你也调一杯跟我碰杯吧！`,
        recipeId: 'served',
        recipeName: s.recipeName,
        glass: s.glass,
        hasFoam: s.hasFoam,
        layers: s.layers,
      };
      if (els.cheersInviteBanner && els.cheersBannerText) {
        els.cheersBannerText.textContent = `「${s.from}」端来了【${s.recipeName}】— 再选一杯调完即可与 TA 3D 碰杯！`;
        els.cheersInviteBanner.classList.remove('hidden');
      }
    }
    if (els.serveFeedbackModal) els.serveFeedbackModal.classList.add('hidden');
    openMenuModal();
    sound.playTap();
  });
}
if (els.btnFbRecvClose) {
  els.btnFbRecvClose.addEventListener('click', () => {
    if (els.feedbackReceivedBanner) els.feedbackReceivedBanner.classList.add('hidden');
    sound.playTap();
  });
}
if (els.btnFbRecvAgain) {
  els.btnFbRecvAgain.addEventListener('click', () => {
    if (els.feedbackReceivedBanner) els.feedbackReceivedBanner.classList.add('hidden');
    openBespokeModal();
    sound.playTap();
  });
}

const bootOrder = parseIncomingOrderFromUrl();
if (bootOrder) {
  showIncomingOrderBanner(bootOrder);
}
const bootServe = parseIncomingServeFromUrl();
if (bootServe) {
  setTimeout(() => openServedDrinkFeedback(bootServe), 220);
}
const bootFb = parseIncomingFeedbackFromUrl();
if (bootFb) {
  showReceivedFeedbackBanner(bootFb);
}

if (els.diyMethodRow) {
  els.diyMethodRow.querySelectorAll('[data-dmethod]').forEach((btn) => {
    btn.addEventListener('click', () => {
      diyState.method = btn.dataset.dmethod;
      sound.playTap();
      renderDiyBuilder();
    });
  });
}
if (els.btnDiyFoam) {
  els.btnDiyFoam.addEventListener('click', () => {
    diyState.hasFoam = !diyState.hasFoam;
    sound.playTap();
    renderDiyBuilder();
  });
}
if (els.btnDiyReset) {
  els.btnDiyReset.addEventListener('click', () => {
    diyState.jiggerMap.clear();
    diyState.mixerMap.clear();
    diyState.garnishes.clear();
    diyState.hasFoam = false;
    if (els.inputDiyName) els.inputDiyName.value = '';
    sound.playTap();
    renderDiyBuilder();
  });
}
if (els.btnDiyStart) {
  els.btnDiyStart.addEventListener('click', () => {
    if (diyState.jiggerMap.size === 0 && diyState.mixerMap.size === 0) {
      showToast('请至少选择一种基酒或饮料哦');
      return;
    }
    const recipe = buildCustomRecipe({
      name: els.inputDiyName?.value || '',
      glass: diyState.glass,
      method: diyState.method,
      hasFoam: diyState.hasFoam,
      jiggerItems: Array.from(diyState.jiggerMap.entries()).map(([ingredient, amount]) => ({ ingredient, amount })),
      mixerItems: Array.from(diyState.mixerMap.entries()).map(([ingredient, amount]) => ({ ingredient, amount })),
      garnishes: Array.from(diyState.garnishes),
    });
    sound.playSnap();
    if (els.bespokeModal) els.bespokeModal.classList.add('hidden');
    if (els.menuModal) els.menuModal.classList.add('hidden');
    if (els.inputNote) els.inputNote.value = `「自创特调：${recipe.name}」`;
    startRecipe(recipe);
    showToast(`自定义特调「${recipe.name}」已开台！`);
  });
}

/* ============================================================
   Interactive Top-Down Latte Art Pouring Engine (Heart / Tulip / Rosetta / Freehand)
   ============================================================ */
let lattePouring = false;
let latteLastPt = null;

function initLatteArtCanvas() {
  const cv = els.latteArtCanvas;
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const w = cv.width;
  const h = cv.height;
  const cx = w / 2;
  const cy = h / 2;
  const r = w / 2;

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Rich golden-brown tiger-striped espresso crema base (or matcha crema for matcha latte!)
  const isMatcha = state.recipe?.id === 'matcha_espresso';
  const grad = ctx.createRadialGradient(cx - 24, cy - 28, 12, cx, cy, r);
  if (isMatcha) {
    grad.addColorStop(0, '#6a9641');
    grad.addColorStop(0.55, '#4b742c');
    grad.addColorStop(1, '#2b4718');
  } else {
    grad.addColorStop(0, '#a66838');
    grad.addColorStop(0.52, '#7b431e');
    grad.addColorStop(0.84, '#542910');
    grad.addColorStop(1, '#361808');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle organic espresso crema mottling
  for (let i = 0; i < 42; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const d = Math.sqrt(i / 42) * r * 0.88;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    const rad = 14 + (i % 7) * 5;
    const m = ctx.createRadialGradient(x, y, 1, x, y, rad);
    m.addColorStop(0, i % 2 === 0 ? 'rgba(210, 152, 92, 0.14)' : 'rgba(38, 16, 4, 0.16)');
    m.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = m;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (state.coffee) state.coffee.latteStrokes = 0;
  updateTelemetry();
}

function pourMilkBlob(ctx, x, y, radius, alpha = 0.86) {
  const g = ctx.createRadialGradient(x, y, radius * 0.12, x, y, radius);
  g.addColorStop(0, `rgba(252, 248, 240, ${alpha})`);
  g.addColorStop(0.68, `rgba(244, 236, 222, ${alpha * 0.88})`);
  g.addColorStop(1, 'rgba(240, 228, 208, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawMasterLatteArt(pattern = 'heart') {
  initLatteArtCanvas();
  const cv = els.latteArtCanvas;
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const w = cv.width;
  const cx = w / 2;
  const cy = w / 2;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, w / 2 - 4, 0, Math.PI * 2);
  ctx.clip();

  if (pattern === 'heart') {
    // Classic layered crema-ring heart
    ctx.fillStyle = '#f8f3ea';
    ctx.beginPath();
    ctx.moveTo(cx, cy + 96);
    ctx.bezierCurveTo(cx - 120, cy + 28, cx - 122, cy - 86, cx - 48, cy - 88);
    ctx.bezierCurveTo(cx - 12, cy - 88, cx, cy - 46, cx, cy - 40);
    ctx.bezierCurveTo(cx, cy - 46, cx + 12, cy - 88, cx + 48, cy - 88);
    ctx.bezierCurveTo(cx + 122, cy - 86, cx + 120, cy + 28, cx, cy + 96);
    ctx.closePath();
    ctx.shadowColor = 'rgba(248, 243, 234, 0.55)';
    ctx.shadowBlur = 10;
    ctx.fill();
    // Inner espresso pull-through ring
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(128, 68, 30, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 44);
    ctx.lineTo(cx, cy + 88);
    ctx.stroke();
  } else if (pattern === 'tulip') {
    // 4-tier stacked barista Tulip
    const tiers = [
      { y: cy + 54, rx: 92, ry: 44 },
      { y: cy + 6, rx: 76, ry: 38 },
      { y: cy - 38, rx: 58, ry: 32 },
      { y: cy - 76, rx: 38, ry: 26 },
    ];
    tiers.forEach((t) => {
      ctx.fillStyle = '#f8f3ea';
      ctx.beginPath();
      ctx.ellipse(cx, t.y, t.rx, t.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(116, 62, 26, 0.42)';
      ctx.beginPath();
      ctx.ellipse(cx, t.y - 12, t.rx * 0.72, t.ry * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    // Crisp pull-through stem
    ctx.strokeStyle = '#f8f3ea';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 92);
    ctx.lineTo(cx, cy + 108);
    ctx.stroke();
  } else {
    // Rosetta fern leaves + top heart
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const y = cy + 86 - t * 142;
      const spread = (1 - t * 0.72) * 98;
      const thick = 14 - t * 4;
      [-1, 1].forEach((side) => {
        ctx.fillStyle = '#f8f3ea';
        ctx.beginPath();
        ctx.moveTo(cx, y + 6);
        ctx.quadraticCurveTo(cx + side * spread * 0.65, y - 16, cx + side * spread, y + 12);
        ctx.quadraticCurveTo(cx + side * spread * 0.55, y + thick, cx, y + 12);
        ctx.closePath();
        ctx.fill();
      });
    }
    // Top mini heart crown
    ctx.fillStyle = '#f8f3ea';
    ctx.beginPath();
    ctx.arc(cx - 14, cy - 82, 16, 0, Math.PI * 2);
    ctx.arc(cx + 14, cy - 82, 16, 0, Math.PI * 2);
    ctx.fill();
    // Center vein pull-through
    ctx.strokeStyle = '#f8f3ea';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 94);
    ctx.lineTo(cx, cy + 104);
    ctx.stroke();
  }
  ctx.restore();
  if (state.coffee) state.coffee.latteStrokes = Math.max(3, (state.coffee.latteStrokes || 0) + 1);
  updateTelemetry();
  showToast('大师拉花已落杯 · 也可继续自由添笔');
}

if (els.latteArtCanvas) {
  const getCanvasPt = (e) => {
    const rect = els.latteArtCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * els.latteArtCanvas.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * els.latteArtCanvas.height,
    };
  };
  els.latteArtCanvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    lattePouring = true;
    latteLastPt = getCanvasPt(e);
    const ctx = els.latteArtCanvas.getContext('2d');
    pourMilkBlob(ctx, latteLastPt.x, latteLastPt.y, 26, 0.78);
    if (state.coffee) state.coffee.latteStrokes = (state.coffee.latteStrokes || 0) + 1;
    updateTelemetry();
  });
  els.latteArtCanvas.addEventListener('pointermove', (e) => {
    if (!lattePouring || !latteLastPt) return;
    e.preventDefault();
    const pt = getCanvasPt(e);
    const ctx = els.latteArtCanvas.getContext('2d');
    const dist = Math.hypot(pt.x - latteLastPt.x, pt.y - latteLastPt.y);
    const steps = Math.max(1, Math.ceil(dist / 6));
    const speedRadius = Math.max(10, Math.min(30, 28 - dist * 0.28));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = latteLastPt.x + (pt.x - latteLastPt.x) * t;
      const y = latteLastPt.y + (pt.y - latteLastPt.y) * t;
      pourMilkBlob(ctx, x, y, speedRadius, 0.56);
    }
    latteLastPt = pt;
  });
  const endLatte = () => {
    lattePouring = false;
    latteLastPt = null;
  };
  els.latteArtCanvas.addEventListener('pointerup', endLatte);
  els.latteArtCanvas.addEventListener('pointerleave', endLatte);
  els.latteArtCanvas.addEventListener('pointercancel', endLatte);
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

// Connect Mobile Accelerometer Shake via SensorManager (also triggers Cheers clink!)
sensors.onShakeImpulse = (dx, dy) => {
  if (state.step === 'shake') {
    applyShakeImpulse(dx * 3.5, dy * 3.5);
  } else if (state.step === 'cheers' && !renderer.cheersAnim?.active) {
    fireCheersClink();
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
  els.inputNote.value = pickDifferent(POETIC_NOTES, els.inputNote.value.trim());
  sound.playTap();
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

  // Barista Coffee Station Interactive Loops
  if (state.coffee) {
    const c = state.coffee;
    if (state.step === 'weigh' && c.isDosing && c.beansGrams < 22) {
      const prevInt = Math.floor(c.beansGrams * 2);
      c.beansGrams = Math.min(22, c.beansGrams + 5.8 * dt);
      if (Math.floor(c.beansGrams * 2) > prevInt) sound.playBeanDrop();
      const valEl = document.getElementById('cafe-weigh-val');
      const barEl = document.getElementById('cafe-weigh-bar');
      const nextBtn = document.getElementById('btn-cafe-weigh-next');
      if (valEl) valEl.textContent = `${c.beansGrams.toFixed(1)} g`;
      if (barEl) {
        barEl.style.width = `${Math.min(100, (c.beansGrams / 22) * 100)}%`;
        barEl.classList.toggle('over', c.beansGrams > 19.2);
      }
      if (nextBtn) nextBtn.disabled = c.beansGrams < 16.5;
      updateTelemetry();
    } else if (state.step === 'grind' && c.isGrinding && c.grindProgress < 100) {
      c.grindProgress = Math.min(100, c.grindProgress + 34 * dt);
      const valEl = document.getElementById('cafe-grind-val');
      const barEl = document.getElementById('cafe-grind-bar');
      if (valEl) valEl.textContent = `${Math.round(c.grindProgress)}%`;
      if (barEl) barEl.style.width = `${c.grindProgress}%`;
      updateTelemetry();
      if (c.grindProgress >= 100) {
        c.isGrinding = false;
        sound.stopGrind();
        showToast('研磨完成 · 蓬松细粉已落入手柄');
        setTimeout(() => enterStep('tamp'), 480);
      }
    } else if (state.step === 'tamp' && c.isTamping && c.tampProgress < 1) {
      c.tampProgress = Math.min(1, c.tampProgress + 0.65 * dt);
      const valEl = document.getElementById('cafe-tamp-val');
      const barEl = document.getElementById('cafe-tamp-bar');
      if (valEl) valEl.textContent = `${Math.round(c.tampProgress * 30)} lb`;
      if (barEl) barEl.style.width = `${c.tampProgress * 100}%`;
      updateTelemetry();
      if (c.tampProgress >= 1 && !c.tampClicked) {
        c.tampClicked = true;
        c.isTamping = false;
        sound.playTampClick();
        sensors.haptic([24, 30, 18]);
        showToast('30 lb 校准压粉完成 · 粉饼平整紧实');
        setTimeout(() => enterStep('extract'), 550);
      }
    } else if (state.step === 'extract' && c.isExtracting && c.extractProgress < 100) {
      c.extractProgress = Math.min(100, c.extractProgress + 24 * dt);
      c.extractBar = Math.min(9.0, c.extractBar + 12 * dt);
      const targetEsp = (state.recipe.jiggerSteps || []).find((s) => s.ingredient === 'espresso')?.amount || 36;
      let espLayer = state.vesselLayers.find((l) => l.ingredient === 'espresso');
      if (!espLayer) {
        espLayer = { ingredient: 'espresso', amount: 0 };
        state.vesselLayers.push(espLayer);
      }
      espLayer.amount = (c.extractProgress / 100) * targetEsp;
      const valEl = document.getElementById('cafe-extract-val');
      const barEl = document.getElementById('cafe-extract-bar');
      if (valEl) valEl.textContent = `${c.extractBar.toFixed(1)} Bar · ${Math.round((c.extractProgress / 100) * 36)}ml`;
      if (barEl) barEl.style.width = `${c.extractProgress}%`;
      updateTelemetry();
      if (c.extractProgress >= 100) {
        c.isExtracting = false;
        sound.stopExtract();
        showToast('9 Bar 萃取完成 · 黄金虎斑油脂呈现');
        const nextStep = state.stepsOrder[state.stepsOrder.indexOf('extract') + 1] || 'complete';
        setTimeout(() => enterStep(nextStep), 600);
      }
    } else if (state.step === 'steam' && c.isSteaming && c.steamTemp < 64) {
      const sweet01 = Math.max(0, 1 - Math.abs((c.steamDepth ?? 0.5) - 0.52) / 0.35);
      sound.updateSteam(sweet01);
      c.steamTemp = Math.min(64, c.steamTemp + 14.5 * dt);
      c.steamQualitySum += sweet01;
      c.steamTicks += 1;
      const valEl = document.getElementById('cafe-steam-val');
      const barEl = document.getElementById('cafe-steam-bar');
      if (valEl) valEl.textContent = `${Math.round(c.steamTemp)}°C / 62°C`;
      if (barEl) barEl.style.width = `${Math.min(100, ((c.steamTemp - 12) / 52) * 100)}%`;
      updateTelemetry();
      if (c.steamTemp >= 62) {
        c.isSteaming = false;
        sound.stopSteam();
        const avgQ = c.steamTicks ? c.steamQualitySum / c.steamTicks : 0.9;
        state.accuracyScores.push(Math.round(84 + avgQ * 16));
        showToast('62°C 丝绒微米奶泡就绪 · 进入拉花台！');
        setTimeout(() => enterStep('latte_art'), 550);
      }
    }
  }

  // Artisan Bakery Interactive Loops (Mix -> Knead -> Proof -> Bake)
  if (state.bakery) {
    const b = state.bakery;
    if (state.step === 'mix_dough' && b.isMixing && b.mixProgress < 100) {
      b.mixProgress = Math.min(100, b.mixProgress + 36 * dt);
      const v = document.getElementById('bake-mix-val');
      const bar = document.getElementById('bake-mix-bar');
      if (v) v.textContent = `${Math.round(b.mixProgress)}%`;
      if (bar) bar.style.width = `${b.mixProgress}%`;
      updateTelemetry();
      if (b.mixProgress >= 100) {
        b.isMixing = false;
        showToast('和面完成 · 移至胡桃木案板揉面');
        setTimeout(() => enterStep('knead'), 460);
      }
    } else if (state.step === 'knead' && b.isKneading && b.kneadProgress < 100) {
      const prevStep = Math.floor(b.kneadProgress / 20);
      b.kneadProgress = Math.min(100, b.kneadProgress + 30 * dt);
      if (Math.floor(b.kneadProgress / 20) > prevStep) sound.playDoughSquish();
      const v = document.getElementById('bake-knead-val');
      const bar = document.getElementById('bake-knead-bar');
      if (v) v.textContent = `${Math.round(b.kneadProgress)}%`;
      if (bar) bar.style.width = `${b.kneadProgress}%`;
      updateTelemetry();
      if (b.kneadProgress >= 100) {
        b.isKneading = false;
        showToast('揉出光滑手套膜 · 进入 28°C 温暖发酵');
        setTimeout(() => enterStep('proof'), 480);
      }
    } else if (state.step === 'proof' && b.isProofing && b.proofProgress < 100) {
      b.proofProgress = Math.min(100, b.proofProgress + 34 * dt);
      const v = document.getElementById('bake-proof-val');
      const bar = document.getElementById('bake-proof-bar');
      if (v) v.textContent = `${(1 + b.proofProgress / 100).toFixed(1)}x`;
      if (bar) bar.style.width = `${b.proofProgress}%`;
      updateTelemetry();
      if (b.proofProgress >= 100) {
        b.isProofing = false;
        showToast('面团已发酵至 2.0 倍饱满 · 开始割包！');
        setTimeout(() => enterStep('score'), 480);
      }
    } else if (state.step === 'bake' && b.isBaking && b.bakeProgress < 100) {
      b.bakeProgress = Math.min(100, b.bakeProgress + 22 * dt);
      const v = document.getElementById('bake-oven-val');
      const bar = document.getElementById('bake-oven-bar');
      if (v) v.textContent = `${b.bakeTemp}°C · ${Math.round(b.bakeProgress)}%`;
      if (bar) bar.style.width = `${b.bakeProgress}%`;
      updateTelemetry();
      if (b.bakeProgress >= 100) {
        b.isBaking = false;
        sound.stopOvenHum();
        sound.playOvenDing();
        sensors.haptic([24, 30, 24]);
        const diffT = Math.abs((b.bakeTemp || 210) - (state.recipe.targetTemp || 210));
        state.accuracyScores.push(Math.max(82, 100 - diffT));
        showToast('叮！金黄酥脆面包新鲜出炉，麦香四溢！');
        setTimeout(() => enterStep('complete'), 650);
      }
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

// Prevent default mobile long-press context menus / text selection on buttons & 3D canvas
window.addEventListener('contextmenu', (e) => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  e.preventDefault();
});
window.addEventListener('selectstart', (e) => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  e.preventDefault();
});

// Initialize scene and present the Luxury Cocktail Menu first so the guest chooses their drink!
startRecipe(RECIPES[0]);
openMenuModal();
requestAnimationFrame(tick);

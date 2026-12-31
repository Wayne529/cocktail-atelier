/**
 * Cocktail Atelier — Bespoke Mood-to-Cocktail Mixology Engine ("灵感特调")
 * Interprets the user's natural-language mood, story, color, flavor, or spirit prompt
 * and composes a genuine, balanced, 3D-playable craft cocktail recipe!
 */

import { INGREDIENTS, GLASSWARE, GARNISHES, mlToOz } from './recipes.js';

export const BESPOKE_PRESETS = [
  '刚加完班，想喝点酸甜解腻带气泡的',
  '今晚要开车，给我来一杯高颜值无酒精特调',
  '下午犯困，来一杯冰爽带果香的手作咖啡',
  '跨年夜浪漫星空，想要红蓝渐变梦幻一点',
  '想要一杯丝绒奶香的生椰或抹茶分层咖啡',
  '心情有点沉重，来一杯烈一点带微苦的深夜威士忌',
];

function hasAny(text, words) {
  return words.some((w) => text.includes(w));
}

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Composes a complete, balanced, 3D-playable recipe object from a user's prompt.
 */
export function composeBespokeRecipe(rawPrompt, variantSeed = 0, venueHint = 'bar') {
  const prompt = (rawPrompt || '').trim() || (venueHint === 'cafe' ? '午后犯困，给我来一杯清爽有层次的手作特调咖啡' : '今晚月色刚好，给我一杯温柔的微醺特调');
  const lower = prompt.toLowerCase();
  const h = hashStr(prompt) + variantSeed * 31;

  // -1. Detect Café / Handcrafted Coffee request ("咖啡 / 拿铁 / 美式 / Dirty / 抹茶 / 提神")
  const wantCoffee =
    venueHint === 'cafe' ||
    hasAny(lower, ['咖啡', '拿铁', '美式', 'dirty', '脏咖啡', '浓缩', '冷萃', '生椰', '抹茶', '燕麦', '早c', '犯困', '提神', 'coffee', 'latte', 'espresso']);

  if (wantCoffee) {
    const wantCoconut = hasAny(lower, ['椰', '海岛', '热带']);
    const wantMatcha = hasAny(lower, ['抹茶', '绿', '京都', '茶']);
    const wantOrange = hasAny(lower, ['橙', '橘', '果香', '维c', '酸甜', '日落']);
    const wantTonic = hasAny(lower, ['气泡', '汤力', '爽', '解腻', '青柠', '草本']);
    const wantShake = hasAny(lower, ['摇', '泡沫', '绵密', '浓', '烈', '黑咖', '纯', '美式']);
    const wantOat = hasAny(lower, ['燕麦', '低脂', '谷物']);
    const wantSweet = hasAny(lower, ['甜', '焦糖', '温柔', '奶', '丝绒', '拿铁']);

    let method = 'build';
    let methodLabel = '分层特调 Café';
    let glass = 'rocks';
    let hasFoam = false;
    const jiggerSteps = [];
    const mixerSteps = [];
    const garnishes = [];

    if (wantMatcha) {
      glass = 'hurricane';
      methodLabel = '三色分层 Café';
      jiggerSteps.push({ ingredient: 'simple_syrup', amount: 15 });
      jiggerSteps.push({ ingredient: 'matcha_shot', amount: 30 });
      jiggerSteps.push({ ingredient: 'espresso', amount: 30 });
      mixerSteps.push({ ingredient: wantCoconut ? 'coconut_milk' : 'oat_milk', amount: 95 });
      garnishes.push('mint_sprig');
    } else if (wantOrange) {
      glass = 'poco';
      methodLabel = '果咖分层 Café';
      jiggerSteps.push({ ingredient: 'espresso', amount: 40 });
      mixerSteps.push({ ingredient: 'orange_juice', amount: 110 });
      garnishes.push('orange_twist');
    } else if (wantTonic) {
      glass = 'copa';
      methodLabel = '气泡特调 Café';
      jiggerSteps.push({ ingredient: 'lime_juice', amount: 10 });
      jiggerSteps.push({ ingredient: 'espresso', amount: 35 });
      mixerSteps.push({ ingredient: 'tonic_water', amount: 115 });
      garnishes.push('lime_wheel', 'rosemary');
    } else if (wantShake && !wantSweet && !wantCoconut) {
      method = 'shake';
      methodLabel = '意式手摇 Shake';
      glass = 'coupe';
      hasFoam = true;
      jiggerSteps.push({ ingredient: 'espresso', amount: 50 });
      jiggerSteps.push({ ingredient: 'cold_brew', amount: 25 });
      jiggerSteps.push({ ingredient: 'simple_syrup', amount: 15 });
      garnishes.push('orange_twist');
    } else if (wantCoconut) {
      glass = 'highball';
      methodLabel = '生椰奶咖 Café';
      jiggerSteps.push({ ingredient: 'caramel_syrup', amount: 15 });
      jiggerSteps.push({ ingredient: 'espresso', amount: 35 });
      mixerSteps.push({ ingredient: 'coconut_milk', amount: 115 });
      garnishes.push('mint_sprig');
    } else {
      glass = wantOat ? 'highball' : 'rocks';
      methodLabel = '瀑布分层 Dirty';
      if (wantSweet) jiggerSteps.push({ ingredient: 'caramel_syrup', amount: 12 });
      jiggerSteps.push({ ingredient: 'espresso', amount: 40 });
      mixerSteps.push({ ingredient: wantOat ? 'oat_milk' : 'fresh_milk', amount: 110 });
    }

    const cPrefixes = wantMatcha
      ? ['京都', '翠影', '宇治']
      : wantOrange
      ? ['晨光', '橘韵', '日出']
      : wantTonic
      ? ['星泡', '清风', '琥珀']
      : wantCoconut
      ? ['海屿', '椰雾', '云朵']
      : ['焦糖', '丝绒', '午后', '深烘'];
    const cSuffixes = wantShake ? ['摇晃冰咖', '手摇浓缩'] : wantTonic ? ['气泡美式', '汤力特调'] : wantOrange ? ['鲜橙特调', '果香美式'] : ['Dirty', '手冲拿铁', '特调奶咖'];
    const name = `${cPrefixes[h % cPrefixes.length]}${cSuffixes[(h >> 2) % cSuffixes.length]}`;
    const en = wantMatcha ? 'Uji Velvet Fusion' : wantOrange ? 'Citrus Dawn Espresso' : wantTonic ? 'Sparkling Espresso Tonic' : wantShake ? 'Atelier Shakerato' : 'Signature Craft Latte';
    const glassName = GLASSWARE[glass]?.name || '水晶杯';
    const allSteps = [...jiggerSteps, ...mixerSteps];
    return {
      id: `bespoke_cafe_${h % 10000}`,
      no: 'CAFÉ BESPOKE',
      venue: 'cafe',
      isBespoke: true,
      nonAlcoholic: true,
      userPrompt: prompt,
      name,
      en,
      image: './assets/coffee/dirty_coffee.jpg',
      origin: 'L’ATELIER DU CAFÉ · 专属手作咖啡',
      baseSpirit: '现萃意式浓缩 · 0.0% ABV',
      tastingNotes: [wantMatcha ? '宇治抹茶' : wantOrange ? '鲜榨甜橙' : wantTonic ? '气泡汤力' : '意式深烘', wantCoconut ? '厚椰乳' : wantOat ? '燕麦奶' : '丝绒油脂', '手作特调'],
      tagline: `献给此刻的你：「${prompt.slice(0, 26)}${prompt.length > 26 ? '…' : ''}」`,
      difficulty: '咖啡特调',
      abvEstimate: '0.0%',
      method,
      methodLabel,
      glass,
      targetIce: glass === 'rocks' ? 4 : 6,
      hasFoam,
      flavor: { sweet: wantSweet || wantCoconut || wantOrange ? 4 : 2, sour: wantOrange || wantTonic ? 4 : 1, strong: wantShake ? 5 : 3, refresh: wantTonic || wantOrange ? 5 : 4 },
      jiggerSteps,
      mixerSteps,
      recommendedGarnishes: garnishes,
      tutorial: [
        `咖啡灵感：「${prompt}」— 选用 ${glassName} 呈现本款特调风味。`,
        ...allSteps.map((s) => `精准量取 ${INGREDIENTS[s.ingredient]?.name} ${s.amount}ml (${mlToOz(s.amount)}oz)。`),
        method === 'shake'
          ? '加入饱满冰块大力摇和 6 秒，打出天鹅绒般绵密的浓缩咖啡泡沫。'
          : '紧贴冰块缓注浓缩咖啡，静赏深棕油脂与基底交织出的绝美分层。',
      ],
      bartenderTip: `这杯「${name}」是专为你的此刻状态定制的精品特调咖啡，0% 酒精，随时提神享受手作仪式感。`,
    };
  }

  // 0. Detect Zero-Proof / Driving-Safe request ("无酒精 / 开车 / 0度")
  const wantZero = hasAny(lower, ['无酒精', '不含酒精', '零度', '0度', '开车', '驾车', '代驾', '不喝酒', '戒酒', 'mocktail', 'zero', '软饮']);

  // 1. Detect explicit spirit or mood-driven spirit choice
  let spirit = 'gin';
  if (hasAny(lower, ['威士忌', '波本', 'whiskey', 'bourbon', '木质', '烟熏', '沉重', '冷静', '孤独', '冬', '雪', '暖'])) {
    spirit = 'bourbon';
  } else if (hasAny(lower, ['朗姆', 'rum', '薄荷', '热带', '海岛', '夏日', '假期', '轻松'])) {
    spirit = 'white_rum';
  } else if (hasAny(lower, ['龙舌兰', 'tequila', '盐', '日落', '热烈', '派对', '墨西哥'])) {
    spirit = 'tequila';
  } else if (hasAny(lower, ['伏特加', 'vodka', '纯粹', '星空', '霓虹', '蓝', '紫', '赛博', '极光', '彩虹'])) {
    spirit = 'vodka';
  } else if (hasAny(lower, ['金酒', 'gin', '杜松子', '草本', '森林', '雨', '清醒', '迷迭香', '马天尼'])) {
    spirit = 'gin';
  } else {
    const pool = ['gin', 'bourbon', 'white_rum', 'tequila', 'vodka'];
    spirit = pool[h % pool.length];
  }

  // 2. Detect color & layering intentions
  const wantBlue = hasAny(lower, ['蓝', '海', '冰', '星空', '极光', '海洋', '梦', '霓虹', '赛博', 'blue']);
  const wantRed = hasAny(lower, ['红', '玫', '爱', '恋', '浪漫', '石榴', '夕阳', '晚霞', '热烈', '跨年', '圣诞', 'red', '紫']);
  const wantRainbow = hasAny(lower, ['彩虹', '多彩', '绚丽', '庆典', '生日', 'rainbow']);
  const wantSunset = hasAny(lower, ['日落', '日出', '橙', '橘', '黄昏', '暖阳', '橘子', '果香']);
  const wantBitter = hasAny(lower, ['苦', '失恋', '沉重', '清醒', '大人', '微苦', '金巴利', '内格罗尼']);
  const wantStrong = hasAny(lower, ['烈', '高度', '上头', '买醉', '浓', '纯饮', '马天尼', '劲']);
  const wantLight = hasAny(lower, ['低度', '微醺', '好入口', '甜', '小甜水', '女生', '温柔', '轻盈']);
  const wantSour = hasAny(lower, ['酸', '解腻', '加班', '提神', '清爽', '柠檬', '青柠']);
  const wantFizz = hasAny(lower, ['气泡', '苏打', '汤力', '爽', '解腻', '夏日', '夏', '海边', '跨年', '派对']);

  // 3. Determine bartending method & glassware
  let method = 'shake';
  let methodLabel = '摇和法 Shake';
  let glass = 'coupe';
  let hasFoam = false;

  if (wantRainbow || (wantBlue && wantRed)) {
    method = 'build';
    methodLabel = wantRainbow ? '彩虹分层 Rainbow' : '红蓝分层 Layer';
    glass = wantRainbow ? 'hurricane' : 'flute';
  } else if (wantBlue || wantSunset || wantFizz) {
    method = 'build';
    methodLabel = wantSunset ? '渐变直调 Layer' : '直调法 Build';
    glass = wantBlue ? 'hurricane' : wantSunset ? 'poco' : spirit === 'gin' ? 'copa' : 'highball';
  } else if (wantBitter || (wantStrong && !wantSour)) {
    method = 'stir';
    methodLabel = '搅拌法 Stir';
    glass = spirit === 'gin' && !wantBitter ? 'martini' : 'rocks';
  } else {
    method = 'shake';
    methodLabel = '摇和法 Shake';
    glass = spirit === 'bourbon' ? 'rocks' : spirit === 'tequila' ? 'margarita' : (h % 2 === 0 ? 'coupe' : 'martini');
    hasFoam = spirit === 'bourbon' || hasAny(lower, ['奶泡', '绵密', '温柔', '云朵']);
  }

  // 4. Craft balanced real-world ml formula (jiggerSteps + mixerSteps)
  const jiggerSteps = [];
  const mixerSteps = [];

  if (wantZero) {
    method = wantBitter ? 'stir' : 'build';
    methodLabel = wantSunset || (wantBlue && wantRed) ? '无酒精渐变 Zero' : wantBitter ? '无酒精搅拌 Zero' : '无酒精直调 Zero';
    glass = wantBlue ? 'hurricane' : wantSunset ? 'poco' : wantBitter ? 'rocks' : wantFizz ? 'copa' : 'highball';
    hasFoam = false;
    if (wantBlue && wantRed) {
      jiggerSteps.push({ ingredient: 'lemon_juice', amount: 20 });
      jiggerSteps.push({ ingredient: 'blue_curacao_syrup', amount: 25 });
      mixerSteps.push({ ingredient: 'soda_water', amount: 85 });
      mixerSteps.push({ ingredient: 'grenadine', amount: 20 });
    } else if (wantBlue) {
      jiggerSteps.push({ ingredient: 'blue_curacao_syrup', amount: 25 });
      jiggerSteps.push({ ingredient: 'lemon_juice', amount: 25 });
      mixerSteps.push({ ingredient: 'soda_water', amount: 100 });
    } else if (wantSunset) {
      jiggerSteps.push({ ingredient: 'lemon_juice', amount: 15 });
      mixerSteps.push({ ingredient: 'ginger_beer', amount: 100 });
      mixerSteps.push({ ingredient: 'grenadine', amount: 20 });
    } else if (wantBitter || wantRed) {
      jiggerSteps.push({ ingredient: 'elderflower_syrup', amount: 20 });
      jiggerSteps.push({ ingredient: 'lemon_juice', amount: 15 });
      mixerSteps.push({ ingredient: 'hibiscus_tea', amount: 75 });
      mixerSteps.push({ ingredient: 'soda_water', amount: 45 });
    } else {
      jiggerSteps.push({ ingredient: 'elderflower_syrup', amount: 25 });
      jiggerSteps.push({ ingredient: 'lime_juice', amount: 20 });
      mixerSteps.push({ ingredient: wantFizz ? 'tonic_water' : 'soda_water', amount: 105 });
    }
  } else {
  const spiritMl = wantStrong ? 60 : wantLight ? 35 : 45;
  jiggerSteps.push({ ingredient: spirit, amount: spiritMl });

  if (wantRainbow) {
    jiggerSteps.push({ ingredient: 'lime_juice', amount: 20 });
    jiggerSteps.push({ ingredient: 'blue_curacao', amount: 25 });
    mixerSteps.push({ ingredient: 'orange_juice', amount: 60 });
    mixerSteps.push({ ingredient: 'grenadine', amount: 20 });
  } else if (wantBlue && wantRed) {
    jiggerSteps.push({ ingredient: 'lemon_juice', amount: 20 });
    jiggerSteps.push({ ingredient: 'blue_curacao', amount: 25 });
    mixerSteps.push({ ingredient: 'soda_water', amount: 55 });
    mixerSteps.push({ ingredient: 'grenadine', amount: 20 });
  } else if (wantBlue) {
    jiggerSteps.push({ ingredient: 'blue_curacao', amount: 25 });
    jiggerSteps.push({ ingredient: 'lemon_juice', amount: wantSour ? 25 : 20 });
    mixerSteps.push({ ingredient: 'soda_water', amount: 70 });
  } else if (wantBitter) {
    jiggerSteps.push({ ingredient: 'campari', amount: 25 });
    jiggerSteps.push({ ingredient: 'sweet_vermouth', amount: 25 });
  } else if (method === 'stir') {
    jiggerSteps.push({ ingredient: spirit === 'bourbon' ? 'sweet_vermouth' : 'dry_vermouth', amount: 20 });
    if (wantLight) jiggerSteps.push({ ingredient: 'cointreau', amount: 15 });
  } else if (wantSunset) {
    if (wantSour) jiggerSteps.push({ ingredient: 'lemon_juice', amount: 15 });
    mixerSteps.push({ ingredient: 'orange_juice', amount: 85 });
    mixerSteps.push({ ingredient: 'grenadine', amount: 15 });
  } else if (method === 'build') {
    const citrus = spirit === 'white_rum' || spirit === 'tequila' ? 'lime_juice' : 'lemon_juice';
    jiggerSteps.push({ ingredient: citrus, amount: wantSour ? 25 : 20 });
    if (wantLight || !wantStrong) jiggerSteps.push({ ingredient: 'simple_syrup', amount: wantLight ? 20 : 15 });
    mixerSteps.push({ ingredient: spirit === 'gin' ? 'tonic_water' : 'soda_water', amount: 80 });
  } else {
    // Classic sour / daisy shaken balance
    const citrus = spirit === 'tequila' || spirit === 'white_rum' ? 'lime_juice' : 'lemon_juice';
    jiggerSteps.push({ ingredient: citrus, amount: wantSour ? 30 : 25 });
    jiggerSteps.push({ ingredient: spirit === 'tequila' ? 'cointreau' : 'simple_syrup', amount: wantLight ? 25 : 20 });
    if (wantRed) mixerSteps.push({ ingredient: 'grenadine', amount: 10 });
  }
  }

  // 5. Pick matching 3D Blender garnishes
  const garnishes = [];
  if (glass === 'margarita' || hasAny(lower, ['盐', '海'])) garnishes.push('salt_rim');
  if (hasAny(lower, ['薄荷', '夏', '清爽', '绿']) || spirit === 'white_rum') garnishes.push('mint_sprig');
  if (hasAny(lower, ['迷迭香', '森林', '草本', '圣诞', '冬']) || spirit === 'gin') garnishes.push('rosemary');
  if (hasAny(lower, ['樱桃', '甜', '红', '浪漫', '跨年', '生日']) || wantRed || wantBlue) garnishes.push('cherry');
  if (hasAny(lower, ['橙', '暖', '日落', '威士忌', '苦']) || spirit === 'bourbon') garnishes.push('orange_twist');
  if (garnishes.length < 2) garnishes.push('lime_wheel');
  const recommendedGarnishes = Array.from(new Set(garnishes)).slice(0, 2);

  // 6. Compose poetic bespoke Chinese + English name & Tasting Notes
  const prefixes = wantRainbow
    ? ['极光', '霓虹', '星河', '盛夏']
    : wantBlue && wantRed
    ? ['星海', '暮紫', '霓虹', '跨夜']
    : wantBlue
    ? ['深海', '蔚蓝', '冰屿', '月海']
    : wantSunset
    ? ['落日', '琥珀', '晚霞', '橘光']
    : wantBitter
    ? ['午夜', '烟熏', '暗涌', '孤影']
    : wantFizz
    ? ['微风', '星泡', '初夏', '清露']
    : ['琥珀', '柔光', '月色', '丝绒'];

  const suffixes = wantRainbow
    ? ['幻想曲', '巡游', '交响']
    : wantBlue && wantRed
    ? ['夜未央', '微醺梦', '星尘']
    : wantBlue
    ? ['泻湖', '潮汐', '蓝调']
    : wantSunset
    ? ['余晖', '慢舞', '微醺']
    : wantBitter
    ? ['回响', '独白', '诗行']
    : wantFizz
    ? ['气泡诗', '苏打梦', '清风']
    : ['手记', '私酿', '夜曲'];

  const enAdj = wantBlue ? 'Azure' : wantRed ? 'Crimson' : wantSunset ? 'Amber' : wantBitter ? 'Velvet' : wantFizz ? 'Breeze' : 'Nocturne';
  const enNoun = ['Atelier', 'Reverie', 'Sonnet', 'Mirage', 'Solace', 'Nocturne'][(h + 2) % 6];
  const name = `${prefixes[h % prefixes.length]}${suffixes[(h >> 2) % suffixes.length]}`;
  const en = `${enAdj} ${enNoun}`;

  const totalMl = [...jiggerSteps, ...mixerSteps].reduce((s, x) => s + x.amount, 0);
  const alcMl = [...jiggerSteps, ...mixerSteps].reduce((s, x) => s + x.amount * ((INGREDIENTS[x.ingredient]?.abv || 0) / 100), 0);
  const abv = wantZero ? 0 : Math.max(6, Math.min(34, Math.round((alcMl / Math.max(1, totalMl)) * 100)));

  const flavor = {
    sweet: wantLight || wantSunset || wantRainbow ? 4 : wantBitter || wantStrong ? 2 : 3,
    sour: wantSour ? 5 : method === 'stir' ? 1 : 3,
    strong: wantZero ? 1 : wantStrong || method === 'stir' ? 5 : wantLight ? 2 : 3,
    refresh: wantZero || wantFizz || wantBlue || wantSour ? 5 : method === 'stir' ? 2 : 4,
  };

  const tastingNotes = [
    wantZero ? '0.0% 驾车友好' : (INGREDIENTS[spirit]?.name || '精酿基酒'),
    wantFizz ? '绵密气泡' : wantBlue ? '湛蓝柑橘' : wantBitter ? '草本微苦' : wantSour ? '鲜柠解腻' : '柔润平衡',
    GARNISHES[recommendedGarnishes[0]]?.name || '手调定制',
  ];

  const glassName = GLASSWARE[glass]?.name || '水晶杯';
  const allSteps = [...jiggerSteps, ...mixerSteps];
  const tutorial = [
    `灵感来源：「${prompt}」— 选用 ${glassName} 承载本款定制风味。`,
    ...allSteps.map((s) => `精准量取 ${INGREDIENTS[s.ingredient]?.name} ${s.amount}ml (${mlToOz(s.amount)}oz)。`),
    method === 'shake'
      ? '加入饱满老冰大力摇和 6 秒至壶身凝霜，充分乳化融合后滤冰注入。'
      : method === 'stir'
      ? '沿杯壁轻柔画圈搅拌至极致冰冽顺滑，锁住烈酒醇厚层次。'
      : '沿冰块缓注分层，呈现自然通透的渐变色泽与细腻口感。',
    `最后以 ${recommendedGarnishes.map((g) => GARNISHES[g]?.name).join(' + ')} 点缀收尾。`,
  ];

  return {
    id: `bespoke_${h % 10000}`,
    no: wantZero ? '0% BESPOKE' : 'BESPOKE',
    isBespoke: true,
    nonAlcoholic: wantZero,
    userPrompt: prompt,
    name: wantZero ? `${name} · 0度` : name,
    en: wantZero ? `${en} (Zero-Proof)` : en,
    image: './assets/cocktails/whiskey_sour.jpg?v=vertical2',
    origin: wantZero ? '0.0% ABV · 驾车友好 · 灵感特调' : '为你定制 · 灵感特调',
    baseSpirit: wantZero ? '无酒精风味基底' : (INGREDIENTS[spirit]?.name || '精酿基酒'),
    tastingNotes,
    tagline: `献给此刻的你：「${prompt.slice(0, 26)}${prompt.length > 26 ? '…' : ''}」`,
    difficulty: wantZero ? '驾车友好' : '专属特调',
    abvEstimate: wantZero ? '0.0%' : `${abv}%`,
    method,
    methodLabel,
    glass,
    targetIce: glass === 'rocks' ? 5 : 6,
    hasFoam,
    flavor,
    jiggerSteps,
    mixerSteps,
    recommendedGarnishes,
    tutorial,
    bartenderTip: wantZero
      ? `这杯「${name} · 0度」全程零酒精（0.0% ABV），开车赴约也能从容享受酒吧级风味与仪式感。`
      : `这杯「${name}」是专为你的此刻情绪定制的平衡比例（ABV 约 ${abv}%），按步骤慢调即可还原专属微醺。`,
  };
}

/**
 * Builds a complete 3D-playable recipe from user's manual DIY selections
 * (freely chosen spirits/liqueurs/citrus, mixers/drinks, garnishes, glassware & method).
 */
export function buildCustomRecipe({
  name = '',
  glass = 'rocks',
  method = 'build',
  hasFoam = false,
  jiggerItems = [],
  mixerItems = [],
  garnishes = [],
}) {
  const validJigger = jiggerItems
    .filter((x) => INGREDIENTS[x.ingredient] && x.amount > 0)
    .map((x) => ({ ingredient: x.ingredient, amount: Math.round(x.amount) }));
  const validMixer = mixerItems
    .filter((x) => INGREDIENTS[x.ingredient] && x.amount > 0)
    .map((x) => ({ ingredient: x.ingredient, amount: Math.round(x.amount) }));

  // Ensure at least one jigger step so the 3D bartending pipeline runs smoothly
  if (validJigger.length === 0 && validMixer.length > 0) {
    validJigger.push(validMixer.shift());
  }
  if (validJigger.length === 0) {
    validJigger.push({ ingredient: 'gin', amount: 45 }, { ingredient: 'lime_juice', amount: 20 });
    validMixer.push({ ingredient: 'tonic_water', amount: 90 });
  }

  const allSteps = [...validJigger, ...validMixer];
  const totalMl = allSteps.reduce((s, x) => s + x.amount, 0);
  const alcMl = allSteps.reduce((s, x) => s + x.amount * ((INGREDIENTS[x.ingredient]?.abv || 0) / 100), 0);
  const abv = totalMl > 0 ? Math.round((alcMl / totalMl) * 100) : 0;
  const nonAlcoholic = alcMl < 0.01;
  const isCoffee = allSteps.some((s) => ['espresso', 'cold_brew'].includes(s.ingredient));

  const cleanGlass = GLASSWARE[glass] ? glass : 'rocks';
  const cleanMethod = ['shake', 'stir', 'build'].includes(method) ? method : 'build';
  const methodLabel =
    cleanMethod === 'shake' ? '自由摇和 Shake' : cleanMethod === 'stir' ? '自由搅拌 Stir' : '自由直调 Build';
  const cleanGarnishes = garnishes.filter((g) => GARNISHES[g]);

  const primaryIng = INGREDIENTS[validJigger[0].ingredient];
  const finalName =
    name.trim() ||
    (nonAlcoholic
      ? isCoffee
        ? '主理人自创特调咖啡'
        : '主理人零度自由特调'
      : `${primaryIng?.name?.slice(0, 2) || '微醺'}自由私酿`);

  const hasCitrus = allSteps.some((s) => INGREDIENTS[s.ingredient]?.category === 'citrus');
  const hasSyrup = allSteps.some((s) => ['syrup', 'mixer'].includes(INGREDIENTS[s.ingredient]?.category) && ['simple_syrup', 'grenadine', 'elderflower_syrup', 'caramel_syrup', 'orange_juice'].includes(s.ingredient));
  const hasFizz = allSteps.some((s) => INGREDIENTS[s.ingredient]?.carbonated);

  return {
    id: `diy_${Date.now().toString(36)}`,
    no: nonAlcoholic ? '0% DIY' : 'CUSTOM DIY',
    isBespoke: true,
    nonAlcoholic,
    userPrompt: `自由配方：${allSteps.map((s) => `${INGREDIENTS[s.ingredient]?.name} ${s.amount}ml`).join(' + ')}`,
    name: finalName,
    en: nonAlcoholic ? 'Zero-Proof House Creation' : 'Bespoke House Creation',
    image: isCoffee ? './assets/coffee/dirty_coffee.jpg' : './assets/cocktails/whiskey_sour.jpg?v=vertical2',
    origin: nonAlcoholic ? '0.0% ABV · 驾车友好 · 自由 DIY 特调' : 'L’ATELIER · 自由 DIY 特调',
    baseSpirit: primaryIng?.name || '自由搭配',
    tastingNotes: [
      primaryIng?.name || '自由基底',
      hasFizz ? '清爽气泡' : hasCitrus ? '明快酸甜' : '醇厚平衡',
      nonAlcoholic ? '0.0% 零酒精' : `ABV 约 ${abv}%`,
    ],
    tagline: `由你亲手搭配的专属配方（共 ${totalMl}ml · ${nonAlcoholic ? '0.0% 零酒精' : `ABV 约 ${abv}%`}）`,
    difficulty: '自由创作',
    abvEstimate: nonAlcoholic ? '0.0%' : `${abv}%`,
    method: cleanMethod,
    methodLabel,
    glass: cleanGlass,
    targetIce: cleanGlass === 'rocks' ? 5 : 6,
    hasFoam: !!hasFoam,
    flavor: {
      sweet: hasSyrup ? 4 : 2,
      sour: hasCitrus ? 4 : 1,
      strong: nonAlcoholic ? 1 : Math.min(5, Math.max(2, Math.round(abv / 7))),
      refresh: hasFizz || hasCitrus ? 5 : 3,
    },
    jiggerSteps: validJigger,
    mixerSteps: validMixer,
    recommendedGarnishes: cleanGarnishes.length ? cleanGarnishes : ['lime_wheel'],
    tutorial: [
      `自由特调「${finalName}」— 选用 ${GLASSWARE[cleanGlass].name}，${methodLabel}。`,
      ...allSteps.map((s) => `量取 ${INGREDIENTS[s.ingredient]?.name} ${s.amount}ml (${mlToOz(s.amount)}oz)。`),
      cleanGarnishes.length
        ? `最后饰以 ${cleanGarnishes.map((g) => GARNISHES[g]?.name).join(' + ')} 完成出品。`
        : '完成后即可 360° 赏鉴、邀友干杯或生成专属手记海报。',
    ],
    bartenderTip: `这是一杯完全由你定义的「${finalName}」，总容量 ${totalMl}ml，${nonAlcoholic ? '全程 0.0% 酒精，驾车也能安心享用。' : `预估酒精度约 ${abv}%。`}`,
  };
}

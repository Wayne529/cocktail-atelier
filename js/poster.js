/**
 * Cocktail Atelier — Collector's Edition 1080x1920 Editorial Share Poster Generator
 * Produces a 9:16 magazine-grade WeChat Moments / Story poster with:
 * - Organic 35mm fine paper/film grain texture
 * - Exact live 3D cocktail snapshot with architectural Sommelier Grade Seal
 * - Chinese/English editorial typography, provenance origin & tasting note pills
 * - 2-column Recipe Archive (ml/oz) + 4-axis Flavor Profile & Craft Metrics
 * - Bartender Tip & Collector's Signature Footer
 */

import { INGREDIENTS, GLASSWARE, GARNISHES, mlToOz } from './recipes.js';

export function generateMomentsPoster({
  stageCanvas,
  recipe,
  scoreData,
  bartenderName = '主理人',
  customNote = '',
  cheersInfo = null,
}) {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const HAND_DISPLAY = '"Ma Shan Zheng", "HanziPen SC", "Xingkai SC", "Kaiti SC", "STKaiti", cursive';
  const HAND_BODY = '"Long Cang", "Ma Shan Zheng", "HanziPen SC", "Kaiti SC", "STKaiti", cursive';

  const score = scoreData || {
    rank: 'S',
    total: 95,
    accuracy: 96,
    chill: 98,
    garnishBonus: 95,
    title: '深夜微醺风味匠人',
  };

  // 1. Deep warm espresso-obsidian editorial paper backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#181512');
  bg.addColorStop(0.42, '#110f0d');
  bg.addColorStop(1, '#171411');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle warm candlelit radial aura behind the hero cocktail photo
  const glow = ctx.createRadialGradient(W * 0.5, 580, 40, W * 0.5, 580, 560);
  glow.addColorStop(0, 'rgba(203, 180, 146, 0.14)');
  glow.addColorStop(0.65, 'rgba(180, 148, 108, 0.04)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 1180);

  // Subtle organic 35mm fine paper grain (lightweight deterministic dots)
  ctx.save();
  ctx.fillStyle = 'rgba(255, 248, 236, 0.024)';
  for (let i = 0; i < 900; i++) {
    const gx = (i * 419 + 73) % W;
    const gy = (i * 757 + 131) % H;
    ctx.fillRect(gx, gy, 1.5, 1.5);
  }
  ctx.restore();

  // Outer architectural champagne double hairline frame
  ctx.strokeStyle = 'rgba(212, 192, 160, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(44, 44, W - 88, H - 88);
  ctx.strokeStyle = 'rgba(212, 192, 160, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(56, 56, W - 112, H - 112);

  // 2. Editorial Magazine Masthead
  const padX = 92;
  const now = new Date();
  const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#d4c0a0';
  ctx.font = '500 22px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('L’ATELIER DU BAR', padX, 116);

  ctx.fillStyle = 'rgba(232, 223, 208, 0.54)';
  ctx.font = `400 24px ${HAND_BODY}`;
  ctx.fillText(cheersInfo ? `微醺手记 · ${cheersInfo.badge || '今夜干杯纪念'}` : '微醺手记 · 深夜特调档案', padX, 150);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#e5d8c3';
  ctx.font = '500 22px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(recipe.no || 'NO. 01', W - padX, 116);

  ctx.fillStyle = 'rgba(232, 223, 208, 0.5)';
  ctx.font = '400 18px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`${dateStr}  ·  ${timeStr}`, W - padX, 148);

  // Masthead hairline
  ctx.strokeStyle = 'rgba(212, 192, 160, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, 174);
  ctx.lineTo(W - padX, 174);
  ctx.stroke();

  // 3. Framed Live 3D Cocktail Photograph
  const frameX = padX;
  const frameY = 204;
  const frameW = W - padX * 2;
  const frameH = 740;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(frameX, frameY, frameW, frameH, 20);
  ctx.clip();

  const srcW = stageCanvas.width || 900;
  const srcH = stageCanvas.height || 900;
  const srcAspect = srcW / srcH;
  const dstAspect = frameW / frameH;
  let drawW, drawH, drawX, drawY;
  if (srcAspect > dstAspect) {
    drawH = frameH;
    drawW = frameH * srcAspect;
    drawX = frameX - (drawW - frameW) / 2;
    drawY = frameY;
  } else {
    drawW = frameW;
    drawH = frameW / srcAspect;
    drawX = frameX;
    drawY = frameY - (drawH - frameH) / 2;
  }
  ctx.drawImage(stageCanvas, drawX, drawY, drawW, drawH);

  // Subtle editorial vignette around frame edges
  const vig = ctx.createRadialGradient(
    W / 2, frameY + frameH * 0.48, frameW * 0.22,
    W / 2, frameY + frameH * 0.5, frameW * 0.78
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(12, 10, 8, 0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(frameX, frameY, frameW, frameH);
  ctx.restore();

  // Crisp champagne border around photo
  ctx.strokeStyle = 'rgba(212, 192, 160, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(frameX, frameY, frameW, frameH, 20);
  ctx.stroke();

  // Architectural Floating Sommelier Seal (top-right inside photo frame)
  const sealW = 196;
  const sealH = 114;
  const sealX = frameX + frameW - sealW - 24;
  const sealY = frameY + 24;

  ctx.save();
  ctx.fillStyle = 'rgba(17, 15, 13, 0.76)';
  ctx.beginPath();
  ctx.roundRect(sealX, sealY, sealW, sealH, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 192, 160, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#efe2ca';
  ctx.font = 'italic 500 54px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(score.rank, sealX + 58, sealY + 66);

  ctx.strokeStyle = 'rgba(212, 192, 160, 0.24)';
  ctx.beginPath();
  ctx.moveTo(sealX + 106, sealY + 22);
  ctx.lineTo(sealX + 106, sealY + 90);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#cbb595';
  ctx.font = '500 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`${score.total}`, sealX + 122, sealY + 54);
  ctx.fillStyle = 'rgba(232, 223, 208, 0.6)';
  ctx.font = '400 13px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('POINTS', sealX + 122, sealY + 76);

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(232, 223, 208, 0.8)';
  ctx.font = `400 19px ${HAND_BODY}`;
  ctx.fillText(score.title || '深夜微醺匠人', sealX + sealW / 2, sealY + 102);
  ctx.restore();

  // 4. Sculpted Cocktail Title & Tasting Pills (or Dual-Glass Cheers Title!)
  const titleY = 1044;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2ece2';
  ctx.font = `400 ${cheersInfo ? 72 : 84}px ${HAND_DISPLAY}`;
  ctx.fillText(
    cheersInfo ? `${cheersInfo.friendRecipeName} × ${recipe.name}` : recipe.name,
    W / 2,
    titleY
  );

  // Tasting aroma pills
  const notes = recipe.tastingNotes || [];
  if (notes.length > 0) {
    ctx.font = `400 25px ${HAND_BODY}`;
    const pillWidths = notes.map((n) => ctx.measureText(n).width + 44);
    const gap = 16;
    const totalW = pillWidths.reduce((a, b) => a + b, 0) + gap * (notes.length - 1);
    let px = (W - totalW) / 2;
    const py = titleY + 34;

    notes.forEach((n, idx) => {
      const pw = pillWidths[idx];
      ctx.fillStyle = 'rgba(212, 192, 160, 0.08)';
      ctx.beginPath();
      ctx.roundRect(px, py, pw, 40, 20);
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 192, 160, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#e5d8c3';
      ctx.textAlign = 'center';
      ctx.fillText(n, px + pw / 2, py + 28);
      px += pw + gap;
    });
  }

  // Custom poetic quote
  const quoteText = customNote.trim() || `「${recipe.tagline}」`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(242, 236, 226, 0.9)';
  ctx.font = `400 34px ${HAND_DISPLAY}`;
  wrapCenteredText(ctx, quoteText, W / 2, 1188, W - padX * 2 - 40, 44);

  // 5. Rich Two-Column Editorial Data Card (Recipe Archive + Flavor & Craft Metrics)
  const cardX = padX;
  const cardY = 1308;
  const cardW = W - padX * 2;
  const cardH = 342;

  ctx.fillStyle = 'rgba(242, 236, 226, 0.032)';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 192, 160, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Center vertical divider inside 2-column card
  const midX = cardX + cardW * 0.54;
  ctx.strokeStyle = 'rgba(212, 192, 160, 0.16)';
  ctx.beginPath();
  ctx.moveTo(midX, cardY + 26);
  ctx.lineTo(midX, cardY + cardH - 26);
  ctx.stroke();

  // Left Column: Recipe Archive (ml / oz)
  const leftX = cardX + 32;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cbb595';
  ctx.font = `400 24px ${HAND_BODY}`;
  ctx.fillText('配方档案  ·  RECIPE', leftX, cardY + 46);

  const glassInfo = GLASSWARE[recipe.glass];
  const allSteps = [...recipe.jiggerSteps, ...recipe.mixerSteps];
  allSteps.slice(0, 5).forEach((s, i) => {
    const ing = INGREDIENTS[s.ingredient];
    if (!ing) return;
    const ry = cardY + 92 + i * 40;
    ctx.fillStyle = 'rgba(242, 236, 226, 0.92)';
    ctx.font = `400 28px ${HAND_BODY}`;
    ctx.textAlign = 'left';
    ctx.fillText(ing.name, leftX, ry);

    ctx.fillStyle = '#d8c5a8';
    ctx.font = '400 18px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${s.amount}ml · ${mlToOz(s.amount)}oz`, midX - 28, ry);
  });

  // Glass & ABV line at bottom of left column (constrained so it never overlaps right column)
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(232, 223, 208, 0.62)';
  ctx.font = `400 22px ${HAND_BODY}`;
  const glassShort = glassInfo ? glassInfo.name.split(' ')[0] : '';
  const firstGarnish = (recipe.recommendedGarnishes || []).map((id) => GARNISHES[id]?.name).filter(Boolean)[0] || '';
  const leftMeta = [glassShort, `ABV ~${recipe.abvEstimate}`, firstGarnish].filter(Boolean).join('  ·  ');
  ctx.fillText(leftMeta, leftX, cardY + cardH - 24, midX - leftX - 24);

  // Right Column: 4-Axis Flavor Profile + Craft Metrics
  const rightX = midX + 32;
  const rightW = cardX + cardW - rightX - 32;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cbb595';
  ctx.font = `400 24px ${HAND_BODY}`;
  ctx.fillText('风味图谱  ·  PROFILE', rightX, cardY + 46);

  const flavors = [
    ['甜度 Sweet', recipe.flavor?.sweet || 3],
    ['酸度 Sour', recipe.flavor?.sour || 3],
    ['烈度 Strong', recipe.flavor?.strong || 3],
    ['清爽 Crisp', recipe.flavor?.refresh || 4],
  ];

  flavors.forEach(([label, val], idx) => {
    const fy = cardY + 88 + idx * 44;
    ctx.fillStyle = 'rgba(242, 236, 226, 0.86)';
    ctx.font = `400 23px ${HAND_BODY}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, rightX, fy);

    // Track
    const barY = fy + 11;
    ctx.fillStyle = 'rgba(242, 236, 226, 0.12)';
    ctx.beginPath();
    ctx.roundRect(rightX, barY, rightW, 5, 3);
    ctx.fill();

    // Fill
    const barGrad = ctx.createLinearGradient(rightX, 0, rightX + rightW, 0);
    barGrad.addColorStop(0, '#9c8667');
    barGrad.addColorStop(1, '#e8dcc6');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.roundRect(rightX, barY, rightW * (val / 5), 5, 3);
    ctx.fill();
  });

  // Craft metrics summary strip at bottom of right column
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cbb595';
  ctx.font = '400 17px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`控流 ${score.accuracy}%   冰爽 ${score.chill}%   平衡 ${score.garnishBonus || 95}%`, rightX, cardY + cardH - 26);

  // 6. Bartender Note Strip
  if (recipe.bartenderTip) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(212, 192, 160, 0.78)';
    ctx.font = `400 26px ${HAND_BODY}`;
    wrapLeftText(ctx, `调酒手记：${recipe.bartenderTip}`, padX, 1702, W - padX * 2, 34, 2);
  }

  // 7. Collector's Signature Footer
  ctx.strokeStyle = 'rgba(212, 192, 160, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, 1784);
  ctx.lineTo(W - padX, 1784);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e5d8c3';
  ctx.font = `400 32px ${HAND_DISPLAY}`;
  ctx.fillText(
    cheersInfo ? `干杯纪念 · ${cheersInfo.friendName} × ${bartenderName}` : `今晚主理 · ${bartenderName}`,
    padX,
    1834
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#cbb595';
  ctx.font = 'italic 24px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('L’Atelier Interactive Cocktail Bar', W - padX, 1832);

  return canvas.toDataURL('image/png', 0.96);
}

function wrapCenteredText(ctx, text, cx, y, maxWidth, lineHeight) {
  const chars = Array.from(text);
  let line = '';
  let currY = y;
  let lines = 0;
  for (let i = 0; i < chars.length; i++) {
    const test = line + chars[i];
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      ctx.fillText(line, cx, currY);
      line = chars[i];
      currY += lineHeight;
      lines++;
      if (lines >= 2) return;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, currY);
}

function wrapLeftText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const chars = Array.from(text);
  let line = '';
  let currY = y;
  let lines = 0;
  for (let i = 0; i < chars.length; i++) {
    const test = line + chars[i];
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      lines++;
      if (lines >= maxLines) {
        ctx.fillText(line.slice(0, -1) + '…', x, currY);
        return;
      }
      ctx.fillText(line, x, currY);
      line = chars[i];
      currY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, currY);
}

/**
 * Cocktail Atelier — High-DPI WeChat Moments Share Poster Generator
 * Produces an editorial-grade 900x1440 luxury cocktail card with the exact
 * rendered cocktail from the main canvas, bartender rank, recipe & signature.
 */

import { INGREDIENTS, GLASSWARE, mlToOz } from './recipes.js';

export function generateMomentsPoster({
  stageCanvas,
  recipe,
  scoreData,
  bartenderName = '主理人',
  customNote = '',
}) {
  const W = 900;
  const H = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. Literary Kinfolk-style dark espresso paper background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1d1a17');
  bg.addColorStop(0.5, '#151310');
  bg.addColorStop(1, '#1a1714');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle warm champagne ambient glow
  const glow = ctx.createRadialGradient(W * 0.5, 480, 30, W * 0.5, 480, 420);
  glow.addColorStop(0, 'rgba(203, 180, 146, 0.11)');
  glow.addColorStop(1, 'rgba(203, 180, 146, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 920);

  // Outer matte champagne double hairline frame
  ctx.strokeStyle = 'rgba(203, 180, 146, 0.38)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(38, 38, W - 76, H - 76);
  ctx.strokeStyle = 'rgba(203, 180, 146, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(50, 50, W - 100, H - 100);

  // 2. Top masthead
  ctx.fillStyle = '#cbb595';
  ctx.font = '500 21px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('L’ATELIER DU BAR  ·  微醺手记', W / 2, 108);

  const now = new Date();
  const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  ctx.fillStyle = 'rgba(235, 224, 205, 0.55)';
  ctx.font = '400 20px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(`NO. ${String(Math.floor(100 + Math.random() * 899))}   /   ${dateStr}`, W / 2, 144);

  // 3. Draw framed cocktail snapshot from the live stage canvas
  const frameX = 110;
  const frameY = 185;
  const frameW = W - 220;
  const frameH = 620;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(frameX, frameY, frameW, frameH, 24);
  ctx.clip();

  // Compute aspect-fit crop from stageCanvas
  const srcW = stageCanvas.width;
  const srcH = stageCanvas.height;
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

  // Vignette overlay inside photo frame
  const vig = ctx.createRadialGradient(W / 2, frameY + frameH / 2, frameW * 0.25, W / 2, frameY + frameH / 2, frameW * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,8,7,0.58)');
  ctx.fillStyle = vig;
  ctx.fillRect(frameX, frameY, frameW, frameH);
  ctx.restore();

  ctx.strokeStyle = 'rgba(203, 180, 146, 0.3)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(frameX, frameY, frameW, frameH, 24);
  ctx.stroke();

  // Rank stamp badge in top-right of photo
  const bx = frameX + frameW - 76;
  const by = frameY + 72;
  ctx.save();
  ctx.beginPath();
  ctx.arc(bx, by, 46, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(24, 21, 18, 0.86)';
  ctx.fill();
  ctx.strokeStyle = '#cbb492';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#e5d7bf';
  ctx.font = '600 42px "Georgia", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(scoreData.rank, bx, by - 4);
  ctx.font = '500 13px sans-serif';
  ctx.fillStyle = 'rgba(223, 208, 184, 0.82)';
  ctx.fillText(`${scoreData.total} PTS`, bx, by + 25);
  ctx.restore();

  // 4. Cocktail title & subtitle
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f2ece2';
  ctx.font = '400 58px "Noto Serif SC", "Songti SC", Georgia, serif';
  ctx.fillText(recipe.name, W / 2, 886);

  ctx.fillStyle = '#cbb595';
  ctx.font = 'italic 32px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(recipe.en, W / 2, 928);

  // Divider line
  ctx.strokeStyle = 'rgba(203, 180, 146, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(260, 958);
  ctx.lineTo(W - 260, 958);
  ctx.stroke();

  // 5. Tasting note / quote
  const note = customNote.trim() || `「${recipe.tagline}」`;
  ctx.fillStyle = 'rgba(243, 234, 218, 0.86)';
  ctx.font = '400 25px "PingFang SC", "Helvetica Neue", sans-serif';
  wrapCenteredText(ctx, note, W / 2, 1004, W - 180, 36);

  // 6. Mini Recipe Card Box
  const boxX = 96;
  const boxY = 1072;
  const boxW = W - 192;
  const boxH = 210;
  ctx.fillStyle = 'rgba(255, 245, 228, 0.04)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#d4af37';
  ctx.font = '600 20px "PingFang SC", sans-serif';
  ctx.textAlign = 'left';
  const glassInfo = GLASSWARE[recipe.glass];
  ctx.fillText(`配方档案  ·  ${recipe.methodLabel}  ·  ${glassInfo ? glassInfo.name : ''}`, boxX + 28, boxY + 42);

  const allSteps = [...recipe.jiggerSteps, ...recipe.mixerSteps];
  ctx.fillStyle = 'rgba(240, 232, 220, 0.88)';
  ctx.font = '400 22px "PingFang SC", sans-serif';
  allSteps.forEach((s, idx) => {
    const ing = INGREDIENTS[s.ingredient];
    if (!ing) return;
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const ix = boxX + 28 + col * (boxW / 2 - 14);
    const iy = boxY + 86 + row * 40;
    ctx.fillStyle = '#d4af37';
    ctx.fillText('•', ix, iy);
    ctx.fillStyle = 'rgba(242, 235, 222, 0.9)';
    ctx.fillText(`${ing.name}  ${s.amount}ml (${mlToOz(s.amount)}oz)`, ix + 18, iy);
  });

  // 7. Footer signature
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(235, 224, 205, 0.65)';
  ctx.font = '400 22px "PingFang SC", sans-serif';
  ctx.fillText(`今晚特调 · Crafted by ${bartenderName}`, 96, 1348);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#d4af37';
  ctx.font = '600 22px "PingFang SC", sans-serif';
  ctx.fillText(`精准度 ${scoreData.accuracy}% · 冰爽度 ${scoreData.chill}%`, W - 96, 1348);

  return canvas.toDataURL('image/png', 0.95);
}

function wrapCenteredText(ctx, text, cx, y, maxWidth, lineHeight) {
  const chars = Array.from(text);
  let line = '';
  let currY = y;
  for (let i = 0; i < chars.length; i++) {
    const test = line + chars[i];
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      ctx.fillText(line, cx, currY);
      line = chars[i];
      currY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, currY);
}

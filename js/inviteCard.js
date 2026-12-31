/**
 * L’Atelier — Luxury Editorial QR Invitation Card Generator (v2: Portrait Hero + Vertical CJK Typography)
 * Generates an East-meets-Paris quiet-luxury vertical invitation card (900x1280)
 * with vertical Chinese calligraphy on the left, a 3:4 portrait 3D drink photo on the right,
 * and a scannable QR code at the bottom for WeChat sharing!
 */

function drawVerticalText(ctx, text, x, startY, stepY) {
  const chars = Array.from(text || '');
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, x, startY + idx * stepY);
  });
  return startY + chars.length * stepY;
}

export function generateInviteCardCanvas({
  mode = 'cheers', // 'cheers' | 'order'
  from = '主理人',
  title = '邀你云干杯',
  subtitle = '威士忌酸 · A+ 89分',
  formulaLine = '',
  quote = '今晚月色刚好，我调好了这杯酒，邀你云干杯！',
  url = window.location.href,
  stageCanvas = null,
}) {
  return new Promise((resolve) => {
    const W = 900;
    const H = 1280;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');

    // 1. Deep smoked-cedar obsidian backdrop with warm candlelight vignette
    const bg = ctx.createRadialGradient(W * 0.62, H * 0.34, 40, W * 0.5, H * 0.45, H * 0.85);
    bg.addColorStop(0, '#2c231b');
    bg.addColorStop(0.55, '#171310');
    bg.addColorStop(1, '#0e0c0a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle double editorial hairline border
    ctx.strokeStyle = 'rgba(229, 216, 195, 0.26)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.strokeStyle = 'rgba(229, 216, 195, 0.10)';
    ctx.strokeRect(46, 46, W - 92, H - 92);

    // 2. Top Minimal Masthead Strip
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbb492';
    ctx.font = '500 18px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(mode === 'order' ? 'L’ATELIER  ·  DRINK ORDER' : 'L’ATELIER  ·  CHEERS INVITATION', 82, 102);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(203, 180, 146, 0.68)';
    ctx.font = 'italic 400 18px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('No. 01 · Private Bar', W - 82, 102);

    // Subtle top divider
    ctx.fillStyle = 'rgba(229, 216, 195, 0.18)';
    ctx.fillRect(82, 122, W - 164, 1);

    // 3. LEFT COLUMN: Vertical Chinese Calligraphy & Drink Signature
    const colCenterX = 186;
    ctx.textAlign = 'center';

    // Primary vertical calligraphy title (e.g. 邀 你 云 干 杯)
    ctx.fillStyle = '#f6f0e4';
    ctx.font = '400 58px "Ma Shan Zheng", "Songti SC", "Noto Serif SC", serif';
    drawVerticalText(ctx, title, colCenterX + 26, 224, 78);

    // Secondary slim vertical column: drink name
    const drinkNameOnly = (subtitle.split('·')[0] || subtitle).trim();
    const scoreOnly = (subtitle.split('·').slice(1).join('·') || '').trim();
    ctx.fillStyle = '#d4bc94';
    ctx.font = '400 26px "Songti SC", "Noto Serif SC", serif';
    const subEndY = drawVerticalText(ctx, drinkNameOnly, colCenterX - 46, 232, 38);

    // Minimalist vermilion-gold atelier seal stamp below secondary vertical column
    const sealY = Math.min(680, Math.max(subEndY + 26, 480));
    ctx.strokeStyle = 'rgba(196, 86, 58, 0.85)';
    ctx.lineWidth = 2;
    roundRectPath(ctx, colCenterX - 66, sealY, 40, 74, 5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(196, 86, 58, 0.92)';
    ctx.font = '500 21px "Ma Shan Zheng", "Songti SC", serif';
    ctx.fillText('微', colCenterX - 46, sealY + 30);
    ctx.fillText('醺', colCenterX - 46, sealY + 60);

    // Score pill neatly aligned at bottom of left column
    if (scoreOnly) {
      ctx.fillStyle = 'rgba(218, 198, 168, 0.14)';
      roundRectPath(ctx, 90, 748, 174, 42, 21);
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 198, 168, 0.34)';
      ctx.lineWidth = 1;
      roundRectPath(ctx, 90, 748, 174, 42, 21);
      ctx.stroke();
      ctx.fillStyle = '#f2d9a8';
      ctx.font = '500 20px "Cormorant Garamond", "Songti SC", serif';
      ctx.fillText(scoreOnly, 177, 776);
    }

    // Vertical golden hairline separating text column & portrait photo
    const vLine = ctx.createLinearGradient(0, 165, 0, 815);
    vLine.addColorStop(0, 'rgba(229,216,195,0)');
    vLine.addColorStop(0.5, 'rgba(229,216,195,0.28)');
    vLine.addColorStop(1, 'rgba(229,216,195,0)');
    ctx.fillStyle = vLine;
    ctx.fillRect(292, 165, 1.2, 650);

    // 4. RIGHT COLUMN: True 3:4 Portrait 3D Cocktail Hero Frame (502 x 654)
    const fx = 316;
    const fy = 158;
    const fw = 502;
    const fh = 654;
    ctx.save();
    roundRectPath(ctx, fx, fy, fw, fh, 24);
    ctx.clip();

    if (stageCanvas && stageCanvas.width > 0 && mode === 'cheers') {
      const scale = Math.max(fw / stageCanvas.width, fh / stageCanvas.height);
      const dw = stageCanvas.width * scale;
      const dh = stageCanvas.height * scale;
      ctx.drawImage(stageCanvas, fx + (fw - dw) / 2, fy + (fh - dh) / 2, dw, dh);
      const shade = ctx.createLinearGradient(0, fy + fh * 0.72, 0, fy + fh);
      shade.addColorStop(0, 'rgba(14,12,10,0)');
      shade.addColorStop(1, 'rgba(14,12,10,0.82)');
      ctx.fillStyle = shade;
      ctx.fillRect(fx, fy, fw, fh);
    } else {
      const cardGrad = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
      cardGrad.addColorStop(0, '#261e17');
      cardGrad.addColorStop(1, '#14100d');
      ctx.fillStyle = cardGrad;
      ctx.fillRect(fx, fy, fw, fh);
      // Tall portrait golden coupe glass emblem
      const gcx = fx + fw / 2;
      ctx.strokeStyle = 'rgba(229, 206, 168, 0.72)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(gcx - 100, fy + 210);
      ctx.quadraticCurveTo(gcx - 92, fy + 330, gcx, fy + 340);
      ctx.quadraticCurveTo(gcx + 92, fy + 330, gcx + 100, fy + 210);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gcx, fy + 340);
      ctx.lineTo(gcx, fy + 485);
      ctx.moveTo(gcx - 66, fy + 488);
      ctx.lineTo(gcx + 66, fy + 488);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(229, 216, 195, 0.28)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, fx, fy, fw, fh, 24);
    ctx.stroke();

    // Formula caption tucked cleanly along bottom of portrait frame
    if (formulaLine) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(242, 228, 204, 0.88)';
      ctx.font = '400 19px "PingFang SC", "Noto Serif SC", sans-serif';
      ctx.fillText(formulaLine.slice(0, 28), fx + fw / 2, fy + fh - 26);
    }

    // 5. Quote & Sender Attribution
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8dcc6';
    ctx.font = '400 31px "Long Cang", "Ma Shan Zheng", "Songti SC", serif';
    wrapCenterText(ctx, `「${quote}」`, W / 2, 886, W - 168, 44, 2);

    ctx.fillStyle = '#a89a86';
    ctx.font = '400 21px "Songti SC", "Noto Serif SC", serif';
    ctx.fillText(`—— 来自「${from}」的专属邀请`, W / 2, 962);

    // Subtle bottom divider
    ctx.fillStyle = 'rgba(229, 216, 195, 0.16)';
    ctx.fillRect(82, 994, W - 164, 1);

    // 6. Bottom QR Code Block (Scannable in WeChat!)
    const qrBoxY = 1024;
    const qrSize = 176;
    const qrX = 96;

    ctx.fillStyle = '#f8f5ef';
    roundRectPath(ctx, qrX - 10, qrBoxY - 10, qrSize + 20, qrSize + 20, 14);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f5efe4';
    ctx.font = '500 28px "Songti SC", "Noto Serif SC", serif';
    ctx.fillText(mode === 'order' ? '长按扫码 · 接单为 TA 调酒' : '长按扫码 · 调一杯与 TA 碰杯', qrX + qrSize + 38, qrBoxY + 54);

    ctx.fillStyle = '#b4a692';
    ctx.font = '400 21px "PingFang SC", sans-serif';
    ctx.fillText('L’Atelier 微醺手记 · 3D 互动调酒馆', qrX + qrSize + 38, qrBoxY + 100);
    ctx.fillStyle = '#8b7f6e';
    ctx.font = '400 18px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('CRAFT COCKTAILS · CAFÉ · BOULANGERIE', qrX + qrSize + 38, qrBoxY + 140);

    const qrImg = new Image();
    qrImg.crossOrigin = 'anonymous';
    qrImg.onload = () => {
      ctx.drawImage(qrImg, qrX, qrBoxY, qrSize, qrSize);
      resolve(cv.toDataURL('image/png'));
    };
    qrImg.onerror = () => {
      ctx.fillStyle = '#1d1814';
      ctx.textAlign = 'center';
      ctx.font = '600 20px "PingFang SC", sans-serif';
      ctx.fillText('点击链接直达', qrX + qrSize / 2, qrBoxY + qrSize / 2 + 6);
      resolve(cv.toDataURL('image/png'));
    };
    qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=1&color=1a1510&bgcolor=f8f5ef&data=${encodeURIComponent(url)}`;
  });
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapCenterText(ctx, text, cx, y, maxW, lineH, maxLines = 2) {
  const chars = Array.from(text);
  const lines = [];
  let cur = '';
  for (const ch of chars) {
    const test = cur + ch;
    if (ctx.measureText(test).width > maxW && cur.length > 0) {
      lines.push(cur);
      cur = ch;
      if (lines.length >= maxLines) break;
    } else {
      cur = test;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  const startY = y - ((lines.length - 1) * lineH) / 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, cx, startY + i * lineH);
  });
}

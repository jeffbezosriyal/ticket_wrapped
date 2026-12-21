import {
  CANVAS_W,
  CANVAS_H,
  SAFE_TOP,
  SAFE_BOTTOM,
  SAFE_X,
  SHARE_THEMES,
} from '../data/constants.js';
import {
  normalizeStr,
  hashStr,
  formatMoney,
  getPrimaryFormatLabel,
  getPosterPalette,
} from '../utils/formatters.js';

/**
 * Taint-free 1080×1920 Canvas PNG renderer engineered for
 * Instagram Stories & Snapchat profile/reply safe zones.
 */

export function drawPosterOnCanvas(ctx, ticket, x, y, w, h, customImgEl = null) {
  const title = ticket?.title || 'Untitled';
  const pal = getPosterPalette(title);
  const fmt = getPrimaryFormatLabel(ticket?.format_tags);

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x + 6, y + 6, w, h);

  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (customImgEl) {
    const imgRatio = customImgEl.width / customImgEl.height;
    const boxRatio = w / h;
    let sx = 0;
    let sy = 0;
    let sw = customImgEl.width;
    let sh = customImgEl.height;
    if (imgRatio > boxRatio) {
      sw = customImgEl.height * boxRatio;
      sx = (customImgEl.width - sw) / 2;
    } else {
      sh = customImgEl.width / boxRatio;
      sy = (customImgEl.height - sh) / 2;
    }
    ctx.drawImage(customImgEl, sx, sy, sw, sh, x, y, w, h);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, pal.bg1);
    grad.addColorStop(1, pal.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    const seed = hashStr(title) % 3;
    ctx.fillStyle = `${pal.shape}55`;
    if (seed === 0) {
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.42, w * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = Math.max(2, w * 0.018);
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.42, w * 0.42, 0, Math.PI * 2);
      ctx.stroke();
    } else if (seed === 1) {
      ctx.beginPath();
      ctx.moveTo(x, y + h * 0.58);
      ctx.lineTo(x + w * 0.5, y + h * 0.22);
      ctx.lineTo(x + w, y + h * 0.58);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(x + w * 0.16, y + h * 0.24, w * 0.68, w * 0.68);
      ctx.fillStyle = `${pal.accent}70`;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.46, w * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const scrim = ctx.createLinearGradient(x, y + h * 0.52, x, y + h);
  scrim.addColorStop(0, 'rgba(0,0,0,0)');
  scrim.addColorStop(1, 'rgba(0,0,0,0.92)');
  ctx.fillStyle = scrim;
  ctx.fillRect(x, y + h * 0.52, w, h * 0.48);

  const badgeW = Math.min(w - 16, Math.max(54, fmt.length * (w * 0.055) + 16));
  const badgeH = Math.max(18, h * 0.085);
  ctx.fillStyle = pal.accent;
  ctx.fillRect(x + 8, y + 8, badgeW, badgeH);
  ctx.fillStyle = '#09090b';
  ctx.font = `bold ${Math.max(10, Math.round(w * 0.052))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'left';
  ctx.fillText(fmt.slice(0, 10).toUpperCase(), x + 13, y + 8 + badgeH * 0.72);

  ctx.fillStyle = pal.text;
  const fSize = Math.max(12, Math.round(w * 0.11));
  ctx.font = `900 ${fSize}px "Archivo Black", Impact, sans-serif`;
  const words = title.toUpperCase().split(' ');
  const lines = [];
  let cur = '';
  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(test).width > w - 20 && cur) {
      lines.push(cur);
      cur = word;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  const shown = lines.slice(-2);
  shown.forEach((line, idx) => {
    const ly = y + h - 18 - (shown.length - 1 - idx) * (fSize * 1.08);
    ctx.fillText(line.slice(0, 14), x + 10, ly);
  });

  ctx.restore();

  ctx.strokeStyle = '#000';
  ctx.lineWidth = Math.max(2, w * 0.015);
  ctx.strokeRect(x, y, w, h);
}

function drawFitText(
  ctx,
  text,
  x,
  y,
  maxW,
  startSize,
  fontFamily = '"Archivo Black", Impact, sans-serif',
  weight = 'bold',
  align = 'left'
) {
  let size = startSize;
  const safeText = String(text || '');
  while (size > 16) {
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    if (ctx.measureText(safeText).width <= maxW) break;
    size -= 2;
  }
  ctx.textAlign = align;
  ctx.fillText(safeText, x, y);
  return size;
}

function drawSafeBackdrop(ctx, theme) {
  const W = CANVAS_W;
  const H = CANVAS_H;
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = `${theme.accent}24`;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(W - 120, 260, 420, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `${theme.accent}14`;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(120, H - 240, 340, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = theme.fg === '#09090b' ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.14)';
  for (let y = 18; y < H; y += 52) {
    ctx.fillRect(16, y, 18, 28);
    ctx.fillRect(W - 34, y, 18, 28);
  }

  const topScrim = ctx.createLinearGradient(0, 0, 0, SAFE_TOP + 30);
  topScrim.addColorStop(0, 'rgba(0,0,0,0.28)');
  topScrim.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, W, SAFE_TOP + 30);

  const botScrim = ctx.createLinearGradient(0, H - SAFE_BOTTOM - 30, 0, H);
  botScrim.addColorStop(0, 'rgba(0,0,0,0)');
  botScrim.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = botScrim;
  ctx.fillRect(0, H - SAFE_BOTTOM - 30, W, SAFE_BOTTOM + 30);
}

export async function renderShareSlideCanvas(canvas, slideId, stats, options = {}) {
  const {
    themeId = 'acid',
    hideMoney = false,
    splitMode = 'full',
    bufferMins = 0,
    customPosters = {},
    handle = '@moviebuff26',
    hotTake = 'Best seat in the house is non-negotiable.',
    includeAddYours = true,
  } = options;
  const theme = SHARE_THEMES[themeId] || SHARE_THEMES.acid;
  const W = CANVAS_W;
  const H = CANVAS_H;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const cleanHandle = (handle || '@moviebuff26').trim();
  // Preload custom user-uploaded or remote TMDB/Wikipedia posters (CORS-safe)
  const loadedImgs = {};
  const needed = stats.uniquePosterTickets.slice(0, 6);
  await Promise.all(
    needed.map(async (t) => {
      const k = normalizeStr(t.title);
      const src = customPosters[k] || t.poster_url;
      if (!src) return;
      await new Promise((res) => {
        const im = new Image();
        if (/^https?:/i.test(src)) im.crossOrigin = 'anonymous';
        im.onload = () => {
          loadedImgs[k] = im;
          res();
        };
        im.onerror = () => res();
        im.src = src;
      });
    })
  );

  drawSafeBackdrop(ctx, theme);

  const drawStatBlock = (x, y, w, h, label, value, bg, fg) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(x + 12, y + 12, w, h);
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 6;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = fg;
    ctx.textAlign = 'left';
    ctx.font = 'bold 23px "JetBrains Mono", monospace';
    ctx.fillText(label, x + 30, y + 50);
    drawFitText(ctx, value, x + 30, y + h - 38, w - 58, 68);
  };

  const isThermalCard = themeId === 'thermal' && (slideId === 3 || slideId === 11);
  if (!isThermalCard) {
    ctx.fillStyle = theme.fg;
    ctx.fillRect(SAFE_X, 308, 396, 52);
    ctx.fillStyle = theme.bg === '#09090b' && theme.fg === '#fff8eb' ? '#09090b' : theme.bg;
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('TICKETWRAPPED // 2026', SAFE_X + 20, 343);

    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    const handleDisplay = cleanHandle.length > 18 ? `${cleanHandle.slice(0, 17)}…` : cleanHandle;
    const hw = Math.min(340, ctx.measureText(handleDisplay).width + 40);
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.fillRect(W - SAFE_X - hw, 308, hw, 52);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(W - SAFE_X - hw, 308, hw, 52);
    ctx.fillStyle = '#b8ff2c';
    ctx.textAlign = 'right';
    ctx.fillText(handleDisplay, W - SAFE_X - 20, 343);
    ctx.textAlign = 'left';
  }

  if (isThermalCard) {
    const rx = 96;
    const rw = W - 192;
    const ry = 302;
    const rh = 1320;
    ctx.fillStyle = '#fff8eb';
    ctx.fillRect(rx, ry, rw, rh);

    ctx.fillStyle = theme.bg;
    for (let tx = rx + 8; tx < rx + rw - 12; tx += 36) {
      ctx.beginPath();
      ctx.arc(tx + 9, ry, 9, 0, Math.PI);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tx + 9, ry + rh, 9, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#09090b';
    ctx.textAlign = 'center';
    ctx.font = 'bold 58px "Archivo Black", Impact, sans-serif';
    ctx.fillText('TICKETWRAPPED', W / 2, 400);
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(`${cleanHandle.toUpperCase()} · 2026 CINEMA RECEIPT`, W / 2, 446);
    ctx.fillText('------------------------------------', W / 2, 488);

    const rows = [
      ['SCREENINGS', `${stats.N}`],
      ['UNIQUE FILMS', `${stats.uniqueFilms}`],
      ['HOURS IN DARK', `${(bufferMins > 0 ? stats.hTotal : stats.hMovie).toFixed(1)} HRS`],
      ['FORMAT SCORE', `${stats.fhi}/100`],
      ['PERSONA', stats.schedulePersona.toUpperCase()],
      ['TOTAL SPEND', formatMoney(stats.totalSpend, stats.currency, hideMoney)],
      ['COST / HOUR', formatMoney(stats.costPerHour, stats.currency, hideMoney)],
      ['APP TAX', hideMoney ? '••••' : `${stats.feePercent.toFixed(1)}%`],
    ];
    let y = 552;
    rows.forEach(([k, v]) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#555';
      ctx.font = '600 26px "JetBrains Mono", monospace';
      ctx.fillText(k, rx + 56, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#09090b';
      ctx.font = 'bold 27px "JetBrains Mono", monospace';
      ctx.fillText(v, rx + rw - 56, y);
      y += 62;
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5500';
    ctx.font = 'bold 25px "JetBrains Mono", monospace';
    ctx.fillText('OFFICIAL ARCHETYPE', W / 2, y + 26);
    ctx.fillStyle = '#09090b';
    drawFitText(
      ctx,
      stats.winningArchetype.name.toUpperCase(),
      W / 2,
      y + 90,
      rw - 96,
      52,
      '"Archivo Black", Impact, sans-serif',
      'bold',
      'center'
    );

    stats.uniquePosterTickets.slice(0, 3).forEach((t, i) => {
      drawPosterOnCanvas(
        ctx,
        t,
        rx + 112 + i * 228,
        y + 130,
        198,
        290,
        loadedImgs[normalizeStr(t.title)]
      );
    });

    ctx.fillStyle = '#09090b';
    ctx.globalAlpha = 0.65;
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TICKETWRAPPED · 2026  #TW2026', W / 2, ry + rh - 36);
    ctx.globalAlpha = 1;
  } else if (slideId === 1) {
    ctx.fillStyle = theme.fg;
    ctx.font = 'bold 84px "Archivo Black", Impact, sans-serif';
    ctx.fillText('MY 2026', SAFE_X, 452);
    ctx.fillStyle = theme.accent;
    ctx.fillText('WALL.', SAFE_X, 536);

    stats.uniquePosterTickets.slice(0, 6).forEach((t, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      drawPosterOnCanvas(
        ctx,
        t,
        SAFE_X + col * 315,
        580 + row * 455,
        285,
        415,
        loadedImgs[normalizeStr(t.title)]
      );
    });

    ctx.fillStyle = theme.card;
    ctx.fillRect(SAFE_X, 1482, 920, 74);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 5;
    ctx.strokeRect(SAFE_X, 1482, 920, 74);
    ctx.fillStyle = theme.cardFg;
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${stats.uniqueFilms} FILMS  •  ${stats.N} SHOWS  •  ${Object.keys(stats.langCounts).length} LANGS`,
      W / 2,
      1529
    );
    ctx.textAlign = 'left';
  } else if (slideId === 4) {
    ctx.fillStyle = theme.fg;
    ctx.font = 'bold 88px "Archivo Black", Impact, sans-serif';
    ctx.fillText('THE FORMAT', SAFE_X, 452);
    ctx.fillStyle = theme.accent;
    ctx.fillText('HUNT.', SAFE_X, 540);
    ctx.fillStyle = theme.fg;
    ctx.font = 'bold 30px "JetBrains Mono", monospace';
    ctx.fillText(stats.fhiLabel.toUpperCase(), SAFE_X, 598);

    drawStatBlock(SAFE_X, 636, 440, 180, 'FORMAT INDEX', `${stats.fhi}/100`, theme.card, theme.cardFg);
    drawStatBlock(560, 636, 440, 180, 'TOP FORMAT', stats.topFormat.slice(0, 10), theme.accent, '#09090b');

    if (stats.topFormatTicket) {
      drawPosterOnCanvas(
        ctx,
        stats.topFormatTicket,
        295,
        860,
        490,
        685,
        loadedImgs[normalizeStr(stats.topFormatTicket.title)]
      );
    }
  } else if (slideId === 5) {
    ctx.fillStyle = theme.fg;
    ctx.font = 'bold 84px "Archivo Black", Impact, sans-serif';
    ctx.fillText('MY CINEMA', SAFE_X, 452);
    ctx.fillStyle = theme.accent;
    ctx.fillText('AGE.', SAFE_X, 536);

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(W / 2, 775, 168, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'center';
    ctx.font = 'bold 148px "Archivo Black", Impact, sans-serif';
    ctx.fillText(`${stats.cinemaAge}`, W / 2, 816);
    ctx.fillStyle = '#fff8eb';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.fillText('YEARS OLD', W / 2, 872);
    ctx.textAlign = 'left';

    drawStatBlock(
      SAFE_X,
      995,
      440,
      175,
      'FDFS URGENCY',
      stats.hasOpeningData ? `${stats.dna.U}%` : 'N/A',
      theme.card,
      theme.cardFg
    );
    drawStatBlock(560, 995, 440, 175, 'LATE-NIGHT 9PM+', `${stats.dna.L}%`, theme.accent, '#09090b');

    const drawFlag = (y, title, body, color) => {
      ctx.fillStyle = '#000';
      ctx.fillRect(SAFE_X + 10, y + 10, 920, 145);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(SAFE_X, y, 920, 145);
      ctx.strokeStyle = color;
      ctx.lineWidth = 5;
      ctx.strokeRect(SAFE_X, y, 920, 145);
      ctx.fillStyle = color;
      ctx.font = 'bold 23px "JetBrains Mono", monospace';
      ctx.fillText(title, SAFE_X + 30, y + 48);
      ctx.fillStyle = '#fff8eb';
      drawFitText(ctx, body, SAFE_X + 30, y + 102, 860, 29, '"Space Grotesk", sans-serif', '600', 'left');
    };
    drawFlag(1218, 'GREEN FLAG', stats.winningArchetype.superpower, '#b8ff2c');
    drawFlag(1392, 'RED FLAG', stats.winningArchetype.toxicTrait, '#ff4d9d');
  } else if (slideId === 10) {
    ctx.fillStyle = theme.accent;
    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.fillText(`OFFICIAL 2026 ARCHETYPE · #TW-${stats.fhi}${stats.cinemaAge}`, SAFE_X, 424);
    ctx.fillStyle = theme.fg;
    drawFitText(ctx, stats.winningArchetype.name.toUpperCase(), SAFE_X, 504, 920, 72);
    ctx.font = '600 28px "Space Grotesk", sans-serif';
    drawFitText(
      ctx,
      `"${stats.winningArchetype.vibe}"`,
      SAFE_X,
      558,
      920,
      28,
      '"Space Grotesk", sans-serif',
      '600',
      'left'
    );

    stats.uniquePosterTickets.slice(0, 3).forEach((t, i) => {
      drawPosterOnCanvas(ctx, t, SAFE_X + i * 315, 600, 285, 395, loadedImgs[normalizeStr(t.title)]);
    });

    drawStatBlock(SAFE_X, 1036, 440, 170, 'FORMAT INDEX', `${stats.fhi}/100`, theme.card, theme.cardFg);
    drawStatBlock(560, 1036, 440, 170, 'CINEMA AGE', `${stats.cinemaAge} YRS`, theme.accent, '#09090b');

    ctx.fillStyle = '#000';
    ctx.fillRect(SAFE_X + 10, 1246, 920, 290);
    ctx.fillStyle = theme.card;
    ctx.fillRect(SAFE_X, 1246, 920, 290);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 6;
    ctx.strokeRect(SAFE_X, 1246, 920, 290);
    ctx.fillStyle = theme.cardFg;
    const traitRows = [
      `IDEAL SEAT: ${stats.winningArchetype.idealSeat.toUpperCase()}`,
      `POPCORN: ${stats.winningArchetype.popcorn.toUpperCase()}`,
      `SCHEDULE: ${stats.schedulePersona.toUpperCase()}`,
      `HOT TAKE: "${(hotTake || 'Best seat is non-negotiable.').slice(0, 42)}"`,
    ];
    traitRows.forEach((line, idx) => {
      drawFitText(ctx, line, SAFE_X + 34, 1308 + idx * 62, 852, 24, '"JetBrains Mono", monospace', 'bold', 'left');
    });
  } else {
    ctx.fillStyle = theme.fg;
    ctx.font = 'bold 96px "Archivo Black", Impact, sans-serif';
    ctx.fillText('MY YEAR', SAFE_X, 452);
    ctx.fillStyle = theme.accent;
    ctx.fillText('IN THE DARK.', SAFE_X, 540);

    drawStatBlock(SAFE_X, 586, 440, 175, 'SCREENINGS', `${stats.N}`, theme.card, theme.cardFg);
    drawStatBlock(
      560,
      586,
      440,
      175,
      'HOURS',
      `${(bufferMins > 0 ? stats.hTotal : stats.hMovie).toFixed(1)}`,
      theme.accent,
      '#09090b'
    );
    drawStatBlock(SAFE_X, 786, 440, 175, 'FORMAT INDEX', `${stats.fhi}/100`, '#1028ff', '#fff8eb');
    drawStatBlock(
      560,
      786,
      440,
      175,
      hideMoney ? 'CINEMA AGE' : splitMode === 'share' ? 'MY SHARE' : 'TOTAL SPEND',
      hideMoney ? `${stats.cinemaAge}` : formatMoney(stats.totalSpend, stats.currency, false),
      '#09090b',
      '#fff8eb'
    );

    stats.uniquePosterTickets.slice(0, 3).forEach((t, i) => {
      drawPosterOnCanvas(ctx, t, SAFE_X + i * 315, 1002, 285, 368, loadedImgs[normalizeStr(t.title)]);
    });

    ctx.fillStyle = theme.card;
    ctx.fillRect(SAFE_X, 1408, 920, 150);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 6;
    ctx.strokeRect(SAFE_X, 1408, 920, 150);
    ctx.fillStyle = '#ff5500';
    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.fillText('ARCHETYPE UNLOCKED', SAFE_X + 32, 1456);
    ctx.fillStyle = theme.cardFg;
    drawFitText(ctx, stats.winningArchetype.name.toUpperCase(), SAFE_X + 32, 1522, 856, 48);
  }

  if (!isThermalCard) {
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.fg;
    ctx.globalAlpha = 0.78;
    ctx.font = 'bold 21px "JetBrains Mono", monospace';
    ctx.fillText('TICKETWRAPPED · 2026', SAFE_X, 1622);
    if (includeAddYours) {
      ctx.fillStyle = theme.accent;
      ctx.globalAlpha = 0.95;
      ctx.textAlign = 'right';
      ctx.fillText('ADD YOURS · #TW2026', W - SAFE_X, 1622);
      ctx.textAlign = 'left';
    }
    ctx.globalAlpha = 1;
  }
}

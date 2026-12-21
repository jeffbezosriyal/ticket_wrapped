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
 * Instagram Stories & Snapchat safe zones.
 * Loads remote movie banners through same-origin /api/img-proxy (with direct CORS fallback)
 * so downloaded cards always include real movie banners without CORS taint.
 */

function loadSingleImage(url, useCors = false) {
  return new Promise((resolve) => {
    const im = new Image();
    if (useCors) im.crossOrigin = 'anonymous';
    let done = false;
    const finish = (val) => {
      if (done) return;
      done = true;
      resolve(val);
    };
    const timer = setTimeout(() => finish(null), 6500);
    im.onload = () => {
      clearTimeout(timer);
      finish(im.naturalWidth > 0 ? im : null);
    };
    im.onerror = () => {
      clearTimeout(timer);
      finish(null);
    };
    im.src = url;
  });
}

async function loadBestCanvasImage(candidates = []) {
  const uniqueUrls = Array.from(new Set(candidates.filter(Boolean)));
  for (const src of uniqueUrls) {
    // Data URLs & blob URLs are already same-origin & taint-free
    if (/^(data:|blob:|\/)/i.test(src)) {
      const img = await loadSingleImage(src, false);
      if (img) return img;
      continue;
    }
    // For remote https:// movie banners, try same-origin /api/img-proxy first to avoid CORS taint
    if (/^https:\/\//i.test(src)) {
      const proxied = await loadSingleImage(`/api/img-proxy?url=${encodeURIComponent(src)}`, false);
      if (proxied) return proxied;
      const direct = await loadSingleImage(src, true);
      if (direct) return direct;
    }
  }
  return null;
}

export function drawPosterOnCanvas(ctx, ticket, x, y, w, h, customImgEl = null, { captionOutside = false } = {}) {
  const title = ticket?.title || 'Untitled';
  const pal = getPosterPalette(title);
  const hasRealFormat = Array.isArray(ticket?.format_tags) && ticket.format_tags.filter(Boolean).length > 0;
  const fmt = hasRealFormat ? getPrimaryFormatLabel(ticket.format_tags) : '';

  const footerH = captionOutside ? Math.round(Math.max(54, h * 0.24)) : 0;
  const imgH = h - footerH;

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x + 6, y + 6, w, h);

  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Artwork area
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, imgH);
  ctx.clip();

  if (customImgEl) {
    const imgRatio = customImgEl.width / customImgEl.height;
    const boxRatio = w / imgH;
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
    ctx.drawImage(customImgEl, sx, sy, sw, sh, x, y, w, imgH);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + w, y + imgH);
    grad.addColorStop(0, pal.bg1);
    grad.addColorStop(1, pal.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, imgH);

    const seed = hashStr(title) % 3;
    ctx.fillStyle = `${pal.shape}55`;
    if (seed === 0) {
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + imgH * 0.45, Math.min(w, imgH) * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = Math.max(2, w * 0.014);
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + imgH * 0.45, Math.min(w, imgH) * 0.42, 0, Math.PI * 2);
      ctx.stroke();
    } else if (seed === 1) {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.15, y + imgH * 0.72);
      ctx.lineTo(x + w * 0.5, y + imgH * 0.22);
      ctx.lineTo(x + w * 0.85, y + imgH * 0.72);
      ctx.closePath();
      ctx.fill();
    } else {
      const box = Math.min(w, imgH) * 0.54;
      ctx.fillRect(x + (w - box) / 2, y + (imgH - box) / 2, box, box);
      ctx.fillStyle = `${pal.accent}70`;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + imgH * 0.5, box * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  if (captionOutside) {
    // Dedicated dark solid caption strip below the movie banner — ZERO text on artwork!
    ctx.fillStyle = '#0b0b10';
    ctx.fillRect(x, y + imgH, w, footerH);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, y + imgH, w, 2);

    ctx.fillStyle = '#f8f8f6';
    drawFitText(
      ctx,
      title.toUpperCase(),
      x + 14,
      y + imgH + Math.round(footerH * 0.48),
      w - 28,
      Math.max(18, Math.round(w * 0.068)),
      '"Archivo Black", Impact, sans-serif',
      '900',
      'left'
    );

    const subChip = ticket?.date_check?.shortLabel || fmt || '';
    if (subChip) {
      ctx.fillStyle = ticket?.date_check?.badgeColor || pal.accent;
      ctx.font = `bold ${Math.max(13, Math.round(w * 0.042))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(subChip.slice(0, 18).toUpperCase(), x + 14, y + imgH + Math.round(footerH * 0.84));
    }
  } else {
    const scrim = ctx.createLinearGradient(x, y + h * 0.52, x, y + h);
    scrim.addColorStop(0, 'rgba(0,0,0,0)');
    scrim.addColorStop(1, 'rgba(0,0,0,0.92)');
    ctx.fillStyle = scrim;
    ctx.fillRect(x, y + h * 0.52, w, h * 0.48);

    if (fmt) {
      const badgeW = Math.min(w - 16, Math.max(54, fmt.length * (w * 0.055) + 16));
      const badgeH = Math.max(18, h * 0.085);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(x + 8, y + 8, badgeW, badgeH);
      ctx.fillStyle = '#09090b';
      ctx.font = `bold ${Math.max(10, Math.round(w * 0.052))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(fmt.slice(0, 10).toUpperCase(), x + 13, y + 8 + badgeH * 0.72);
    }

    ctx.fillStyle = pal.text;
    const fSize = Math.max(14, Math.round(w * 0.095));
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
      ctx.fillText(line.slice(0, 16), x + 10, ly);
    });
  }

  ctx.restore();

  ctx.strokeStyle = '#000';
  ctx.lineWidth = Math.max(2, w * 0.012);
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
  while (size > 14) {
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

  // Preload all needed movie banners & posters via CORS-safe proxy
  const posterImgs = {};
  const bannerImgs = {};
  const allNeeded = [
    ...stats.uniquePosterTickets.slice(0, 6),
    stats.topFormatTicket,
    stats.fastestCatch?.ticket,
    stats.longestFilm,
    stats.shortestFilm,
  ].filter(Boolean);

  const seenKeys = new Set();
  await Promise.all(
    allNeeded.map(async (t) => {
      const k = normalizeStr(t.title);
      if (!k || seenKeys.has(k)) return;
      seenKeys.add(k);
      const custom = customPosters[k];
      const [posterImg, bannerImg] = await Promise.all([
        loadBestCanvasImage([custom, t.poster_url, t.backdrop_url]),
        loadBestCanvasImage([custom, t.backdrop_url, t.poster_url]),
      ]);
      if (posterImg) posterImgs[k] = posterImg;
      if (bannerImg) bannerImgs[k] = bannerImg;
    })
  );

  const fhiText = stats.hasFormatData ? `${stats.fhi}/100` : '—';
  const topFmtText = stats.topFormat ? stats.topFormat.slice(0, 10) : 'N/A';
  const ageText = stats.cinemaAge !== null ? `${stats.cinemaAge}` : '—';
  const hrsText = stats.runtimeCount > 0 ? `${(bufferMins > 0 ? stats.hTotal : stats.hMovie).toFixed(1)}` : '—';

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
    ctx.fillStyle = theme.bg === '#09090b' && theme.fg === '#f8f8f6' ? '#09090b' : theme.bg;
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
    ctx.fillStyle = '#1ed760';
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
      ['HOURS IN DARK', hrsText !== '—' ? `${hrsText} HRS` : '—'],
      ['FORMAT SCORE', fhiText],
      ['PERSONA', stats.schedulePersona.toUpperCase()],
      ['TOTAL SPEND', stats.pricedCount > 0 ? formatMoney(stats.totalSpend, stats.currency, hideMoney) : '—'],
      ['COST / HOUR', stats.costPerHour > 0 ? formatMoney(stats.costPerHour, stats.currency, hideMoney) : '—'],
      ['APP TAX', hideMoney ? '••••' : stats.pricedCount > 0 ? `${stats.feePercent.toFixed(1)}%` : '—'],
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
        posterImgs[normalizeStr(t.title)]
      );
    });

    ctx.fillStyle = '#09090b';
    ctx.globalAlpha = 0.65;
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TICKETWRAPPED · 2026  #TW2026', W / 2, ry + rh - 36);
    ctx.globalAlpha = 1;
  } else if (slideId === 1) {
    // Slide 2: Bigger Movie Banners Wall (Zero First/Final Dates, Clean Outside Captions)
    ctx.fillStyle = theme.fg;
    ctx.font = 'bold 84px "Archivo Black", Impact, sans-serif';
    ctx.fillText('MY 2026', SAFE_X, 446);
    ctx.fillStyle = theme.accent;
    ctx.fillText('REEL.', SAFE_X, 526);

    const visible = stats.uniquePosterTickets.slice(0, 6);
    if (visible.length === 1) {
      const t = visible[0];
      drawPosterOnCanvas(ctx, t, SAFE_X, 590, 920, 680, bannerImgs[normalizeStr(t.title)], { captionOutside: true });
    } else if (visible.length <= 4) {
      visible.forEach((t, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        drawPosterOnCanvas(
          ctx,
          t,
          SAFE_X + col * 474,
          574 + row * 432,
          446,
          404,
          bannerImgs[normalizeStr(t.title)],
          { captionOutside: true }
        );
      });
    } else {
      visible.forEach((t, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        drawPosterOnCanvas(
          ctx,
          t,
          SAFE_X + col * 474,
          566 + row * 296,
          446,
          274,
          bannerImgs[normalizeStr(t.title)],
          { captionOutside: true }
        );
      });
    }

    const langCount = Object.keys(stats.langCounts).length;
    ctx.fillStyle = theme.card;
    ctx.fillRect(SAFE_X, 1482, 920, 74);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 5;
    ctx.strokeRect(SAFE_X, 1482, 920, 74);
    ctx.fillStyle = theme.cardFg;
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${stats.uniqueFilms} FILMS  •  ${stats.N} SHOWS${langCount > 0 ? `  •  ${langCount} LANGS` : ''}`,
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

    drawStatBlock(SAFE_X, 636, 440, 180, 'FORMAT INDEX', fhiText, theme.card, theme.cardFg);
    drawStatBlock(560, 636, 440, 180, 'TOP FORMAT', topFmtText, theme.accent, '#09090b');

    if (stats.topFormatTicket) {
      drawPosterOnCanvas(
        ctx,
        stats.topFormatTicket,
        295,
        860,
        490,
        685,
        posterImgs[normalizeStr(stats.topFormatTicket.title)]
      );
    }
  } else if (slideId === 5) {
    ctx.fillStyle = theme.fg;
    ctx.font = 'bold 84px "Archivo Black", Impact, sans-serif';
    ctx.fillText('RELEASE', SAFE_X, 446);
    ctx.fillStyle = theme.accent;
    ctx.fillText('RADAR.', SAFE_X, 528);

    if (stats.fastestCatch?.ticket) {
      drawPosterOnCanvas(
        ctx,
        stats.fastestCatch.ticket,
        SAFE_X,
        566,
        920,
        520,
        bannerImgs[normalizeStr(stats.fastestCatch.ticket.title)],
        { captionOutside: true }
      );
    } else {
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
      ctx.fillText(ageText, W / 2, 816);
      ctx.fillStyle = '#fff8eb';
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.fillText('CINEMA AGE', W / 2, 872);
      ctx.textAlign = 'left';
    }

    drawStatBlock(
      SAFE_X,
      1130,
      440,
      175,
      'FDFS / WKND',
      stats.hasOpeningData ? `${stats.dna.U}%` : '—',
      theme.card,
      theme.cardFg
    );
    drawStatBlock(
      560,
      1130,
      440,
      175,
      'CINEMA AGE',
      ageText !== '—' ? `${ageText} YRS` : '—',
      theme.accent,
      '#09090b'
    );

    ctx.fillStyle = '#000';
    ctx.fillRect(SAFE_X + 10, 1345, 920, 175);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(SAFE_X, 1335, 920, 175);
    ctx.strokeStyle = '#1ed760';
    ctx.lineWidth = 5;
    ctx.strokeRect(SAFE_X, 1335, 920, 175);
    ctx.fillStyle = '#1ed760';
    ctx.font = 'bold 23px "JetBrains Mono", monospace';
    ctx.fillText('RELEASE-DATE CROSS-CHECK', SAFE_X + 30, 1388);
    ctx.fillStyle = '#fff8eb';
    drawFitText(
      ctx,
      stats.avgDaysAfterRelease !== null
        ? `Average ${stats.avgDaysAfterRelease}d after theatrical release · ${stats.fdfsCount} FDFS catch(es)`
        : `${stats.datedCount}/${stats.N} tickets verified with show dates`,
      SAFE_X + 30,
      1452,
      860,
      28,
      '"Space Grotesk", sans-serif',
      '600',
      'left'
    );
  } else if (slideId === 10) {
    ctx.fillStyle = theme.accent;
    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.fillText(`OFFICIAL 2026 ARCHETYPE · #TW2026`, SAFE_X, 424);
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
      drawPosterOnCanvas(ctx, t, SAFE_X + i * 315, 600, 285, 395, posterImgs[normalizeStr(t.title)]);
    });

    drawStatBlock(SAFE_X, 1036, 440, 170, 'FORMAT INDEX', fhiText, theme.card, theme.cardFg);
    drawStatBlock(560, 1036, 440, 170, 'CINEMA AGE', ageText !== '—' ? `${ageText} YRS` : '—', theme.accent, '#09090b');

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
      `QUOTE: "${(hotTake || 'Best seat is non-negotiable.').slice(0, 44)}"`,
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
    drawStatBlock(560, 586, 440, 175, 'HOURS', hrsText, theme.accent, '#09090b');
    drawStatBlock(SAFE_X, 786, 440, 175, 'FORMAT INDEX', fhiText, '#1028ff', '#fff8eb');
    drawStatBlock(
      560,
      786,
      440,
      175,
      hideMoney || stats.pricedCount === 0 ? 'CINEMA AGE' : splitMode === 'share' ? 'MY SHARE' : 'TOTAL SPEND',
      hideMoney || stats.pricedCount === 0 ? ageText : formatMoney(stats.totalSpend, stats.currency, false),
      '#09090b',
      '#fff8eb'
    );

    stats.uniquePosterTickets.slice(0, 3).forEach((t, i) => {
      drawPosterOnCanvas(ctx, t, SAFE_X + i * 315, 1002, 285, 368, posterImgs[normalizeStr(t.title)]);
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

import {
  CANVAS_W,
  CANVAS_H,
  SAFE_TOP,
  SAFE_BOTTOM,
  SAFE_X,
  SLIDE_META,
  SHARE_THEMES,
} from '../data/constants.js';
import {
  normalizeStr,
  hashStr,
  formatMoney,
  formatShortDate,
  getPrimaryFormatLabel,
  getPosterPalette,
} from '../utils/formatters.js';

/**
 * Taint-free 1080×1920 Canvas PNG renderer engineered for
 * Instagram Stories & Snapchat safe zones.
 *
 * - Renders ALL 12 Story Slides (0–11) faithfully as they appear in WrappedDeck.
 * - Supports "original" (each slide's native Spotify Wrapped palette),
 *   4 stylized color themes ("acid", "obsidian", "cobalt", "sunset"),
 *   and an authentic serrated-edge "thermal" POS Receipt renderer for EVERY slide.
 */

const W = CANVAS_W;
const H = CANVAS_H;
const CONTENT_W = W - SAFE_X * 2; // 920px

/* ------------------------------------------------------------------ */
/*  Image Loading (CORS-safe via same-origin /api/img-proxy)          */
/* ------------------------------------------------------------------ */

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
    if (/^(data:|blob:|\/)/i.test(src)) {
      const img = await loadSingleImage(src, false);
      if (img) return img;
      continue;
    }
    if (/^https:\/\//i.test(src)) {
      const proxied = await loadSingleImage(`/api/img-proxy?url=${encodeURIComponent(src)}`, false);
      if (proxied) return proxied;
      const direct = await loadSingleImage(src, true);
      if (direct) return direct;
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/*  Color & Contrast Helpers                                          */
/* ------------------------------------------------------------------ */

function hexToRgb(hex) {
  const clean = String(hex || '#09090b').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function getLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const toLin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function contrastInk(bgHex) {
  return getLuminance(bgHex) > 0.36 ? '#09090b' : '#f8f8f6';
}

function withAlpha(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * Resolves the active visual palette for any (slideId, themeId) pair.
 * - "original": preserves the exact native SLIDE_META palette of that slide.
 * - Named themes: re-skins any slide while preserving readable contrast.
 */
function resolvePalette(slideId, themeId) {
  const slideMeta = SLIDE_META[slideId] || SLIDE_META[0];
  if (themeId === 'original' || !SHARE_THEMES[themeId]) {
    const isLightBg = getLuminance(slideMeta.bg) > 0.36;
    return {
      isOriginal: true,
      bg: slideMeta.bg,
      fg: slideMeta.fg,
      subFg: isLightBg ? 'rgba(9,9,11,0.72)' : 'rgba(248,248,246,0.76)',
      accent: slideMeta.accent,
      accentFg: contrastInk(slideMeta.accent),
      blob1: slideMeta.blob1 || slideMeta.accent,
      blob2: slideMeta.blob2 || slideMeta.accent,
      cardBg: isLightBg ? '#09090b' : 'rgba(9,9,11,0.58)',
      cardFg: '#f8f8f6',
      cardBorder: isLightBg ? '#09090b' : 'rgba(255,255,255,0.18)',
      pillBg: isLightBg ? '#09090b' : slideMeta.accent,
      pillFg: isLightBg ? slideMeta.accent : contrastInk(slideMeta.accent),
      pattern: slideMeta.pattern || 'contours',
      watermark: slideMeta.watermark || '2026',
      isLightBg,
    };
  }

  const th = SHARE_THEMES[themeId];
  const isLightBg = getLuminance(th.bg) > 0.36;
  return {
    isOriginal: false,
    bg: th.bg,
    fg: th.fg,
    subFg: isLightBg ? 'rgba(9,9,11,0.74)' : 'rgba(248,248,246,0.76)',
    accent: th.accent,
    accentFg: contrastInk(th.accent),
    blob1: th.blob1 || th.accent,
    blob2: th.blob2 || th.accent,
    cardBg: th.card || (isLightBg ? '#09090b' : '#16161d'),
    cardFg: th.cardFg || '#f8f8f6',
    cardBorder: isLightBg ? '#09090b' : withAlpha(th.accent, 0.38),
    pillBg: isLightBg ? '#09090b' : th.accent,
    pillFg: isLightBg ? th.accent : contrastInk(th.accent),
    pattern: th.pattern || slideMeta.pattern || 'contours',
    watermark: slideMeta.watermark || '2026',
    isLightBg,
  };
}

/* ------------------------------------------------------------------ */
/*  Drawing Primitives                                                */
/* ------------------------------------------------------------------ */

function roundRectPath(ctx, x, y, w, h, r = 24) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCard(ctx, x, y, w, h, {
  radius = 28,
  fill = 'rgba(9,9,11,0.62)',
  stroke = 'rgba(255,255,255,0.18)',
  lineWidth = 3,
  shadow = false,
} = {}) {
  ctx.save();
  if (shadow) {
    roundRectPath(ctx, x + 8, y + 10, w, h, radius);
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fill();
  }
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke && lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

function drawPill(ctx, text, cx, y, {
  bg = '#09090b',
  fg = '#f8f8f6',
  stroke = null,
  fontSize = 22,
  padX = 26,
  height = 46,
  align = 'center',
  maxW = 860,
} = {}) {
  ctx.save();
  ctx.font = `bold ${fontSize}px "JetBrains Mono", monospace`;
  let label = String(text || '');
  while (label.length > 6 && ctx.measureText(label).width > maxW - padX * 2) {
    label = `${label.slice(0, -2)}…`;
  }
  const tw = ctx.measureText(label).width;
  const pw = Math.min(maxW, Math.ceil(tw + padX * 2));
  const px = align === 'left' ? cx : align === 'right' ? cx - pw : cx - pw / 2;

  roundRectPath(ctx, px, y, pw, height, height / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, px + pw / 2, y + height / 2 + 1);
  ctx.restore();
  return pw;
}

function drawFitText(
  ctx,
  text,
  x,
  y,
  maxW,
  startSize,
  fontFamily = '"Archivo Black", Impact, sans-serif',
  weight = '900',
  align = 'left',
  minSize = 16
) {
  let size = startSize;
  const safeText = String(text || '');
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    if (ctx.measureText(safeText).width <= maxW) break;
    size -= 2;
  }
  ctx.textAlign = align;
  ctx.fillText(safeText, x, y);
  return size;
}

function wrapLines(ctx, text, maxW, maxLines = 3) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length === maxLines) break;
    } else {
      cur = test;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.length > 0) {
    let last = lines[maxLines - 1];
    while (last.length > 4 && ctx.measureText(last).width > maxW) {
      last = `${last.slice(0, -2)}…`;
    }
    lines[maxLines - 1] = last;
  }
  return lines;
}

/* ------------------------------------------------------------------ */
/*  Movie Poster Renderer                                             */
/* ------------------------------------------------------------------ */

export function drawPosterOnCanvas(
  ctx,
  ticket,
  x,
  y,
  w,
  h,
  customImgEl = null,
  { captionOutside = false, radius = 18, monochrome = false } = {}
) {
  const title = ticket?.title || 'Untitled';
  const pal = getPosterPalette(title);
  const hasRealFormat = Array.isArray(ticket?.format_tags) && ticket.format_tags.filter(Boolean).length > 0;
  const fmt = hasRealFormat ? getPrimaryFormatLabel(ticket.format_tags) : '';

  const footerH = captionOutside ? Math.round(Math.max(58, h * 0.25)) : 0;
  const imgH = h - footerH;

  ctx.save();
  roundRectPath(ctx, x + 5, y + 6, w, h, radius);
  ctx.fillStyle = monochrome ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.42)';
  ctx.fill();

  roundRectPath(ctx, x, y, w, h, radius);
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
    if (monochrome) ctx.filter = 'grayscale(100%) contrast(125%)';
    ctx.drawImage(customImgEl, sx, sy, sw, sh, x, y, w, imgH);
    ctx.filter = 'none';
  } else {
    const grad = ctx.createLinearGradient(x, y, x + w, y + imgH);
    grad.addColorStop(0, monochrome ? '#2b2926' : pal.bg1);
    grad.addColorStop(1, monochrome ? '#524e47' : pal.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, imgH);

    const seed = hashStr(title) % 3;
    ctx.fillStyle = monochrome ? 'rgba(255,255,255,0.15)' : `${pal.shape}55`;
    if (seed === 0) {
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + imgH * 0.45, Math.min(w, imgH) * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (seed === 1) {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.15, y + imgH * 0.72);
      ctx.lineTo(x + w * 0.5, y + imgH * 0.22);
      ctx.lineTo(x + w * 0.85, y + imgH * 0.72);
      ctx.closePath();
      ctx.fill();
    } else {
      const box = Math.min(w, imgH) * 0.52;
      ctx.fillRect(x + (w - box) / 2, y + (imgH - box) / 2, box, box);
    }
  }
  ctx.restore();

  if (captionOutside) {
    ctx.fillStyle = monochrome ? '#1d1c1a' : '#0b0b10';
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
      Math.max(17, Math.round(w * 0.068)),
      '"Archivo Black", Impact, sans-serif',
      '900',
      'left',
      13
    );

    const subChip = ticket?.date_check?.shortLabel || fmt || '';
    if (subChip) {
      ctx.fillStyle = monochrome ? '#e5dfd1' : ticket?.date_check?.badgeColor || pal.accent;
      ctx.font = `bold ${Math.max(13, Math.round(w * 0.04))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(subChip.slice(0, 18).toUpperCase(), x + 14, y + imgH + Math.round(footerH * 0.84));
    }
  } else {
    const scrim = ctx.createLinearGradient(x, y + h * 0.54, x, y + h);
    scrim.addColorStop(0, 'rgba(0,0,0,0)');
    scrim.addColorStop(1, 'rgba(0,0,0,0.9)');
    ctx.fillStyle = scrim;
    ctx.fillRect(x, y + h * 0.54, w, h * 0.46);

    ctx.fillStyle = '#f8f8f6';
    const fSize = Math.max(14, Math.round(w * 0.095));
    ctx.font = `900 ${fSize}px "Archivo Black", Impact, sans-serif`;
    const shown = wrapLines(ctx, title.toUpperCase(), w - 20, 2);
    ctx.textAlign = 'left';
    shown.forEach((line, idx) => {
      const ly = y + h - 16 - (shown.length - 1 - idx) * (fSize * 1.1);
      ctx.fillText(line, x + 10, ly);
    });
  }

  ctx.restore();

  roundRectPath(ctx, x, y, w, h, radius);
  ctx.strokeStyle = monochrome ? '#161616' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = Math.max(2, w * 0.008);
  ctx.stroke();
}

/* ------------------------------------------------------------------ */
/*  Theme & Slide Backdrop Engine                                     */
/* ------------------------------------------------------------------ */

function drawThemeBackdrop(ctx, pal) {
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);

  // Soft Spotify Wrapped radial blobs
  const g1 = ctx.createRadialGradient(180, 320, 30, 180, 320, 520);
  g1.addColorStop(0, withAlpha(pal.blob1, 0.34));
  g1.addColorStop(1, withAlpha(pal.blob1, 0));
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(W - 140, H - 340, 30, W - 140, H - 340, 560);
  g2.addColorStop(0, withAlpha(pal.blob2, 0.34));
  g2.addColorStop(1, withAlpha(pal.blob2, 0));
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // Theme / slide surface pattern
  ctx.save();
  const patInk = pal.isLightBg ? 'rgba(9,9,11,0.08)' : 'rgba(255,255,255,0.065)';
  if (pal.pattern === 'blueprint') {
    ctx.strokeStyle = withAlpha(pal.accent, 0.14);
    ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  } else if (pal.pattern === 'stripes') {
    ctx.strokeStyle = patInk;
    ctx.lineWidth = 22;
    for (let i = -H; i < W + H; i += 88) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + H * 0.5, H);
      ctx.stroke();
    }
  } else if (pal.pattern === 'hazard') {
    ctx.strokeStyle = 'rgba(9,9,11,0.09)';
    ctx.lineWidth = 32;
    for (let i = -H; i < W + H; i += 96) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - H * 0.45, H);
      ctx.stroke();
    }
  } else if (pal.pattern === 'halftone') {
    ctx.fillStyle = patInk;
    for (let y = 40; y < H; y += 44) {
      for (let x = 40; x < W; x += 44) {
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // contours
    ctx.strokeStyle = withAlpha(pal.accent, 0.18);
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(W - 100, 320, 420, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = withAlpha(pal.blob2, 0.14);
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(100, H - 300, 360, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Giant subtle background watermark
  ctx.save();
  ctx.fillStyle = pal.isLightBg ? 'rgba(9,9,11,0.055)' : 'rgba(248,248,246,0.05)';
  ctx.font = '900 320px "Archivo Black", Impact, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(pal.watermark, W + 24, H * 0.52);
  ctx.restore();

  // Top & Bottom IG/Snap safe-zone scrims
  const topScrim = ctx.createLinearGradient(0, 0, 0, SAFE_TOP + 40);
  topScrim.addColorStop(0, 'rgba(0,0,0,0.42)');
  topScrim.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, W, SAFE_TOP + 40);

  const botScrim = ctx.createLinearGradient(0, H - SAFE_BOTTOM - 40, 0, H);
  botScrim.addColorStop(0, 'rgba(0,0,0,0)');
  botScrim.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = botScrim;
  ctx.fillRect(0, H - SAFE_BOTTOM - 40, W, SAFE_BOTTOM + 40);
}

function drawTopMetaBar(ctx, slideMeta, cleanHandle, pal) {
  const y = 304;
  drawPill(ctx, `● ${slideMeta.num}/12 · ${slideMeta.short.toUpperCase()}`, SAFE_X, y, {
    bg: 'rgba(9,9,11,0.68)',
    fg: '#ffffff',
    stroke: 'rgba(255,255,255,0.22)',
    fontSize: 21,
    padX: 24,
    height: 48,
    align: 'left',
  });

  const handleDisplay = cleanHandle.length > 18 ? `${cleanHandle.slice(0, 17)}…` : cleanHandle;
  drawPill(ctx, handleDisplay, W - SAFE_X, y, {
    bg: 'rgba(9,9,11,0.68)',
    fg: '#1ed760',
    stroke: withAlpha(pal.accent, 0.55),
    fontSize: 21,
    padX: 24,
    height: 48,
    align: 'right',
    maxW: 360,
  });
}

function drawBottomFooter(ctx, pal, includeAddYours) {
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.fg;
  ctx.globalAlpha = 0.78;
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.fillText('TICKETWRAPPED · 2026', SAFE_X, 1622);
  ctx.globalAlpha = 1;

  if (includeAddYours) {
    drawPill(ctx, 'ADD YOURS · #TW2026', W - SAFE_X, 1588, {
      bg: pal.isLightBg ? '#09090b' : withAlpha(pal.accent, 0.18),
      fg: pal.accent,
      stroke: pal.accent,
      fontSize: 19,
      padX: 22,
      height: 44,
      align: 'right',
    });
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Radar Chart Canvas Renderer (matches RadarChart.jsx)              */
/* ------------------------------------------------------------------ */

function drawRadarOnCanvas(ctx, dna, cx, cy, rMax, accent, { monochrome = false } = {}) {
  const axes = [
    { key: 'V', label: 'VOL' },
    { key: 'F', label: 'FMT' },
    { key: 'U', label: 'FDFS' },
    { key: 'L', label: 'NITE' },
    { key: 'X', label: 'LUX' },
    { key: 'D', label: 'DIV' },
  ];
  const pt = (val, i, scale = 1) => {
    const a = (Math.PI * 2 * i) / axes.length - Math.PI / 2;
    const r = (val / 100) * rMax * scale;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };

  ctx.save();
  [25, 50, 75, 100].forEach((lvl) => {
    ctx.beginPath();
    axes.forEach((_, i) => {
      const [px, py] = pt(lvl, i);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    if (lvl === 100) {
      ctx.fillStyle = monochrome ? 'rgba(22,22,22,0.04)' : 'rgba(255,255,255,0.05)';
      ctx.fill();
    }
    ctx.strokeStyle = monochrome ? 'rgba(22,22,22,0.22)' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  axes.forEach((ax, i) => {
    const [ex, ey] = pt(100, i);
    const [lx, ly] = pt(124, i);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = monochrome ? 'rgba(22,22,22,0.18)' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = monochrome ? '#161616' : '#f8f8f6';
    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ax.label, lx, ly);
  });

  ctx.beginPath();
  axes.forEach((ax, i) => {
    const [px, py] = pt(Math.max(12, dna?.[ax.key] ?? 0), i);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = monochrome ? 'rgba(22,22,22,0.22)' : withAlpha(accent, 0.34);
  ctx.fill();
  ctx.strokeStyle = monochrome ? '#161616' : accent;
  ctx.lineWidth = 5;
  ctx.stroke();

  axes.forEach((ax, i) => {
    const [px, py] = pt(Math.max(12, dna?.[ax.key] ?? 0), i);
    ctx.beginPath();
    ctx.arc(px, py, 8, 0, Math.PI * 2);
    ctx.fillStyle = monochrome ? '#161616' : accent;
    ctx.fill();
    ctx.strokeStyle = monochrome ? '#f8f4ea' : '#09090b';
    ctx.lineWidth = 3;
    ctx.stroke();
  });
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Standard & Themed 12-Slide Renderers (Exact StorySlides Parity)   */
/* ------------------------------------------------------------------ */

function renderThemedSlide(ctx, slideId, stats, pal, {
  hideMoney,
  splitMode,
  bufferMins,
  cleanHandle,
  hotTake,
  posterImgs,
  bannerImgs,
}) {
  const posters = stats.uniquePosterTickets || [];
  const hrs = bufferMins > 0 ? stats.hTotal : stats.hMovie;
  const hasRuntime = stats.runtimeCount > 0;
  const hrsText = hasRuntime ? hrs.toFixed(1) : '—';
  const fhiText = stats.hasFormatData ? `${stats.fhi}` : '—';
  const ageText = stats.cinemaAge !== null ? `${stats.cinemaAge}` : '—';

  switch (slideId) {
    /* -------------------- 01: COLD OPEN -------------------- */
    case 0: {
      // Faint tilted 3x3 poster mosaic behind ticket stub
      if (posters.length > 0) {
        ctx.save();
        ctx.globalAlpha = 0.14;
        ctx.translate(W / 2, H / 2);
        ctx.rotate((-6 * Math.PI) / 180);
        for (let i = 0; i < 9; i++) {
          const t = posters[i % posters.length];
          const col = i % 3;
          const row = Math.floor(i / 3);
          const px = -510 + col * 350;
          const py = -640 + row * 440;
          drawPosterOnCanvas(ctx, t, px, py, 320, 410, posterImgs[normalizeStr(t.title)], { radius: 14 });
        }
        ctx.restore();
      }

      drawPill(ctx, '2026 CINEMA WRAPPED', W / 2, 392, {
        bg: pal.pillBg,
        fg: pal.pillFg,
        fontSize: 22,
        height: 46,
      });

      ctx.fillStyle = pal.fg;
      drawFitText(ctx, 'YOUR 2026', W / 2, 540, CONTENT_W, 114, '"Archivo Black", Impact, sans-serif', '900', 'center');
      ctx.fillStyle = pal.accent;
      drawFitText(ctx, 'IN THE DARK.', W / 2, 646, CONTENT_W, 114, '"Archivo Black", Impact, sans-serif', '900', 'center');

      ctx.fillStyle = pal.subFg;
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${cleanHandle}  ·  ${stats.N} screenings  ·  ${stats.uniqueFilms} films`, W / 2, 706);

      // Tearable Cinema Ticket Stub Hero
      const tx = SAFE_X;
      const ty = 815;
      const tw = CONTENT_W;
      const th = 390;
      const stubW = 195;
      const mainW = tw - stubW;

      // Hard drop shadow
      roundRectPath(ctx, tx + 14, ty + 14, tw, th, 34);
      ctx.fillStyle = '#000';
      ctx.fill();

      // Main ticket body
      ctx.save();
      roundRectPath(ctx, tx, ty, mainW, th, 34);
      ctx.fillStyle = pal.accent;
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 7;
      ctx.stroke();

      // Right tear stub
      roundRectPath(ctx, tx + mainW, ty, stubW, th, 34);
      ctx.fillStyle = '#f8f8f6';
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 7;
      ctx.stroke();

      // Perforation dashed seam
      ctx.setLineDash([14, 12]);
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(tx + mainW, ty + 28);
      ctx.lineTo(tx + mainW, ty + th - 28);
      ctx.stroke();
      ctx.setLineDash([]);

      // Semi-circle ticket punch notches
      ctx.fillStyle = pal.bg;
      ctx.beginPath();
      ctx.arc(tx + mainW, ty, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tx + mainW, ty + th, 24, 0, Math.PI * 2);
      ctx.fill();

      // Ticket text
      const ticketInk = contrastInk(pal.accent);
      ctx.fillStyle = ticketInk;
      ctx.textAlign = 'left';
      ctx.font = 'bold 23px "JetBrains Mono", monospace';
      ctx.fillText('ADMIT ONE · SCREEN 01', tx + 44, ty + 70);
      drawFitText(ctx, 'TICKET', tx + 44, ty + 185, mainW - 88, 102);
      drawFitText(ctx, 'WRAPPED', tx + 44, ty + 280, mainW - 88, 102);
      ctx.font = 'bold 25px "JetBrains Mono", monospace';
      ctx.fillText(
        `${stats.N} SHOWS  •  ${hasRuntime ? `${stats.hMovie.toFixed(1)} HRS` : `${stats.uniqueFilms} FILMS`}`,
        tx + 44,
        ty + 344
      );

      // Vertical TEAR HERE text on stub
      ctx.save();
      ctx.translate(tx + mainW + stubW / 2, ty + th / 2 - 20);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#09090b';
      ctx.font = 'bold 24px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TEAR HERE', 0, 8);
      ctx.restore();

      // Lightning bolt badge on stub
      ctx.fillStyle = '#ff2e93';
      ctx.beginPath();
      const bx = tx + mainW + stubW / 2;
      const by = ty + th - 68;
      ctx.moveTo(bx + 6, by - 26);
      ctx.lineTo(bx - 18, by + 4);
      ctx.lineTo(bx - 2, by + 4);
      ctx.lineTo(bx - 8, by + 28);
      ctx.lineTo(bx + 18, by - 4);
      ctx.lineTo(bx + 2, by - 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Bottom 4 feature pills
      const tags = ['BANNERS', 'DATES', 'FORMAT IQ', 'ARCHETYPE'];
      const pillW = (CONTENT_W - 42) / 4;
      tags.forEach((tag, i) => {
        const px = SAFE_X + i * (pillW + 14);
        drawCard(ctx, px, 1468, pillW, 64, {
          radius: 32,
          fill: 'rgba(9,9,11,0.72)',
          stroke: 'rgba(255,255,255,0.2)',
          lineWidth: 2.5,
        });
        ctx.fillStyle = pal.accent;
        ctx.font = 'bold 21px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, px + pillW / 2, 1500);
        ctx.textBaseline = 'alphabetic';
      });
      break;
    }

    /* -------------------- 02: MOVIE BANNERS WALL -------------------- */
    case 1: {
      ctx.fillStyle = pal.fg;
      drawFitText(ctx, 'YOUR 2026 REEL', W / 2, 444, CONTENT_W, 82, '"Archivo Black", Impact, sans-serif', '900', 'center');
      ctx.fillStyle = pal.accent;
      ctx.font = 'bold 24px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${stats.uniqueFilms} VERIFIED FILMS ON THE BIG SCREEN`, W / 2, 488);

      const visible = posters.slice(0, 6);
      const count = visible.length;
      const areaTop = 532;
      const areaH = 910;
      const gap = 24;

      if (count === 1) {
        drawPosterOnCanvas(ctx, visible[0], SAFE_X, areaTop + 90, CONTENT_W, 680, bannerImgs[normalizeStr(visible[0].title)], {
          captionOutside: true,
        });
      } else if (count === 2) {
        const cardH = Math.floor((areaH - gap) / 2);
        visible.forEach((t, i) => {
          drawPosterOnCanvas(ctx, t, SAFE_X, areaTop + i * (cardH + gap), CONTENT_W, cardH, bannerImgs[normalizeStr(t.title)], {
            captionOutside: true,
          });
        });
      } else if (count === 3) {
        const heroH = 445;
        const rowH = areaH - heroH - gap;
        const halfW = (CONTENT_W - gap) / 2;
        drawPosterOnCanvas(ctx, visible[0], SAFE_X, areaTop, CONTENT_W, heroH, bannerImgs[normalizeStr(visible[0].title)], {
          captionOutside: true,
        });
        visible.slice(1).forEach((t, i) => {
          drawPosterOnCanvas(
            ctx,
            t,
            SAFE_X + i * (halfW + gap),
            areaTop + heroH + gap,
            halfW,
            rowH,
            bannerImgs[normalizeStr(t.title)],
            { captionOutside: true }
          );
        });
      } else if (count === 4) {
        const halfW = (CONTENT_W - gap) / 2;
        const rowH = (areaH - gap) / 2;
        visible.forEach((t, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          drawPosterOnCanvas(
            ctx,
            t,
            SAFE_X + col * (halfW + gap),
            areaTop + row * (rowH + gap),
            halfW,
            rowH,
            bannerImgs[normalizeStr(t.title)],
            { captionOutside: true }
          );
        });
      } else if (count === 5) {
        const heroH = 310;
        const rowH = (areaH - heroH - gap * 2) / 2;
        const halfW = (CONTENT_W - gap) / 2;
        drawPosterOnCanvas(ctx, visible[0], SAFE_X, areaTop, CONTENT_W, heroH, bannerImgs[normalizeStr(visible[0].title)], {
          captionOutside: true,
        });
        visible.slice(1).forEach((t, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          drawPosterOnCanvas(
            ctx,
            t,
            SAFE_X + col * (halfW + gap),
            areaTop + heroH + gap + row * (rowH + gap),
            halfW,
            rowH,
            bannerImgs[normalizeStr(t.title)],
            { captionOutside: true }
          );
        });
      } else {
        const halfW = (CONTENT_W - gap) / 2;
        const rowH = (areaH - gap * 2) / 3;
        visible.forEach((t, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          drawPosterOnCanvas(
            ctx,
            t,
            SAFE_X + col * (halfW + gap),
            areaTop + row * (rowH + gap),
            halfW,
            rowH,
            bannerImgs[normalizeStr(t.title)],
            { captionOutside: true }
          );
        });
      }

      // Bottom 3 stat pills
      const extraCount = Math.max(0, posters.length - count);
      const langCount = Object.keys(stats.langCounts || {}).length;
      const thirdLabel =
        extraCount > 0
          ? `+${extraCount} MORE`
          : langCount > 0
          ? `${langCount} LANG${langCount > 1 ? 'S' : ''}`
          : `${stats.datedCount} DATED`;
      const pillW = (CONTENT_W - 32) / 3;
      [
        { text: `${stats.uniqueFilms} FILMS`, bg: 'rgba(9,9,11,0.68)', fg: '#f8f8f6' },
        { text: `${stats.N} SHOWS`, bg: 'rgba(9,9,11,0.68)', fg: '#f8f8f6' },
        { text: thirdLabel, bg: pal.accent, fg: pal.accentFg },
      ].forEach((p, i) => {
        const px = SAFE_X + i * (pillW + 16);
        drawCard(ctx, px, 1480, pillW, 68, {
          radius: 34,
          fill: p.bg,
          stroke: 'rgba(255,255,255,0.2)',
          lineWidth: 2.5,
        });
        ctx.fillStyle = p.fg;
        ctx.font = 'bold 24px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.text, px + pillW / 2, 1514);
        ctx.textBaseline = 'alphabetic';
      });
      break;
    }

    /* -------------------- 03: HOURS IN THE DARK -------------------- */
    case 2: {
      drawPill(ctx, `VERIFIED RUNTIME · ${stats.runtimeCount}/${stats.N} FILMS`, W / 2, 392, {
        bg: pal.pillBg,
        fg: pal.pillFg,
        fontSize: 21,
        height: 46,
      });

      // Big Hero Number + HOURS OFFLINE
      ctx.save();
      ctx.font = '900 162px "Archivo Black", Impact, sans-serif';
      const numW = ctx.measureText(hrsText).width;
      const totalW = Math.min(CONTENT_W, numW + 250);
      const startX = W / 2 - totalW / 2;
      ctx.fillStyle = pal.accent;
      ctx.textAlign = 'left';
      ctx.fillText(hrsText, startX, 586);
      ctx.fillStyle = pal.fg;
      ctx.font = '900 50px "Archivo Black", Impact, sans-serif';
      ctx.fillText('HOURS', startX + numW + 22, 530);
      ctx.fillText('OFFLINE', startX + numW + 22, 584);
      ctx.restore();

      if (hasRuntime && bufferMins > 0) {
        drawPill(ctx, '✓ INCLUDING +22M ADS & INTERVAL EST.', W / 2, 616, {
          bg: 'rgba(9,9,11,0.65)',
          fg: pal.accent,
          stroke: pal.accent,
          fontSize: 19,
          height: 42,
        });
      }

      // 3 Comparison Cards
      const comparisons = [
        { label: 'DOMESTIC FLIGHTS', val: hasRuntime ? `${(hrs / 2.4).toFixed(1)}×` : '—', sub: 'Airplane mode willingly ON' },
        { label: 'FULL MARATHONS', val: hasRuntime ? `${(hrs / 4.2).toFixed(1)}×` : '—', sub: 'Zero cardio, 100% Dolby' },
        { label: 'SLEEP CYCLES', val: hasRuntime ? `${(hrs / 7.5).toFixed(1)}×` : '—', sub: 'Dreaming in 4K Laser' },
      ];
      comparisons.forEach((row, idx) => {
        const cy = 708 + idx * 182;
        drawCard(ctx, SAFE_X, cy, CONTENT_W, 156, {
          radius: 28,
          fill: pal.cardBg,
          stroke: pal.cardBorder,
          lineWidth: 3,
          shadow: true,
        });
        ctx.textAlign = 'left';
        ctx.fillStyle = pal.accent;
        ctx.font = 'bold 25px "JetBrains Mono", monospace';
        ctx.fillText(row.label, SAFE_X + 38, cy + 62);
        ctx.fillStyle = withAlpha(pal.cardFg, 0.78);
        ctx.font = '600 24px "JetBrains Mono", monospace';
        ctx.fillText(row.sub, SAFE_X + 38, cy + 110);

        ctx.fillStyle = pal.cardFg;
        drawFitText(ctx, row.val, W - SAFE_X - 38, cy + 102, 240, 74, '"Archivo Black", Impact, sans-serif', '900', 'right');
      });

      // Longest & Quickest mini cards
      const miniW = (CONTENT_W - 24) / 2;
      const miniY = 1288;
      [
        { label: 'LONGEST', color: pal.accent, film: stats.longestFilm },
        { label: 'QUICKEST', color: '#ff2e93', film: stats.shortestFilm },
      ].forEach((item, idx) => {
        if (!item.film) return;
        const mx = SAFE_X + idx * (miniW + 24);
        drawCard(ctx, mx, miniY, miniW, 232, {
          radius: 24,
          fill: pal.cardBg,
          stroke: pal.cardBorder,
          lineWidth: 3,
        });
        drawPosterOnCanvas(ctx, item.film, mx + 20, miniY + 22, 126, 188, posterImgs[normalizeStr(item.film.title)], {
          radius: 12,
        });
        ctx.textAlign = 'left';
        ctx.fillStyle = item.color;
        ctx.font = 'bold 22px "JetBrains Mono", monospace';
        ctx.fillText(item.label, mx + 166, miniY + 66);
        ctx.fillStyle = pal.cardFg;
        drawFitText(ctx, `${item.film.runtime_mins}m`, mx + 166, miniY + 126, miniW - 184, 54);
        ctx.fillStyle = withAlpha(pal.cardFg, 0.78);
        ctx.font = 'bold 22px "JetBrains Mono", monospace';
        const lines = wrapLines(ctx, item.film.title, miniW - 186, 2);
        lines.forEach((ln, li) => ctx.fillText(ln, mx + 166, miniY + 168 + li * 30));
      });
      break;
    }

    /* -------------------- 04: THE RECEIPT DROP -------------------- */
    case 3: {
      drawPill(ctx, 'DAMAGE REPORT', W / 2, 392, {
        bg: '#09090b',
        fg: pal.accent,
        fontSize: 22,
        height: 46,
      });

      ctx.fillStyle = pal.fg;
      drawFitText(ctx, 'THE RECEIPT DROP', W / 2, 520, CONTENT_W, 84, '"Archivo Black", Impact, sans-serif', '900', 'center');

      // Paper Receipt Card inside themed slide
      const rx = SAFE_X + 20;
      const rw = CONTENT_W - 40;
      const ry = 584;
      const rh = 920;

      // Shadow
      roundRectPath(ctx, rx + 14, ry + 14, rw, rh, 28);
      ctx.fillStyle = '#000';
      ctx.fill();

      roundRectPath(ctx, rx, ry, rw, rh, 28);
      ctx.fillStyle = '#f8f8f6';
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.fillStyle = '#09090b';
      ctx.textAlign = 'center';
      drawFitText(ctx, 'TICKETWRAPPED CINEMA', W / 2, ry + 84, rw - 80, 48, '"Archivo Black", Impact, sans-serif', '900', 'center');
      ctx.fillStyle = '#555';
      ctx.font = 'bold 23px "JetBrains Mono", monospace';
      ctx.fillText(
        `${splitMode === 'share' ? 'MY SEAT SHARE' : 'FULL BILL'}  •  ${stats.pricedCount}/${stats.N} PRICED`,
        W / 2,
        ry + 128
      );

      // Dashed divider
      ctx.setLineDash([12, 10]);
      ctx.strokeStyle = 'rgba(9,9,11,0.3)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rx + 48, ry + 162);
      ctx.lineTo(rx + rw - 48, ry + 162);
      ctx.stroke();
      ctx.setLineDash([]);

      if (stats.pricedCount === 0) {
        ctx.fillStyle = '#444';
        ctx.font = 'bold 28px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('No visible prices on uploaded tickets.', W / 2, ry + 430);
        ctx.fillText('Add prices in Tickets tab to compute spend.', W / 2, ry + 474);
      } else {
        const rows = [
          ['TOTAL SPEND', hideMoney ? 'REDACTED FLEX' : formatMoney(stats.totalSpend, stats.currency), '#09090b'],
          ['AVG / SEAT', hideMoney ? '••••' : formatMoney(stats.avgPerSeat, stats.currency), '#09090b'],
          [
            'APP TAX (FEES)',
            hideMoney ? '••••' : `${formatMoney(stats.totalFees, stats.currency)} (${stats.feePercent.toFixed(1)}%)`,
            '#ff5714',
          ],
          ['SCREENINGS', `${stats.N} SHOWS · ${stats.uniqueFilms} FILMS`, '#09090b'],
        ];
        rows.forEach(([k, v, valColor], i) => {
          const ly = ry + 244 + i * 86;
          ctx.textAlign = 'left';
          ctx.fillStyle = '#444';
          ctx.font = 'bold 26px "JetBrains Mono", monospace';
          ctx.fillText(k, rx + 52, ly);
          ctx.textAlign = 'right';
          ctx.fillStyle = valColor;
          ctx.font = 'bold 28px "JetBrains Mono", monospace';
          ctx.fillText(v, rx + rw - 52, ly);
        });

        // Cost / Hr Highlight Bar
        drawCard(ctx, rx + 48, ry + 575, rw - 96, 122, {
          radius: 22,
          fill: '#09090b',
          stroke: '#09090b',
        });
        ctx.textAlign = 'left';
        ctx.fillStyle = '#1ed760';
        ctx.font = 'bold 25px "JetBrains Mono", monospace';
        ctx.fillText('COST / HR ESCAPISM', rx + 82, ry + 645);
        ctx.fillStyle = '#1ed760';
        drawFitText(
          ctx,
          hideMoney ? 'FLEX' : stats.costPerHour > 0 ? formatMoney(stats.costPerHour, stats.currency) : '—',
          rx + rw - 82,
          ry + 654,
          300,
          56,
          '"Archivo Black", Impact, sans-serif',
          '900',
          'right'
        );

        // Booking App Donation Bar
        const barY = ry + 756;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#09090b';
        ctx.font = 'bold 23px "JetBrains Mono", monospace';
        ctx.fillText('BOOKING APP DONATION', rx + 52, barY);
        ctx.textAlign = 'right';
        ctx.fillText(hideMoney ? '••%' : `${stats.feePercent.toFixed(1)}%`, rx + rw - 52, barY);

        roundRectPath(ctx, rx + 52, barY + 24, rw - 104, 30, 15);
        ctx.fillStyle = 'rgba(9,9,11,0.14)';
        ctx.fill();
        const pctW = Math.max(24, ((rw - 104) * Math.min(100, stats.feePercent * 3.5)) / 100);
        roundRectPath(ctx, rx + 52, barY + 24, pctW, 30, 15);
        ctx.fillStyle = '#ff2e93';
        ctx.fill();
      }
      break;
    }

    /* -------------------- 05: FORMAT HUNTER INDEX -------------------- */
    case 4: {
      drawPill(ctx, 'SPEC CHECK · FORMAT IQ', W / 2, 390, {
        bg: pal.pillBg,
        fg: pal.pillFg,
        fontSize: 21,
        height: 46,
      });

      ctx.fillStyle = pal.fg;
      drawFitText(ctx, stats.fhiLabel.toUpperCase(), W / 2, 514, CONTENT_W, 74, '"Archivo Black", Impact, sans-serif', '900', 'center');

      // Top format movie banner
      let gaugeY = 560;
      if (stats.topFormatTicket) {
        drawPosterOnCanvas(
          ctx,
          stats.topFormatTicket,
          SAFE_X + 40,
          554,
          CONTENT_W - 80,
          392,
          bannerImgs[normalizeStr(stats.topFormatTicket.title)],
          { captionOutside: true, radius: 22 }
        );
        gaugeY = 978;
      }

      // Semi-circular Format IQ Gauge card
      drawCard(ctx, SAFE_X, gaugeY, CONTENT_W, 210, {
        radius: 28,
        fill: pal.cardBg,
        stroke: withAlpha(pal.accent, 0.45),
        lineWidth: 3.5,
      });

      const gcx = SAFE_X + 175;
      const gcy = gaugeY + 156;
      const gr = 104;
      const fhiVal = stats.hasFormatData ? stats.fhi : 0;

      ctx.save();
      ctx.lineWidth = 24;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(gcx, gcy, gr, Math.PI, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(gcx, gcy, gr, Math.PI, Math.PI + (Math.PI * Math.min(100, fhiVal)) / 100);
      ctx.strokeStyle = pal.accent;
      ctx.stroke();

      ctx.fillStyle = pal.accent;
      ctx.textAlign = 'center';
      ctx.font = '900 68px "Archivo Black", Impact, sans-serif';
      ctx.fillText(fhiText, gcx, gcy - 8);
      ctx.restore();

      ctx.textAlign = 'right';
      ctx.fillStyle = withAlpha(pal.cardFg, 0.65);
      ctx.font = 'bold 21px "JetBrains Mono", monospace';
      ctx.fillText('FORMAT IQ SCORE', W - SAFE_X - 40, gaugeY + 66);
      ctx.fillStyle = pal.accent;
      drawFitText(
        ctx,
        `TOP: ${(stats.topFormat || 'Not Printed').toUpperCase()}`,
        W - SAFE_X - 40,
        gaugeY + 118,
        520,
        36,
        '"JetBrains Mono", monospace',
        'bold',
        'right'
      );
      ctx.fillStyle = withAlpha(pal.cardFg, 0.8);
      ctx.font = 'bold 23px "JetBrains Mono", monospace';
      ctx.fillText(
        stats.hasFormatData ? `${stats.fhi} / 100 RATING` : 'Format not printed',
        W - SAFE_X - 40,
        gaugeY + 162
      );

      // Tier Breakdown Card
      const tierY = gaugeY + 236;
      const tierEntries = Object.entries(stats.tierCounts || {});
      drawCard(ctx, SAFE_X, tierY, CONTENT_W, 244, {
        radius: 26,
        fill: pal.cardBg,
        stroke: pal.cardBorder,
        lineWidth: 3,
      });
      tierEntries.slice(0, 4).forEach(([tier, count], idx) => {
        const ry = tierY + 52 + idx * 52;
        ctx.textAlign = 'left';
        ctx.fillStyle = withAlpha(pal.cardFg, 0.88);
        ctx.font = 'bold 21px "JetBrains Mono", monospace';
        ctx.fillText(tier.slice(0, 20), SAFE_X + 34, ry);

        const bx = SAFE_X + 335;
        const bw = 470;
        roundRectPath(ctx, bx, ry - 14, bw, 18, 9);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fill();
        const fillW = stats.formatKnownCount > 0 ? Math.max(12, (bw * count) / stats.formatKnownCount) : 0;
        if (fillW > 0) {
          roundRectPath(ctx, bx, ry - 14, fillW, 18, 9);
          ctx.fillStyle = pal.accent;
          ctx.fill();
        }
        ctx.textAlign = 'right';
        ctx.fillStyle = pal.cardFg;
        ctx.fillText(String(count), W - SAFE_X - 34, ry);
      });

      const stdPct = stats.formatKnownCount
        ? Math.round(((stats.tierCounts['Standard 2D'] || 0) / stats.formatKnownCount) * 100)
        : null;
      drawCard(ctx, SAFE_X, tierY + 260, CONTENT_W, 74, {
        radius: 20,
        fill: 'rgba(9,9,11,0.72)',
        stroke: withAlpha(pal.accent, 0.45),
        lineWidth: 2.5,
      });
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f8f8f6';
      ctx.font = 'bold 23px "JetBrains Mono", monospace';
      ctx.fillText('STANDARD 2D SHARE', SAFE_X + 34, tierY + 306);
      ctx.textAlign = 'right';
      ctx.fillStyle = pal.accent;
      ctx.fillText(stdPct !== null ? `${stdPct}%` : '—', W - SAFE_X - 34, tierY + 306);
      break;
    }

    /* -------------------- 06: RELEASE RADAR -------------------- */
    case 5: {
      drawPill(ctx, 'RELEASE DATE CROSS-CHECK', W / 2, 392, {
        bg: '#09090b',
        fg: pal.accent,
        fontSize: 21,
        height: 46,
      });

      ctx.fillStyle = pal.fg;
      drawFitText(
        ctx,
        stats.fdfsCount > 0 ? 'SPOILER-PROOF.' : 'RELEASE RADAR',
        W / 2,
        522,
        CONTENT_W,
        88,
        '"Archivo Black", Impact, sans-serif',
        '900',
        'center'
      );

      const fastest = stats.fastestCatch;
      if (fastest?.ticket) {
        // Unified Hero Banner Card
        drawCard(ctx, SAFE_X, 576, CONTENT_W, 646, {
          radius: 30,
          fill: '#09090b',
          stroke: '#09090b',
          lineWidth: 6,
          shadow: true,
        });
        drawPosterOnCanvas(
          ctx,
          fastest.ticket,
          SAFE_X + 10,
          586,
          CONTENT_W - 20,
          468,
          bannerImgs[normalizeStr(fastest.ticket.title)],
          { radius: 22 }
        );

        ctx.textAlign = 'left';
        ctx.fillStyle = '#f8f8f6';
        drawFitText(ctx, fastest.ticket.title.toUpperCase(), SAFE_X + 36, 1120, 560, 42);
        drawPill(ctx, fastest.dateCheck.shortLabel, W - SAFE_X - 34, 1084, {
          bg: '#1ed760',
          fg: '#09090b',
          fontSize: 20,
          height: 44,
          align: 'right',
        });

        ctx.fillStyle = pal.accent;
        ctx.font = 'bold 23px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('FASTEST CATCH', SAFE_X + 36, 1178);
        ctx.fillStyle = 'rgba(248,248,246,0.84)';
        ctx.textAlign = 'right';
        ctx.fillText(
          `${formatShortDate(fastest.ticket.release_date)} → ${formatShortDate(fastest.ticket.show_date)}`,
          W - SAFE_X - 36,
          1178
        );
      } else {
        drawCard(ctx, SAFE_X, 640, CONTENT_W, 440, {
          radius: 30,
          fill: '#09090b',
          stroke: pal.accent,
          lineWidth: 4,
          shadow: true,
        });
        ctx.fillStyle = pal.accent;
        drawFitText(ctx, 'DATES CROSS-CHECKED', W / 2, 820, CONTENT_W - 96, 56, '"Archivo Black", Impact, sans-serif', '900', 'center');
        ctx.fillStyle = '#f8f8f6';
        ctx.font = 'bold 26px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${stats.datedCount}/${stats.N} tickets verified with show dates.`, W / 2, 895);
      }

      // 3 KPI Boxes
      const kpiW = (CONTENT_W - 36) / 3;
      const kpiY = 1272;
      [
        { label: 'CINEMA AGE', val: ageText, color: pal.accent },
        { label: 'FDFS / WKND', val: stats.hasOpeningData ? `${stats.dna.U}%` : '—', color: '#1ed760' },
        { label: 'AVG DELAY', val: stats.avgDaysAfterRelease !== null ? `${stats.avgDaysAfterRelease}d` : '—', color: '#00f0ff' },
      ].forEach((k, i) => {
        const kx = SAFE_X + i * (kpiW + 18);
        drawCard(ctx, kx, kpiY, kpiW, 198, {
          radius: 26,
          fill: '#09090b',
          stroke: 'rgba(255,255,255,0.16)',
          lineWidth: 3,
          shadow: true,
        });
        ctx.textAlign = 'center';
        ctx.fillStyle = k.color;
        ctx.font = 'bold 21px "JetBrains Mono", monospace';
        ctx.fillText(k.label, kx + kpiW / 2, kpiY + 58);
        ctx.fillStyle = '#f8f8f6';
        drawFitText(ctx, k.val, kx + kpiW / 2, kpiY + 148, kpiW - 32, 74, '"Archivo Black", Impact, sans-serif', '900', 'center');
      });

      if (stats.dateMismatchCount > 0) {
        drawPill(ctx, `⚠ ${stats.dateMismatchCount} TICKET DATE OUTSIDE RELEASE WINDOW`, W / 2, 1502, {
          bg: '#09090b',
          fg: '#ff2e93',
          fontSize: 20,
          height: 46,
        });
      }
      break;
    }

    /* -------------------- 07: CINEMA TERRITORY & SEAT MAP -------------------- */
    case 6: {
      drawPill(ctx, 'SECOND LIVING ROOM', W / 2, 390, {
        bg: pal.pillBg,
        fg: pal.pillFg,
        fontSize: 21,
        height: 46,
      });

      ctx.fillStyle = pal.fg;
      drawFitText(
        ctx,
        (stats.topVenue?.name || 'No Venue Detected').toUpperCase(),
        W / 2,
        512,
        CONTENT_W,
        74,
        '"Archivo Black", Impact, sans-serif',
        '900',
        'center'
      );

      ctx.fillStyle = pal.accent;
      ctx.font = 'bold 24px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        stats.topVenue
          ? `${stats.topVenue.count} visit${stats.topVenue.count > 1 ? 's' : ''} · honestly should pay rent here`
          : 'Add cinema names in Tickets tab',
        W / 2,
        560
      );

      // Auditorium Seat Map Card
      const mapY = 608;
      const mapH = 688;
      drawCard(ctx, SAFE_X, mapY, CONTENT_W, mapH, {
        radius: 30,
        fill: pal.cardBg,
        stroke: withAlpha(pal.accent, 0.45),
        lineWidth: 3.5,
        shadow: true,
      });

      // Glowing IMAX Screen Arc
      const screenGrad = ctx.createLinearGradient(SAFE_X + 110, 0, W - SAFE_X - 110, 0);
      screenGrad.addColorStop(0, 'rgba(255,255,255,0)');
      screenGrad.addColorStop(0.5, pal.accent);
      screenGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = screenGrad;
      roundRectPath(ctx, SAFE_X + 110, mapY + 44, CONTENT_W - 220, 12, 6);
      ctx.fill();

      ctx.fillStyle = withAlpha(pal.cardFg, 0.65);
      ctx.font = 'bold 20px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('IMAX / SCREEN', W / 2, mapY + 90);

      const zoneIdx = !stats.topZone
        ? -1
        : stats.topZone.includes('Front')
        ? 1
        : stats.topZone.includes('Middle')
        ? 4
        : 7;

      const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
      const gridLeft = SAFE_X + 102;
      const gridW = CONTENT_W - 156;
      const seatGap = 14;
      const seatW = (gridW - seatGap * 9) / 10;
      const seatH = 34;

      rows.forEach((rowLabel, ri) => {
        const ry = mapY + 128 + ri * 58;
        ctx.fillStyle = withAlpha(pal.cardFg, 0.6);
        ctx.font = 'bold 22px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(rowLabel, gridLeft - 22, ry + 25);

        for (let ci = 0; ci < 10; ci++) {
          const sx = gridLeft + ci * (seatW + seatGap);
          const hit = zoneIdx >= 0 && (ri === zoneIdx || ri === zoneIdx - 1) && (ci === 4 || ci === 5);
          roundRectPath(ctx, sx, ry, seatW, seatH, 8);
          ctx.fillStyle = hit ? pal.accent : 'rgba(255,255,255,0.16)';
          ctx.fill();
          if (hit) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
        }
      });

      ctx.fillStyle = pal.accent;
      ctx.font = 'bold 27px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        stats.topZone ? stats.topZone.toUpperCase() : 'NO SEAT IDS ON TICKETS',
        W / 2,
        mapY + mapH - 42
      );

      // Solo vs Squad Bar
      const soloPct = stats.seatCountKnown > 0 ? Math.round((stats.soloCount / stats.seatCountKnown) * 100) : null;
      const barY = 1362;
      if (soloPct !== null) {
        ctx.font = 'bold 24px "JetBrains Mono", monospace';
        ctx.fillStyle = pal.fg;
        ctx.textAlign = 'left';
        ctx.fillText(`SOLO MISSIONS (${soloPct}%)`, SAFE_X, barY);
        ctx.textAlign = 'right';
        ctx.fillText(`SQUAD (${100 - soloPct}%)`, W - SAFE_X, barY);

        roundRectPath(ctx, SAFE_X, barY + 24, CONTENT_W, 34, 17);
        ctx.fillStyle = '#ff2e93';
        ctx.fill();
        if (soloPct > 0) {
          roundRectPath(ctx, SAFE_X, barY + 24, Math.max(24, (CONTENT_W * soloPct) / 100), 34, 17);
          ctx.fillStyle = pal.accent;
          ctx.fill();
        }
      } else {
        drawCard(ctx, SAFE_X, barY - 12, CONTENT_W, 74, {
          radius: 20,
          fill: 'rgba(9,9,11,0.55)',
          stroke: 'rgba(255,255,255,0.15)',
        });
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.font = 'bold 23px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Seat counts not printed on tickets', W / 2, barY + 34);
      }

      ctx.fillStyle = pal.subFg;
      ctx.font = 'bold 24px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${stats.venueCount} unique cinema${stats.venueCount === 1 ? '' : 's'} verified in 2026`,
        W / 2,
        1496
      );
      break;
    }

    /* -------------------- 08: TIME MACHINE -------------------- */
    case 7: {
      drawPill(ctx, `SCHEDULE PERSONA · ${stats.datedCount}/${stats.N} DATED`, W / 2, 392, {
        bg: pal.pillBg,
        fg: pal.pillFg,
        fontSize: 21,
        height: 46,
      });

      ctx.fillStyle = pal.fg;
      drawFitText(
        ctx,
        stats.schedulePersona.toUpperCase(),
        W / 2,
        522,
        CONTENT_W,
        82,
        '"Archivo Black", Impact, sans-serif',
        '900',
        'center'
      );

      // 12-Month Bar Chart Card
      const chartY = 588;
      const chartH = 610;
      drawCard(ctx, SAFE_X, chartY, CONTENT_W, chartH, {
        radius: 30,
        fill: pal.cardBg,
        stroke: pal.cardBorder,
        lineWidth: 3.5,
        shadow: true,
      });

      ctx.fillStyle = pal.accent;
      ctx.font = 'bold 24px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('2026 MONTHLY HEATWAVE', W / 2, chartY + 62);

      const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
      const fullMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const counts = stats.monthCounts || Array(12).fill(0);
      const maxM = Math.max(0, ...counts);
      const peakIdx = maxM > 0 ? counts.indexOf(maxM) : -1;

      const innerLeft = SAFE_X + 46;
      const innerW = CONTENT_W - 92;
      const barGap = 16;
      const barW = (innerW - barGap * 11) / 12;
      const baseLineY = chartY + 468;
      const maxBarH = 340;

      counts.forEach((c, i) => {
        const bx = innerLeft + i * (barW + barGap);
        const bh = c > 0 && maxM > 0 ? Math.max(44, (c / maxM) * maxBarH) : 18;
        const isPeak = i === peakIdx;
        roundRectPath(ctx, bx, baseLineY - bh, barW, bh, 12);
        ctx.fillStyle = isPeak ? '#1ed760' : withAlpha(pal.accent, c > 0 ? 0.85 : 0.22);
        ctx.fill();

        if (c > 0) {
          ctx.fillStyle = isPeak ? '#1ed760' : pal.cardFg;
          ctx.font = 'bold 22px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(String(c), bx + barW / 2, baseLineY - bh - 12);
        }

        ctx.fillStyle = withAlpha(pal.cardFg, 0.82);
        ctx.font = 'bold 22px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(months[i], bx + barW / 2, baseLineY + 38);
      });

      ctx.fillStyle = '#1ed760';
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        peakIdx >= 0
          ? `Peak Month: ${fullMonths[peakIdx]} (${maxM} screening${maxM > 1 ? 's' : ''})`
          : 'No verified show dates yet',
        W / 2,
        chartY + chartH - 42
      );

      // Bottom 2 KPI Cards
      const kpiW = (CONTENT_W - 28) / 2;
      const kpiY = 1246;
      [
        { label: 'LATE NIGHT (9PM+)', val: stats.hasTimeData ? `${stats.dna.L}%` : '—', color: pal.accent },
        { label: 'OFF-PEAK NINJA', val: stats.datedCount > 0 ? `${stats.dna.S}%` : '—', color: '#1ed760' },
      ].forEach((k, i) => {
        const kx = SAFE_X + i * (kpiW + 28);
        drawCard(ctx, kx, kpiY, kpiW, 240, {
          radius: 28,
          fill: pal.cardBg,
          stroke: pal.cardBorder,
          lineWidth: 3,
          shadow: true,
        });
        ctx.textAlign = 'center';
        ctx.fillStyle = k.color;
        ctx.font = 'bold 24px "JetBrains Mono", monospace';
        ctx.fillText(k.label, kx + kpiW / 2, kpiY + 70);
        ctx.fillStyle = pal.cardFg;
        drawFitText(ctx, k.val, kx + kpiW / 2, kpiY + 180, kpiW - 44, 92, '"Archivo Black", Impact, sans-serif', '900', 'center');
      });
      break;
    }

    /* -------------------- 09: TASTE MAP -------------------- */
    case 8: {
      drawPill(ctx, 'CINEMA AURA', W / 2, 392, {
        bg: pal.pillBg,
        fg: pal.pillFg,
        fontSize: 21,
        height: 46,
      });

      ctx.fillStyle = pal.fg;
      drawFitText(
        ctx,
        stats.tasteLabel.toUpperCase(),
        W / 2,
        520,
        CONTENT_W,
        84,
        '"Archivo Black", Impact, sans-serif',
        '900',
        'center'
      );

      // Featured 1–3 posters showcase (center elevated when 3)
      const featured = posters.slice(0, 3);
      if (featured.length === 1) {
        drawPosterOnCanvas(ctx, featured[0], W / 2 - 200, 588, 400, 580, posterImgs[normalizeStr(featured[0].title)], {
          captionOutside: true,
        });
      } else if (featured.length === 2) {
        featured.forEach((t, i) => {
          drawPosterOnCanvas(ctx, t, SAFE_X + 75 + i * 400, 608, 370, 540, posterImgs[normalizeStr(t.title)], {
            captionOutside: true,
          });
        });
      } else {
        featured.forEach((t, i) => {
          const pw = 290;
          const ph = 450;
          const px = SAFE_X + i * 315;
          const py = i === 1 ? 586 : 624;
          drawPosterOnCanvas(ctx, t, px, py, pw, ph, posterImgs[normalizeStr(t.title)], { captionOutside: true });
        });
      }

      // Genre & Language pills
      const topGenres = Object.entries(stats.genreCounts || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const topLangs = Object.entries(stats.langCounts || {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
      const chips = [
        ...topGenres.map(([g, c]) => ({ text: `${g} · ${c}`, bg: '#f8f8f6', fg: '#09090b' })),
        ...topLangs.map(([l, c]) => ({ text: `${l} · ${c}`, bg: pal.accent, fg: pal.accentFg })),
      ];

      ctx.font = 'bold 22px "JetBrains Mono", monospace';
      let rowX = SAFE_X;
      let rowY = 1226;
      chips.forEach((ch) => {
        const cw = Math.ceil(ctx.measureText(ch.text).width + 44);
        if (rowX + cw > W - SAFE_X) {
          rowX = SAFE_X;
          rowY += 62;
        }
        drawPill(ctx, ch.text, rowX, rowY, {
          bg: ch.bg,
          fg: ch.fg,
          fontSize: 22,
          padX: 22,
          height: 48,
          align: 'left',
        });
        rowX += cw + 14;
      });

      // Shannon Diversity IQ Bar
      drawCard(ctx, SAFE_X, 1416, CONTENT_W, 96, {
        radius: 24,
        fill: pal.cardBg,
        stroke: pal.cardBorder,
        lineWidth: 3,
      });
      ctx.textAlign = 'left';
      ctx.fillStyle = pal.cardFg;
      ctx.font = 'bold 25px "JetBrains Mono", monospace';
      ctx.fillText('SHANNON DIVERSITY IQ', SAFE_X + 36, 1474);
      ctx.textAlign = 'right';
      ctx.fillStyle = pal.accent;
      ctx.font = '900 34px "Archivo Black", Impact, sans-serif';
      ctx.fillText(`${stats.dna.D}/100`, W - SAFE_X - 36, 1476);
      break;
    }

    /* -------------------- 10: TROPHY CASE -------------------- */
    case 9: {
      drawPill(ctx, 'VERIFIED ACHIEVEMENTS', W / 2, 390, {
        bg: '#ff2e93',
        fg: '#ffffff',
        fontSize: 21,
        height: 46,
      });

      ctx.fillStyle = pal.accent;
      drawFitText(ctx, 'TROPHY CASE', W / 2, 514, CONTENT_W, 88, '"Archivo Black", Impact, sans-serif', '900', 'center');

      const slots = [...(stats.badges || []).slice(0, 6)];
      while (slots.length < 6) {
        slots.push({
          locked: true,
          title: '2027 QUEST',
          desc: 'Unlock more verified trophies next year',
          color: '#27272a',
        });
      }

      const cardW = (CONTENT_W - 26) / 2;
      const cardH = 278;
      const startY = 576;

      slots.forEach((b, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const bx = SAFE_X + col * (cardW + 26);
        const by = startY + row * (cardH + 24);

        if (b.locked) {
          ctx.save();
          ctx.setLineDash([12, 10]);
          drawCard(ctx, bx, by, cardW, cardH, {
            radius: 28,
            fill: 'rgba(255,255,255,0.06)',
            stroke: 'rgba(255,255,255,0.28)',
            lineWidth: 3,
          });
          ctx.setLineDash([]);
          ctx.restore();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
        } else {
          drawCard(ctx, bx, by, cardW, cardH, {
            radius: 28,
            fill: b.color,
            stroke: '#09090b',
            lineWidth: 5,
            shadow: true,
          });
          ctx.fillStyle = contrastInk(b.color);
        }

        const ink = b.locked ? 'rgba(255,255,255,0.48)' : contrastInk(b.color);
        ctx.textAlign = 'left';
        ctx.fillStyle = ink;
        ctx.globalAlpha = 0.78;
        ctx.font = 'bold 20px "JetBrains Mono", monospace';
        ctx.fillText(b.locked ? 'LOCKED SLOT' : ['RARE', 'EPIC', 'LEGENDARY'][i % 3], bx + 28, by + 54);
        ctx.globalAlpha = 1;

        drawFitText(ctx, b.title.toUpperCase(), bx + 28, by + 116, cardW - 56, 36, '"Archivo Black", Impact, sans-serif', '900', 'left', 22);

        ctx.font = '600 22px "JetBrains Mono", monospace';
        const lines = wrapLines(ctx, b.desc, cardW - 56, 3);
        lines.forEach((ln, li) => {
          ctx.fillText(ln, bx + 28, by + 168 + li * 30);
        });
      });

      ctx.fillStyle = pal.subFg;
      ctx.font = 'bold 25px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.min(6, (stats.badges || []).length)} of 6 stamps unlocked in 2026`, W / 2, 1528);
      break;
    }

    /* -------------------- 11: ARCHETYPE REVEAL -------------------- */
    case 10: {
      // Confetti dots
      const confColors = ['#1ed760', '#ff2e93', '#00f0ff', '#ffd60a'];
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = confColors[i % 4];
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(90 + ((i * 193) % (W - 180)), 360 + ((i * 271) % 1180), 9 + (i % 3) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const serial = `#TW-2026-${String(stats.fhi ?? 0).padStart(2, '0')}${String(stats.cinemaAge || 0).padStart(2, '0')}`;
      drawPill(ctx, serial, W / 2, 390, {
        bg: '#ff2e93',
        fg: '#ffffff',
        fontSize: 22,
        height: 46,
      });

      const archColor = pal.isOriginal ? stats.winningArchetype.accent : pal.accent;
      ctx.fillStyle = pal.isLightBg ? '#09090b' : archColor;
      drawFitText(
        ctx,
        stats.winningArchetype.name.toUpperCase(),
        W / 2,
        516,
        CONTENT_W,
        74,
        '"Archivo Black", Impact, sans-serif',
        '900',
        'center'
      );

      if (stats.runnerUpArchetype) {
        ctx.fillStyle = pal.subFg;
        ctx.font = 'bold 25px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`× ${stats.runnerUpArchetype.name}`, W / 2, 560);
      }

      // Radar Chart Card
      drawCard(ctx, SAFE_X, 594, CONTENT_W, 598, {
        radius: 32,
        fill: pal.cardBg,
        stroke: withAlpha(archColor, 0.45),
        lineWidth: 3.5,
        shadow: true,
      });
      drawRadarOnCanvas(ctx, stats.dna, W / 2, 858, 198, archColor);

      ctx.fillStyle = withAlpha(pal.cardFg, 0.92);
      ctx.font = 'italic bold 25px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      const vibeLines = wrapLines(ctx, `"${stats.winningArchetype.vibe}"`, CONTENT_W - 88, 2);
      vibeLines.forEach((ln, li) => ctx.fillText(ln, W / 2, 1126 + li * 34));

      // Archetype Traits Card
      drawCard(ctx, SAFE_X, 1226, CONTENT_W, 304, {
        radius: 28,
        fill: pal.cardBg,
        stroke: pal.cardBorder,
        lineWidth: 3,
      });
      const traits = [
        ['IDEAL SEAT', stats.winningArchetype.idealSeat.toUpperCase()],
        ['POPCORN', stats.winningArchetype.popcorn.toUpperCase()],
        ['SCHEDULE', stats.schedulePersona.toUpperCase()],
        ['HOT TAKE', `"${(hotTake || 'Best seat is non-negotiable.').slice(0, 38)}"`],
      ];
      traits.forEach(([k, v], idx) => {
        const ty = 1288 + idx * 66;
        ctx.textAlign = 'left';
        ctx.fillStyle = archColor;
        ctx.font = 'bold 22px "JetBrains Mono", monospace';
        ctx.fillText(k, SAFE_X + 36, ty);
        ctx.textAlign = 'right';
        ctx.fillStyle = pal.cardFg;
        drawFitText(ctx, v, W - SAFE_X - 36, ty, 610, 23, '"JetBrains Mono", monospace', 'bold', 'right', 16);
      });
      break;
    }

    /* -------------------- 12: VIRAL BILLBOARD FINALE -------------------- */
    case 11:
    default: {
      // Top row of up to 4 posters
      const rowPosters = posters.slice(0, 4);
      const nP = rowPosters.length;
      if (nP > 0) {
        const gap = 18;
        const pw = nP === 1 ? 320 : nP === 2 ? 360 : (CONTENT_W - gap * (nP - 1)) / nP;
        const ph = nP <= 2 ? 430 : 326;
        const totalRowW = nP * pw + (nP - 1) * gap;
        const startX = W / 2 - totalRowW / 2;
        rowPosters.forEach((t, i) => {
          drawPosterOnCanvas(ctx, t, startX + i * (pw + gap), 388, pw, ph, posterImgs[normalizeStr(t.title)], {
            radius: 18,
          });
        });
      }

      const headlineY = nP <= 2 ? 906 : 828;
      ctx.fillStyle = pal.fg;
      drawFitText(ctx, 'MY 2026 AT THE MOVIES', W / 2, headlineY, CONTENT_W, 72, '"Archivo Black", Impact, sans-serif', '900', 'center');

      ctx.fillStyle = '#ff2e93';
      ctx.font = 'bold 28px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(stats.winningArchetype.name.toUpperCase(), W / 2, headlineY + 52);

      // 3 KPI Boxes (SHOWS, HOURS, FORMAT IQ)
      const kpiW = (CONTENT_W - 36) / 3;
      const kpiY = headlineY + 96;
      [
        { label: 'SHOWS', val: `${stats.N}`, bg: pal.cardBg, fg: pal.cardFg },
        { label: 'HOURS', val: hrsText, bg: pal.accent, fg: pal.accentFg },
        { label: 'FORMAT IQ', val: fhiText, bg: pal.cardBg, fg: pal.cardFg },
      ].forEach((k, i) => {
        const kx = SAFE_X + i * (kpiW + 18);
        drawCard(ctx, kx, kpiY, kpiW, 198, {
          radius: 26,
          fill: k.bg,
          stroke: pal.cardBorder,
          lineWidth: 3,
          shadow: true,
        });
        ctx.textAlign = 'center';
        ctx.fillStyle = withAlpha(k.fg, 0.78);
        ctx.font = 'bold 22px "JetBrains Mono", monospace';
        ctx.fillText(k.label, kx + kpiW / 2, kpiY + 56);
        ctx.fillStyle = k.fg;
        drawFitText(ctx, k.val, kx + kpiW / 2, kpiY + 148, kpiW - 32, 76, '"Archivo Black", Impact, sans-serif', '900', 'center');
      });

      // Hot Take Quote Card
      const quoteY = kpiY + 232;
      drawCard(ctx, SAFE_X, quoteY, CONTENT_W, 134, {
        radius: 24,
        fill: '#f8f8f6',
        stroke: '#09090b',
        lineWidth: 4,
      });
      ctx.fillStyle = '#09090b';
      ctx.font = 'italic bold 26px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      const qLines = wrapLines(ctx, `"${hotTake || 'Best seat in the house is non-negotiable.'}"`, CONTENT_W - 72, 2);
      qLines.forEach((ln, li) => ctx.fillText(ln, W / 2, quoteY + (qLines.length === 1 ? 76 : 56 + li * 38)));

      // Add Yours Gradient Banner
      const ayY = quoteY + 162;
      const ayGrad = ctx.createLinearGradient(SAFE_X, ayY, W - SAFE_X, ayY);
      ayGrad.addColorStop(0, '#ff2e93');
      ayGrad.addColorStop(1, '#ff5714');
      roundRectPath(ctx, SAFE_X, ayY, CONTENT_W, 82, 41);
      ctx.fillStyle = ayGrad;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 25px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('ADD YOURS', SAFE_X + 38, ayY + 50);
      drawPill(ctx, 'Tag a Movie Buff →', W - SAFE_X - 24, ayY + 18, {
        bg: 'rgba(0,0,0,0.34)',
        fg: '#ffffff',
        fontSize: 20,
        height: 46,
        align: 'right',
      });
      break;
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Authentic Physical Thermal Receipt Renderer (ALL 12 Slides!)      */
/* ------------------------------------------------------------------ */

function drawSerratedReceiptPaper(ctx, rx, ry, rw, rh) {
  const teethPitch = 24;
  const toothH = 14;
  const count = Math.floor(rw / teethPitch);
  const actualPitch = rw / count;

  const tracePaperPath = (ox = 0, oy = 0) => {
    ctx.beginPath();
    ctx.moveTo(rx + ox, ry + oy + toothH);
    // Top serrated edge
    for (let i = 0; i < count; i++) {
      const x1 = rx + ox + i * actualPitch + actualPitch / 2;
      const x2 = rx + ox + (i + 1) * actualPitch;
      ctx.lineTo(x1, ry + oy);
      ctx.lineTo(x2, ry + oy + toothH);
    }
    // Right side
    ctx.lineTo(rx + ox + rw, ry + oy + rh - toothH);
    // Bottom serrated edge
    for (let i = count - 1; i >= 0; i--) {
      const x1 = rx + ox + i * actualPitch + actualPitch / 2;
      const x2 = rx + ox + i * actualPitch;
      ctx.lineTo(x1, ry + oy + rh);
      ctx.lineTo(x2, ry + oy + rh - toothH);
    }
    ctx.closePath();
  };

  // Soft realistic paper drop shadow on dark counter
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 20;
  tracePaperPath();
  ctx.fillStyle = '#f8f4ea';
  ctx.fill();
  ctx.restore();

  // Paper surface gradient + subtle thermal roll shading
  ctx.save();
  tracePaperPath();
  ctx.clip();

  const paperGrad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
  paperGrad.addColorStop(0, '#fbf8f0');
  paperGrad.addColorStop(0.5, '#f6f1e4');
  paperGrad.addColorStop(1, '#eee8d8');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(rx, ry, rw, rh);

  // Subtle top curl shadow & horizontal thermal-head grain lines
  const topShade = ctx.createLinearGradient(rx, ry, rx, ry + 70);
  topShade.addColorStop(0, 'rgba(0,0,0,0.08)');
  topShade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topShade;
  ctx.fillRect(rx, ry, rw, 70);

  ctx.fillStyle = 'rgba(22,22,22,0.025)';
  for (let y = ry + 20; y < ry + rh - 20; y += 6) {
    ctx.fillRect(rx, y, rw, 1);
  }
  ctx.restore();
}

function drawReceiptDivider(ctx, rx, rw, y, style = 'dashed') {
  ctx.save();
  ctx.strokeStyle = 'rgba(22,22,22,0.38)';
  ctx.lineWidth = 2.5;
  if (style === 'double') {
    ctx.beginPath();
    ctx.moveTo(rx + 46, y - 4);
    ctx.lineTo(rx + rw - 46, y - 4);
    ctx.moveTo(rx + 46, y + 4);
    ctx.lineTo(rx + rw - 46, y + 4);
    ctx.stroke();
  } else {
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(rx + 46, y);
    ctx.lineTo(rx + rw - 46, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawReceiptRow(ctx, rx, rw, y, left, right, { bold = false, accentRight = false, size = 24 } = {}) {
  const leftPad = rx + 50;
  const rightPad = rx + rw - 50;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = bold ? '#161616' : '#4a463f';
  ctx.font = `${bold ? 'bold' : '600'} ${size}px "JetBrains Mono", monospace`;
  ctx.fillText(String(left || '').slice(0, 26), leftPad, y);

  ctx.textAlign = 'right';
  ctx.fillStyle = accentRight ? '#d9381e' : '#161616';
  ctx.font = `bold ${size + 1}px "JetBrains Mono", monospace`;
  const valStr = String(right || '—');
  drawFitText(ctx, valStr, rightPad, y, rw * 0.52, size + 1, '"JetBrains Mono", monospace', 'bold', 'right', 16);
  ctx.restore();
}

function drawReceiptStamp(ctx, cx, cy, label = 'VERIFIED · 2026') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-6.5 * Math.PI) / 180);
  ctx.globalAlpha = 0.82;
  ctx.strokeStyle = '#d9381e';
  ctx.lineWidth = 5;
  roundRectPath(ctx, -172, -32, 344, 64, 10);
  ctx.stroke();
  ctx.lineWidth = 2;
  roundRectPath(ctx, -162, -24, 324, 48, 6);
  ctx.stroke();
  ctx.fillStyle = '#d9381e';
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 2);
  ctx.restore();
}

function drawReceiptBarcode(ctx, cx, y, width, height, seedStr) {
  const seed = hashStr(seedStr);
  ctx.save();
  ctx.fillStyle = '#161616';
  let x = cx - width / 2;
  const endX = cx + width / 2;
  let idx = 0;
  while (x < endX - 6) {
    const bit = (seed >> (idx % 24)) ^ (idx * 7);
    const barW = (Math.abs(bit) % 3 === 0 ? 7 : Math.abs(bit) % 2 === 0 ? 4 : 2);
    const gapW = (Math.abs(bit + idx) % 3 === 0 ? 6 : 3);
    if (x + barW <= endX) {
      ctx.fillRect(x, y, barW, height);
    }
    x += barW + gapW;
    idx += 1;
  }
  ctx.restore();
}

function renderThermalReceiptSlide(ctx, slideId, stats, {
  hideMoney,
  splitMode,
  bufferMins,
  cleanHandle,
  hotTake,
  includeAddYours,
  posterImgs,
}) {
  const slideMeta = SLIDE_META[slideId] || SLIDE_META[0];
  const posters = stats.uniquePosterTickets || [];
  const hrs = bufferMins > 0 ? stats.hTotal : stats.hMovie;
  const hasRuntime = stats.runtimeCount > 0;
  const hrsText = hasRuntime ? `${hrs.toFixed(1)} HRS` : '—';
  const fhiText = stats.hasFormatData ? `${stats.fhi}/100` : '—';
  const ageText = stats.cinemaAge !== null ? `${stats.cinemaAge} YRS` : '—';

  // Dark cinema counter backdrop
  ctx.fillStyle = '#121216';
  ctx.fillRect(0, 0, W, H);
  const bgSpot = ctx.createRadialGradient(W / 2, H * 0.45, 80, W / 2, H * 0.45, 760);
  bgSpot.addColorStop(0, '#232229');
  bgSpot.addColorStop(1, '#0c0c0f');
  ctx.fillStyle = bgSpot;
  ctx.fillRect(0, 0, W, H);

  // Subtle printer feed slot shadow above receipt
  roundRectPath(ctx, 84, 286, W - 168, 22, 11);
  ctx.fillStyle = '#050507';
  ctx.fill();

  const rx = 104;
  const rw = W - 208; // 872px
  const ry = 296;
  const rh = 1352;
  drawSerratedReceiptPaper(ctx, rx, ry, rw, rh);

  // POS Merchant Header
  ctx.fillStyle = '#161616';
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText('★ ★ ★  BOX OFFICE POS  ★ ★ ★', W / 2, ry + 56);
  drawFitText(ctx, 'TICKETWRAPPED', W / 2, ry + 116, rw - 88, 60, '"Archivo Black", Impact, sans-serif', '900', 'center');
  ctx.fillStyle = '#5c5850';
  ctx.font = '600 21px "JetBrains Mono", monospace';
  ctx.fillText(`SLIDE ${slideMeta.num}/12 · ${slideMeta.short.toUpperCase()} EDITION`, W / 2, ry + 154);

  drawReceiptDivider(ctx, rx, rw, ry + 178, 'double');

  // Guest / Terminal Metadata Row
  ctx.textAlign = 'left';
  ctx.fillStyle = '#161616';
  ctx.font = 'bold 21px "JetBrains Mono", monospace';
  ctx.fillText(`GUEST: ${cleanHandle.toUpperCase().slice(0, 18)}`, rx + 50, ry + 214);
  ctx.textAlign = 'right';
  ctx.fillText(`TERM #26 · 2026`, rx + rw - 50, ry + 214);

  drawReceiptDivider(ctx, rx, rw, ry + 236, 'dashed');

  // Slide-Specific Thermal Receipt Body (y = 564 .. 1380)
  let y = ry + 286;

  switch (slideId) {
    case 0: {
      // Cold Open Admit-One Receipt
      ctx.fillStyle = '#161616';
      ctx.textAlign = 'center';
      drawFitText(ctx, 'YOUR 2026 IN THE DARK', W / 2, y + 14, rw - 100, 44, '"Archivo Black", Impact, sans-serif', '900', 'center');
      y += 66;
      drawReceiptRow(ctx, rx, rw, y, 'ADMIT ONE', 'SCREEN 01', { bold: true }); y += 58;
      drawReceiptRow(ctx, rx, rw, y, 'TOTAL SCREENINGS', `${stats.N} SHOWS`); y += 54;
      drawReceiptRow(ctx, rx, rw, y, 'UNIQUE FILMS', `${stats.uniqueFilms} TITLES`); y += 54;
      drawReceiptRow(ctx, rx, rw, y, 'HOURS OFFLINE', hrsText); y += 54;
      drawReceiptRow(ctx, rx, rw, y, 'FORMAT IQ', fhiText); y += 54;
      drawReceiptRow(ctx, rx, rw, y, 'ARCHETYPE', stats.winningArchetype.name.toUpperCase(), { bold: true, accentRight: true });
      y += 42;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 42;
      posters.slice(0, 3).forEach((t, i) => {
        drawPosterOnCanvas(ctx, t, rx + 76 + i * 252, y, 214, 280, posterImgs[normalizeStr(t.title)], {
          radius: 8,
          monochrome: true,
        });
      });
      drawReceiptStamp(ctx, W / 2 + 165, ry + 990, 'ADMIT ONE · 2026');
      break;
    }

    case 1: {
      // 02 Films — Itemized Reel Receipt
      ctx.fillStyle = '#161616';
      ctx.textAlign = 'left';
      ctx.font = 'bold 21px "JetBrains Mono", monospace';
      ctx.fillText('QTY  FILM TITLE', rx + 50, y);
      ctx.textAlign = 'right';
      ctx.fillText('FORMAT / DATE', rx + rw - 50, y);
      y += 22;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 44;

      const list = posters.slice(0, 6);
      list.forEach((t, idx) => {
        const fmt = (Array.isArray(t.format_tags) && t.format_tags[0]) || '2D';
        drawReceiptRow(
          ctx,
          rx,
          rw,
          y,
          `0${idx + 1}  ${(t.title || 'Untitled').toUpperCase().slice(0, 20)}`,
          String(fmt).toUpperCase().slice(0, 14),
          { size: 22 }
        );
        y += 50;
      });
      if (posters.length > 6) {
        ctx.fillStyle = '#5c5850';
        ctx.font = '600 20px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`+ ${posters.length - 6} MORE FILM(S) ON REEL`, W / 2, y);
        y += 32;
      }

      drawReceiptDivider(ctx, rx, rw, y, 'double');
      y += 46;
      drawReceiptRow(ctx, rx, rw, y, 'SUBTOTAL FILMS', `${stats.uniqueFilms} UNIQUE`, { bold: true }); y += 48;
      drawReceiptRow(ctx, rx, rw, y, 'TOTAL SHOWINGS', `${stats.N} TICKETS`, { bold: true }); y += 36;

      posters.slice(0, 3).forEach((t, i) => {
        drawPosterOnCanvas(ctx, t, rx + 76 + i * 252, Math.max(y, ry + 755), 214, 260, posterImgs[normalizeStr(t.title)], {
          radius: 8,
          monochrome: true,
        });
      });
      break;
    }

    case 2: {
      // 03 Hours in the Dark
      ctx.fillStyle = '#161616';
      ctx.textAlign = 'center';
      drawFitText(ctx, hrsText, W / 2, y + 36, rw - 100, 82, '"Archivo Black", Impact, sans-serif', '900', 'center');
      ctx.fillStyle = '#5c5850';
      ctx.font = 'bold 22px "JetBrains Mono", monospace';
      ctx.fillText(`VERIFIED RUNTIME (${stats.runtimeCount}/${stats.N} FILMS)`, W / 2, y + 76);
      y += 108;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 54;

      drawReceiptRow(ctx, rx, rw, y, 'DOMESTIC FLIGHTS', hasRuntime ? `${(hrs / 2.4).toFixed(1)}×` : '—', { bold: true }); y += 64;
      drawReceiptRow(ctx, rx, rw, y, 'FULL MARATHONS', hasRuntime ? `${(hrs / 4.2).toFixed(1)}×` : '—', { bold: true }); y += 64;
      drawReceiptRow(ctx, rx, rw, y, 'SLEEP CYCLES', hasRuntime ? `${(hrs / 7.5).toFixed(1)}×` : '—', { bold: true }); y += 44;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 56;
      if (stats.longestFilm) {
        drawReceiptRow(ctx, rx, rw, y, 'LONGEST FILM', `${stats.longestFilm.runtime_mins}M`, { bold: true, accentRight: true });
        y += 38;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#5c5850';
        ctx.font = '600 21px "JetBrains Mono", monospace';
        ctx.fillText(`  ${stats.longestFilm.title.toUpperCase().slice(0, 34)}`, rx + 50, y);
        y += 58;
      }
      if (stats.shortestFilm) {
        drawReceiptRow(ctx, rx, rw, y, 'QUICKEST FILM', `${stats.shortestFilm.runtime_mins}M`, { bold: true });
        y += 38;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#5c5850';
        ctx.font = '600 21px "JetBrains Mono", monospace';
        ctx.fillText(`  ${stats.shortestFilm.title.toUpperCase().slice(0, 34)}`, rx + 50, y);
      }
      drawReceiptStamp(ctx, W / 2 + 150, ry + 960, 'OFFLINE · VERIFIED');
      break;
    }

    case 3: {
      // 04 Receipt Drop — Full Itemized Box Office Invoice
      ctx.fillStyle = '#161616';
      ctx.textAlign = 'center';
      drawFitText(ctx, 'THE RECEIPT DROP', W / 2, y + 10, rw - 100, 48, '"Archivo Black", Impact, sans-serif', '900', 'center');
      ctx.fillStyle = '#5c5850';
      ctx.font = '600 21px "JetBrains Mono", monospace';
      ctx.fillText(
        `${splitMode === 'share' ? 'MY SEAT SHARE' : 'FULL BILL'}  ·  ${stats.pricedCount}/${stats.N} PRICED`,
        W / 2,
        y + 48
      );
      y += 78;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 54;

      if (stats.pricedCount === 0) {
        ctx.fillStyle = '#5c5850';
        ctx.textAlign = 'center';
        ctx.font = 'bold 24px "JetBrains Mono", monospace';
        ctx.fillText('NO VISIBLE PRICES ON TICKETS', W / 2, y + 120);
      } else {
        drawReceiptRow(ctx, rx, rw, y, 'SCREENINGS', `${stats.N} TICKETS`); y += 58;
        drawReceiptRow(ctx, rx, rw, y, 'AVG / SEAT', hideMoney ? '••••' : formatMoney(stats.avgPerSeat, stats.currency)); y += 58;
        drawReceiptRow(
          ctx,
          rx,
          rw,
          y,
          'BOOKING APP TAX',
          hideMoney ? '••••' : `${formatMoney(stats.totalFees, stats.currency)} (${stats.feePercent.toFixed(1)}%)`,
          { accentRight: true }
        );
        y += 58;
        drawReceiptRow(
          ctx,
          rx,
          rw,
          y,
          'COST / HR ESCAPISM',
          hideMoney ? 'FLEX' : stats.costPerHour > 0 ? formatMoney(stats.costPerHour, stats.currency) : '—',
          { bold: true }
        );
        y += 42;
        drawReceiptDivider(ctx, rx, rw, y, 'double');
        y += 66;

        // Big Grand Total
        ctx.textAlign = 'left';
        ctx.fillStyle = '#161616';
        ctx.font = 'bold 30px "JetBrains Mono", monospace';
        ctx.fillText('TOTAL PAID', rx + 50, y);
        ctx.textAlign = 'right';
        drawFitText(
          ctx,
          hideMoney ? 'REDACTED' : formatMoney(stats.totalSpend, stats.currency),
          rx + rw - 50,
          y + 4,
          420,
          56,
          '"Archivo Black", Impact, sans-serif',
          '900',
          'right'
        );
        y += 56;
        drawReceiptDivider(ctx, rx, rw, y, 'dashed');
        y += 56;

        // ASCII-style fee meter
        const filled = Math.round((Math.min(100, stats.feePercent * 3.5) / 100) * 16);
        const asciiBar = `[${'█'.repeat(filled)}${'░'.repeat(Math.max(0, 16 - filled))}]`;
        drawReceiptRow(ctx, rx, rw, y, 'APP DONATION', hideMoney ? '••%' : `${stats.feePercent.toFixed(1)}%`);
        y += 44;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#161616';
        ctx.font = 'bold 26px "JetBrains Mono", monospace';
        ctx.fillText(asciiBar, W / 2, y);
      }
      drawReceiptStamp(ctx, W / 2 + 150, ry + 960, 'PAID IN FULL');
      break;
    }

    case 4: {
      // 05 Format Hunter Index
      ctx.fillStyle = '#161616';
      ctx.textAlign = 'center';
      drawFitText(ctx, `FORMAT IQ: ${fhiText}`, W / 2, y + 18, rw - 100, 52, '"Archivo Black", Impact, sans-serif', '900', 'center');
      ctx.fillStyle = '#d9381e';
      ctx.font = 'bold 23px "JetBrains Mono", monospace';
      ctx.fillText(stats.fhiLabel.toUpperCase(), W / 2, y + 58);
      y += 88;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 54;

      drawReceiptRow(ctx, rx, rw, y, 'TOP FORMAT', (stats.topFormat || 'NOT PRINTED').toUpperCase(), { bold: true });
      y += 56;
      const stdPct = stats.formatKnownCount
        ? Math.round(((stats.tierCounts['Standard 2D'] || 0) / stats.formatKnownCount) * 100)
        : null;
      drawReceiptRow(ctx, rx, rw, y, 'STANDARD 2D SHARE', stdPct !== null ? `${stdPct}%` : '—');
      y += 42;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 52;

      Object.entries(stats.tierCounts || {}).slice(0, 4).forEach(([tier, count]) => {
        const pct = stats.formatKnownCount > 0 ? Math.round((count / stats.formatKnownCount) * 100) : 0;
        const blocks = Math.round((pct / 100) * 10);
        drawReceiptRow(ctx, rx, rw, y, tier.toUpperCase().slice(0, 18), `${'■'.repeat(blocks)}${'·'.repeat(10 - blocks)} ${count}`, {
          size: 21,
        });
        y += 56;
      });

      if (stats.topFormatTicket) {
        drawPosterOnCanvas(ctx, stats.topFormatTicket, W / 2 - 115, ry + 765, 230, 270, posterImgs[normalizeStr(stats.topFormatTicket.title)], {
          radius: 8,
          monochrome: true,
        });
      }
      break;
    }

    case 5: {
      // 06 Release Radar
      ctx.fillStyle = '#161616';
      ctx.textAlign = 'center';
      drawFitText(
        ctx,
        stats.fdfsCount > 0 ? 'SPOILER-PROOF.' : 'RELEASE RADAR',
        W / 2,
        y + 18,
        rw - 100,
        54,
        '"Archivo Black", Impact, sans-serif',
        '900',
        'center'
      );
      y += 64;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 54;

      drawReceiptRow(ctx, rx, rw, y, 'CINEMA AGE', ageText, { bold: true }); y += 58;
      drawReceiptRow(ctx, rx, rw, y, 'FDFS / OPENING WKND', stats.hasOpeningData ? `${stats.dna.U}%` : '—', { bold: true }); y += 58;
      drawReceiptRow(ctx, rx, rw, y, 'AVG DELAY', stats.avgDaysAfterRelease !== null ? `${stats.avgDaysAfterRelease} DAYS` : '—'); y += 58;
      drawReceiptRow(ctx, rx, rw, y, 'VERIFIED SHOW DATES', `${stats.datedCount} / ${stats.N}`); y += 44;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 54;

      if (stats.fastestCatch?.ticket) {
        drawReceiptRow(ctx, rx, rw, y, 'FASTEST CATCH', stats.fastestCatch.dateCheck.shortLabel, { bold: true, accentRight: true });
        y += 46;
        drawReceiptRow(ctx, rx, rw, y, stats.fastestCatch.ticket.title.toUpperCase().slice(0, 24), formatShortDate(stats.fastestCatch.ticket.show_date), {
          size: 21,
        });
        y += 38;
        drawPosterOnCanvas(ctx, stats.fastestCatch.ticket, W / 2 - 110, Math.max(y, ry + 760), 220, 270, posterImgs[normalizeStr(stats.fastestCatch.ticket.title)], {
          radius: 8,
          monochrome: true,
        });
      }
      break;
    }

    case 6: {
      // 07 Cinema Territory & Dot-Matrix Seat Map
      ctx.fillStyle = '#161616';
      ctx.textAlign = 'center';
      drawFitText(
        ctx,
        (stats.topVenue?.name || 'NO VENUE DETECTED').toUpperCase(),
        W / 2,
        y + 16,
        rw - 96,
        46,
        '"Archivo Black", Impact, sans-serif',
        '900',
        'center'
      );
      ctx.fillStyle = '#5c5850';
      ctx.font = 'bold 21px "JetBrains Mono", monospace';
      ctx.fillText(
        stats.topVenue ? `${stats.topVenue.count} VISITS · ${stats.venueCount} CINEMAS TOTAL` : 'ADD CINEMA NAMES IN TICKETS TAB',
        W / 2,
        y + 56
      );
      y += 86;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 44;

      // Monochrome Dot-Matrix Auditorium Map
      ctx.fillStyle = '#161616';
      ctx.font = 'bold 21px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('[════════  IMAX / SCREEN  ════════]', W / 2, y);
      y += 44;

      const zoneIdx = !stats.topZone ? -1 : stats.topZone.includes('Front') ? 1 : stats.topZone.includes('Middle') ? 4 : 7;
      ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].forEach((rowLabel, ri) => {
        const line = Array.from({ length: 10 }, (_, ci) =>
          zoneIdx >= 0 && (ri === zoneIdx || ri === zoneIdx - 1) && (ci === 4 || ci === 5) ? '■' : '·'
        ).join('  ');
        ctx.fillStyle = '#161616';
        ctx.font = 'bold 24px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${rowLabel}   ${line}`, W / 2, y);
        y += 40;
      });

      y += 18;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 50;
      drawReceiptRow(ctx, rx, rw, y, 'PREFERRED ZONE', (stats.topZone || 'NOT PRINTED').toUpperCase(), { bold: true, accentRight: true });
      y += 56;
      const soloPct = stats.seatCountKnown > 0 ? Math.round((stats.soloCount / stats.seatCountKnown) * 100) : null;
      drawReceiptRow(ctx, rx, rw, y, 'SOLO vs SQUAD', soloPct !== null ? `${soloPct}% SOLO / ${100 - soloPct}% SQUAD` : 'NOT PRINTED');
      break;
    }

    case 7: {
      // 08 Time Machine — Monochrome Thermal Bar Chart
      ctx.fillStyle = '#161616';
      ctx.textAlign = 'center';
      drawFitText(ctx, stats.schedulePersona.toUpperCase(), W / 2, y + 16, rw - 96, 48, '"Archivo Black", Impact, sans-serif', '900', 'center');
      y += 62;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 42;

      const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
      const fullMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const counts = stats.monthCounts || Array(12).fill(0);
      const maxM = Math.max(0, ...counts);
      const peakIdx = maxM > 0 ? counts.indexOf(maxM) : -1;

      const chartLeft = rx + 56;
      const chartW = rw - 112;
      const barGap = 14;
      const barW = (chartW - barGap * 11) / 12;
      const baseLineY = y + 290;

      counts.forEach((c, i) => {
        const bx = chartLeft + i * (barW + barGap);
        const bh = c > 0 && maxM > 0 ? Math.max(32, (c / maxM) * 240) : 10;
        ctx.fillStyle = i === peakIdx ? '#d9381e' : c > 0 ? '#161616' : 'rgba(22,22,22,0.18)';
        ctx.fillRect(bx, baseLineY - bh, barW, bh);
        if (c > 0) {
          ctx.fillStyle = '#161616';
          ctx.font = 'bold 20px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(String(c), bx + barW / 2, baseLineY - bh - 10);
        }
        ctx.fillStyle = '#4a463f';
        ctx.font = 'bold 20px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(months[i], bx + barW / 2, baseLineY + 32);
      });

      y = baseLineY + 72;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 56;
      drawReceiptRow(ctx, rx, rw, y, 'PEAK MONTH', peakIdx >= 0 ? `${fullMonths[peakIdx].toUpperCase()} (${maxM})` : '—', { bold: true, accentRight: true });
      y += 58;
      drawReceiptRow(ctx, rx, rw, y, 'LATE NIGHT (9PM+)', stats.hasTimeData ? `${stats.dna.L}%` : '—', { bold: true });
      y += 58;
      drawReceiptRow(ctx, rx, rw, y, 'OFF-PEAK NINJA', stats.datedCount > 0 ? `${stats.dna.S}%` : '—', { bold: true });
      break;
    }

    case 8: {
      // 09 Taste Map
      ctx.fillStyle = '#161616';
      ctx.textAlign = 'center';
      drawFitText(ctx, stats.tasteLabel.toUpperCase(), W / 2, y + 16, rw - 96, 50, '"Archivo Black", Impact, sans-serif', '900', 'center');
      y += 62;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 52;

      drawReceiptRow(ctx, rx, rw, y, 'SHANNON DIVERSITY IQ', `${stats.dna.D}/100`, { bold: true, accentRight: true });
      y += 42;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 48;

      const topGenres = Object.entries(stats.genreCounts || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const topLangs = Object.entries(stats.langCounts || {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
      topGenres.forEach(([g, c]) => {
        drawReceiptRow(ctx, rx, rw, y, `GENRE · ${g.toUpperCase()}`, `${c} FILM${c > 1 ? 'S' : ''}`, { size: 22 });
        y += 50;
      });
      topLangs.forEach(([l, c]) => {
        drawReceiptRow(ctx, rx, rw, y, `LANG  · ${l.toUpperCase()}`, `${c} SHOW${c > 1 ? 'S' : ''}`, { size: 22 });
        y += 50;
      });

      posters.slice(0, 3).forEach((t, i) => {
        drawPosterOnCanvas(ctx, t, rx + 76 + i * 252, Math.max(y + 10, ry + 775), 214, 245, posterImgs[normalizeStr(t.title)], {
          radius: 8,
          monochrome: true,
        });
      });
      break;
    }

    case 9: {
      // 10 Trophy Case
      ctx.fillStyle = '#161616';
      ctx.textAlign = 'center';
      drawFitText(ctx, 'TROPHY CASE', W / 2, y + 16, rw - 96, 54, '"Archivo Black", Impact, sans-serif', '900', 'center');
      ctx.fillStyle = '#5c5850';
      ctx.font = 'bold 21px "JetBrains Mono", monospace';
      ctx.fillText(`${Math.min(6, (stats.badges || []).length)} OF 6 STAMPS UNLOCKED`, W / 2, y + 54);
      y += 84;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 52;

      const unlocked = (stats.badges || []).slice(0, 6);
      if (unlocked.length === 0) {
        ctx.fillStyle = '#5c5850';
        ctx.textAlign = 'center';
        ctx.font = 'bold 24px "JetBrains Mono", monospace';
        ctx.fillText('UPLOAD MORE TICKETS TO UNLOCK TROPHIES', W / 2, y + 120);
      } else {
        unlocked.forEach((b, i) => {
          const tier = ['RARE', 'EPIC', 'LEGENDARY'][i % 3];
          drawReceiptRow(ctx, rx, rw, y, `✓ ${b.title.toUpperCase()}`, `[${tier}]`, { bold: true, accentRight: tier === 'LEGENDARY', size: 23 });
          y += 34;
          ctx.textAlign = 'left';
          ctx.fillStyle = '#5c5850';
          ctx.font = '600 19px "JetBrains Mono", monospace';
          ctx.fillText(`  ${b.desc.slice(0, 48)}`, rx + 50, y);
          y += 54;
        });
      }
      drawReceiptStamp(ctx, W / 2 + 150, ry + 960, 'CERTIFIED FLEX');
      break;
    }

    case 10: {
      // 11 Archetype Reveal — Collector Receipt with Monochrome Radar
      ctx.fillStyle = '#d9381e';
      ctx.textAlign = 'center';
      ctx.font = 'bold 21px "JetBrains Mono", monospace';
      ctx.fillText('OFFICIAL 2026 VIEWER ARCHETYPE', W / 2, y);
      ctx.fillStyle = '#161616';
      drawFitText(ctx, stats.winningArchetype.name.toUpperCase(), W / 2, y + 56, rw - 88, 50, '"Archivo Black", Impact, sans-serif', '900', 'center');
      y += 90;
      drawReceiptDivider(ctx, rx, rw, y, 'dashed');

      drawRadarOnCanvas(ctx, stats.dna, W / 2, y + 205, 145, '#161616', { monochrome: true });
      y += 408;

      drawReceiptDivider(ctx, rx, rw, y, 'dashed');
      y += 48;
      drawReceiptRow(ctx, rx, rw, y, 'IDEAL SEAT', stats.winningArchetype.idealSeat.toUpperCase(), { size: 21 }); y += 48;
      drawReceiptRow(ctx, rx, rw, y, 'POPCORN', stats.winningArchetype.popcorn.toUpperCase(), { size: 21 }); y += 48;
      drawReceiptRow(ctx, rx, rw, y, 'SCHEDULE', stats.schedulePersona.toUpperCase(), { size: 21 }); y += 52;

      ctx.textAlign = 'center';
      ctx.fillStyle = '#4a463f';
      ctx.font = 'italic bold 21px "JetBrains Mono", monospace';
      ctx.fillText(`"${stats.winningArchetype.vibe.slice(0, 48)}"`, W / 2, y);
      break;
    }

    case 11:
    default: {
      // 12 Master 2026 Summary Receipt
      const rows = [
        ['SCREENINGS', `${stats.N}`],
        ['UNIQUE FILMS', `${stats.uniqueFilms}`],
        ['HOURS IN DARK', hrsText],
        ['FORMAT IQ', fhiText],
        ['PERSONA', stats.schedulePersona.toUpperCase()],
        ['TOTAL SPEND', stats.pricedCount > 0 ? formatMoney(stats.totalSpend, stats.currency, hideMoney) : '—'],
      ];
      rows.forEach(([k, v]) => {
        drawReceiptRow(ctx, rx, rw, y, k, v, { size: 23 });
        y += 50;
      });
      drawReceiptDivider(ctx, rx, rw, y - 6, 'double');
      y += 42;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#d9381e';
      ctx.font = 'bold 21px "JetBrains Mono", monospace';
      ctx.fillText('OFFICIAL ARCHETYPE', W / 2, y);
      ctx.fillStyle = '#161616';
      drawFitText(ctx, stats.winningArchetype.name.toUpperCase(), W / 2, y + 52, rw - 88, 46, '"Archivo Black", Impact, sans-serif', '900', 'center');
      y += 88;
      ctx.fillStyle = '#4a463f';
      ctx.font = 'italic bold 20px "JetBrains Mono", monospace';
      ctx.fillText(`"${(hotTake || 'Best seat in the house is non-negotiable.').slice(0, 46)}"`, W / 2, y);
      y += 28;

      posters.slice(0, 3).forEach((t, i) => {
        drawPosterOnCanvas(ctx, t, rx + 76 + i * 252, y, 214, 240, posterImgs[normalizeStr(t.title)], {
          radius: 8,
          monochrome: true,
        });
      });
      drawReceiptStamp(ctx, W / 2 + 160, ry + 950, 'WRAPPED · 2026');
      break;
    }
  }

  // Receipt Barcode & POS Footer
  drawReceiptDivider(ctx, rx, rw, ry + rh - 240, 'dashed');
  drawReceiptBarcode(ctx, W / 2, ry + rh - 210, rw - 210, 92, `${cleanHandle}-${slideId}-${stats.N}`);

  ctx.fillStyle = '#161616';
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  const codeNum = String(hashStr(`${cleanHandle}${slideId}${stats.N}`)).slice(0, 8).padStart(8, '0');
  ctx.fillText(`TW-2026-S${slideMeta.num}-${codeNum.slice(0, 4)}-${codeNum.slice(4)}`, W / 2, ry + rh - 92);

  ctx.fillStyle = '#5c5850';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(
    includeAddYours ? 'THANK YOU FOR WATCHING  ·  #TW2026' : 'THANK YOU FOR WATCHING IN THE DARK',
    W / 2,
    ry + rh - 54
  );
}

/* ------------------------------------------------------------------ */
/*  Main Public Entry Point                                           */
/* ------------------------------------------------------------------ */

export async function renderShareSlideCanvas(canvas, slideId, stats, options = {}) {
  const {
    themeId = 'original',
    hideMoney = false,
    splitMode = 'full',
    bufferMins = 0,
    customPosters = {},
    handle = '@moviebuff26',
    hotTake = 'Best seat in the house is non-negotiable.',
    includeAddYours = true,
  } = options;

  const safeSlideId = Number.isInteger(slideId) ? Math.max(0, Math.min(SLIDE_META.length - 1, slideId)) : 0;
  const slideMeta = SLIDE_META[safeSlideId] || SLIDE_META[0];
  const cleanHandle = (handle || '@moviebuff26').trim();

  // Preload all needed movie banners & posters via CORS-safe proxy
  const posterImgs = {};
  const bannerImgs = {};
  const allNeeded = [
    ...(stats.uniquePosterTickets || []).slice(0, 6),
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

  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  if (themeId === 'thermal') {
    renderThermalReceiptSlide(ctx, safeSlideId, stats, {
      hideMoney,
      splitMode,
      bufferMins,
      cleanHandle,
      hotTake,
      includeAddYours,
      posterImgs,
    });
    return;
  }

  const pal = resolvePalette(safeSlideId, themeId);
  drawThemeBackdrop(ctx, pal);
  drawTopMetaBar(ctx, slideMeta, cleanHandle, pal);
  renderThemedSlide(ctx, safeSlideId, stats, pal, {
    hideMoney,
    splitMode,
    bufferMins,
    cleanHandle,
    hotTake,
    posterImgs,
    bannerImgs,
  });
  drawBottomFooter(ctx, pal, includeAddYours);
}

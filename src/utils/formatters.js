import { FORMAT_RULES, POSTER_PALETTES } from '../data/constants.js';

/**
 * Pure string, currency, seat, date, palette, and safe localStorage helpers.
 */

export function normalizeStr(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function hashStr(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function toNullableNum(val) {
  if (val === null || val === undefined || String(val).trim() === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function formatMoney(val, currency = '₹', redacted = false) {
  if (redacted) return '••••';
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
  const num = Number(val);
  try {
    const locale = currency === '₹' ? 'en-IN' : 'en-US';
    return `${currency}${Math.round(num).toLocaleString(locale)}`;
  } catch {
    return `${currency}${Math.round(num)}`;
  }
}

export function parseSeatZone(seatIds = []) {
  const first = Array.isArray(seatIds) && seatIds[0] ? String(seatIds[0]).trim().toUpperCase() : '';
  const match = first.match(/^([A-Z]+)/);
  if (!match) return 'Middle Center';
  const rowChar = match[1].charCodeAt(0) - 65; // A = 0
  if (rowChar <= 2) return 'Front Rows (Neck Test)';
  if (rowChar <= 7) return 'Middle Sweet Spot';
  return 'Back Rows (VIP Stealth)';
}

export function getFormatWeight(formatTags = []) {
  const joined = (Array.isArray(formatTags) ? formatTags : [String(formatTags || '')]).join(' ');
  for (const rule of FORMAT_RULES) {
    if (rule.regex.test(joined)) return { weight: rule.weight, tier: rule.tier };
  }
  return { weight: 0, tier: 'Standard 2D' };
}

export function getPrimaryFormatLabel(formatTags = []) {
  const tags = (Array.isArray(formatTags) ? formatTags : []).filter(Boolean);
  if (tags.length === 0) return 'Standard 2D';
  return tags[0];
}

export function parseTimeMinutes(timeStr) {
  if (!timeStr) return null;
  const m = String(timeStr).match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

export function daysBetween(dateA, dateB) {
  if (!dateA || !dateB) return null;
  const a = new Date(`${dateA}T00:00:00`);
  const b = new Date(`${dateB}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  return Math.round((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

export function getPosterPalette(title) {
  return POSTER_PALETTES[hashStr(title) % POSTER_PALETTES.length];
}

export function safeLoadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

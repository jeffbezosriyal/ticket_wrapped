import { FORMAT_RULES, POSTER_PALETTES } from '../data/constants.js';

/**
 * Pure string, currency, seat, date, release-delta, palette, and safe localStorage helpers.
 */

const MONTH_MAP = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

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

/**
 * Parses money values cleanly even if OCR returns strings like "₹450.50" or "1,200".
 * Rejects negative numbers to protect data integrity.
 */
export function parseMoneyField(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) && val >= 0 ? Math.round(val * 100) / 100 : null;
  const cleaned = String(val)
    .replace(/[₹$€£,\s]/g, '')
    .replace(/^(rs\.?|inr|usd)/i, '')
    .trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

export function isValidISODate(str) {
  if (!str || typeof str !== 'string') return false;
  const m = str.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

function buildValidISO(y, m, d) {
  const candidate = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return isValidISODate(candidate) ? candidate : '';
}

const WEEKDAY_MAP = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};

function expandTwoDigitYear(yr) {
  const n = Number(yr);
  if (!Number.isFinite(n)) return 0;
  if (n >= 100) return n;
  return n >= 70 ? 1900 + n : 2000 + n;
}

function stripDateNoise(raw) {
  return String(raw || '')
    .trim()
    .replace(/^(?:sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)[,\s.-]+/i, '')
    .replace(/\s*(?:\||at|,)\s*\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?.*$/i, '')
    .replace(/\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?$/i, '')
    .trim();
}

/**
 * Normalizes YYYY-MM-DD, DD/MM/YYYY, DD-MM-YY, "Fri, 14 Aug 2026", "14-Aug-26",
 * "14 Aug '26", or "Aug 14, 2026" into strict YYYY-MM-DD.
 * Returns "" if invalid or missing a year (never fabricates a date).
 */
export function normalizeISODate(val) {
  if (!val) return '';
  const raw = String(val).trim();
  if (isValidISODate(raw)) return raw;

  const s = stripDateNoise(raw);
  if (isValidISODate(s)) return s;

  const isoPrefix = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoPrefix) return buildValidISO(Number(isoPrefix[1]), Number(isoPrefix[2]), Number(isoPrefix[3]));

  // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, or 2-digit year DD/MM/YY (standard Indian ticket format)
  const dmy = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/);
  if (dmy) {
    const y = expandTwoDigitYear(dmy[3]);
    const a = Number(dmy[1]);
    const b = Number(dmy[2]);
    // Prefer DD/MM; fall back to MM/DD only if b > 12 and a <= 12
    if (b <= 12) return buildValidISO(y, b, a);
    if (a <= 12) return buildValidISO(y, a, b);
    return '';
  }

  // "14 Aug 2026", "14-Aug-2026", "14th August, 2026", "14 Aug '26", "14-Aug-26"
  const dMonY = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]+)[,\s'-]+(\d{2}|\d{4})$/i);
  if (dMonY) {
    const mo = MONTH_MAP[dMonY[2].toLowerCase()];
    if (mo) return buildValidISO(expandTwoDigitYear(dMonY[3]), mo, Number(dMonY[1]));
  }

  // "Aug 14, 2026" or "Aug 14 '26"
  const monDY = s.match(/^([a-z]+)[\s-]+(\d{1,2})(?:st|nd|rd|th)?[,\s'-]+(\d{2}|\d{4})$/i);
  if (monDY) {
    const mo = MONTH_MAP[monDY[1].toLowerCase()];
    if (mo) return buildValidISO(expandTwoDigitYear(monDY[3]), mo, Number(monDY[2]));
  }

  return '';
}

/**
 * Extracts day + month (+ optional weekday) from a ticket date printed without a year
 * (e.g., "Fri, 14 Aug", "14 Aug | 7:30 PM", "Aug 14").
 */
export function parsePartialDate(raw) {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  const wdMatch = trimmed.match(/^(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)[,\s.-]+/i);
  const weekday = wdMatch ? WEEKDAY_MAP[wdMatch[1].toLowerCase()] : null;
  const s = stripDateNoise(trimmed);

  // "14 Aug" or "14-Aug" or "14th August"
  const dMon = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]+)$/i);
  if (dMon) {
    const month = MONTH_MAP[dMon[2].toLowerCase()];
    const day = Number(dMon[1]);
    if (month && day >= 1 && day <= 31) return { month, day, weekday };
  }

  // "Aug 14" or "August 14th"
  const monD = s.match(/^([a-z]+)[\s-]+(\d{1,2})(?:st|nd|rd|th)?$/i);
  if (monD) {
    const month = MONTH_MAP[monD[1].toLowerCase()];
    const day = Number(monD[2]);
    if (month && day >= 1 && day <= 31) return { month, day, weekday };
  }

  return null;
}

/**
 * Deterministically resolves a yearless ticket date (e.g. "Fri, 14 Aug") against the movie's
 * verified theatrical release_date, accepting ONLY a year that falls within the valid
 * theatrical window (-3d to +90d) and matches the printed weekday if present.
 */
export function resolveShowDateFromRelease(showDateRaw, releaseDate) {
  const rel = normalizeISODate(releaseDate);
  if (!rel || !showDateRaw) return '';
  const partial = parsePartialDate(showDateRaw);
  if (!partial) return '';

  const relYear = Number(rel.slice(0, 4));
  const candidates = [];
  for (const yr of [relYear - 1, relYear, relYear + 1]) {
    const iso = buildValidISO(yr, partial.month, partial.day);
    if (!iso) continue;
    const diff = daysBetween(iso, rel);
    if (diff === null || diff < -MAX_EARLY_PREVIEW_DAYS || diff > MAX_THEATRICAL_WINDOW_DAYS) continue;
    const dt = new Date(Date.UTC(yr, partial.month - 1, partial.day));
    const wdMatches = partial.weekday === null || dt.getUTCDay() === partial.weekday;
    candidates.push({ iso, diff, wdMatches });
  }

  if (candidates.length === 0) return '';
  candidates.sort((a, b) => {
    if (a.wdMatches !== b.wdMatches) return a.wdMatches ? -1 : 1;
    return Math.abs(a.diff) - Math.abs(b.diff);
  });
  return candidates[0].iso;
}

export function normalizeTime24(val) {
  if (!val) return '';
  const s = String(val).trim().toUpperCase();
  const ampm = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (ampm) {
    let h = parseInt(ampm[1], 10);
    const m = parseInt(ampm[2], 10);
    if (h < 1 || h > 12 || m < 0 || m > 59) return '';
    if (ampm[3] === 'PM' && h !== 12) h += 12;
    if (ampm[3] === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const h24 = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (h24) {
    const h = parseInt(h24[1], 10);
    const m = parseInt(h24[2], 10);
    if (h < 0 || h > 23 || m < 0 || m > 59) return '';
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  return '';
}

export function formatShortDate(isoDate) {
  if (!isValidISODate(isoDate)) return 'Date missing';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Strips ticket-app noise like "(U/A 16+)", "(Tamil)", "(IMAX 3D)", "- 2D"
 * so TMDB / iTunes / Wikipedia lookups reliably match the movie.
 */
export function cleanMovieTitleForSearch(rawTitle) {
  if (!rawTitle) return '';
  return String(rawTitle)
    .replace(/\([^)]*(u\/a|ua|a|u|pg-?13|r|tamil|hindi|telugu|malayalam|kannada|english|2d|3d|imax|4dx|atmos|dolby|laser|screenx|dubbed|subtitled)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s*[-–|]\s*(2d|3d|imax|4dx|atmos|dolby|laser|screenx|tamil|hindi|telugu|malayalam|kannada|english).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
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

/**
 * Parses seat row zone strictly from actual seat IDs.
 * Returns null when no seat IDs exist (never invents a fake zone).
 */
export function parseSeatZone(seatIds = []) {
  const first = Array.isArray(seatIds) && seatIds[0] ? String(seatIds[0]).trim().toUpperCase() : '';
  const match = first.match(/^([A-Z]+)/);
  if (!match) return null;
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
  const norm = normalizeTime24(timeStr);
  if (!norm) return null;
  const [h, m] = norm.split(':').map(Number);
  return h * 60 + m;
}

export function daysBetween(dateA, dateB) {
  if (!isValidISODate(dateA) || !isValidISODate(dateB)) return null;
  const [y1, m1, d1] = dateA.split('-').map(Number);
  const [y2, m2, d2] = dateB.split('-').map(Number);
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.round((a - b) / (1000 * 60 * 60 * 24));
}

/**
 * Cross-checks ticket show_date against official movie release_date.
 */
export const MAX_THEATRICAL_WINDOW_DAYS = 90;
export const MAX_EARLY_PREVIEW_DAYS = 3;

export function classifyReleaseDelta(showDate, releaseDate) {
  const diff = daysBetween(showDate, releaseDate);
  if (diff === null) return null;
  if (diff < -MAX_EARLY_PREVIEW_DAYS) {
    const absDiff = Math.abs(diff);
    return {
      daysAfterRelease: diff,
      isError: true,
      status: 'pre_release_mismatch',
      label: absDiff <= 365 ? `DATE ERROR (${absDiff}D BEFORE RELEASE)` : 'DATE ERROR (BEFORE RELEASE)',
      shortLabel: '⚠️ DATE ERROR',
      badgeColor: '#ff2e93',
    };
  }
  if (diff <= 0) {
    return {
      daysAfterRelease: diff,
      isError: false,
      status: 'fdfs',
      label: diff === 0 ? 'FDFS · OPENING DAY' : `EARLY PREMIERE (${diff}D)`,
      shortLabel: diff === 0 ? 'FDFS · DAY 0' : 'PREMIERE',
      badgeColor: '#1ed760',
    };
  }
  if (diff <= 3) {
    return {
      daysAfterRelease: diff,
      isError: false,
      status: 'opening_weekend',
      label: `OPENING WEEKEND · DAY +${diff}`,
      shortLabel: `OPENING +${diff}D`,
      badgeColor: '#ffd60a',
    };
  }
  if (diff <= 14) {
    return {
      daysAfterRelease: diff,
      isError: false,
      status: 'first_fortnight',
      label: `FIRST 2 WEEKS · DAY +${diff}`,
      shortLabel: `DAY +${diff}`,
      badgeColor: '#00f0ff',
    };
  }
  if (diff <= MAX_THEATRICAL_WINDOW_DAYS) {
    return {
      daysAfterRelease: diff,
      isError: false,
      status: 'theatrical_run',
      label: `THEATRICAL RUN · DAY +${diff}`,
      shortLabel: `DAY +${diff}`,
      badgeColor: '#c084fc',
    };
  }
  return {
    daysAfterRelease: diff,
    isError: true,
    status: 'post_release_mismatch',
    label: diff <= 365 ? `DATE ERROR (+${diff}D AFTER RELEASE)` : 'DATE ERROR (OUTSIDE RELEASE WINDOW)',
    shortLabel: '⚠️ DATE ERROR',
    badgeColor: '#ff2e93',
  };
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

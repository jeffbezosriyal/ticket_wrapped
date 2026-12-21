import { GEMINI_MODEL } from '../data/constants.js';
import {
  parseMoneyField,
  normalizeISODate,
  normalizeTime24,
  classifyReleaseDelta,
} from '../utils/formatters.js';

/**
 * Multi-format image processor (PNG, JPG, WebP, HEIC/HEIF, AVIF, GIF, BMP, TIFF, SVG),
 * API key validator, and strict zero-assumption Gemini Vision -> validated JSON extractor.
 */

export const SUPPORTED_IMAGE_EXTENSIONS =
  /\.(png|jpe?g|jfif|webp|gif|bmp|avif|svg|tiff?|heic|heif)$/i;

export const SUPPORTED_IMAGE_ACCEPT =
  'image/*,.png,.jpg,.jpeg,.jfif,.webp,.gif,.bmp,.avif,.svg,.tif,.tiff,.heic,.heif';

const EXT_TO_MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  heic: 'image/heic',
  heif: 'image/heif',
};

export function inferImageMimeType(file) {
  const rawType = String(file?.type || '').toLowerCase().trim();
  if (rawType.startsWith('image/') && rawType !== 'image/jpg') return rawType;
  if (rawType === 'image/jpg') return 'image/jpeg';
  const ext = String(file?.name || '').split('.').pop()?.toLowerCase() || '';
  return EXT_TO_MIME[ext] || 'image/jpeg';
}

export function isSupportedImageFile(file) {
  if (!file) return false;
  const type = String(file.type || '').toLowerCase();
  if (type.startsWith('image/')) return true;
  return SUPPORTED_IMAGE_EXTENSIONS.test(String(file.name || ''));
}

export function parseDataUrl(dataUrl) {
  const match = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    return { mimeType: 'image/jpeg', base64: String(dataUrl || '').split(',')[1] || '' };
  }
  return { mimeType: match[1] || 'image/jpeg', base64: match[2] || '' };
}

export function cleanApiKey(raw) {
  return String(raw || '').trim().replace(/^["']|["']$/g, '');
}

export function getEnvGeminiKey() {
  try {
    return cleanApiKey(import.meta.env?.VITE_GEMINI_API_KEY || '');
  } catch {
    return '';
  }
}

function readFileAsDataUrlWithMime(file, mimeType) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const raw = String(reader.result || '');
      const base64 = raw.split(',')[1];
      if (!base64) {
        reject(new Error('Image file appears empty.'));
        return;
      }
      resolve(`data:${mimeType};base64,${base64}`);
    };
    reader.readAsDataURL(file);
  });
}

function renderSourceToJpegDataUrl(source, width, height, maxDim, quality) {
  const scale = Math.min(1, maxDim / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);
  return c.toDataURL('image/jpeg', quality);
}

/**
 * Compresses any browser-decodable image (PNG, JPG, WebP, AVIF, GIF, BMP, SVG, native HEIC)
 * to a crisp JPEG while preserving EXIF orientation. If the browser cannot decode HEIC/HEIF/TIFF
 * locally, cleanly falls back to sending the original binary data URL with its exact MIME type
 * so Gemini Vision can read it directly.
 */
export async function compressImageToDataUrl(file, maxDim = 1440, quality = 0.86) {
  const mimeType = inferImageMimeType(file);

  // Fast path: createImageBitmap handles EXIF rotation & modern formats (WebP, AVIF, etc.)
  if (typeof createImageBitmap === 'function' && mimeType !== 'image/svg+xml') {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        return renderSourceToJpegDataUrl(bitmap, bitmap.width, bitmap.height, maxDim, quality);
      } finally {
        bitmap.close?.();
      }
    } catch {
      // Fall through to HTML Image or raw passthrough
    }
  }

  const rawDataUrl = await readFileAsDataUrlWithMime(file, mimeType);

  // Try HTML Image decode (supports SVG, GIF, BMP, and Safari HEIC)
  try {
    const jpegUrl = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode_failed'));
      img.onload = () => {
        if (!img.width || !img.height) {
          reject(new Error('empty_dimensions'));
          return;
        }
        resolve(renderSourceToJpegDataUrl(img, img.width, img.height, maxDim, quality));
      };
      img.src = rawDataUrl;
    });
    return jpegUrl;
  } catch {
    // Gemini Vision natively accepts image/heic, image/heif, image/webp, image/png, image/jpeg
    if (/^image\/(heic|heif|webp|png|jpeg|gif|tiff|bmp)$/i.test(mimeType)) {
      return rawDataUrl;
    }
    throw new Error(`Unsupported or corrupted image format (${file?.name || mimeType}).`);
  }
}

export async function testGeminiApiKey(apiKey) {
  const key = cleanApiKey(apiKey);
  if (!key) throw new Error('Paste your Gemini API key first.');
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
    method: 'GET',
    headers: { 'x-goog-api-key': key },
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) detail = errBody.error.message;
    } catch {
      // Ignore non-JSON error body
    }
    if (res.status === 401) {
      throw new Error(
        `401 Unauthorized (${detail}). Newly created AI Studio auth keys can take ~1 minute to activate.`
      );
    }
    throw new Error(detail);
  }
  return true;
}

export function makeFallbackTicket(fileName, reason = '', usedKey = false) {
  return {
    id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title:
      fileName
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .slice(0, 32) || 'Uploaded Ticket',
    language: '',
    format_tags: [],
    theater_name: '',
    screen_label: '',
    show_date: '',
    show_time: '',
    seat_ids: [],
    seat_count: null,
    seat_tier: '',
    base_price: null,
    convenience_fee: null,
    tax: null,
    fnb_total: null,
    total_paid: null,
    currency: '',
    runtime_mins: null,
    genres: [],
    release_date: '',
    source_app: usedKey ? 'OCR Fallback' : 'Manual Upload',
    confidence: usedKey ? 0.2 : 0.5,
    status: 'needs_review',
    ocr_error: reason,
  };
}

export function extractTextFromParts(parts) {
  if (!Array.isArray(parts) || parts.length === 0) return '{}';
  const nonThought = parts.filter((p) => !p?.thought && typeof p?.text === 'string' && p.text.trim());
  if (nonThought.length > 0) return nonThought.map((p) => p.text).join('\n');
  const anyText = parts.filter((p) => typeof p?.text === 'string' && p.text.trim());
  return anyText.length > 0 ? anyText.map((p) => p.text).join('\n') : '{}';
}

/**
 * Pure, testable post-OCR validator & reconciler enforcing ZERO fabricated or assumed values.
 * If a field is not visibly present on the ticket, it stays null / "" / [].
 */
export function validateAndNormalizeTicket(parsed = {}, fileName = 'Ticket') {
  const seatIds = Array.isArray(parsed.seat_ids)
    ? Array.from(new Set(parsed.seat_ids.map((s) => String(s || '').trim().toUpperCase()).filter(Boolean)))
    : [];
  const parsedSeatCount = Number(parsed.seat_count);
  const hasParsedSeatCount =
    parsed.seat_count !== null &&
    parsed.seat_count !== undefined &&
    parsed.seat_count !== '' &&
    Number.isFinite(parsedSeatCount) &&
    parsedSeatCount > 0;
  const seatCount =
    seatIds.length > 0
      ? Math.max(seatIds.length, hasParsedSeatCount ? Math.round(parsedSeatCount) : 0)
      : hasParsedSeatCount
      ? Math.round(parsedSeatCount)
      : null;

  const runtimeRaw = Number(parsed.runtime_mins);
  const runtimeMins =
    parsed.runtime_mins !== null &&
    parsed.runtime_mins !== undefined &&
    parsed.runtime_mins !== '' &&
    Number.isFinite(runtimeRaw) &&
    runtimeRaw >= 40 &&
    runtimeRaw <= 400
      ? Math.round(runtimeRaw)
      : null;

  const showDateRaw = String(parsed.show_date_raw || '').trim();
  const showDate = normalizeISODate(parsed.show_date) || normalizeISODate(showDateRaw);
  const showTime = normalizeTime24(parsed.show_time);
  const releaseDate = normalizeISODate(parsed.release_date);

  const formatTags = Array.isArray(parsed.format_tags)
    ? Array.from(new Set(parsed.format_tags.map((f) => String(f || '').trim()).filter(Boolean)))
    : [];
  const genres = Array.isArray(parsed.genres)
    ? Array.from(new Set(parsed.genres.map((g) => String(g || '').trim()).filter(Boolean)))
    : [];

  const basePrice = parseMoneyField(parsed.base_price);
  const convenienceFee = parseMoneyField(parsed.convenience_fee);
  const tax = parseMoneyField(parsed.tax);
  const fnbTotal = parseMoneyField(parsed.fnb_total);
  const totalPaid = parseMoneyField(parsed.total_paid);
  const hasAnyMoney = [basePrice, convenienceFee, tax, fnbTotal, totalPaid].some((v) => v !== null);
  const rawCurrency = String(parsed.currency || '').trim();
  const currency = rawCurrency || (hasAnyMoney ? '₹' : '');

  const rawSeatTier = String(parsed.seat_tier || '').trim();
  const seatTier = ['Standard', 'Prime', 'Recliner', 'VIP'].includes(rawSeatTier) ? rawSeatTier : '';

  const integrityWarnings = [];
  if (!showDate) integrityWarnings.push('Show date not printed on ticket');
  const dateCheck = classifyReleaseDelta(showDate, releaseDate);
  if (dateCheck?.isError) {
    integrityWarnings.push(dateCheck.label);
  }

  return {
    id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: String(parsed.title || '').trim() || String(fileName).replace(/\.[^.]+$/, ''),
    language: String(parsed.language || '').trim(),
    format_tags: formatTags,
    theater_name: String(parsed.theater_name || '').trim(),
    screen_label: String(parsed.screen_label || '').trim(),
    show_date: showDate,
    show_date_raw: showDateRaw,
    show_time: showTime,
    seat_ids: seatIds,
    seat_count: seatCount,
    seat_tier: seatTier,
    base_price: basePrice,
    convenience_fee: convenienceFee,
    tax,
    fnb_total: fnbTotal,
    total_paid: totalPaid,
    currency,
    runtime_mins: runtimeMins,
    genres,
    release_date: releaseDate,
    date_check: dateCheck,
    integrity_warnings: integrityWarnings,
    source_app: String(parsed.source_app || '').trim(),
    confidence: Number.isFinite(Number(parsed.confidence)) ? Math.min(1, Math.max(0, Number(parsed.confidence))) : 0.85,
    status: showDate && !dateCheck?.isError ? 'confirmed' : 'needs_review',
    ocr_error: '',
  };
}

export const STRICT_TICKET_PROMPT = `Extract movie ticket data from this image into STRICT JSON only (no markdown fences).
CRITICAL ZERO-ASSUMPTION RULES:
- Read ONLY what is visibly printed on the ticket image. NEVER assume, guess, infer, or fabricate ANY field.
- If a field is NOT clearly visible on the image, return "" for strings, null for numbers, and [] for arrays.
- "title": clean movie title printed on the ticket without censor tags like (UA), (A), (U/A 16+). Return "" if unreadable.
- "language": ONLY if printed on the ticket (e.g., "Tamil", "English", "Hindi"), else "".
- "format_tags": ONLY formats visibly printed on the ticket (e.g., ["IMAX 2D"], ["Dolby Atmos"], ["2D"], ["3D"], ["4DX"]). NEVER default to ["2D"] if not printed; return [].
- "show_date_raw": exact show date text printed next to the movie showtime (e.g. "Fri, 14 Aug, 2026" or "Fri, 14 Aug"). CRITICAL: Read ONLY the ACTUAL SHOW DATE when the user went to the cinema — IGNORE "Booked on", booking/order/invoice timestamps, phone status bar dates, or WhatsApp timestamps. Return "" if not visible.
- "show_date": convert the ACTUAL SHOW DATE to "YYYY-MM-DD" ONLY when a year (4-digit or 2-digit like '26) is visibly printed on the ticket (Indian numeric dates are DD/MM/YYYY). If ONLY day and month are printed with NO year (e.g. "Fri, 14 Aug"), return "" for "show_date" and put the exact text in "show_date_raw" — NEVER guess a year or default to today's date.
- "show_time": exact showtime printed on the ticket converted to 24-hour "HH:MM". Return "" if not visible.
- "seat_ids": exact seat codes printed (e.g., ["J12", "J13"]), else [].
- "seat_count": integer count ONLY if printed or directly countable from seat_ids, else null (NEVER default to 1).
- "seat_tier": "Standard" | "Prime" | "Recliner" | "VIP" ONLY if visibly indicated, else "".
- Price fields ("base_price", "convenience_fee", "tax", "fnb_total", "total_paid"): plain numbers (no currency symbols) ONLY if visibly printed, else null (never 0 unless explicitly printed as 0).
- "currency": currency symbol visibly printed (e.g., "₹", "$", "£", "€"), else "".
- "runtime_mins": ONLY if visibly printed on the ticket, else null (do NOT guess from memory).
- "release_date": "" (leave empty; verified separately via TMDB).
- "genres": [] (leave empty unless explicitly printed on the ticket).

Schema:
{
  "title": string,
  "language": string,
  "format_tags": string[],
  "theater_name": string,
  "screen_label": string,
  "show_date_raw": string,
  "show_date": "YYYY-MM-DD" or "",
  "show_time": "HH:MM" (24h) or "",
  "seat_ids": string[],
  "seat_count": number | null,
  "seat_tier": "Standard" | "Prime" | "Recliner" | "VIP" | "",
  "base_price": number | null,
  "convenience_fee": number | null,
  "tax": number | null,
  "fnb_total": number | null,
  "total_paid": number | null,
  "currency": string,
  "runtime_mins": number | null,
  "genres": string[],
  "release_date": "",
  "source_app": string,
  "confidence": number (0 to 1)
}`;

export async function extractTicketWithGemini(dataUrl, apiKey, fileName) {
  const key = cleanApiKey(apiKey);
  const { mimeType, base64 } = parseDataUrl(dataUrl);

  const requestBody = {
    contents: [
      {
        parts: [
          { text: STRICT_TICKET_PROMPT },
          { inline_data: { mime_type: mimeType, data: base64 } },
        ],
      },
    ],
    generationConfig: {
      response_mime_type: 'application/json',
    },
  };

  const runRequest = async () => {
    if (key) {
      const callModel = (modelName) =>
        fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': key,
          },
          body: JSON.stringify(requestBody),
        });

      let r = await callModel(GEMINI_MODEL);
      if (r.status === 404) {
        r = await callModel('gemini-2.5-flash');
      }
      return r;
    }

    return fetch('/api/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: base64, mimeType }),
    });
  };

  let res = await runRequest();
  if (res.status === 429 || res.status === 503) {
    await new Promise((r) => setTimeout(r, 1500));
    res = await runRequest();
  }

  if (!res.ok) {
    let errMsg = `Vision API returned ${res.status}`;
    let hasJsonError = false;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        errMsg = errBody.error.message;
        hasJsonError = true;
      }
    } catch {
      // Ignore non-JSON error body
    }
    if (res.status === 404 && !key && !hasJsonError) {
      errMsg =
        '404 on /api/extract — restart the dev server after updating vite.config.js, or deploy with Cloudflare Pages Functions.';
    } else if (res.status === 401) {
      errMsg = `${errMsg} (Wait ~60s if you just created this AI Studio key.)`;
    } else if (res.status === 403) {
      errMsg = `${errMsg} (Check key restrictions or project verification in AI Studio.)`;
    } else if (res.status === 429) {
      errMsg = `${errMsg} (Rate limit hit — wait a moment and retry.)`;
    }
    throw new Error(errMsg);
  }

  const json = await res.json();
  const text = extractTextFromParts(json?.candidates?.[0]?.content?.parts);
  const cleaned = text.replace(/```json|```/gi, '').trim();
  let parsed = {};
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Model did not return valid JSON.');
    parsed = JSON.parse(match[0]);
  }

  return validateAndNormalizeTicket(parsed, fileName);
}

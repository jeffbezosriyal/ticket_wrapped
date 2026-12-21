import { GEMINI_MODEL } from '../data/constants.js';
import { toNullableNum } from '../utils/formatters.js';

/**
 * Client-side screenshot compressor, API key validator, fallback ticket builder,
 * and Gemini Vision structured JSON ticket extractor.
 */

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

export function compressImageToDataUrl(file, maxDim = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const isHeic = /\.(heic|heif)$/i.test(file?.name || '') || /heic|heif/i.test(file?.type || '');
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () =>
        reject(
          new Error(
            isHeic
              ? 'HEIC screenshot not supported in this browser — export as JPG or PNG and retry.'
              : 'Invalid or unreadable image format.'
          )
        );
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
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
    language: 'English',
    format_tags: ['2D'],
    theater_name: 'Edit Cinema Name',
    screen_label: '',
    show_date: new Date().toISOString().slice(0, 10),
    show_time: '20:00',
    seat_ids: [],
    seat_count: 1,
    seat_tier: 'Standard',
    base_price: null,
    convenience_fee: null,
    tax: null,
    fnb_total: null,
    total_paid: null,
    currency: '₹',
    runtime_mins: 140,
    genres: ['Drama'],
    release_date: '',
    source_app: usedKey ? 'OCR Fallback' : 'Manual Upload',
    confidence: usedKey ? 0.2 : 0.5,
    status: 'needs_review',
    ocr_error: reason,
  };
}

export async function extractTicketWithGemini(dataUrl, apiKey, fileName) {
  const key = cleanApiKey(apiKey);
  const base64 = dataUrl.split(',')[1];
  const prompt = `Extract movie ticket data from this screenshot into STRICT JSON only (no markdown fences).
Schema:
{
  "title": string,
  "language": string,
  "format_tags": string[],
  "theater_name": string,
  "screen_label": string,
  "show_date": "YYYY-MM-DD" or "",
  "show_time": "HH:MM" (24h) or "",
  "seat_ids": string[],
  "seat_count": number,
  "seat_tier": "Standard" | "Prime" | "Recliner" | "VIP",
  "base_price": number | null,
  "convenience_fee": number | null,
  "tax": number | null,
  "fnb_total": number | null,
  "total_paid": number | null,
  "currency": "₹" | "$" | string,
  "runtime_mins": number (estimate if known, else 140),
  "genres": string[],
  "release_date": "YYYY-MM-DD" or "",
  "source_app": string,
  "confidence": number (0 to 1)
}
If any price/fee/tax field is cropped or not visible, return null (never 0 unless explicitly 0).`;

  const requestBody = {
    contents: [
      {
        parts: [
          { text: prompt },
          { inline_data: { mime_type: 'image/jpeg', data: base64 } },
        ],
      },
    ],
    generationConfig: {
      response_mime_type: 'application/json',
    },
  };

  let res;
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

    res = await callModel(GEMINI_MODEL);
    if (res.status === 404) {
      res = await callModel('gemini-2.5-flash');
    }
  } else {
    res = await fetch('/api/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: base64, mimeType: 'image/jpeg' }),
    });
  }

  if (!res.ok) {
    let errMsg = `Vision API returned ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) errMsg = errBody.error.message;
    } catch {
      // Ignore non-JSON error body
    }
    if (res.status === 401) {
      errMsg = `${errMsg} (Wait ~60s if you just created this AI Studio key.)`;
    } else if (res.status === 403) {
      errMsg = `${errMsg} (Check key restrictions or project verification in AI Studio.)`;
    } else if (res.status === 429) {
      errMsg = `${errMsg} (Rate limit hit — wait a moment and retry.)`;
    }
    throw new Error(errMsg);
  }

  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const cleaned = text.replace(/```json|```/gi, '').trim();
  let parsed = {};
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Model did not return valid JSON.');
    parsed = JSON.parse(match[0]);
  }

  return {
    id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: parsed.title || fileName.replace(/\.[^.]+$/, ''),
    language: parsed.language || 'English',
    format_tags: Array.isArray(parsed.format_tags) && parsed.format_tags.length ? parsed.format_tags : ['2D'],
    theater_name: parsed.theater_name || 'Unknown Cinema',
    screen_label: parsed.screen_label || '',
    show_date: parsed.show_date || new Date().toISOString().slice(0, 10),
    show_time: parsed.show_time || '19:00',
    seat_ids: Array.isArray(parsed.seat_ids) ? parsed.seat_ids : [],
    seat_count: Number(parsed.seat_count) || (Array.isArray(parsed.seat_ids) && parsed.seat_ids.length) || 1,
    seat_tier: ['Standard', 'Prime', 'Recliner', 'VIP'].includes(parsed.seat_tier) ? parsed.seat_tier : 'Standard',
    base_price: toNullableNum(parsed.base_price),
    convenience_fee: toNullableNum(parsed.convenience_fee),
    tax: toNullableNum(parsed.tax),
    fnb_total: toNullableNum(parsed.fnb_total),
    total_paid: toNullableNum(parsed.total_paid),
    currency: parsed.currency || '₹',
    runtime_mins: Number(parsed.runtime_mins) || 140,
    genres: Array.isArray(parsed.genres) && parsed.genres.length ? parsed.genres : ['Drama'],
    release_date: parsed.release_date || '',
    source_app: parsed.source_app || 'Screenshot',
    confidence: Number(parsed.confidence) || 0.85,
    status: 'confirmed',
    ocr_error: '',
  };
}

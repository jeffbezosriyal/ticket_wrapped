import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-2.5-flash';

const EXTRACT_PROMPT = `Extract movie ticket data from this image into STRICT JSON only (no markdown fences).
CRITICAL ZERO-ASSUMPTION RULES:
- Read ONLY what is visibly printed on the ticket image. NEVER assume, guess, infer, or fabricate ANY field.
- If a field is NOT clearly visible on the image, return "" for strings, null for numbers, and [] for arrays.
- "title": clean movie title printed on the ticket without censor tags like (UA), (A), (U/A 16+). Return "" if unreadable.
- "language": ONLY if printed on the ticket (e.g., "Tamil", "English", "Hindi"), else "".
- "format_tags": ONLY formats visibly printed on the ticket (e.g., ["IMAX 2D"], ["Dolby Atmos"], ["2D"], ["3D"], ["4DX"]). NEVER default to ["2D"] if not printed; return [].
- "show_date": exact show date printed on the ticket converted to "YYYY-MM-DD". NEVER default to today's date; return "" if not visible.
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

function cleanKey(raw) {
  return String(raw || '').trim().replace(/^["']|["']$/g, '');
}

function readDevVars(rootDir) {
  const vars = {};
  const filePath = path.join(rootDir, '.dev.vars');
  if (!fs.existsSync(filePath)) return vars;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = cleanKey(trimmed.slice(eqIdx + 1));
    if (key && val) vars[key] = val;
  }
  return vars;
}

function resolveLocalGeminiKey(rootDir, mode) {
  const env = loadEnv(mode, rootDir, '');
  const devVars = readDevVars(rootDir);
  return cleanKey(
    devVars.GEMINI_API_KEY ||
      env.GEMINI_API_KEY ||
      env.VITE_GEMINI_API_KEY ||
      process.env.GEMINI_API_KEY ||
      process.env.VITE_GEMINI_API_KEY ||
      ''
  );
}

const ALLOWED_IMAGE_PROXY_HOSTS = new Set([
  'image.tmdb.org',
  'upload.wikimedia.org',
  'm.media-amazon.com',
  'ia.media-imdb.com',
  'is1-ssl.mzstatic.com',
  'is2-ssl.mzstatic.com',
  'is3-ssl.mzstatic.com',
  'is4-ssl.mzstatic.com',
  'is5-ssl.mzstatic.com',
]);

function attachImageProxyMiddleware(middlewares) {
  middlewares.use('/api/img-proxy', async (req, res, next) => {
    if (req.method !== 'GET') {
      next();
      return;
    }
    try {
      const reqUrl = new URL(req.url, 'http://localhost');
      const rawTarget = reqUrl.searchParams.get('url') || '';
      const target = new URL(rawTarget);
      if (target.protocol !== 'https:' || !ALLOWED_IMAGE_PROXY_HOSTS.has(target.hostname)) {
        res.statusCode = 403;
        res.end('Host not allowed');
        return;
      }
      const upstream = await fetch(target.toString(), { headers: { Accept: 'image/*' } });
      if (!upstream.ok) {
        res.statusCode = upstream.status;
        res.end('Upstream fetch failed');
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.statusCode = 200;
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/jpeg');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.end(buf);
    } catch {
      res.statusCode = 400;
      res.end('Invalid image URL');
    }
  });
}

function attachExtractMiddleware(middlewares, rootDir, mode) {
  middlewares.use('/api/extract', async (req, res, next) => {
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    if (req.method !== 'POST') {
      next();
      return;
    }

    const sendJson = (status, obj) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(typeof obj === 'string' ? obj : JSON.stringify(obj));
    };

    const apiKey = resolveLocalGeminiKey(rootDir, mode);
    if (!apiKey) {
      sendJson(500, {
        error: {
          message:
            'Local GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to .env or .dev.vars and restart the dev server.',
        },
      });
      return;
    }

    let rawBody = '';
    try {
      for await (const chunk of req) {
        rawBody += chunk;
      }
    } catch {
      sendJson(400, { error: { message: 'Failed to read request body.' } });
      return;
    }

    let body;
    try {
      body = JSON.parse(rawBody || '{}');
    } catch {
      sendJson(400, { error: { message: 'Invalid JSON request body.' } });
      return;
    }

    const { imageBase64, mimeType = 'image/jpeg' } = body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      sendJson(400, { error: { message: 'Missing imageBase64 payload.' } });
      return;
    }

    const payload = JSON.stringify({
      contents: [
        {
          parts: [
            { text: EXTRACT_PROMPT },
            { inline_data: { mime_type: mimeType, data: imageBase64 } },
          ],
        },
      ],
      generationConfig: { response_mime_type: 'application/json' },
    });

    const callGemini = (model) =>
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: payload,
      });

    try {
      let upstream = await callGemini(PRIMARY_MODEL);
      if (upstream.status === 404) {
        upstream = await callGemini(FALLBACK_MODEL);
      }
      if (upstream.status === 429 || upstream.status === 503) {
        await new Promise((r) => setTimeout(r, 1500));
        upstream = await callGemini(PRIMARY_MODEL);
      }
      const text = await upstream.text();
      sendJson(upstream.status, text);
    } catch (err) {
      sendJson(502, {
        error: { message: `Upstream Gemini request failed: ${err?.message || 'Network error'}` },
      });
    }
  });
}

function localExtractApiPlugin(mode) {
  let rootDir = process.cwd();
  return {
    name: 'local-extract-api',
    configResolved(config) {
      rootDir = config.root || process.cwd();
    },
    configureServer(server) {
      attachImageProxyMiddleware(server.middlewares);
      attachExtractMiddleware(server.middlewares, rootDir, mode);
    },
    configurePreviewServer(server) {
      attachImageProxyMiddleware(server.middlewares);
      attachExtractMiddleware(server.middlewares, rootDir, mode);
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), localExtractApiPlugin(mode)],
}));

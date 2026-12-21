const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-2.5-flash';

const PROMPT = `Extract movie ticket data from this image into STRICT JSON only (no markdown fences).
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

function cleanKey(raw) {
  return String(raw || '').trim().replace(/^["']|["']$/g, '');
}

export async function onRequestOptions() {
  return new Response(null, { status: 204 });
}

export async function onRequestPost(context) {
  const apiKey = cleanKey(context.env?.GEMINI_API_KEY || context.env?.VITE_GEMINI_API_KEY);
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: { message: 'Server GEMINI_API_KEY is not configured.' } }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let body;
  try {
    body = await context.request.json();
  } catch {
    return new Response(JSON.stringify({ error: { message: 'Invalid JSON request body.' } }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { imageBase64, mimeType = 'image/jpeg' } = body || {};
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    return new Response(JSON.stringify({ error: { message: 'Missing imageBase64 payload.' } }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const payload = JSON.stringify({
    contents: [
      {
        parts: [
          { text: PROMPT },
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

  let upstream = await callGemini(PRIMARY_MODEL);
  if (upstream.status === 404) {
    upstream = await callGemini(FALLBACK_MODEL);
  }
  if (upstream.status === 429 || upstream.status === 503) {
    await new Promise((r) => setTimeout(r, 1500));
    upstream = await callGemini(PRIMARY_MODEL);
  }

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { 'Content-Type': 'application/json' },
  });
}

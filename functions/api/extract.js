const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-2.5-flash';

const PROMPT = `Extract movie ticket data from this screenshot into STRICT JSON only (no markdown fences).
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

export async function onRequestPost(context) {
  const apiKey = context.env?.GEMINI_API_KEY;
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

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { 'Content-Type': 'application/json' },
  });
}

import { normalizeStr } from '../utils/formatters.js';

const metadataCache = new Map();

export function cleanTmdbKey(raw) {
  return String(raw || '').trim().replace(/^["']|["']$/g, '');
}

export function getEnvTmdbKey() {
  try {
    return cleanTmdbKey(import.meta.env?.VITE_TMDB_API_KEY || '');
  } catch {
    return '';
  }
}

async function fetchFromTmdb(title, year, tmdbKey) {
  const key = cleanTmdbKey(tmdbKey);
  if (!key) return null;
  const isBearer = key.length > 45 || key.startsWith('eyJ');
  const headers = isBearer ? { Authorization: `Bearer ${key}`, accept: 'application/json' } : {};
  const authQuery = isBearer ? '' : `&api_key=${encodeURIComponent(key)}`;
  const yearParam = year ? `&year=${encodeURIComponent(year)}` : '';

  const searchUrl = `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(title)}${yearParam}${authQuery}`;
  const searchRes = await fetch(searchUrl, { headers });
  if (!searchRes.ok) throw new Error(`TMDB search HTTP ${searchRes.status}`);

  const searchJson = await searchRes.json();
  const match = searchJson?.results?.[0];
  if (!match?.id) return null;

  const detailUrl = `https://api.themoviedb.org/3/movie/${match.id}?language=en-US${authQuery}`;
  const detailRes = await fetch(detailUrl, { headers });
  const detail = detailRes.ok ? await detailRes.json() : match;

  return {
    runtime_mins: Number(detail.runtime) > 30 ? Number(detail.runtime) : null,
    genres: Array.isArray(detail.genres) ? detail.genres.map((g) => g.name).filter(Boolean).slice(0, 3) : [],
    release_date: detail.release_date || match.release_date || '',
    poster_url: detail.poster_path
      ? `https://image.tmdb.org/t/p/w500${detail.poster_path}`
      : match.poster_path
      ? `https://image.tmdb.org/t/p/w500${match.poster_path}`
      : '',
    source: 'TMDB',
  };
}

async function fetchFromWikipedia(title) {
  const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    `${title} film`
  )}&srlimit=2&format=json&origin=*`;
  const sRes = await fetch(searchUrl);
  if (!sRes.ok) return null;
  const sJson = await sRes.json();
  const hit = sJson?.query?.search?.[0];
  if (!hit?.title) return null;

  const sumUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title)}`;
  const sumRes = await fetch(sumUrl);
  if (!sumRes.ok) return null;
  const summary = await sumRes.json();
  const posterUrl = summary?.originalimage?.source || summary?.thumbnail?.source || '';

  return posterUrl
    ? { runtime_mins: null, genres: [], release_date: '', poster_url: posterUrl, source: 'Wikipedia' }
    : null;
}

export async function enrichTicketMetadata(ticket, tmdbKey = '') {
  if (!ticket?.title) return { ticket, enriched: false };
  const year = String(ticket.show_date || '').slice(0, 4);
  const cacheKey = `${normalizeStr(ticket.title)}|${year}|${tmdbKey ? 'tmdb' : 'wiki'}`;

  let meta = metadataCache.get(cacheKey);
  if (meta === undefined) {
    try {
      meta = tmdbKey ? await fetchFromTmdb(ticket.title, year, tmdbKey) : await fetchFromWikipedia(ticket.title);
    } catch {
      meta = null;
    }
    metadataCache.set(cacheKey, meta);
  }
  if (!meta) return { ticket, enriched: false };

  return {
    enriched: true,
    ticket: {
      ...ticket,
      runtime_mins: meta.runtime_mins || ticket.runtime_mins || 140,
      genres: meta.genres?.length ? meta.genres : ticket.genres,
      release_date: meta.release_date || ticket.release_date || '',
      poster_url: meta.poster_url || ticket.poster_url || '',
    },
  };
}

export async function enrichTicketsBatch(tickets, tmdbKey = '', onProgress = null) {
  const updated = [];
  let enrichedCount = 0;
  for (let i = 0; i < tickets.length; i++) {
    if (onProgress) onProgress(i + 1, tickets.length);
    const { ticket, enriched } = await enrichTicketMetadata(tickets[i], tmdbKey);
    if (enriched) enrichedCount += 1;
    updated.push(ticket);
  }
  return { tickets: updated, enrichedCount };
}

import {
  normalizeStr,
  cleanMovieTitleForSearch,
  normalizeISODate,
  resolveShowDateFromRelease,
  daysBetween,
  classifyReleaseDelta,
} from '../utils/formatters.js';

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

function scoreCandidate(candidateTitle, candidateRelease, cleanTarget, showDate) {
  const normCand = normalizeStr(candidateTitle);
  const normTarget = normalizeStr(cleanTarget);
  let score = 0;

  if (normCand === normTarget) score += 100;
  else if (normCand.startsWith(normTarget) || normTarget.startsWith(normCand)) score += 70;
  else if (normCand.includes(normTarget) || normTarget.includes(normCand)) score += 45;

  const rel = normalizeISODate(candidateRelease);
  if (showDate && rel) {
    const diff = daysBetween(showDate, rel);
    if (diff !== null) {
      if (diff >= -3 && diff <= 120) score += 60; // Current theatrical run / FDFS
      else if (diff > 120 && diff <= 730) score += 25; // Recent release
      else if (diff > 730) score += 5; // Possible classic re-release
      else if (diff < -14) score -= 45; // Released way AFTER show_date -> wrong movie
    }
  } else if (!showDate && rel) {
    // When ticket date had no year, favor recent theatrical releases (2024-2026) over decades-old titles
    const relYear = Number(rel.slice(0, 4));
    if (relYear >= 2025 && relYear <= 2026) score += 28;
    else if (relYear === 2024) score += 16;
  }
  return score;
}

function pickBestTheatricalReleaseDate(detail, preferIndia = false) {
  const blocks = detail?.release_dates?.results;
  if (Array.isArray(blocks) && blocks.length > 0) {
    const regionOrder = preferIndia ? ['IN', 'US', 'GB'] : ['US', 'IN', 'GB'];
    for (const region of regionOrder) {
      const entry = blocks.find((b) => b.iso_3166_1 === region);
      if (!entry?.release_dates?.length) continue;
      // Prefer type 3 (Theatrical) or 2 (Theatrical limited)
      const theatrical = entry.release_dates
        .filter((r) => (r.type === 3 || r.type === 2) && r.release_date)
        .map((r) => normalizeISODate(r.release_date))
        .filter(Boolean)
        .sort();
      if (theatrical.length > 0) return theatrical[0];
    }
  }
  return normalizeISODate(detail?.release_date || '');
}

async function fetchFromTmdb(rawTitle, showDate, currency, tmdbKey) {
  const key = cleanTmdbKey(tmdbKey);
  if (!key) return null;
  const cleanTitle = cleanMovieTitleForSearch(rawTitle) || rawTitle;
  const year = showDate ? String(showDate).slice(0, 4) : '';
  const isBearer = key.length > 45 || key.startsWith('eyJ');
  const headers = isBearer ? { Authorization: `Bearer ${key}`, accept: 'application/json' } : {};
  const authQuery = isBearer ? '' : `&api_key=${encodeURIComponent(key)}`;

  const runSearch = async (queryTitle, yr) => {
    const yearParam = yr ? `&year=${encodeURIComponent(yr)}` : '';
    const url = `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(
      queryTitle
    )}${yearParam}${authQuery}&include_adult=false`;
    const res = await fetch(url, { headers });
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json?.results) ? json.results : [];
  };

  let results = year ? await runSearch(cleanTitle, year) : [];
  if (results.length === 0) {
    results = await runSearch(cleanTitle, '');
  }
  if (results.length === 0 && cleanTitle !== rawTitle) {
    results = await runSearch(rawTitle, '');
  }
  if (results.length === 0) return null;

  const ranked = [...results].sort((a, b) => {
    const sA =
      scoreCandidate(a.title || a.original_title, a.release_date, cleanTitle, showDate) +
      (a.poster_path ? 12 : 0) +
      Math.min(10, (Number(a.popularity) || 0) / 20);
    const sB =
      scoreCandidate(b.title || b.original_title, b.release_date, cleanTitle, showDate) +
      (b.poster_path ? 12 : 0) +
      Math.min(10, (Number(b.popularity) || 0) / 20);
    return sB - sA;
  });

  const match = ranked[0];
  if (!match?.id) return null;

  const detailUrl = `https://api.themoviedb.org/3/movie/${match.id}?language=en-US&append_to_response=release_dates${authQuery}`;
  const detailRes = await fetch(detailUrl, { headers });
  const detail = detailRes.ok ? await detailRes.json() : match;

  const posterPath = detail.poster_path || match.poster_path || '';
  const backdropPath = detail.backdrop_path || match.backdrop_path || '';
  const releaseDate = pickBestTheatricalReleaseDate(detail, currency === '₹') || normalizeISODate(match.release_date);

  return {
    runtime_mins: Number(detail.runtime) > 30 ? Math.round(Number(detail.runtime)) : null,
    genres: Array.isArray(detail.genres) ? detail.genres.map((g) => g.name).filter(Boolean).slice(0, 3) : [],
    release_date: releaseDate,
    poster_url: posterPath ? `https://image.tmdb.org/t/p/w500${posterPath}` : '',
    backdrop_url: backdropPath ? `https://image.tmdb.org/t/p/w780${backdropPath}` : '',
    source: 'TMDB',
  };
}

async function fetchFromItunes(rawTitle, showDate) {
  const cleanTitle = cleanMovieTitleForSearch(rawTitle) || rawTitle;
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
    cleanTitle
  )}&media=movie&entity=movie&limit=6`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const json = await res.json();
  const results = Array.isArray(json?.results) ? json.results : [];
  if (results.length === 0) return null;

  const ranked = [...results].sort(
    (a, b) =>
      scoreCandidate(b.trackName, b.releaseDate, cleanTitle, showDate) -
      scoreCandidate(a.trackName, a.releaseDate, cleanTitle, showDate)
  );
  const hit = ranked[0];
  const art = hit?.artworkUrl100
    ? hit.artworkUrl100.replace(/100x100bb/i, '600x900bb')
    : '';
  const runtimeMins =
    Number(hit?.trackTimeMillis) > 1800000 ? Math.round(Number(hit.trackTimeMillis) / 60000) : null;

  return {
    runtime_mins: runtimeMins,
    genres: hit?.primaryGenreName ? [hit.primaryGenreName] : [],
    release_date: normalizeISODate(hit?.releaseDate || ''),
    poster_url: art,
    backdrop_url: art,
    source: 'iTunes',
  };
}

async function fetchFromWikipedia(rawTitle, showDate) {
  const cleanTitle = cleanMovieTitleForSearch(rawTitle) || rawTitle;
  const year = showDate ? String(showDate).slice(0, 4) : '';
  const queries = [year ? `${cleanTitle} ${year} film` : null, `${cleanTitle} film`, cleanTitle].filter(Boolean);

  for (const q of queries) {
    try {
      const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        q
      )}&srlimit=3&format=json&origin=*`;
      const sRes = await fetch(searchUrl);
      if (!sRes.ok) continue;
      const sJson = await sRes.json();
      const hits = sJson?.query?.search || [];
      for (const hit of hits) {
        if (!hit?.title) continue;
        const sumUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title)}`;
        const sumRes = await fetch(sumUrl);
        if (!sumRes.ok) continue;
        const summary = await sumRes.json();
        const posterUrl = summary?.originalimage?.source || summary?.thumbnail?.source || '';
        if (posterUrl) {
          return {
            runtime_mins: null,
            genres: [],
            release_date: '',
            poster_url: posterUrl,
            backdrop_url: posterUrl,
            source: 'Wikipedia',
          };
        }
      }
    } catch {
      // Try next query
    }
  }
  return null;
}

/**
 * Multi-tier metadata & banner waterfall:
 * TMDB (posters + backdrops + IN/global theatrical release dates) -> iTunes -> Wikipedia.
 * Always fills missing poster_url / backdrop_url / release_date / runtime_mins without faking values.
 */
export async function enrichTicketMetadata(ticket, tmdbKey = '') {
  if (!ticket?.title) return { ticket, enriched: false };
  const showDate = normalizeISODate(ticket.show_date);
  const year = showDate ? showDate.slice(0, 4) : '';
  const cacheKey = `${normalizeStr(cleanMovieTitleForSearch(ticket.title) || ticket.title)}|${year}|${
    tmdbKey ? 'tmdb' : 'open'
  }`;

  let meta = metadataCache.get(cacheKey);
  if (meta === undefined) {
    let tmdbMeta = null;
    if (tmdbKey) {
      try {
        tmdbMeta = await fetchFromTmdb(ticket.title, showDate, ticket.currency, tmdbKey);
      } catch {
        tmdbMeta = null;
      }
    }

    // If TMDB missed or lacked a poster, cascade to iTunes and Wikipedia so banners never fail
    let fallbackMeta = null;
    if (!tmdbMeta?.poster_url || !tmdbMeta?.release_date) {
      try {
        fallbackMeta = await fetchFromItunes(ticket.title, showDate);
      } catch {
        fallbackMeta = null;
      }
    }
    if (!tmdbMeta?.poster_url && !fallbackMeta?.poster_url) {
      try {
        const wikiMeta = await fetchFromWikipedia(ticket.title, showDate);
        if (wikiMeta) fallbackMeta = { ...(fallbackMeta || {}), ...wikiMeta };
      } catch {
        // Ignore
      }
    }

    if (tmdbMeta || fallbackMeta) {
      meta = {
        runtime_mins: tmdbMeta?.runtime_mins || fallbackMeta?.runtime_mins || null,
        genres:
          tmdbMeta?.genres?.length
            ? tmdbMeta.genres
            : fallbackMeta?.genres?.length
            ? fallbackMeta.genres
            : [],
        release_date: tmdbMeta?.release_date || fallbackMeta?.release_date || '',
        poster_url: tmdbMeta?.poster_url || fallbackMeta?.poster_url || '',
        backdrop_url: tmdbMeta?.backdrop_url || tmdbMeta?.poster_url || fallbackMeta?.backdrop_url || '',
        source: tmdbMeta?.poster_url ? 'TMDB' : fallbackMeta?.source || 'Metadata',
      };
    } else {
      meta = null;
    }
    metadataCache.set(cacheKey, meta);
  }

  const mergeDateWarnings = (existing, dateCheck) => {
    const cleaned = Array.isArray(existing)
      ? existing.filter((w) => !/release|window|pre-dates|after release/i.test(String(w || '')))
      : [];
    if (dateCheck?.isError && dateCheck.label) cleaned.push(dateCheck.label);
    return Array.from(new Set(cleaned));
  };

  if (!meta) {
    const dateCheck = classifyReleaseDelta(showDate, normalizeISODate(ticket.release_date));
    return {
      enriched: false,
      ticket: {
        ...ticket,
        date_check: dateCheck,
        integrity_warnings: mergeDateWarnings(ticket.integrity_warnings, dateCheck),
        status: dateCheck?.isError || !showDate ? 'needs_review' : ticket.status,
      },
    };
  }

  const finalReleaseDate = meta.release_date || normalizeISODate(ticket.release_date) || '';
  let resolvedShowDate = showDate;
  if (!resolvedShowDate && ticket.show_date_raw && finalReleaseDate) {
    resolvedShowDate = resolveShowDateFromRelease(ticket.show_date_raw, finalReleaseDate);
  }
  // If an OCR date fell outside the theatrical window solely because DD/MM was swapped to MM/DD, recover it cleanly
  if (resolvedShowDate && finalReleaseDate) {
    const initialCheck = classifyReleaseDelta(resolvedShowDate, finalReleaseDate);
    if (initialCheck?.isError) {
      const [y, m, d] = resolvedShowDate.split('-').map(Number);
      if (d <= 12 && m <= 12 && d !== m) {
        const swapped = `${String(y).padStart(4, '0')}-${String(d).padStart(2, '0')}-${String(m).padStart(2, '0')}`;
        const swappedCheck = classifyReleaseDelta(swapped, finalReleaseDate);
        if (swappedCheck && !swappedCheck.isError) {
          resolvedShowDate = swapped;
        }
      }
    }
  }
  const finalRuntime = meta.runtime_mins || (Number(ticket.runtime_mins) > 30 ? Number(ticket.runtime_mins) : null);
  const finalGenres =
    meta.genres?.length
      ? meta.genres
      : Array.isArray(ticket.genres) && ticket.genres.length
      ? ticket.genres
      : [];
  const dateCheck = classifyReleaseDelta(resolvedShowDate, finalReleaseDate);
  const nextWarnings = mergeDateWarnings(
    resolvedShowDate
      ? (ticket.integrity_warnings || []).filter((w) => !/Show date not printed/i.test(String(w || '')))
      : ticket.integrity_warnings,
    dateCheck
  );

  return {
    enriched: Boolean(meta.poster_url || meta.release_date || meta.runtime_mins),
    ticket: {
      ...ticket,
      show_date: resolvedShowDate,
      runtime_mins: finalRuntime,
      genres: finalGenres,
      release_date: finalReleaseDate,
      poster_url: meta.poster_url || ticket.poster_url || '',
      backdrop_url: meta.backdrop_url || ticket.backdrop_url || meta.poster_url || ticket.poster_url || '',
      metadata_source: meta.source,
      date_check: dateCheck,
      integrity_warnings: nextWarnings,
      status: dateCheck?.isError || !resolvedShowDate ? 'needs_review' : 'confirmed',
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

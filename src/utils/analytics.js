import { ARCHETYPE_DEFS } from '../data/constants.js';
import {
  normalizeStr,
  getFormatWeight,
  getPrimaryFormatLabel,
  parseSeatZone,
  parseTimeMinutes,
  daysBetween,
} from './formatters.js';

/**
 * Deterministic deduplication, field-merging, Format Hunter Index (FHI),
 * 6-axis Viewer DNA vector, archetype classifier, and micro-badge engine.
 */

export function getDedupeKey(t) {
  return [
    normalizeStr(t.title),
    String(t.show_date || '').trim(),
    String(t.show_time || '').trim(),
    normalizeStr(t.theater_name).slice(0, 18),
  ].join('|');
}

export function findDuplicateGroups(tickets) {
  const map = new Map();
  tickets
    .filter((t) => t.status !== 'duplicate_skipped')
    .forEach((t) => {
      const key = getDedupeKey(t);
      if (!t.title) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(t);
    });
  return Array.from(map.values()).filter((group) => group.length > 1);
}

/**
 * Merges duplicate ticket screenshots (e.g. order confirmation + M-Ticket QR)
 * by preferring non-empty values for every field and unioning tags/genres.
 */
export function mergeTicketPair(group) {
  const pick = (field) => {
    for (const item of group) {
      const v = item[field];
      if (v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)) {
        return v;
      }
    }
    return group[0][field];
  };
  const mergedFormats = Array.from(
    new Set(group.flatMap((g) => (Array.isArray(g.format_tags) ? g.format_tags : [])).filter(Boolean))
  );
  const mergedGenres = Array.from(
    new Set(group.flatMap((g) => (Array.isArray(g.genres) ? g.genres : [])).filter(Boolean))
  );
  return {
    ...group[0],
    id: group[0].id,
    title: pick('title'),
    language: pick('language'),
    format_tags: mergedFormats.length ? mergedFormats : ['2D'],
    theater_name: pick('theater_name'),
    screen_label: pick('screen_label'),
    show_date: pick('show_date'),
    show_time: pick('show_time'),
    seat_ids: pick('seat_ids') || [],
    seat_count: pick('seat_count') || 1,
    seat_tier: pick('seat_tier') || 'Standard',
    base_price: pick('base_price'),
    convenience_fee: pick('convenience_fee'),
    tax: pick('tax'),
    fnb_total: pick('fnb_total'),
    total_paid: pick('total_paid'),
    currency: pick('currency') || '₹',
    runtime_mins: pick('runtime_mins') || 140,
    genres: mergedGenres.length ? mergedGenres : ['Drama'],
    release_date: pick('release_date'),
    source_app: Array.from(new Set(group.map((g) => g.source_app).filter(Boolean))).join(' + '),
    confidence: Math.max(...group.map((g) => Number(g.confidence) || 0.9)),
    status: 'confirmed',
  };
}

function shannonEntropyNorm(countsObj) {
  const vals = Object.values(countsObj).filter((v) => v > 0);
  if (vals.length <= 1) return 0;
  const total = vals.reduce((a, b) => a + b, 0);
  let h = 0;
  for (const v of vals) {
    const p = v / total;
    h -= p * Math.log(p);
  }
  const maxH = Math.log(Math.max(2, vals.length));
  return Math.min(100, Math.max(0, (h / maxH) * 100));
}

export function computeStats(rawTickets, { splitMode = 'full', bufferMins = 0 } = {}) {
  const tickets = (rawTickets || []).filter((t) => t.status !== 'duplicate_skipped');
  const N = tickets.length;

  const empty = {
    N: 0,
    uniqueFilms: 0,
    uniquePosterTickets: [],
    crownedEntry: null,
    hMovie: 0,
    hTotal: 0,
    pricedCount: 0,
    totalSpend: 0,
    avgPerSeat: 0,
    totalFees: 0,
    feePercent: 0,
    costPerHour: 0,
    currency: '₹',
    fhi: 0,
    fhiLabel: 'Storyline Loyalist',
    topFormat: 'Standard 2D',
    topFormatTicket: null,
    tierCounts: {},
    cinemaAge: 24,
    hasOpeningData: false,
    dna: { V: 0, F: 0, U: 0, L: 0, X: 0, D: 0, S: 0 },
    winningArchetype: ARCHETYPE_DEFS.trailer_watcher,
    runnerUpArchetype: null,
    schedulePersona: 'Flexible Cinephile',
    tasteLabel: 'Open Canvas',
    topVenue: null,
    venueCount: 0,
    topZone: 'Middle Sweet Spot',
    monthCounts: Array(12).fill(0),
    genreCounts: {},
    langCounts: {},
    longestFilm: null,
    shortestFilm: null,
    badges: [],
  };
  if (N === 0) return empty;

  const currency = tickets.find((t) => t.currency)?.currency || '₹';

  // Unique films & rewatch crown
  const filmGroups = new Map();
  tickets.forEach((t) => {
    const k = normalizeStr(t.title) || t.id;
    if (!filmGroups.has(k)) filmGroups.set(k, { ticket: t, count: 0 });
    filmGroups.get(k).count += 1;
  });
  const uniqueEntries = Array.from(filmGroups.values());
  const uniqueFilms = uniqueEntries.length;
  const uniquePosterTickets = uniqueEntries.map((e) => e.ticket);
  const crownedEntry = [...uniqueEntries].sort((a, b) => b.count - a.count)[0] || null;

  // Watch hours (pure movie vs optional trailers/interval buffer)
  const totalRuntimeMins = tickets.reduce((acc, t) => acc + (Number(t.runtime_mins) || 140), 0);
  const hMovie = totalRuntimeMins / 60;
  const hTotal = hMovie + (N * bufferMins) / 60;

  const byRuntime = [...uniquePosterTickets].sort(
    (a, b) => (Number(a.runtime_mins) || 140) - (Number(b.runtime_mins) || 140)
  );
  const shortestFilm = byRuntime[0] || null;
  const longestFilm = byRuntime[byRuntime.length - 1] || null;

  // Money stats (strictly excludes tickets where price is null/cropped)
  let totalSpend = 0;
  let totalFees = 0;
  let pricedHours = 0;
  let totalSeatsPriced = 0;
  let pricedCount = 0;

  tickets.forEach((t) => {
    const seats = Math.max(1, Number(t.seat_count) || (Array.isArray(t.seat_ids) ? t.seat_ids.length : 1));
    const hasExplicitTotal =
      t.total_paid !== null && t.total_paid !== undefined && !Number.isNaN(Number(t.total_paid));
    const hasComponents =
      t.base_price !== null && t.base_price !== undefined && !Number.isNaN(Number(t.base_price));
    if (!hasExplicitTotal && !hasComponents) return;

    const rawTotal = hasExplicitTotal
      ? Number(t.total_paid)
      : (Number(t.base_price) || 0) +
        (Number(t.convenience_fee) || 0) +
        (Number(t.tax) || 0) +
        (Number(t.fnb_total) || 0);
    const rawFee = Number(t.convenience_fee) || 0;
    const divisor = splitMode === 'share' ? seats : 1;
    totalSpend += rawTotal / divisor;
    totalFees += rawFee / divisor;
    totalSeatsPriced += splitMode === 'share' ? 1 : seats;
    pricedHours += (Number(t.runtime_mins) || 140) / 60;
    pricedCount += 1;
  });

  const avgPerSeat = totalSeatsPriced > 0 ? totalSpend / totalSeatsPriced : 0;
  const costPerHour = pricedHours > 0 ? totalSpend / pricedHours : 0;
  const feePercent = totalSpend > 0 ? (totalFees / totalSpend) * 100 : 0;

  // Format Hunter Index (FHI: 70% consistency + 30% distinct format exploration)
  const tierCounts = {};
  const formatCounts = {};
  const distinctNonStandard = new Set();
  let weightSum = 0;
  let bestFmtTicket = null;
  let bestFmtWeight = -1;

  tickets.forEach((t) => {
    const { weight, tier } = getFormatWeight(t.format_tags);
    weightSum += weight;
    tierCounts[tier] = (tierCounts[tier] || 0) + 1;
    const label = getPrimaryFormatLabel(t.format_tags);
    formatCounts[label] = (formatCounts[label] || 0) + 1;
    if (weight > 0) distinctNonStandard.add(normalizeStr(label));
    if (weight > bestFmtWeight) {
      bestFmtWeight = weight;
      bestFmtTicket = t;
    }
  });

  const fhi = Math.round(100 * (0.7 * (weightSum / N) + 0.3 * Math.min(1, distinctNonStandard.size / 4)));
  const fhiLabel =
    fhi >= 75
      ? 'Certified Format Hunter'
      : fhi >= 50
      ? 'Format Enthusiast'
      : fhi >= 20
      ? 'Occasional Upgrader'
      : 'Storyline Loyalist';

  const topFormat = Object.entries(formatCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Standard 2D';

  // Venue, seat zone, timing, genre & language tallies
  const venueCounts = {};
  const zoneCounts = {};
  const monthCounts = Array(12).fill(0);
  const genreCounts = {};
  const langCounts = {};
  const dayCounts = {};

  let lateNightCount = 0;
  let offPeakCount = 0;
  let openingCount = 0;
  let openingEligible = 0;
  let vipTierCount = 0;
  let soloCount = 0;

  tickets.forEach((t) => {
    const vName = (t.theater_name || 'Local Cinema').trim();
    venueCounts[vName] = (venueCounts[vName] || 0) + 1;

    const z = parseSeatZone(t.seat_ids);
    zoneCounts[z] = (zoneCounts[z] || 0) + 1;

    if (t.show_date) {
      dayCounts[t.show_date] = (dayCounts[t.show_date] || 0) + 1;
      const d = new Date(`${t.show_date}T00:00:00`);
      if (!Number.isNaN(d.getTime())) {
        monthCounts[d.getMonth()] += 1;
        const dow = d.getDay();
        const mins = parseTimeMinutes(t.show_time);
        if ((dow >= 1 && dow <= 4) || (mins !== null && mins < 16 * 60)) {
          offPeakCount += 1;
        }
      }
      if (t.release_date) {
        const diff = daysBetween(t.show_date, t.release_date);
        if (diff !== null && diff >= 0) {
          openingEligible += 1;
          if (diff <= 3) openingCount += 1;
        }
      }
    }

    const mins = parseTimeMinutes(t.show_time);
    if (mins !== null && mins >= 21 * 60) lateNightCount += 1;

    if (/(vip|recliner|gold|insignia|luxe)/i.test(t.seat_tier || '')) vipTierCount += 1;
    if ((Number(t.seat_count) || 1) === 1) soloCount += 1;

    (Array.isArray(t.genres) ? t.genres : []).forEach((g) => {
      if (g) genreCounts[g] = (genreCounts[g] || 0) + 1;
    });
    const lang = (t.language || 'Unknown').trim();
    langCounts[lang] = (langCounts[lang] || 0) + 1;
  });

  const sortedVenues = Object.entries(venueCounts).sort((a, b) => b[1] - a[1]);
  const topVenue = sortedVenues[0] ? { name: sortedVenues[0][0], count: sortedVenues[0][1] } : null;
  const venueCount = sortedVenues.length;
  const topZone = Object.entries(zoneCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Middle Sweet Spot';

  // 6-axis Viewer DNA vector (0–100)
  const V = Math.min(100, Math.round((N / 24) * 100));
  const F = fhi;
  const hasOpeningData = openingEligible > 0;
  const U = hasOpeningData ? Math.round((openingCount / openingEligible) * 100) : 45;
  const L = Math.round((lateNightCount / N) * 100);
  const S = Math.round((offPeakCount / N) * 100);
  const spendLow = currency === '₹' ? 200 : 10;
  const spendHigh = currency === '₹' ? 650 : 28;
  const spendScore =
    pricedCount > 0 ? Math.max(0, Math.min(100, ((avgPerSeat - spendLow) / (spendHigh - spendLow)) * 100)) : 40;
  const X = Math.round(0.6 * spendScore + 0.4 * ((vipTierCount / N) * 100));
  const D = Math.round((shannonEntropyNorm(genreCounts) + shannonEntropyNorm(langCounts)) / 2);

  const dna = { V, F, U, L, X, D, S };

  // Weighted archetype classification
  let winningArchetype = ARCHETYPE_DEFS.trailer_watcher;
  let runnerUpArchetype = null;

  if (N >= 3) {
    const scores = [
      { def: ARCHETYPE_DEFS.format_purist, score: 0.6 * F + 0.25 * X + 0.15 * V, priority: 8 },
      { def: ARCHETYPE_DEFS.fdfs_prophet, score: 0.6 * U + 0.25 * V + 0.15 * L, priority: 7 },
      { def: ARCHETYPE_DEFS.midnight_projectionist, score: 0.6 * L + 0.25 * V + 0.15 * S, priority: 6 },
      { def: ARCHETYPE_DEFS.velvet_recliner, score: 0.65 * X + 0.2 * F + 0.15 * (100 - S), priority: 5 },
      { def: ARCHETYPE_DEFS.festival_nomad, score: 0.65 * D + 0.25 * V + 0.1 * S, priority: 4 },
      { def: ARCHETYPE_DEFS.box_office_regular, score: 0.7 * V + 0.15 * D + 0.15 * U, priority: 2 },
      { def: ARCHETYPE_DEFS.matinee_tactician, score: 0.65 * S + 0.2 * (100 - X) + 0.15 * V, priority: 3 },
    ];
    if (N >= 3 && N <= 7) {
      scores.push({
        def: ARCHETYPE_DEFS.selective_sniper,
        score: 0.45 * (100 - V) + 0.3 * F + 0.25 * U,
        priority: 9,
      });
    }
    scores.sort((a, b) => (b.score !== a.score ? b.score - a.score : b.priority - a.priority));
    winningArchetype = scores[0].def;
    runnerUpArchetype = scores[1]?.def || null;
  }

  // Playful personality labels
  const cinemaAge = Math.max(
    17,
    Math.min(68, Math.round(28 + (D - 45) * 0.2 + (S - 35) * 0.16 - (L - 35) * 0.14 - (U - 40) * 0.12))
  );
  const schedulePersona =
    L >= 45
      ? 'Night-Owl Vampire'
      : S >= 50
      ? 'Weekday Matinee Ninja'
      : U >= 50
      ? 'Opening-Day Sprinter'
      : 'Prime-Time Loyalist';
  const topGenre = Object.entries(genreCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Cinema';
  const tasteLabel =
    D >= 72
      ? 'World-Cinema Omnivore'
      : Object.keys(langCounts).length >= 3
      ? 'Polyglot Cinephile'
      : `${topGenre} Devotee`;

  // Micro-badges
  const badges = [];
  if (feePercent > 11) {
    badges.push({
      title: 'APP FEE SURVIVOR',
      desc: `${feePercent.toFixed(1)}% paid to booking apps`,
      color: '#ff4d9d',
      rot: -2,
    });
  }
  if (crownedEntry && crownedEntry.count >= 2) {
    badges.push({
      title: 'REWATCH ROYALTY',
      desc: `${crownedEntry.ticket.title} ×${crownedEntry.count}`,
      color: '#ffd166',
      rot: 2,
    });
  }
  if (Object.values(dayCounts).some((c) => c >= 2)) {
    badges.push({
      title: 'DOUBLE FEATURE',
      desc: '2+ movies in a single day',
      color: '#b8ff2c',
      rot: -1.5,
    });
  }
  if (venueCount >= 4) {
    badges.push({
      title: 'THEATER HOPPER',
      desc: `${venueCount} different cinemas scouted`,
      color: '#00f5ff',
      rot: 2,
    });
  }
  if (longestFilm && (Number(longestFilm.runtime_mins) || 0) >= 165) {
    badges.push({
      title: 'ENDURANCE RUNNER',
      desc: `Survived ${longestFilm.runtime_mins}m runtime`,
      color: '#ff8a00',
      rot: -1,
    });
  }
  if (soloCount >= 3) {
    badges.push({
      title: 'SOLO CINEPHILE',
      desc: `${soloCount} solo dark-room missions`,
      color: '#1028ff',
      rot: 1.5,
    });
  }

  return {
    N,
    uniqueFilms,
    uniquePosterTickets,
    crownedEntry,
    hMovie,
    hTotal,
    pricedCount,
    totalSpend,
    avgPerSeat,
    totalFees,
    feePercent,
    costPerHour,
    currency,
    fhi,
    fhiLabel,
    topFormat,
    topFormatTicket: bestFmtTicket || uniquePosterTickets[0] || null,
    tierCounts,
    cinemaAge,
    hasOpeningData,
    dna,
    winningArchetype,
    runnerUpArchetype,
    schedulePersona,
    tasteLabel,
    topVenue,
    venueCount,
    topZone,
    monthCounts,
    genreCounts,
    langCounts,
    longestFilm,
    shortestFilm,
    badges,
  };
}

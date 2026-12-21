import { ARCHETYPE_DEFS } from '../data/constants.js';
import {
  normalizeStr,
  isValidISODate,
  normalizeISODate,
  getFormatWeight,
  getPrimaryFormatLabel,
  parseSeatZone,
  parseTimeMinutes,
  daysBetween,
  classifyReleaseDelta,
} from './formatters.js';

/**
 * Deterministic deduplication, field-merging, strict zero-assumption analytics,
 * release-date cross-checking, Format Hunter Index (FHI), 6-axis Viewer DNA,
 * archetype classifier, and micro-badge engine.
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
 * by preferring non-empty verified values without inventing defaults.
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
  const showDate = normalizeISODate(pick('show_date'));
  const releaseDate = normalizeISODate(pick('release_date'));
  const pickedSeatCount = pick('seat_count');
  const seatIds = pick('seat_ids') || [];

  return {
    ...group[0],
    id: group[0].id,
    title: pick('title'),
    language: pick('language') || '',
    format_tags: mergedFormats,
    theater_name: pick('theater_name') || '',
    screen_label: pick('screen_label') || '',
    show_date: showDate,
    show_time: pick('show_time') || '',
    seat_ids: seatIds,
    seat_count:
      Number.isFinite(Number(pickedSeatCount)) && Number(pickedSeatCount) > 0
        ? Math.round(Number(pickedSeatCount))
        : seatIds.length > 0
        ? seatIds.length
        : null,
    seat_tier: pick('seat_tier') || '',
    base_price: pick('base_price'),
    convenience_fee: pick('convenience_fee'),
    tax: pick('tax'),
    fnb_total: pick('fnb_total'),
    total_paid: pick('total_paid'),
    currency: pick('currency') || '',
    runtime_mins: Number(pick('runtime_mins')) > 30 ? Number(pick('runtime_mins')) : null,
    genres: mergedGenres,
    release_date: releaseDate,
    poster_url: pick('poster_url') || '',
    backdrop_url: pick('backdrop_url') || '',
    date_check: classifyReleaseDelta(showDate, releaseDate),
    source_app: Array.from(new Set(group.map((g) => g.source_app).filter(Boolean))).join(' + '),
    confidence: Math.max(...group.map((g) => Number(g.confidence) || 0.9)),
    status: showDate ? 'confirmed' : 'needs_review',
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

function isRealVenueName(name) {
  const n = normalizeStr(name);
  return Boolean(n && n !== 'unknown cinema' && n !== 'edit cinema name' && n !== 'local cinema');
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
    runtimeCount: 0,
    pricedCount: 0,
    totalSpend: 0,
    avgPerSeat: 0,
    totalFees: 0,
    feePercent: 0,
    costPerHour: 0,
    currency: '₹',
    fhi: null,
    fhiLabel: 'Not Printed',
    hasFormatData: false,
    formatKnownCount: 0,
    topFormat: null,
    topFormatTicket: null,
    tierCounts: {},
    cinemaAge: null,
    hasOpeningData: false,
    hasSeatData: false,
    hasSeatCountData: false,
    seatCountKnown: 0,
    soloCount: 0,
    hasTimeData: false,
    datedCount: 0,
    timedCount: 0,
    firstFilm: null,
    lastFilm: null,
    dateSpanDays: 0,
    fdfsCount: 0,
    openingWeekendCount: 0,
    openingEligible: 0,
    classicCount: 0,
    dateMismatchCount: 0,
    dateMismatchTickets: [],
    avgDaysAfterRelease: null,
    fastestCatch: null,
    timelineTickets: [],
    dna: { V: 0, F: 0, U: 0, L: 0, X: 0, D: 0, S: 0 },
    winningArchetype: ARCHETYPE_DEFS.trailer_watcher,
    runnerUpArchetype: null,
    schedulePersona: 'Not Enough Data',
    tasteLabel: 'Open Canvas',
    topVenue: null,
    venueCount: 0,
    topZone: null,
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
    // Prefer a ticket in the group that has a poster_url / backdrop_url
    if ((!filmGroups.get(k).ticket.poster_url && t.poster_url) || (!filmGroups.get(k).ticket.backdrop_url && t.backdrop_url)) {
      filmGroups.get(k).ticket = t;
    }
  });
  const uniqueEntries = Array.from(filmGroups.values());
  const uniqueFilms = uniqueEntries.length;
  const uniquePosterTickets = uniqueEntries.map((e) => e.ticket);
  const crownedEntry = [...uniqueEntries].sort((a, b) => b.count - a.count)[0] || null;

  // Verified watch hours (strictly sums tickets with real runtime_mins > 30; never fabricates)
  let totalRuntimeMins = 0;
  let runtimeCount = 0;
  tickets.forEach((t) => {
    const rt = Number(t.runtime_mins);
    if (Number.isFinite(rt) && rt > 30) {
      totalRuntimeMins += rt;
      runtimeCount += 1;
    }
  });
  const hMovie = totalRuntimeMins / 60;
  const hTotal = hMovie + (runtimeCount * bufferMins) / 60;

  const withRuntime = uniquePosterTickets.filter(
    (t) => Number.isFinite(Number(t.runtime_mins)) && Number(t.runtime_mins) > 30
  );
  const byRuntime = [...withRuntime].sort((a, b) => Number(a.runtime_mins) - Number(b.runtime_mins));
  const shortestFilm = byRuntime[0] || null;
  const longestFilm = byRuntime[byRuntime.length - 1] || null;

  // Money stats (strictly excludes tickets where price is null/cropped)
  let totalSpend = 0;
  let totalFees = 0;
  let pricedHours = 0;
  let totalSeatsPriced = 0;
  let pricedCount = 0;

  tickets.forEach((t) => {
    const knownSeats =
      Number.isFinite(Number(t.seat_count)) && Number(t.seat_count) > 0
        ? Math.round(Number(t.seat_count))
        : Array.isArray(t.seat_ids) && t.seat_ids.length > 0
        ? t.seat_ids.length
        : null;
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
    const divisor = splitMode === 'share' && knownSeats ? knownSeats : 1;
    totalSpend += rawTotal / divisor;
    totalFees += rawFee / divisor;
    if (knownSeats) {
      totalSeatsPriced += splitMode === 'share' ? 1 : knownSeats;
    }
    const rt = Number(t.runtime_mins);
    if (Number.isFinite(rt) && rt > 30) {
      pricedHours += rt / 60;
    }
    pricedCount += 1;
  });

  const avgPerSeat = totalSeatsPriced > 0 ? totalSpend / totalSeatsPriced : 0;
  const costPerHour = pricedHours > 0 ? totalSpend / pricedHours : 0;
  const feePercent = totalSpend > 0 ? (totalFees / totalSpend) * 100 : 0;

  // Format Hunter Index (strictly over tickets where format_tags were actually printed — zero assumptions)
  const tierCounts = {};
  const formatCounts = {};
  const distinctNonStandard = new Set();
  let weightSum = 0;
  let formatKnownCount = 0;
  let bestFmtTicket = null;
  let bestFmtWeight = -1;

  tickets.forEach((t) => {
    const tags = Array.isArray(t.format_tags) ? t.format_tags.filter(Boolean) : [];
    if (tags.length === 0) return;
    formatKnownCount += 1;
    const { weight, tier } = getFormatWeight(tags);
    weightSum += weight;
    tierCounts[tier] = (tierCounts[tier] || 0) + 1;
    const label = getPrimaryFormatLabel(tags);
    formatCounts[label] = (formatCounts[label] || 0) + 1;
    if (weight > 0) distinctNonStandard.add(normalizeStr(label));
    if (weight > bestFmtWeight) {
      bestFmtWeight = weight;
      bestFmtTicket = t;
    }
  });

  const hasFormatData = formatKnownCount > 0;
  const fhi = hasFormatData
    ? Math.round(100 * (0.7 * (weightSum / formatKnownCount) + 0.3 * Math.min(1, distinctNonStandard.size / 4)))
    : null;
  const fhiLabel = !hasFormatData
    ? 'Format Not Printed'
    : fhi >= 75
    ? 'Certified Format Hunter'
    : fhi >= 50
    ? 'Format Enthusiast'
    : fhi >= 20
    ? 'Occasional Upgrader'
    : 'Storyline Loyalist';

  const topFormat = hasFormatData
    ? Object.entries(formatCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null
    : null;

  // Venue, seat zone, timing, date & release-date cross-check tallies
  const venueCounts = {};
  const zoneCounts = {};
  const monthCounts = Array(12).fill(0);
  const genreCounts = {};
  const langCounts = {};
  const dayCounts = {};

  let datedCount = 0;
  let timedCount = 0;
  let lateNightCount = 0;
  let offPeakCount = 0;
  let fdfsCount = 0;
  let openingWeekendCount = 0;
  let openingEligible = 0;
  let classicCount = 0;
  let theatricalDeltaSum = 0;
  let theatricalDeltaCount = 0;
  let vipTierCount = 0;
  let seatCountKnown = 0;
  let soloCount = 0;

  const dateMismatchTickets = [];
  const timelineTickets = [];
  let fastestCatch = null;

  tickets.forEach((t) => {
    if (isRealVenueName(t.theater_name)) {
      const vName = t.theater_name.trim();
      venueCounts[vName] = (venueCounts[vName] || 0) + 1;
    }

    const z = parseSeatZone(t.seat_ids);
    if (z) {
      zoneCounts[z] = (zoneCounts[z] || 0) + 1;
    }

    const validDate = isValidISODate(t.show_date);
    const validRelease = isValidISODate(t.release_date);
    const mins = parseTimeMinutes(t.show_time);

    if (mins !== null) {
      timedCount += 1;
      if (mins >= 21 * 60) lateNightCount += 1;
    }

    if (validDate) {
      datedCount += 1;
      dayCounts[t.show_date] = (dayCounts[t.show_date] || 0) + 1;
      const [y, m, d] = t.show_date.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      monthCounts[dt.getUTCMonth()] += 1;
      const dow = dt.getUTCDay();
      if ((dow >= 1 && dow <= 4) || (mins !== null && mins < 16 * 60)) {
        offPeakCount += 1;
      }

      const dateCheck = validRelease ? classifyReleaseDelta(t.show_date, t.release_date) : null;
      timelineTickets.push({ ...t, date_check: dateCheck });

      if (dateCheck) {
        const diff = dateCheck.daysAfterRelease;
        if (dateCheck.isError || dateCheck.status === 'pre_release_mismatch' || dateCheck.status === 'post_release_mismatch') {
          dateMismatchTickets.push({ ...t, date_check: dateCheck });
        } else {
          openingEligible += 1;
          if (diff <= 0) fdfsCount += 1;
          if (diff <= 3) openingWeekendCount += 1;
          theatricalDeltaSum += Math.max(0, diff);
          theatricalDeltaCount += 1;
          if (!fastestCatch || diff < fastestCatch.daysAfterRelease) {
            fastestCatch = { ticket: t, daysAfterRelease: diff, dateCheck };
          }
        }
      }
    }

    if (/(vip|recliner|gold|insignia|luxe)/i.test(t.seat_tier || '')) vipTierCount += 1;
    const explicitSeats =
      Number.isFinite(Number(t.seat_count)) && Number(t.seat_count) > 0
        ? Math.round(Number(t.seat_count))
        : Array.isArray(t.seat_ids) && t.seat_ids.length > 0
        ? t.seat_ids.length
        : null;
    if (explicitSeats !== null) {
      seatCountKnown += 1;
      if (explicitSeats === 1) soloCount += 1;
    }

    (Array.isArray(t.genres) ? t.genres : []).forEach((g) => {
      const cleanG = String(g || '').trim();
      if (cleanG) genreCounts[cleanG] = (genreCounts[cleanG] || 0) + 1;
    });
    const lang = String(t.language || '').trim();
    if (lang && normalizeStr(lang) !== 'unknown') {
      langCounts[lang] = (langCounts[lang] || 0) + 1;
    }
  });

  // Chronological timeline (strictly real dates)
  timelineTickets.sort((a, b) => {
    const dc = a.show_date.localeCompare(b.show_date);
    if (dc !== 0) return dc;
    return (a.show_time || '').localeCompare(b.show_time || '');
  });
  const firstFilm = timelineTickets[0] || null;
  const lastFilm = timelineTickets[timelineTickets.length - 1] || null;
  const dateSpanDays =
    firstFilm && lastFilm ? Math.max(0, daysBetween(lastFilm.show_date, firstFilm.show_date) || 0) : 0;

  const avgDaysAfterRelease =
    theatricalDeltaCount > 0 ? Math.round((theatricalDeltaSum / theatricalDeltaCount) * 10) / 10 : null;

  const sortedVenues = Object.entries(venueCounts).sort((a, b) => b[1] - a[1]);
  const topVenue = sortedVenues[0] ? { name: sortedVenues[0][0], count: sortedVenues[0][1] } : null;
  const venueCount = sortedVenues.length;
  const sortedZones = Object.entries(zoneCounts).sort((a, b) => b[1] - a[1]);
  const topZone = sortedZones[0]?.[0] || null;
  const hasSeatData = Boolean(topZone);
  const hasSeatCountData = seatCountKnown > 0;

  // 6-axis Viewer DNA vector (0–100, strictly from verified signals — zero fake fallbacks)
  const V = Math.min(100, Math.round((N / 24) * 100));
  const F = hasFormatData ? fhi : 0;
  const hasOpeningData = openingEligible > 0;
  const U = hasOpeningData ? Math.round((openingWeekendCount / openingEligible) * 100) : 0;
  const hasTimeData = timedCount > 0;
  const L = timedCount > 0 ? Math.round((lateNightCount / timedCount) * 100) : 0;
  const S = datedCount > 0 ? Math.round((offPeakCount / datedCount) * 100) : 0;
  const spendLow = currency === '₹' ? 200 : 10;
  const spendHigh = currency === '₹' ? 650 : 28;
  const spendScore =
    pricedCount > 0 && avgPerSeat > 0
      ? Math.max(0, Math.min(100, ((avgPerSeat - spendLow) / (spendHigh - spendLow)) * 100))
      : 0;
  const X = Math.round(0.6 * spendScore + 0.4 * ((vipTierCount / N) * 100));
  const D = Math.round((shannonEntropyNorm(genreCounts) + shannonEntropyNorm(langCounts)) / 2);

  const dna = { V, F, U, L, X, D, S };

  // Weighted archetype classification
  let winningArchetype = ARCHETYPE_DEFS.trailer_watcher;
  let runnerUpArchetype = null;

  if (N >= 3) {
    const scores = [
      { def: ARCHETYPE_DEFS.format_purist, score: hasFormatData ? 0.6 * F + 0.25 * X + 0.15 * V : 0, priority: 8 },
      { def: ARCHETYPE_DEFS.fdfs_prophet, score: hasOpeningData ? 0.6 * U + 0.25 * V + 0.15 * L : 0, priority: 7 },
      { def: ARCHETYPE_DEFS.midnight_projectionist, score: hasTimeData ? 0.6 * L + 0.25 * V + 0.15 * S : 0, priority: 6 },
      { def: ARCHETYPE_DEFS.velvet_recliner, score: pricedCount > 0 || vipTierCount > 0 ? 0.65 * X + 0.2 * F + 0.15 * (100 - S) : 0, priority: 5 },
      { def: ARCHETYPE_DEFS.festival_nomad, score: 0.65 * D + 0.25 * V + 0.1 * S, priority: 4 },
      { def: ARCHETYPE_DEFS.box_office_regular, score: 0.7 * V + 0.15 * D + 0.15 * U, priority: 2 },
      { def: ARCHETYPE_DEFS.matinee_tactician, score: datedCount > 0 ? 0.65 * S + 0.2 * (100 - X) + 0.15 * V : 0, priority: 3 },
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

  // Playful personality labels (only computed when underlying verified signals exist)
  const hasAgeSignals = datedCount > 0 || timedCount > 0 || Object.keys(genreCounts).length > 0;
  const urgencyContribution = hasOpeningData ? (U - 40) * 0.12 : 0;
  const cinemaAge = hasAgeSignals
    ? Math.max(
        17,
        Math.min(68, Math.round(28 + (D - 45) * 0.2 + (S - 35) * 0.16 - (L - 35) * 0.14 - urgencyContribution))
      )
    : null;
  const schedulePersona =
    !hasTimeData && datedCount === 0
      ? 'No Showtimes Printed'
      : hasTimeData && L >= 45
      ? 'Night-Owl Vampire'
      : datedCount > 0 && S >= 50
      ? 'Weekday Matinee Ninja'
      : hasOpeningData && U >= 50
      ? 'Opening-Day Sprinter'
      : 'Prime-Time Loyalist';
  const topGenre = Object.entries(genreCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const tasteLabel =
    D >= 72
      ? 'World-Cinema Omnivore'
      : Object.keys(langCounts).length >= 3
      ? 'Polyglot Cinephile'
      : topGenre
      ? `${topGenre} Devotee`
      : 'Unclassified Reel';

  // Micro-badges (strictly earned from real verified data)
  const badges = [];
  if (fdfsCount >= 1) {
    badges.push({
      title: 'FDFS HUNTER',
      desc: `${fdfsCount} opening-day / premiere catch${fdfsCount > 1 ? 'es' : ''}`,
      color: '#1ed760',
      rot: -2,
    });
  }
  if (feePercent > 11 && pricedCount > 0) {
    badges.push({
      title: 'APP FEE SURVIVOR',
      desc: `${feePercent.toFixed(1)}% paid to booking apps`,
      color: '#ff2e93',
      rot: 2,
    });
  }
  if (crownedEntry && crownedEntry.count >= 2) {
    badges.push({
      title: 'REWATCH ROYALTY',
      desc: `${crownedEntry.ticket.title} ×${crownedEntry.count}`,
      color: '#ffd60a',
      rot: -1.5,
    });
  }
  if (Object.values(dayCounts).some((c) => c >= 2)) {
    badges.push({
      title: 'DOUBLE FEATURE',
      desc: '2+ movies in a single day',
      color: '#c4f000',
      rot: 1.5,
    });
  }
  if (venueCount >= 4) {
    badges.push({
      title: 'THEATER HOPPER',
      desc: `${venueCount} different cinemas scouted`,
      color: '#00f0ff',
      rot: -1,
    });
  }
  if (longestFilm && Number(longestFilm.runtime_mins) >= 165) {
    badges.push({
      title: 'ENDURANCE RUNNER',
      desc: `Survived ${longestFilm.runtime_mins}m runtime`,
      color: '#ff5714',
      rot: 2,
    });
  }
  if (classicCount >= 1) {
    badges.push({
      title: 'TIME TRAVELER',
      desc: `${classicCount} classic re-release${classicCount > 1 ? 's' : ''} in theaters`,
      color: '#8338ec',
      rot: -1.5,
    });
  }
  if (soloCount >= 3) {
    badges.push({
      title: 'SOLO CINEPHILE',
      desc: `${soloCount} verified solo missions`,
      color: '#1e40ff',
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
    runtimeCount,
    pricedCount,
    totalSpend,
    avgPerSeat,
    totalFees,
    feePercent,
    costPerHour,
    currency,
    fhi,
    fhiLabel,
    hasFormatData,
    formatKnownCount,
    topFormat,
    topFormatTicket: bestFmtTicket || uniquePosterTickets[0] || null,
    tierCounts,
    cinemaAge,
    hasOpeningData,
    hasSeatData,
    hasSeatCountData,
    seatCountKnown,
    soloCount,
    hasTimeData,
    datedCount,
    timedCount,
    firstFilm,
    lastFilm,
    dateSpanDays,
    fdfsCount,
    openingWeekendCount,
    openingEligible,
    classicCount,
    dateMismatchCount: dateMismatchTickets.length,
    dateMismatchTickets,
    avgDaysAfterRelease,
    fastestCatch,
    timelineTickets,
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

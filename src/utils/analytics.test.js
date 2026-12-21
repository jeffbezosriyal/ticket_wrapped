import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStats, findDuplicateGroups, mergeTicketPair } from './analytics.js';
import {
  cleanMovieTitleForSearch,
  classifyReleaseDelta,
  normalizeISODate,
  resolveShowDateFromRelease,
  normalizeTime24,
  parseMoneyField,
  parseSeatZone,
} from './formatters.js';
import {
  cleanApiKey,
  extractTextFromParts,
  validateAndNormalizeTicket,
  makeFallbackTicket,
  inferImageMimeType,
  isSupportedImageFile,
  parseDataUrl,
} from '../services/geminiVision.js';
import { buildZipBlob } from './zipBuilder.js';
import { getCinemaTierForAmount, buildUpiPayLink } from '../data/supportTiers.js';
import { DEMO_TICKETS } from '../data/demoTickets.js';

// 1. Analytics module tests
test('analytics: returns safe zero-assumption defaults for empty ticket list', () => {
  const s = computeStats([]);
  assert.equal(s.N, 0);
  assert.equal(s.fhi, null);
  assert.equal(s.hasFormatData, false);
  assert.equal(s.topFormat, null);
  assert.equal(s.cinemaAge, null);
  assert.equal(s.winningArchetype.id, 'trailer_watcher');
});

test('analytics: assigns low-data guardrail archetype when fewer than 3 screenings', () => {
  const s = computeStats(DEMO_TICKETS.slice(0, 2));
  assert.equal(s.N, 2);
  assert.equal(s.winningArchetype.id, 'trailer_watcher');
});

test('analytics: detects and merges duplicate Order + M-Ticket screenshots without losing price', () => {
  const groups = findDuplicateGroups(DEMO_TICKETS);
  assert.equal(groups.length, 1);
  assert.equal(groups[0][0].title, 'Dune: Messiah');

  const merged = mergeTicketPair(groups[0]);
  assert.equal(merged.total_paid, 1660);
  assert.match(merged.source_app, /BookMyShow/);
  assert.match(merged.source_app, /M-Ticket QR/);
});

test('analytics: excludes cropped-price (null) tickets from spend averages and supports seat split', () => {
  const full = computeStats(DEMO_TICKETS, { splitMode: 'full' });
  const share = computeStats(DEMO_TICKETS, { splitMode: 'share' });
  assert.equal(full.pricedCount, 10);
  assert.ok(full.totalSpend > share.totalSpend);
  assert.ok(full.costPerHour > 0);
});

test('analytics: computes Format Hunter Index (FHI) accurately and stays null when no format is printed', () => {
  const noFmt = computeStats([
    { id: '1', title: 'A', format_tags: [], status: 'confirmed' },
    { id: '2', title: 'B', format_tags: [], status: 'confirmed' },
  ]);
  assert.equal(noFmt.hasFormatData, false);
  assert.equal(noFmt.fhi, null);
  assert.equal(noFmt.topFormat, null);

  const stdOnly = computeStats([
    { id: '1', title: 'A', format_tags: ['2D'], runtime_mins: 120, status: 'confirmed' },
    { id: '2', title: 'B', format_tags: ['2D'], runtime_mins: 120, status: 'confirmed' },
    { id: '3', title: 'C', format_tags: ['2D'], runtime_mins: 120, status: 'confirmed' },
  ]);
  assert.equal(stdOnly.hasFormatData, true);
  assert.equal(stdOnly.fhi, 0);
  assert.equal(stdOnly.fhiLabel, 'Storyline Loyalist');

  const ultra = computeStats([
    { id: '1', title: 'A', format_tags: ['IMAX Laser'], runtime_mins: 150, status: 'confirmed' },
    { id: '2', title: 'B', format_tags: ['4DX'], runtime_mins: 150, status: 'confirmed' },
    { id: '3', title: 'C', format_tags: ['ScreenX'], runtime_mins: 150, status: 'confirmed' },
    { id: '4', title: 'D', format_tags: ['Dolby Cinema'], runtime_mins: 150, status: 'confirmed' },
  ]);
  assert.equal(ultra.fhi, 100);
  assert.equal(ultra.fhiLabel, 'Certified Format Hunter');
});

test('analytics: never invents fake runtime, seat count, solo missions, zone, venue, or dates when missing', () => {
  const s = computeStats([
    { id: '1', title: 'Mystery Film', format_tags: [], seat_count: null, status: 'confirmed' },
    { id: '2', title: 'Dated Film', show_date: '2026-08-14', format_tags: [], seat_count: null, status: 'confirmed' },
  ]);
  assert.equal(s.runtimeCount, 0);
  assert.equal(s.hMovie, 0);
  assert.equal(s.longestFilm, null);
  assert.equal(s.hasSeatData, false);
  assert.equal(s.hasSeatCountData, false);
  assert.equal(s.soloCount, 0);
  assert.equal(s.topZone, null);
  assert.equal(s.topVenue, null);
  assert.equal(s.datedCount, 1);
  assert.equal(s.firstFilm?.title, 'Dated Film');
  assert.equal(s.lastFilm?.title, 'Dated Film');
});

test('analytics: enforces strict release-date window (-3d to +90d) and flags anything outside as an error', () => {
  const s = computeStats([
    { id: '1', title: 'FDFS Movie', show_date: '2026-05-01', release_date: '2026-05-01', status: 'confirmed' },
    { id: '2', title: 'Week 1 Movie', show_date: '2026-06-03', release_date: '2026-06-01', status: 'confirmed' },
    { id: '3', title: 'Too Late Ticket', show_date: '2026-10-15', release_date: '2026-05-01', status: 'confirmed' },
    { id: '4', title: 'Pre-Release Error', show_date: '2026-01-01', release_date: '2026-08-15', status: 'confirmed' },
  ]);
  assert.equal(s.fdfsCount, 1);
  assert.equal(s.openingWeekendCount, 2);
  assert.equal(s.openingEligible, 2);
  assert.equal(s.dateMismatchCount, 2);
  assert.equal(s.avgDaysAfterRelease, 1);
  assert.equal(s.fastestCatch?.ticket?.title, 'FDFS Movie');

  assert.equal(classifyReleaseDelta('2026-04-28', '2026-05-01')?.isError, false);
  assert.equal(classifyReleaseDelta('2026-04-27', '2026-05-01')?.isError, true);
  assert.equal(classifyReleaseDelta('2026-07-30', '2026-05-01')?.isError, false);
  assert.equal(classifyReleaseDelta('2026-07-31', '2026-05-01')?.isError, true);
});

// 2. Formatters module tests
test('formatters: cleans noisy ticket titles, parses Indian dates/times & currency strings strictly', () => {
  assert.equal(cleanMovieTitleForSearch('Leo (Tamil) (U/A 16+) - IMAX 2D'), 'Leo');
  assert.equal(normalizeISODate('2026-02-30'), '');
  assert.equal(normalizeISODate('14/08/2026'), '2026-08-14');
  assert.equal(normalizeISODate('14 Aug 2026'), '2026-08-14');
  assert.equal(normalizeTime24('9:15 PM'), '21:15');
  assert.equal(parseMoneyField('₹1,250.50'), 1250.5);
  assert.equal(parseMoneyField(-50), null);
  assert.equal(parseSeatZone([]), null);
  assert.equal(parseSeatZone(['A1']), 'Front Rows (Neck Test)');
  assert.equal(classifyReleaseDelta('2026-05-01', '2026-05-01')?.status, 'fdfs');
  // Optimized ticket date recognition (weekday prefixes, 2-digit years, trailing times, yearless tickets)
  assert.equal(normalizeISODate('Fri, 14 Aug 2026 | 07:30 PM'), '2026-08-14');
  assert.equal(normalizeISODate("14-Aug-26"), '2026-08-14');
  assert.equal(normalizeISODate("Sat, 14/08/26"), '2026-08-14');
  assert.equal(resolveShowDateFromRelease('Fri, 14 Aug | 07:30 PM', '2026-08-14'), '2026-08-14');
  assert.equal(resolveShowDateFromRelease('Mon, 17 Aug', '2026-08-14'), '2026-08-17');
  // Zero impossible numbers on Slide 2 badges
  const hugeErr = classifyReleaseDelta('2026-08-14', '1999-03-31');
  assert.equal(hugeErr?.isError, true);
  assert.equal(hugeErr?.shortLabel, '⚠️ DATE ERROR');
});

// 3. Gemini Vision OCR post-processor & multi-format image tests
test('geminiVision: strips thought parts, reconciles seat count, and never assumes missing fields', () => {
  assert.equal(cleanApiKey('  "AQ.test_key"  '), 'AQ.test_key');

  const text = extractTextFromParts([
    { thought: true, text: 'thinking about ticket...' },
    { text: '{"title":"Interstellar"}' },
  ]);
  assert.equal(text, '{"title":"Interstellar"}');

  const sparse = validateAndNormalizeTicket({ title: 'Minimal Ticket' });
  assert.deepEqual(sparse.format_tags, []);
  assert.equal(sparse.seat_count, null);
  assert.equal(sparse.seat_tier, '');
  assert.equal(sparse.currency, '');
  assert.equal(sparse.show_date, '');
  assert.equal(sparse.status, 'needs_review');

  const normalized = validateAndNormalizeTicket({
    title: 'Coolie',
    show_date: '14 Aug 2026',
    show_time: '7:30 PM',
    seat_ids: ['g10', 'G11', 'g10'],
    seat_count: 1,
    total_paid: '₹840.00',
    convenience_fee: -10,
    runtime_mins: 165,
  });
  assert.equal(normalized.show_date, '2026-08-14');
  assert.equal(normalized.show_time, '19:30');
  assert.deepEqual(normalized.seat_ids, ['G10', 'G11']);
  assert.equal(normalized.seat_count, 2);
  assert.equal(normalized.total_paid, 840);
  assert.equal(normalized.convenience_fee, null);
  assert.equal(normalized.status, 'confirmed');

  const fb = makeFallbackTicket('ticket_01.png', 'Network error', true);
  assert.deepEqual(fb.format_tags, []);
  assert.equal(fb.seat_count, null);
  assert.equal(fb.show_date, '');
  assert.equal(fb.runtime_mins, null);
});

test('geminiVision: supports diverse image formats (HEIC, HEIF, AVIF, WebP, TIFF, BMP, GIF, SVG, PNG, JPG)', () => {
  const validFiles = [
    { name: 'iphone.HEIC', type: '' },
    { name: 'shot.heif', type: 'application/octet-stream' },
    { name: 'modern.avif', type: 'image/avif' },
    { name: 'bms.webp', type: 'image/webp' },
    { name: 'scan.tiff', type: '' },
    { name: 'stub.bmp', type: '' },
    { name: 'anim.gif', type: 'image/gif' },
    { name: 'vector.svg', type: 'image/svg+xml' },
    { name: 'photo.jfif', type: '' },
  ];
  for (const f of validFiles) {
    assert.equal(isSupportedImageFile(f), true, `Expected ${f.name} to be supported`);
  }
  assert.equal(isSupportedImageFile({ name: 'notes.txt', type: 'text/plain' }), false);
  assert.equal(inferImageMimeType({ name: 'iphone.HEIC', type: '' }), 'image/heic');
  assert.equal(inferImageMimeType({ name: 'modern.avif', type: '' }), 'image/avif');
  assert.deepEqual(parseDataUrl('data:image/heic;base64,QUJD'), { mimeType: 'image/heic', base64: 'QUJD' });
});

// 4. ZIP Builder module tests
test('zipBuilder: creates a valid ZIP archive with PK header', async () => {
  const blob = buildZipBlob([{ name: 'slide.txt', data: new TextEncoder().encode('hello wrapped') }]);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.equal(bytes[0], 0x50); // 'P'
  assert.equal(bytes[1], 0x4b); // 'K'
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);
});

// 5. Creator Funding Tiers module tests
test('supportTiers: maps cinema ticket prices (₹80 PVR Front Row, ₹1000 IMAX) and builds valid UPI link', () => {
  assert.equal(getCinemaTierForAmount(80).title, 'PVR Front Row');
  assert.equal(getCinemaTierForAmount(1000).title, 'IMAX Laser 3D');
  assert.equal(getCinemaTierForAmount(2000).title, 'PVR Luxe Gold Recliner');

  const upi = buildUpiPayLink({ amount: 1000, upiId: 'creator@okaxis' });
  assert.match(upi, /^upi:\/\/pay\?/);
  assert.match(upi, /pa=creator%40okaxis/);
  assert.match(upi, /am=1000/);
  assert.match(upi, /IMAX\+Laser\+3D/);
});

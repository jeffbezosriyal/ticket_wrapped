import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStats, findDuplicateGroups, mergeTicketPair } from './analytics.js';
import { DEMO_TICKETS } from '../data/demoTickets.js';

test('returns safe defaults for empty ticket list', () => {
  const s = computeStats([]);
  assert.equal(s.N, 0);
  assert.equal(s.fhi, 0);
  assert.equal(s.winningArchetype.id, 'trailer_watcher');
});

test('assigns low-data guardrail archetype when fewer than 3 screenings', () => {
  const s = computeStats(DEMO_TICKETS.slice(0, 2));
  assert.equal(s.N, 2);
  assert.equal(s.winningArchetype.id, 'trailer_watcher');
});

test('detects and merges duplicate Order + M-Ticket screenshots without losing price', () => {
  const groups = findDuplicateGroups(DEMO_TICKETS);
  assert.equal(groups.length, 1);
  assert.equal(groups[0][0].title, 'Dune: Messiah');

  const merged = mergeTicketPair(groups[0]);
  assert.equal(merged.total_paid, 1660);
  assert.match(merged.source_app, /BookMyShow/);
  assert.match(merged.source_app, /M-Ticket QR/);
});

test('excludes cropped-price (null) tickets from spend averages and supports seat split', () => {
  const full = computeStats(DEMO_TICKETS, { splitMode: 'full' });
  const share = computeStats(DEMO_TICKETS, { splitMode: 'share' });
  assert.equal(full.pricedCount, 10);
  assert.ok(full.totalSpend > share.totalSpend);
  assert.ok(full.costPerHour > 0);
});

test('computes Format Hunter Index (FHI) accurately for Standard 2D vs Ultra formats', () => {
  const stdOnly = computeStats([
    { id: '1', title: 'A', format_tags: ['2D'], runtime_mins: 120, status: 'confirmed' },
    { id: '2', title: 'B', format_tags: ['2D'], runtime_mins: 120, status: 'confirmed' },
    { id: '3', title: 'C', format_tags: ['2D'], runtime_mins: 120, status: 'confirmed' },
  ]);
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

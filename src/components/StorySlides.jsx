import React from 'react';
import { Zap, Share2, Download, Layers } from 'lucide-react';
import MoviePoster from './MoviePoster.jsx';
import RadarChart from './RadarChart.jsx';
import { formatMoney } from '../utils/formatters.js';

/**
 * Shared full-bleed 9:16 editorial frame keeping all important UI strictly inside
 * Instagram Stories & Snapchat safe zones (top 15%, bottom 13.5% left purely atmospheric).
 */
function SlideShell({ slide, handle, children, extraBg = '', backdrop = null }) {
  return (
    <div className={`relative w-full h-full flex flex-col overflow-hidden ${extraBg}`}>
      {backdrop}

      <div className="sprocket-rail absolute top-0 bottom-0 left-0 w-2.5 opacity-40 pointer-events-none z-10" />
      <div className="sprocket-rail absolute top-0 bottom-0 right-0 w-2.5 opacity-40 pointer-events-none z-10" />

      <div className="absolute inset-x-0 top-0 h-[16%] bg-gradient-to-b from-black/45 to-transparent pointer-events-none z-10" />
      <div className="absolute inset-x-0 bottom-0 h-[14.5%] bg-gradient-to-t from-black/45 to-transparent pointer-events-none z-10" />

      <div
        className="font-display text-[134px] leading-none tracking-tighter pointer-events-none select-none absolute -right-5 top-1/2 -translate-y-1/2 opacity-[0.075] whitespace-nowrap z-0"
        style={{ color: slide.fg }}
      >
        {slide.watermark}
      </div>

      {/* Top safe spacer clearing IG/Snap profile header */}
      <div className="shrink-0 h-[15%] pointer-events-none relative z-10" aria-hidden="true" />

      <div className="relative z-20 flex-1 min-h-0 flex flex-col px-4 sm:px-5 py-1">
        <div className="pb-1.5 flex items-center justify-between gap-2 shrink-0">
          <span className="px-2 py-0.5 bg-black/60 border border-white/25 font-mono-tech text-[8px] font-bold tracking-wider uppercase text-white rounded-sm">
            {slide.num}/12 · {slide.short}
          </span>
          <span className="px-2 py-0.5 bg-black/50 border border-white/20 font-mono-tech text-[8px] font-bold text-[#b8ff2c] rounded-sm truncate max-w-[125px]">
            {handle || '@moviebuff26'}
          </span>
        </div>

        <div className="flex-1 min-h-0 flex flex-col justify-between gap-1.5">{children}</div>
      </div>

      {/* Bottom safe spacer clearing IG Reply / Snap Chat bar */}
      <div className="shrink-0 h-[13.5%] pointer-events-none relative z-10" aria-hidden="true" />
    </div>
  );
}

/**
 * Renders the active Story Slide (0–11) with personality-first copy and tactile visuals.
 */
export default function StorySlideContent({
  slideIdx,
  pal,
  stats,
  activeTickets,
  isDemoMode,
  profile,
  bufferMins,
  onToggleBuffer,
  splitMode,
  onToggleSplitMode,
  hideMoney,
  onToggleHideMoney,
  ticketTorn,
  onTearTicket,
  selectedMonthIdx,
  onSelectMonthIdx,
  tilt,
  onChangeTilt,
  getCustomSrc,
  onSelectPosterTicket,
  onOpenShareSlide,
  onOpenShareAll,
}) {
  const posters = stats.uniquePosterTickets;
  const handle = profile.handle || '@moviebuff26';

  switch (slideIdx) {
    // 01: COLD OPEN
    case 0:
      return (
        <SlideShell
          slide={pal}
          handle={handle}
          extraBg="bg-halftone-dark"
          backdrop={
            <div className="grid grid-cols-3 gap-1.5 absolute inset-x-2 inset-y-0 opacity-20 -rotate-6 scale-110 pointer-events-none z-0">
              {Array(9)
                .fill(0)
                .map((_, i) => {
                  const t = posters[i % Math.max(1, posters.length)];
                  return t ? <MoviePoster key={i} ticket={t} customSrc={getCustomSrc(t)} /> : null;
                })}
            </div>
          }
        >
          <div className="relative z-10 text-center pt-1">
            <span className="inline-block px-2.5 py-0.5 bg-[#b8ff2c] text-black font-mono-tech text-[9px] font-bold border-2 border-black shadow-hard-black -rotate-2">
              {isDemoMode ? 'DEMO 2026 SLATE' : '2026 CINEMA EDITION'}
            </span>
            <h1 className="font-display text-4xl sm:text-5xl leading-[0.86] mt-2 drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]">
              YOUR 2026
              <br />
              <span className="text-[#b8ff2c]">IN THE DARK.</span>
            </h1>
            <p className="font-mono-tech text-[9px] text-white/85 mt-1">
              {handle} · {stats.N} screenings · {stats.uniqueFilms} films
            </p>
          </div>

          <div
            onClick={(e) => {
              e.stopPropagation();
              onTearTicket();
            }}
            className="relative z-10 my-auto cursor-pointer group"
          >
            <div
              className={`flex items-stretch ${
                ticketTorn ? 'pointer-events-none' : 'group-hover:scale-[1.03] transition-transform'
              }`}
            >
              <div
                className={`flex-1 bg-[#b8ff2c] text-black p-3.5 border-2 border-black border-r-2 border-dashed shadow-hard-black-lg ${
                  ticketTorn ? 'animate-tear-left' : ''
                }`}
              >
                <div className="font-mono-tech text-[8px] font-bold tracking-widest">
                  ADMIT ONE · SCREEN 01
                </div>
                <div className="font-display text-3xl leading-[0.88] mt-1">
                  TICKET
                  <br />
                  WRAPPED
                </div>
                <div className="font-mono-tech text-[8px] font-bold mt-1.5 flex gap-2">
                  <span>{stats.N} SHOWS</span>
                  <span>•</span>
                  <span>{stats.hMovie.toFixed(1)} HRS</span>
                </div>
              </div>
              <div
                className={`w-16 bg-[#fff8eb] text-black p-2 border-2 border-black border-l-0 flex flex-col justify-between items-center shadow-hard-black-lg ${
                  ticketTorn ? 'animate-tear-right' : ''
                }`}
              >
                <span className="font-mono-tech text-[7px] font-bold tracking-widest uppercase [writing-mode:vertical-rl]">
                  TEAR HERE
                </span>
                <Zap className="w-4 h-4 fill-[#ff5500] text-[#ff5500]" />
              </div>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onTearTicket();
              }}
              className="w-full mt-2.5 py-2 bg-[#fff8eb] text-black font-mono-tech text-[11px] font-bold border-2 border-black shadow-hard-black hover:bg-[#b8ff2c] transition-colors"
            >
              RIP TICKET TO START →
            </button>
          </div>

          <div className="relative z-10 grid grid-cols-4 gap-1 font-mono-tech text-[7.5px] font-bold text-center">
            {['HOURS', 'APP TAX', 'FORMAT IQ', 'ARCHETYPE'].map((k) => (
              <div key={k} className="py-1 bg-black/75 border border-white/25 text-[#b8ff2c]">
                {k}
              </div>
            ))}
          </div>
        </SlideShell>
      );

    // 02: POSTER WALL
    case 1: {
      const firstFilm = [...activeTickets].sort((a, b) => (a.show_date || '').localeCompare(b.show_date || ''))[0];
      const lastFilm = [...activeTickets].sort((a, b) => (b.show_date || '').localeCompare(a.show_date || ''))[0];
      const extraCount = Math.max(0, posters.length - 6);
      return (
        <SlideShell slide={pal} handle={handle}>
          <div className="stagger-1">
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.88]">
              THE <span className="text-[#b8ff2c]">CONTACT SHEET</span>
            </h2>
            <p className="font-mono-tech text-[8.5px] text-white/80 mt-0.5">
              Tap any poster for its ticket receipt
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5 w-full max-w-[260px] mx-auto my-auto stagger-2">
            {posters.slice(0, 6).map((t, i) => (
              <div
                key={t.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPosterTicket(t);
                }}
                style={{ transform: i % 2 === 0 ? 'rotate(-1deg)' : 'rotate(1deg)' }}
              >
                <MoviePoster
                  ticket={t}
                  customSrc={getCustomSrc(t)}
                  showCrown={stats.crownedEntry?.ticket?.id === t.id && stats.crownedEntry?.count >= 2}
                />
              </div>
            ))}
          </div>

          <div className="space-y-1 stagger-3">
            <div className="grid grid-cols-2 gap-1.5 font-mono-tech text-[8.5px]">
              <div className="bg-black/45 p-1.5 border border-white/20 truncate">
                <div className="text-[#b8ff2c] font-bold">FIRST OF 2026</div>
                <div className="truncate">{firstFilm?.title || '—'}</div>
              </div>
              <div className="bg-black/45 p-1.5 border border-white/20 truncate">
                <div className="text-[#ff4d9d] font-bold">FINAL OF 2026</div>
                <div className="truncate">{lastFilm?.title || '—'}</div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5 font-mono-tech text-[8.5px] font-bold text-center">
              <div className="bg-black/60 py-1 border border-white/20">{stats.uniqueFilms} FILMS</div>
              <div className="bg-black/60 py-1 border border-white/20">{stats.N} SHOWS</div>
              <div className="bg-[#b8ff2c] text-black py-1 border border-black">
                {extraCount > 0 ? `+${extraCount} MORE` : `${Object.keys(stats.langCounts).length} LANGS`}
              </div>
            </div>
          </div>
        </SlideShell>
      );
    }

    // 03: HOURS IN THE DARK
    case 2: {
      const hrs = bufferMins > 0 ? stats.hTotal : stats.hMovie;
      return (
        <SlideShell slide={pal} handle={handle} extraBg="bg-halftone-dark">
          <div className="stagger-1">
            <span className="inline-block px-2 py-0.5 bg-[#b8ff2c] text-black font-mono-tech text-[8px] font-bold border border-black">
              TIME-WARP REPORT
            </span>
            <div className="flex items-end gap-2 mt-1">
              <span className="font-display text-5xl leading-none text-[#b8ff2c]">{hrs.toFixed(1)}</span>
              <span className="font-display text-xl leading-none pb-1">
                HOURS
                <br />
                OFFLINE
              </span>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleBuffer();
              }}
              className="mt-1.5 px-2 py-0.5 bg-black/55 border border-[#b8ff2c]/70 font-mono-tech text-[8px] font-bold text-[#b8ff2c]"
            >
              {bufferMins === 0 ? '+ Add 22m Ads & Interval Est.' : '✓ Including +22m/show Est.'}
            </button>
          </div>

          <div className="space-y-1.5 my-auto stagger-2">
            {[
              { label: 'DOMESTIC FLIGHTS', val: `${(hrs / 2.4).toFixed(1)}×`, sub: 'Airplane mode willingly ON' },
              { label: 'FULL MARATHONS', val: `${(hrs / 4.2).toFixed(1)}×`, sub: 'Zero cardio, 100% Dolby' },
              { label: 'SLEEP CYCLES', val: `${(hrs / 7.5).toFixed(1)}×`, sub: 'Dreaming in 4K Laser' },
            ].map((row) => (
              <div
                key={row.label}
                className="bg-black/45 border-2 border-white/20 p-2 flex items-center justify-between"
              >
                <div>
                  <div className="font-mono-tech text-[8.5px] text-[#b8ff2c] font-bold">{row.label}</div>
                  <div className="font-mono-tech text-[8px] opacity-80">{row.sub}</div>
                </div>
                <div className="font-display text-2xl leading-none">{row.val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 stagger-3">
            {stats.longestFilm && (
              <div className="bg-black/50 p-1.5 border border-white/20 flex items-center gap-2">
                <div className="w-9 shrink-0">
                  <MoviePoster ticket={stats.longestFilm} customSrc={getCustomSrc(stats.longestFilm)} />
                </div>
                <div className="min-w-0 font-mono-tech text-[8px]">
                  <div className="text-[#b8ff2c] font-bold">LONGEST</div>
                  <div className="font-bold truncate">{stats.longestFilm.runtime_mins}m</div>
                  <div className="truncate opacity-75">{stats.longestFilm.title}</div>
                </div>
              </div>
            )}
            {stats.shortestFilm && (
              <div className="bg-black/50 p-1.5 border border-white/20 flex items-center gap-2">
                <div className="w-9 shrink-0">
                  <MoviePoster ticket={stats.shortestFilm} customSrc={getCustomSrc(stats.shortestFilm)} />
                </div>
                <div className="min-w-0 font-mono-tech text-[8px]">
                  <div className="text-[#ff4d9d] font-bold">QUICKIE</div>
                  <div className="font-bold truncate">{stats.shortestFilm.runtime_mins}m</div>
                  <div className="truncate opacity-75">{stats.shortestFilm.title}</div>
                </div>
              </div>
            )}
          </div>
        </SlideShell>
      );
    }

    // 04: RECEIPT DROP
    case 3:
      return (
        <SlideShell slide={pal} handle={handle} extraBg="bg-hazard">
          <div className="text-black stagger-1">
            <span className="inline-block px-2 py-0.5 bg-black text-[#b8ff2c] font-mono-tech text-[8px] font-bold">
              DAMAGE REPORT
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.9] mt-0.5">THE RECEIPT DROP</h2>
          </div>

          <div className="bg-[#fff8eb] text-black border-2 border-black shadow-hard-black-lg p-3 font-mono-tech text-[9.5px] my-auto stagger-2 relative">
            <div className="text-center border-b-2 border-dashed border-black/30 pb-1.5 mb-1.5">
              <div className="font-display text-base tracking-wider">TICKETWRAPPED CINEMA</div>
              <div className="text-[7.5px] opacity-70">
                {splitMode === 'share' ? 'MY SEAT SHARE' : 'FULL BILL'} • {stats.pricedCount}/{stats.N} PRICED
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between">
                <span>TOTAL SPEND</span>
                <strong className={hideMoney ? 'bg-black text-[#b8ff2c] px-1' : ''}>
                  {hideMoney ? 'REDACTED FLEX' : formatMoney(stats.totalSpend, stats.currency)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>AVG / SEAT</span>
                <strong>{hideMoney ? '••••' : formatMoney(stats.avgPerSeat, stats.currency)}</strong>
              </div>
              <div className="flex justify-between">
                <span>APP TAX (FEES)</span>
                <strong className="text-[#ff5500]">
                  {hideMoney
                    ? '••••'
                    : `${formatMoney(stats.totalFees, stats.currency)} (${stats.feePercent.toFixed(1)}%)`}
                </strong>
              </div>
            </div>
            <div className="mt-2 p-1.5 bg-black text-[#b8ff2c] flex justify-between items-center font-bold">
              <span className="text-[8.5px]">COST / HR ESCAPISM</span>
              <span className="font-display text-lg leading-none">
                {hideMoney ? 'FLEX' : formatMoney(stats.costPerHour, stats.currency)}
              </span>
            </div>
            <div className="mt-1.5">
              <div className="flex justify-between text-[7.5px] font-bold mb-0.5">
                <span>BOOKING APP DONATION</span>
                <span>{hideMoney ? '••%' : `${stats.feePercent.toFixed(1)}%`}</span>
              </div>
              <div className="h-2 bg-black/15 border border-black overflow-hidden">
                <div
                  className="h-full bg-[#ff4d9d]"
                  style={{ width: `${Math.min(100, stats.feePercent * 3.5)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 stagger-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleSplitMode();
              }}
              className="py-1.5 bg-black text-[#b8ff2c] font-mono-tech text-[8.5px] font-bold border-2 border-black"
            >
              {splitMode === 'full' ? 'Switch: My Share' : 'Switch: Full Bill'}
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleHideMoney();
              }}
              className="py-1.5 bg-[#ff4d9d] text-white font-mono-tech text-[8.5px] font-bold border-2 border-black"
            >
              {hideMoney ? 'Show Amounts' : 'Hide Money Mode'}
            </button>
          </div>
        </SlideShell>
      );

    // 05: FORMAT HUNTER INDEX
    case 4: {
      const stdPct = stats.N ? Math.round(((stats.tierCounts['Standard 2D'] || 0) / stats.N) * 100) : 0;
      return (
        <SlideShell slide={pal} handle={handle} extraBg="bg-blueprint">
          <div className="stagger-1">
            <span className="inline-block px-2 py-0.5 bg-[#00f5ff] text-black font-mono-tech text-[8px] font-bold">
              SPEC CHECK · FHI
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.88] mt-0.5">
              {stats.fhiLabel.toUpperCase()}
            </h2>
          </div>

          <div className="flex items-center justify-between gap-2 my-auto stagger-2">
            <div className="flex flex-col items-center">
              <svg className="w-32 h-20 overflow-visible" viewBox="0 0 180 100">
                <path
                  d="M 15 90 A 75 75 0 0 1 165 90"
                  fill="none"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="14"
                  strokeLinecap="round"
                />
                <path
                  d="M 15 90 A 75 75 0 0 1 165 90"
                  fill="none"
                  stroke="#00f5ff"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray="236"
                  strokeDashoffset={236 - (236 * stats.fhi) / 100}
                  style={{ transition: 'stroke-dashoffset 0.9s ease' }}
                />
                <text
                  x="90"
                  y="72"
                  textAnchor="middle"
                  fill="#00f5ff"
                  fontSize="38"
                  fontWeight="900"
                  fontFamily="Anton, Impact, sans-serif"
                >
                  {stats.fhi}
                </text>
                <text
                  x="90"
                  y="92"
                  textAnchor="middle"
                  fill="#fff"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  OUT OF 100
                </text>
              </svg>
              <span className="font-mono-tech text-[8.5px] text-[#00f5ff] font-bold mt-1">
                TOP: {stats.topFormat}
              </span>
            </div>
            {stats.topFormatTicket && (
              <div
                className="w-20 shrink-0"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPosterTicket(stats.topFormatTicket);
                }}
              >
                <MoviePoster ticket={stats.topFormatTicket} customSrc={getCustomSrc(stats.topFormatTicket)} />
              </div>
            )}
          </div>

          <div className="space-y-1.5 stagger-3">
            <div className="space-y-1 font-mono-tech text-[8.5px]">
              {Object.entries(stats.tierCounts).map(([tier, c]) => (
                <div key={tier} className="flex items-center gap-2">
                  <span className="w-24 truncate opacity-90">{tier}</span>
                  <div className="flex-1 h-2 bg-white/15 overflow-hidden">
                    <div
                      className="h-full bg-[#00f5ff]"
                      style={{ width: `${stats.N ? (c / stats.N) * 100 : 0}%` }}
                    />
                  </div>
                  <span className="w-4 text-right font-bold">{c}</span>
                </div>
              ))}
            </div>
            <div className="bg-black/60 border border-[#00f5ff]/40 p-1.5 font-mono-tech text-[8.5px] flex justify-between">
              <span>STANDARD 2D TOLERANCE</span>
              <strong className="text-[#00f5ff]">{stdPct}%</strong>
            </div>
          </div>
        </SlideShell>
      );
    }

    // 06: CINEMA AGE
    case 5:
      return (
        <SlideShell slide={pal} handle={handle} extraBg="bg-halftone-dark">
          <div className="stagger-1">
            <span className="inline-block px-2 py-0.5 bg-black text-[#ffd166] font-mono-tech text-[8px] font-bold">
              SPOILER IMMUNITY
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.88] mt-0.5">YOUR CINEMA AGE</h2>
          </div>

          <div className="flex items-center justify-center gap-3 my-auto stagger-2">
            <div className="w-28 h-28 rounded-full bg-black border-4 border-[#ffd166] shadow-hard-black flex flex-col items-center justify-center animate-stamp shrink-0">
              <span className="font-display text-5xl leading-none text-[#ffd166]">{stats.cinemaAge}</span>
              <span className="font-mono-tech text-[7.5px] font-bold tracking-widest text-white">
                YRS OLD
              </span>
            </div>
            <div className="space-y-1.5 flex-1 font-mono-tech text-[9px]">
              <div className="bg-black/45 p-2 border border-white/25">
                <div className="text-[#ffd166] font-bold">FDFS URGENCY</div>
                <div className="font-display text-xl leading-none mt-0.5">
                  {stats.hasOpeningData ? `${stats.dna.U}%` : 'N/A'}
                </div>
              </div>
              <div className="bg-black/45 p-2 border border-white/25">
                <div className="text-[#b8ff2c] font-bold">LATE-NIGHT 9PM+</div>
                <div className="font-display text-xl leading-none mt-0.5">{stats.dna.L}%</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 font-mono-tech text-[8.5px] stagger-3">
            <div className="bg-[#09090b] text-[#b8ff2c] p-2 border-2 border-black shadow-hard-black">
              <div className="font-bold">✅ GREEN FLAG</div>
              <div className="text-white/90 mt-0.5 leading-tight">{stats.winningArchetype.superpower}</div>
            </div>
            <div className="bg-[#09090b] text-[#ff4d9d] p-2 border-2 border-black shadow-hard-black">
              <div className="font-bold">🚩 RED FLAG</div>
              <div className="text-white/90 mt-0.5 leading-tight">{stats.winningArchetype.toxicTrait}</div>
            </div>
          </div>
        </SlideShell>
      );

    // 07: CINEMA TERRITORY & SEAT MAP
    case 6: {
      const soloPct = stats.N
        ? Math.round((activeTickets.filter((t) => (Number(t.seat_count) || 1) === 1).length / stats.N) * 100)
        : 0;
      const zoneIdx = stats.topZone.includes('Front') ? 1 : stats.topZone.includes('Middle') ? 4 : 7;
      return (
        <SlideShell slide={pal} handle={handle} extraBg="bg-halftone-dark">
          <div className="stagger-1">
            <span className="inline-block px-2 py-0.5 bg-[#b8ff2c] text-black font-mono-tech text-[8px] font-bold">
              SECOND LIVING ROOM
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.88] mt-0.5 truncate">
              {stats.topVenue?.name || 'Your Cinema'}
            </h2>
            <p className="font-mono-tech text-[8.5px] text-[#b8ff2c] mt-0.5">
              {stats.topVenue?.count || 0} visits · honestly should pay rent here
            </p>
          </div>

          <div className="bg-black/50 p-2.5 border-2 border-[#b8ff2c]/40 my-auto stagger-2">
            <div className="h-1.5 w-4/5 mx-auto bg-gradient-to-r from-transparent via-[#b8ff2c] to-transparent rounded-full mb-1" />
            <div className="text-center font-mono-tech text-[6.5px] tracking-widest opacity-60 mb-2">
              IMAX / SCREEN
            </div>
            <div className="space-y-1">
              {['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((row, ri) => (
                <div key={row} className="flex items-center gap-1.5">
                  <span className="font-mono-tech text-[6.5px] w-3 opacity-60">{row}</span>
                  <div className="flex-1 grid grid-cols-10 gap-1">
                    {Array(10)
                      .fill(0)
                      .map((_, ci) => {
                        const hit = (ri === zoneIdx || ri === zoneIdx - 1) && (ci === 4 || ci === 5);
                        return (
                          <div
                            key={ci}
                            className={`h-2 rounded-[2px] ${hit ? 'bg-[#fbbf24] animate-pulse-seat' : 'bg-white/15'}`}
                          />
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
            <div className="text-center font-mono-tech text-[8.5px] font-bold text-[#fbbf24] mt-1.5">
              {stats.topZone.toUpperCase()}
            </div>
          </div>

          <div className="space-y-1 stagger-3 font-mono-tech text-[8.5px]">
            <div className="flex justify-between">
              <span>SOLO MISSIONS ({soloPct}%)</span>
              <span>SQUAD ({100 - soloPct}%)</span>
            </div>
            <div className="h-2 bg-white/15 border border-white/25 flex overflow-hidden">
              <div className="h-full bg-[#b8ff2c]" style={{ width: `${soloPct}%` }} />
              <div className="h-full bg-[#ff4d9d]" style={{ width: `${100 - soloPct}%` }} />
            </div>
            <div className="text-center opacity-75">{stats.venueCount} unique cinemas scouted in 2026</div>
          </div>
        </SlideShell>
      );
    }

    // 08: TIME MACHINE
    case 7: {
      const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
      const maxM = Math.max(1, ...stats.monthCounts);
      const peakIdx = stats.monthCounts.indexOf(maxM);
      return (
        <SlideShell slide={pal} handle={handle} extraBg="bg-halftone-dark">
          <div className="stagger-1">
            <span className="inline-block px-2 py-0.5 bg-[#ff8a00] text-black font-mono-tech text-[8px] font-bold">
              SCHEDULE PERSONA
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.88] mt-0.5">
              {stats.schedulePersona.toUpperCase()}
            </h2>
          </div>

          <div className="bg-black/40 border-2 border-white/20 p-2.5 my-auto stagger-2">
            <div className="font-mono-tech text-[7.5px] text-[#ff8a00] font-bold mb-1.5">
              2026 MONTHLY HEATWAVE (TAP BAR)
            </div>
            <div className="flex items-end gap-1 h-24">
              {stats.monthCounts.map((c, i) => (
                <button
                  key={i}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectMonthIdx(i === selectedMonthIdx ? null : i);
                  }}
                  className="flex-1 flex flex-col items-center justify-end h-full"
                >
                  <div
                    className={`w-full transition-all ${
                      selectedMonthIdx === i || (selectedMonthIdx === null && i === peakIdx)
                        ? 'bg-[#b8ff2c]'
                        : 'bg-[#ff8a00]/75'
                    }`}
                    style={{ height: `${c ? Math.max(14, (c / maxM) * 100) : 4}%` }}
                  />
                  <span className="font-mono-tech text-[6.5px] mt-1 opacity-80">{months[i]}</span>
                </button>
              ))}
            </div>
            <div className="font-mono-tech text-[8.5px] text-center mt-1.5 text-[#b8ff2c]">
              {selectedMonthIdx !== null
                ? `Month ${months[selectedMonthIdx]}: ${stats.monthCounts[selectedMonthIdx]} screenings`
                : `Peak Month: ${months[peakIdx]} (${maxM} screenings)`}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 font-mono-tech text-[8.5px] stagger-3">
            <div className="bg-black/50 p-2 border border-white/20">
              <div className="text-[#ff8a00] font-bold">LATE NIGHT (9PM+)</div>
              <div className="font-display text-xl leading-none mt-0.5">{stats.dna.L}%</div>
            </div>
            <div className="bg-black/50 p-2 border border-white/20">
              <div className="text-[#b8ff2c] font-bold">OFF-PEAK NINJA</div>
              <div className="font-display text-xl leading-none mt-0.5">{stats.dna.S}%</div>
            </div>
          </div>
        </SlideShell>
      );
    }

    // 09: TASTE MAP
    case 8: {
      const topGenres = Object.entries(stats.genreCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
      const topLangs = Object.entries(stats.langCounts).sort((a, b) => b[1] - a[1]);
      return (
        <SlideShell slide={pal} handle={handle}>
          <div className="stagger-1">
            <span className="inline-block px-2 py-0.5 bg-[#b8ff2c] text-black font-mono-tech text-[8px] font-bold">
              MOOD AURA
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.88] mt-0.5">
              {stats.tasteLabel.toUpperCase()}
            </h2>
          </div>

          <div className="relative h-36 flex items-center justify-center my-auto stagger-2">
            {posters.slice(0, 3).map((t, i) => (
              <div
                key={t.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPosterTicket(t);
                }}
                className="w-20 absolute transition-transform hover:scale-110 hover:z-30"
                style={{
                  transform: `translateX(${[-44, 0, 44][i]}px) rotate(${[-8, 0, 8][i]}deg)`,
                  zIndex: i === 1 ? 15 : 5,
                }}
              >
                <MoviePoster ticket={t} customSrc={getCustomSrc(t)} />
              </div>
            ))}
          </div>

          <div className="space-y-1.5 stagger-3">
            <div className="flex flex-wrap gap-1">
              {topGenres.map(([g, c]) => (
                <span
                  key={g}
                  className="px-1.5 py-0.5 bg-[#fff8eb] text-black font-mono-tech text-[8px] font-bold border border-black"
                >
                  {g} · {c}
                </span>
              ))}
              {topLangs.map(([l, c]) => (
                <span
                  key={l}
                  className="px-1.5 py-0.5 bg-[#b8ff2c] text-black font-mono-tech text-[8px] font-bold border border-black"
                >
                  {l} · {c}
                </span>
              ))}
            </div>
            <div className="bg-black/50 p-1.5 border border-white/20 font-mono-tech text-[8.5px] flex justify-between">
              <span>SHANNON DIVERSITY IQ</span>
              <strong className="text-[#b8ff2c]">{stats.dna.D}/100</strong>
            </div>
          </div>
        </SlideShell>
      );
    }

    // 10: TROPHY CASE
    case 9: {
      const slots = [...stats.badges.slice(0, 6)];
      while (slots.length < 6) {
        slots.push({
          locked: true,
          title: '2027 QUEST',
          desc: 'Unlock more movie trophies next year',
          color: '#27272a',
          rot: 0,
        });
      }
      return (
        <SlideShell slide={pal} handle={handle} extraBg="bg-halftone-dark">
          <div className="stagger-1">
            <span className="inline-block px-2 py-0.5 bg-[#ff4d9d] text-white font-mono-tech text-[8px] font-bold">
              PLOT TWISTS UNLOCKED
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.88] mt-0.5 text-[#ffbe0b]">
              TROPHY CASE
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2 my-auto">
            {slots.map((b, i) => (
              <div
                key={`${b.title}-${i}`}
                className={
                  b.locked
                    ? 'p-2 border-2 border-dashed border-white/25 bg-white/5 text-white/45 flex flex-col justify-between min-h-[72px]'
                    : 'animate-stamp p-2 border-2 border-black shadow-hard-black flex flex-col justify-between min-h-[72px]'
                }
                style={
                  b.locked
                    ? {}
                    : {
                        backgroundColor: b.color,
                        color: b.color === '#1028ff' ? '#fff' : '#09090b',
                        animationDelay: `${i * 0.08}s`,
                        '--stamp-rot': `${b.rot}deg`,
                      }
                }
              >
                <div className="font-mono-tech text-[6.5px] font-bold uppercase tracking-wider opacity-80">
                  {b.locked ? 'LOCKED SLOT' : ['RARE', 'EPIC', 'LEGENDARY'][i % 3]}
                </div>
                <div className="font-display text-sm leading-tight mt-0.5">{b.title}</div>
                <div className="font-mono-tech text-[7.5px] leading-tight mt-0.5 opacity-90">{b.desc}</div>
              </div>
            ))}
          </div>
          <div className="text-center font-mono-tech text-[8.5px] text-white/60">
            {stats.badges.length} of 6 stamps earned in 2026
          </div>
        </SlideShell>
      );
    }

    // 11: ARCHETYPE REVEAL
    case 10:
      return (
        <SlideShell
          slide={pal}
          handle={handle}
          backdrop={
            <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
              {Array(16)
                .fill(0)
                .map((_, i) => (
                  <div
                    key={i}
                    className="absolute w-2 h-2 rounded-sm"
                    style={{
                      left: `${(i * 6.4) % 96}%`,
                      top: '-10px',
                      backgroundColor: ['#b8ff2c', '#ff4d9d', '#00f5ff', '#ffbe0b'][i % 4],
                      animation: `confettiFall ${2.8 + (i % 4) * 0.4}s linear ${i * 0.08}s 1 forwards`,
                    }}
                  />
                ))}
            </div>
          }
        >
          <div className="text-center stagger-1">
            <span className="inline-block px-2 py-0.5 bg-[#ff4d9d] text-white font-mono-tech text-[8px] font-bold border border-black">
              #TW-2026-{String(stats.fhi).padStart(2, '0')}
              {String(stats.cinemaAge).padStart(2, '0')}
            </span>
            <h2
              className="font-display text-2xl leading-[0.88] mt-1 uppercase"
              style={{ color: stats.winningArchetype.accent }}
            >
              {stats.winningArchetype.name}
            </h2>
            {stats.runnerUpArchetype && (
              <div className="font-mono-tech text-[8.5px] text-white/75 mt-0.5">
                × {stats.runnerUpArchetype.name}
              </div>
            )}
          </div>

          <div
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              onChangeTilt({
                rx: ((e.clientY - r.top) / r.height - 0.5) * -10,
                ry: ((e.clientX - r.left) / r.width - 0.5) * 10,
              });
            }}
            onMouseLeave={() => onChangeTilt({ rx: 0, ry: 0 })}
            className="my-auto p-1.5 bg-gradient-to-br from-white/15 via-white/5 to-transparent border-2 border-white/25 rounded-xl transition-transform duration-150"
            style={{ transform: `perspective(700px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)` }}
          >
            <RadarChart dna={stats.dna} accent={stats.winningArchetype.accent} className="max-w-[162px]" />
            <div className="text-center font-mono-tech text-[8.5px] text-white/85 px-2 italic">
              "{stats.winningArchetype.vibe}"
            </div>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpenShareSlide(10);
            }}
            className="w-full py-2 bg-[#b8ff2c] text-black font-mono-tech text-[10px] font-bold border-2 border-black shadow-hard-black flex items-center justify-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" /> Share Collector Card
          </button>
        </SlideShell>
      );

    // 12: VIRAL BILLBOARD FINALE
    case 11:
    default:
      return (
        <SlideShell slide={pal} handle={handle} extraBg="bg-halftone-dark">
          <div className="grid grid-cols-4 gap-1.5 stagger-1">
            {posters.slice(0, 4).map((t) => (
              <MoviePoster key={t.id} ticket={t} customSrc={getCustomSrc(t)} />
            ))}
          </div>

          <div className="my-auto space-y-1.5 stagger-2">
            <div className="text-center">
              <h2 className="font-display text-2xl leading-[0.88]">
                MY <span className="text-[#b8ff2c]">2026</span> AT THE MOVIES
              </h2>
              <div className="font-mono-tech text-[9px] text-[#ff4d9d] font-bold mt-0.5 uppercase">
                {stats.winningArchetype.name}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 font-mono-tech text-center">
              <div className="bg-white/10 p-1.5 border border-white/20">
                <div className="text-[7px] opacity-70">SHOWS</div>
                <div className="font-display text-lg leading-none mt-0.5">{stats.N}</div>
              </div>
              <div className="bg-[#b8ff2c] text-black p-1.5 border border-black">
                <div className="text-[7px] font-bold">HOURS</div>
                <div className="font-display text-lg leading-none mt-0.5">{stats.hMovie.toFixed(1)}</div>
              </div>
              <div className="bg-white/10 p-1.5 border border-white/20">
                <div className="text-[7px] opacity-70">FORMAT IQ</div>
                <div className="font-display text-lg leading-none mt-0.5">{stats.fhi}</div>
              </div>
            </div>

            <div className="bg-[#fff8eb] text-black p-1.5 border-2 border-black shadow-hard-black font-mono-tech text-[8.5px] text-center italic font-bold truncate">
              "{profile.hotTake || 'Best seat in the house is non-negotiable.'}"
            </div>

            <div className="bg-gradient-to-r from-[#ff4d9d] to-[#ff5500] text-white p-1.5 rounded-lg border-2 border-black flex items-center justify-between font-mono-tech text-[8.5px] font-bold">
              <span>ADD YOURS</span>
              <span className="bg-black/30 px-1.5 py-0.5 rounded">Tag a Movie Buff →</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 stagger-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenShareSlide(11);
              }}
              className="py-2 bg-[#b8ff2c] text-black font-mono-tech text-[9.5px] font-bold border-2 border-black shadow-hard-black flex items-center justify-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> Save PNG
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenShareAll();
              }}
              className="py-2 bg-[#ff4d9d] text-white font-mono-tech text-[9.5px] font-bold border-2 border-black shadow-hard-black flex items-center justify-center gap-1"
            >
              <Layers className="w-3.5 h-3.5" /> Pick Slides
            </button>
          </div>
        </SlideShell>
      );
  }
}

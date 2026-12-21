import React, { useEffect, useState } from 'react';
import { Zap, Share2, Download, Layers, CalendarCheck2, AlertTriangle } from 'lucide-react';
import MoviePoster from './MoviePoster.jsx';
import DiscoBallMark from './DiscoBallMark.jsx';
import RadarChart from './RadarChart.jsx';
import { formatMoney, formatShortDate } from '../utils/formatters.js';

/**
 * Smooth Spotify Wrapped–style counting number animation.
 */
function AnimatedNumber({ value, decimals = 0, suffix = '' }) {
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let rafId;
    const start = performance.now();
    const duration = 680;
    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(target * eased);
      if (progress < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target]);

  return (
    <>
      {decimals > 0 ? display.toFixed(decimals) : Math.round(display)}
      {suffix}
    </>
  );
}

/**
 * Spotify Wrapped–inspired full-bleed 9:16 frame with kinetic gradient blobs
 * and safe-zone clearance for IG Stories & Snapchat.
 */
function SlideShell({ slide, handle, isFullScreen = false, children, extraBg = 'wrapped-contours', backdrop = null }) {
  return (
    <div className={`relative w-full h-full flex flex-col overflow-hidden ${extraBg}`}>
      {/* Kinetic Spotify Wrapped 2026 gradient blobs */}
      <div
        className="pointer-events-none absolute -top-14 -left-14 w-56 h-56 rounded-full blur-3xl opacity-35 wrapped-blob-1 z-0"
        style={{ backgroundColor: slide.blob1 || slide.accent }}
      />
      <div
        className="pointer-events-none absolute -bottom-16 -right-14 w-60 h-60 rounded-full blur-3xl opacity-35 wrapped-blob-2 z-0"
        style={{ backgroundColor: slide.blob2 || slide.accent }}
      />

      {backdrop}

      <div className="absolute inset-x-0 top-0 h-[15%] bg-gradient-to-b from-black/55 to-transparent pointer-events-none z-10" />
      <div className="absolute inset-x-0 bottom-0 h-[14%] bg-gradient-to-t from-black/55 to-transparent pointer-events-none z-10" />

      <div
        className="font-display text-[134px] leading-none tracking-tighter pointer-events-none select-none absolute -right-5 top-1/2 -translate-y-1/2 opacity-[0.07] whitespace-nowrap z-0"
        style={{ color: slide.fg }}
      >
        {slide.watermark}
      </div>

      {/* Top safe spacer clearing full-screen controls (Exit / Playing / Share) uniformly */}
      <div
        className={
          isFullScreen
            ? 'shrink-0 pt-[calc(env(safe-area-inset-top,0px)+5.5rem)] pointer-events-none relative z-10'
            : 'shrink-0 h-[11%] pointer-events-none relative z-10'
        }
        aria-hidden="true"
      />

      <div className="relative z-20 flex-1 min-h-0 flex flex-col px-4 sm:px-5 py-1">
        <div className="pb-1.5 flex items-center justify-between gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 font-mono-tech text-[8px] font-bold tracking-wider uppercase text-white">
            <DiscoBallMark size={11} />
            {slide.num}/12 · {slide.short}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-black/50 backdrop-blur-sm border border-white/15 font-mono-tech text-[8px] font-bold text-[#1ed760] truncate max-w-[130px]">
            {handle || '@moviebuff26'}
          </span>
        </div>

        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">{children}</div>
      </div>

      {/* Bottom safe spacer clearing full-screen thumb bar or IG/Snap Reply bar */}
      <div
        className={
          isFullScreen
            ? 'shrink-0 pb-[calc(env(safe-area-inset-bottom,0px)+3.85rem)] pointer-events-none relative z-10'
            : 'shrink-0 h-[9.5%] pointer-events-none relative z-10'
        }
        aria-hidden="true"
      />
    </div>
  );
}

/**
 * Renders the active Story Slide (0–11) strictly from verified ticket stats (zero fake defaults).
 */
export default function StorySlideContent({
  slideIdx,
  pal,
  stats,
  activeTickets,
  profile,
  isFullScreen = false,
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
  getBannerSrc,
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
          isFullScreen={isFullScreen}
          extraBg="wrapped-stripes"
          backdrop={
            <div className="grid grid-cols-3 gap-1.5 absolute inset-x-2 inset-y-0 opacity-20 -rotate-6 scale-110 pointer-events-none z-0">
              {Array(9)
                .fill(0)
                .map((_, i) => {
                  const t = posters[i % Math.max(1, posters.length)];
                  return t ? (
                    <MoviePoster key={i} ticket={t} customSrc={getCustomSrc(t)} fallbackSrc={getBannerSrc(t)} hideBadges compact />
                  ) : null;
                })}
            </div>
          }
        >
          <div className="relative z-10 text-center pt-1">
            <span className="inline-block px-3 py-0.5 rounded-full bg-[#1ed760] text-black font-mono-tech text-[9px] font-bold shadow-md -rotate-1">
              2026 CINEMA WRAPPED
            </span>
            <h1 className="font-display text-4xl sm:text-5xl leading-[0.86] mt-2 drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]">
              YOUR 2026
              <br />
              <span className="text-[#1ed760]">IN THE DARK.</span>
            </h1>
            <p className="font-mono-tech text-[9px] text-white/85 mt-1.5">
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
                className={`flex-1 rounded-l-2xl bg-[#1ed760] text-black p-3.5 border-2 border-black border-r-2 border-dashed shadow-hard-black-lg ${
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
                  <span>{stats.runtimeCount > 0 ? `${stats.hMovie.toFixed(1)} HRS` : `${stats.uniqueFilms} FILMS`}</span>
                </div>
              </div>
              <div
                className={`w-16 rounded-r-2xl bg-[#f8f8f6] text-black p-2 border-2 border-black border-l-0 flex flex-col justify-between items-center shadow-hard-black-lg ${
                  ticketTorn ? 'animate-tear-right' : ''
                }`}
              >
                <span className="font-mono-tech text-[7px] font-bold tracking-widest uppercase [writing-mode:vertical-rl]">
                  TEAR HERE
                </span>
                <Zap className="w-4 h-4 fill-[#ff2e93] text-[#ff2e93]" />
              </div>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onTearTicket();
              }}
              className="w-full mt-3 py-2.5 rounded-full bg-[#f8f8f6] text-black font-mono-tech text-[11px] font-bold hover:bg-[#1ed760] transition-colors shadow-lg"
            >
              RIP TICKET TO PLAY →
            </button>
          </div>

          <div className="relative z-10 grid grid-cols-4 gap-1 font-mono-tech text-[7.5px] font-bold text-center">
            {['BANNERS', 'DATES', 'FORMAT IQ', 'ARCHETYPE'].map((k) => (
              <div key={k} className="py-1 rounded-full bg-black/65 border border-white/15 text-[#1ed760]">
                {k}
              </div>
            ))}
          </div>
        </SlideShell>
      );

    // 02: MOVIE BANNERS WALL (SYMMETRIC GRID FOR 1–6 FILMS, ZERO ORPHAN HOLES, UNIFORM ALIGNMENT)
    case 1: {
      const visiblePosters = posters.slice(0, 6);
      const count = visiblePosters.length;
      const extraCount = Math.max(0, posters.length - count);
      const langCount = Object.keys(stats.langCounts).length;
      const isOddMulti = count === 3 || count === 5;
      const gridClass =
        count <= 2 ? 'grid-cols-1 max-w-[290px]' : 'grid-cols-2 w-full';
      const gridGap = count >= 5 ? 'gap-2' : 'gap-2.5';
      return (
        <SlideShell slide={pal} handle={handle} isFullScreen={isFullScreen} extraBg="wrapped-contours">
          <div className="stagger-1 shrink-0 text-center">
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.9] tracking-tight">
              YOUR <span className="text-[#c4f000] italic">2026 REEL</span>
            </h2>
            <p className="font-mono-tech text-[8.5px] text-white/80 mt-1">
              Tap any movie banner for its verified ticket stub
            </p>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden py-1 stagger-2">
            <div className={`grid ${gridClass} ${gridGap} items-stretch mx-auto`}>
              {visiblePosters.map((t, idx) => {
                const isHeroSpan = isOddMulti && idx === 0;
                const cardVariant =
                  count <= 2 || isHeroSpan || count >= 5 ? 'banner' : 'card';
                return (
                  <div
                    key={t.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectPosterTicket(t);
                    }}
                    className={`min-w-0 flex ${isHeroSpan ? 'col-span-2' : ''}`}
                  >
                    <MoviePoster
                      ticket={t}
                      customSrc={getBannerSrc(t)}
                      fallbackSrc={getCustomSrc(t)}
                      variant={cardVariant}
                      captionOutside
                      compact={count >= 5}
                      showReleaseBadge={Boolean(t.date_check)}
                      showCrown={stats.crownedEntry?.ticket?.id === t.id && stats.crownedEntry?.count >= 2}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="shrink-0 pt-1.5 pb-0.5 stagger-3">
            <div className="grid grid-cols-3 gap-2 font-mono-tech text-[8.5px] font-bold">
              <div className="h-7 px-2 rounded-full bg-black/55 border border-white/15 flex items-center justify-center whitespace-nowrap">
                {stats.uniqueFilms} FILMS
              </div>
              <div className="h-7 px-2 rounded-full bg-black/55 border border-white/15 flex items-center justify-center whitespace-nowrap">
                {stats.N} SHOWS
              </div>
              <div className="h-7 px-2 rounded-full bg-[#c4f000] text-black flex items-center justify-center truncate">
                {extraCount > 0
                  ? `+${extraCount} MORE`
                  : langCount > 0
                  ? `${langCount} LANG${langCount > 1 ? 'S' : ''}`
                  : `${stats.datedCount} DATED`}
              </div>
            </div>
          </div>
        </SlideShell>
      );
    }

    // 03: HOURS IN THE DARK
    case 2: {
      const hrs = bufferMins > 0 ? stats.hTotal : stats.hMovie;
      const hasRuntime = stats.runtimeCount > 0;
      return (
        <SlideShell slide={pal} handle={handle} isFullScreen={isFullScreen} extraBg="bg-halftone-dark">
          <div className="stagger-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#1ed760] text-black font-mono-tech text-[8px] font-bold">
              VERIFIED RUNTIME · {stats.runtimeCount}/{stats.N} FILMS
            </span>
            <div className="flex items-end gap-2 mt-1.5">
              <span className="font-display text-5xl leading-none text-[#1ed760]">
                {hasRuntime ? <AnimatedNumber value={hrs} decimals={1} /> : '—'}
              </span>
              <span className="font-display text-xl leading-none pb-1">
                HOURS
                <br />
                OFFLINE
              </span>
            </div>
            {hasRuntime && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleBuffer();
                }}
                className="mt-1.5 px-3 py-0.5 rounded-full bg-black/55 border border-[#1ed760]/60 font-mono-tech text-[8px] font-bold text-[#1ed760]"
              >
                {bufferMins === 0 ? '+ Add 22m Ads & Interval Est.' : '✓ Including +22m/show Est.'}
              </button>
            )}
          </div>

          <div className="space-y-1.5 my-auto stagger-2">
            {[
              { label: 'DOMESTIC FLIGHTS', val: hasRuntime ? `${(hrs / 2.4).toFixed(1)}×` : '—', sub: 'Airplane mode willingly ON' },
              { label: 'FULL MARATHONS', val: hasRuntime ? `${(hrs / 4.2).toFixed(1)}×` : '—', sub: 'Zero cardio, 100% Dolby' },
              { label: 'SLEEP CYCLES', val: hasRuntime ? `${(hrs / 7.5).toFixed(1)}×` : '—', sub: 'Dreaming in 4K Laser' },
            ].map((row) => (
              <div
                key={row.label}
                className="rounded-2xl bg-white/[0.07] backdrop-blur-sm border border-white/15 p-2.5 flex items-center justify-between"
              >
                <div>
                  <div className="font-mono-tech text-[8.5px] text-[#1ed760] font-bold">{row.label}</div>
                  <div className="font-mono-tech text-[8px] opacity-80">{row.sub}</div>
                </div>
                <div className="font-display text-2xl leading-none">{row.val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 stagger-3">
            {stats.longestFilm && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPosterTicket(stats.longestFilm);
                }}
                className="rounded-xl bg-black/50 p-1.5 border border-white/15 flex items-center gap-2 cursor-pointer"
              >
                <div className="w-9 shrink-0">
                  <MoviePoster ticket={stats.longestFilm} customSrc={getCustomSrc(stats.longestFilm)} fallbackSrc={getBannerSrc(stats.longestFilm)} hideBadges compact />
                </div>
                <div className="min-w-0 font-mono-tech text-[8px]">
                  <div className="text-[#1ed760] font-bold">LONGEST</div>
                  <div className="font-bold truncate">{stats.longestFilm.runtime_mins}m</div>
                  <div className="truncate opacity-75">{stats.longestFilm.title}</div>
                </div>
              </div>
            )}
            {stats.shortestFilm && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPosterTicket(stats.shortestFilm);
                }}
                className="rounded-xl bg-black/50 p-1.5 border border-white/15 flex items-center gap-2 cursor-pointer"
              >
                <div className="w-9 shrink-0">
                  <MoviePoster ticket={stats.shortestFilm} customSrc={getCustomSrc(stats.shortestFilm)} fallbackSrc={getBannerSrc(stats.shortestFilm)} hideBadges compact />
                </div>
                <div className="min-w-0 font-mono-tech text-[8px]">
                  <div className="text-[#ff2e93] font-bold">QUICKEST</div>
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
        <SlideShell slide={pal} handle={handle} isFullScreen={isFullScreen} extraBg="bg-hazard">
          <div className="text-black stagger-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-black text-[#1ed760] font-mono-tech text-[8px] font-bold">
              DAMAGE REPORT
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.9] mt-1">THE RECEIPT DROP</h2>
          </div>

          <div className="rounded-2xl bg-[#f8f8f6] text-black border-2 border-black shadow-hard-black-lg p-3.5 font-mono-tech text-[9.5px] my-auto stagger-2 relative">
            <div className="text-center border-b-2 border-dashed border-black/25 pb-1.5 mb-2">
              <div className="font-display text-base tracking-wider">TICKETWRAPPED CINEMA</div>
              <div className="text-[7.5px] opacity-70">
                {splitMode === 'share' ? 'MY SEAT SHARE' : 'FULL BILL'} • {stats.pricedCount}/{stats.N} PRICED
              </div>
            </div>
            {stats.pricedCount === 0 ? (
              <div className="py-5 text-center text-[9.5px] text-black/65">
                No visible prices on uploaded screenshots. Add prices in Tickets tab to compute spend.
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span>TOTAL SPEND</span>
                    <strong className={hideMoney ? 'bg-black text-[#1ed760] px-1.5 rounded' : ''}>
                      {hideMoney ? 'REDACTED FLEX' : formatMoney(stats.totalSpend, stats.currency)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>AVG / SEAT</span>
                    <strong>{hideMoney ? '••••' : formatMoney(stats.avgPerSeat, stats.currency)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>APP TAX (FEES)</span>
                    <strong className="text-[#ff5714]">
                      {hideMoney
                        ? '••••'
                        : `${formatMoney(stats.totalFees, stats.currency)} (${stats.feePercent.toFixed(1)}%)`}
                    </strong>
                  </div>
                </div>
                <div className="mt-2.5 p-2 rounded-xl bg-black text-[#1ed760] flex justify-between items-center font-bold">
                  <span className="text-[8.5px]">COST / HR ESCAPISM</span>
                  <span className="font-display text-lg leading-none">
                    {hideMoney ? 'FLEX' : stats.costPerHour > 0 ? formatMoney(stats.costPerHour, stats.currency) : '—'}
                  </span>
                </div>
                <div className="mt-2">
                  <div className="flex justify-between text-[7.5px] font-bold mb-0.5">
                    <span>BOOKING APP DONATION</span>
                    <span>{hideMoney ? '••%' : `${stats.feePercent.toFixed(1)}%`}</span>
                  </div>
                  <div className="h-2 rounded-full bg-black/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#ff2e93] animate-bar-grow"
                      style={{ width: `${Math.min(100, stats.feePercent * 3.5)}%` }}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 stagger-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleSplitMode();
              }}
              className="py-2 rounded-full bg-black text-[#1ed760] font-mono-tech text-[8.5px] font-bold"
            >
              {splitMode === 'full' ? 'Switch: My Share' : 'Switch: Full Bill'}
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleHideMoney();
              }}
              className="py-2 rounded-full bg-[#ff2e93] text-white font-mono-tech text-[8.5px] font-bold"
            >
              {hideMoney ? 'Show Amounts' : 'Hide Money Mode'}
            </button>
          </div>
        </SlideShell>
      );

    // 05: FORMAT HUNTER INDEX (STRICTLY FROM PRINTED FORMAT TAGS)
    case 4: {
      const fhiVal = stats.hasFormatData ? stats.fhi : 0;
      const stdPct = stats.formatKnownCount
        ? Math.round(((stats.tierCounts['Standard 2D'] || 0) / stats.formatKnownCount) * 100)
        : null;
      return (
        <SlideShell slide={pal} handle={handle} isFullScreen={isFullScreen} extraBg="bg-blueprint">
          <div className="stagger-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#00f0ff] text-black font-mono-tech text-[8px] font-bold">
              SPEC CHECK · FORMAT IQ
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.88] mt-1">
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
                  stroke="#00f0ff"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray="236"
                  strokeDashoffset={236 - (236 * fhiVal) / 100}
                  style={{ transition: 'stroke-dashoffset 0.9s ease' }}
                />
                <text
                  x="90"
                  y="72"
                  textAnchor="middle"
                  fill="#00f0ff"
                  fontSize="38"
                  fontWeight="900"
                  fontFamily="Archivo Black, Impact, sans-serif"
                >
                  {stats.hasFormatData ? stats.fhi : '—'}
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
              <span className="font-mono-tech text-[8.5px] text-[#00f0ff] font-bold mt-1">
                TOP: {stats.topFormat || 'Not Printed'}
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
                <MoviePoster
                  ticket={stats.topFormatTicket}
                  compact
                  customSrc={getCustomSrc(stats.topFormatTicket)}
                  fallbackSrc={getBannerSrc(stats.topFormatTicket)}
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5 stagger-3">
            <div className="space-y-1 font-mono-tech text-[8.5px]">
              {Object.entries(stats.tierCounts).map(([tier, c]) => (
                <div key={tier} className="flex items-center gap-2">
                  <span className="w-24 truncate opacity-90">{tier}</span>
                  <div className="flex-1 h-2 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#00f0ff] animate-bar-grow"
                      style={{ width: `${stats.formatKnownCount ? (c / stats.formatKnownCount) * 100 : 0}%` }}
                    />
                  </div>
                  <span className="w-4 text-right font-bold">{c}</span>
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-black/55 border border-[#00f0ff]/35 p-2 font-mono-tech text-[8.5px] flex justify-between">
              <span>STANDARD 2D SHARE</span>
              <strong className="text-[#00f0ff]">{stdPct !== null ? `${stdPct}%` : '—'}</strong>
            </div>
          </div>
        </SlideShell>
      );
    }

    // 06: RELEASE RADAR & DATE CROSS-CHECK
    case 5: {
      const fastest = stats.fastestCatch;
      return (
        <SlideShell slide={pal} handle={handle} isFullScreen={isFullScreen} extraBg="wrapped-stripes">
          <div className="stagger-1 text-black">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black text-[#ffd60a] font-mono-tech text-[8px] font-bold">
              <CalendarCheck2 className="w-3 h-3" /> RELEASE DATE CROSS-CHECK
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.88] mt-1">
              {stats.fdfsCount > 0 ? 'SPOILER-PROOF.' : 'RELEASE RADAR'}
            </h2>
          </div>

          {/* Fastest Catch Widescreen Banner */}
          {fastest?.ticket ? (
            <div
              onClick={(e) => {
                e.stopPropagation();
                onSelectPosterTicket(fastest.ticket);
              }}
              className="my-auto space-y-2 stagger-2 cursor-pointer"
            >
              <MoviePoster
                ticket={fastest.ticket}
                customSrc={getBannerSrc(fastest.ticket)}
                fallbackSrc={getCustomSrc(fastest.ticket)}
                variant="banner"
                showReleaseBadge
              />
              <div className="rounded-2xl bg-black text-white p-2.5 font-mono-tech text-[8.5px] space-y-1 shadow-lg">
                <div className="flex justify-between items-center">
                  <span className="text-[#ffd60a] font-bold">FASTEST CATCH</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#1ed760] text-black font-bold text-[7.5px]">
                    {fastest.dateCheck.shortLabel}
                  </span>
                </div>
                <div className="flex justify-between text-white/80">
                  <span>Released: {formatShortDate(fastest.ticket.release_date)}</span>
                  <span>Watched: {formatShortDate(fastest.ticket.show_date)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="my-auto rounded-2xl bg-black/80 text-white p-4 text-center font-mono-tech text-[9px] space-y-1 stagger-2">
              <div className="font-display text-lg text-[#ffd60a]">DATES CROSS-CHECKED</div>
              <div className="opacity-80">
                {stats.datedCount}/{stats.N} tickets have verified show dates. Tap "Fetch Posters" in Tickets to sync release dates.
              </div>
            </div>
          )}

          <div className="space-y-1.5 stagger-3">
            <div className="grid grid-cols-3 gap-1.5 font-mono-tech text-center">
              <div className="rounded-xl bg-black text-white p-2">
                <div className="text-[7px] text-[#ffd60a] font-bold">CINEMA AGE</div>
                <div className="font-display text-xl leading-none mt-0.5">
                  {stats.cinemaAge !== null ? <AnimatedNumber value={stats.cinemaAge} /> : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-black text-white p-2">
                <div className="text-[7px] text-[#1ed760] font-bold">FDFS / WKND</div>
                <div className="font-display text-xl leading-none mt-0.5">
                  {stats.hasOpeningData ? `${stats.dna.U}%` : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-black text-white p-2">
                <div className="text-[7px] text-[#00f0ff] font-bold">AVG DELAY</div>
                <div className="font-display text-xl leading-none mt-0.5">
                  {stats.avgDaysAfterRelease !== null ? `${stats.avgDaysAfterRelease}d` : '—'}
                </div>
              </div>
            </div>
            {stats.dateMismatchCount > 0 && (
              <div className="rounded-xl bg-black text-[#ff2e93] px-2.5 py-1.5 font-mono-tech text-[8px] font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {stats.dateMismatchCount} ticket date outside release window — verify in Tickets
              </div>
            )}
          </div>
        </SlideShell>
      );
    }

    // 07: CINEMA TERRITORY & SEAT MAP
    case 6: {
      const soloPct = stats.seatCountKnown > 0
        ? Math.round((stats.soloCount / stats.seatCountKnown) * 100)
        : null;
      const zoneIdx = !stats.topZone
        ? -1
        : stats.topZone.includes('Front')
        ? 1
        : stats.topZone.includes('Middle')
        ? 4
        : 7;
      return (
        <SlideShell slide={pal} handle={handle} isFullScreen={isFullScreen} extraBg="bg-halftone-dark">
          <div className="stagger-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#1ed760] text-black font-mono-tech text-[8px] font-bold">
              SECOND LIVING ROOM
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.88] mt-1 truncate">
              {stats.topVenue?.name || 'No Venue Detected'}
            </h2>
            <p className="font-mono-tech text-[8.5px] text-[#1ed760] mt-0.5">
              {stats.topVenue
                ? `${stats.topVenue.count} visit${stats.topVenue.count > 1 ? 's' : ''} · honestly should pay rent here`
                : 'Add cinema names in Tickets tab'}
            </p>
          </div>

          <div className="rounded-2xl bg-black/50 p-3 border border-[#1ed760]/35 my-auto stagger-2">
            <div className="h-1.5 w-4/5 mx-auto bg-gradient-to-r from-transparent via-[#1ed760] to-transparent rounded-full mb-1" />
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
                        const hit =
                          zoneIdx >= 0 && (ri === zoneIdx || ri === zoneIdx - 1) && (ci === 4 || ci === 5);
                        return (
                          <div
                            key={ci}
                            className={`h-2 rounded-[3px] ${hit ? 'bg-[#1ed760] animate-pulse-seat' : 'bg-white/15'}`}
                          />
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
            <div className="text-center font-mono-tech text-[8.5px] font-bold text-[#1ed760] mt-2">
              {stats.topZone ? stats.topZone.toUpperCase() : 'NO SEAT IDS ON TICKETS'}
            </div>
          </div>

          <div className="space-y-1.5 stagger-3 font-mono-tech text-[8.5px]">
            {soloPct !== null ? (
              <>
                <div className="flex justify-between">
                  <span>SOLO MISSIONS ({soloPct}%)</span>
                  <span>SQUAD ({100 - soloPct}%)</span>
                </div>
                <div className="h-2.5 rounded-full bg-white/15 flex overflow-hidden">
                  <div className="h-full bg-[#1ed760] animate-bar-grow" style={{ width: `${soloPct}%` }} />
                  <div className="h-full bg-[#ff2e93]" style={{ width: `${100 - soloPct}%` }} />
                </div>
              </>
            ) : (
              <div className="text-center text-white/70 py-1 rounded-xl bg-black/40 border border-white/10">
                Seat counts not printed on tickets
              </div>
            )}
            <div className="text-center opacity-75">
              {stats.venueCount} unique cinema{stats.venueCount === 1 ? '' : 's'} verified in 2026
            </div>
          </div>
        </SlideShell>
      );
    }

    // 08: TIME MACHINE
    case 7: {
      const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
      const fullMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const maxM = Math.max(0, ...stats.monthCounts);
      const peakIdx = maxM > 0 ? stats.monthCounts.indexOf(maxM) : -1;
      return (
        <SlideShell slide={pal} handle={handle} isFullScreen={isFullScreen} extraBg="bg-halftone-dark">
          <div className="stagger-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#ff5714] text-black font-mono-tech text-[8px] font-bold">
              SCHEDULE PERSONA · {stats.datedCount}/{stats.N} DATED
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.88] mt-1">
              {stats.schedulePersona.toUpperCase()}
            </h2>
          </div>

          <div className="rounded-2xl bg-black/45 border border-white/15 p-3 my-auto stagger-2">
            <div className="font-mono-tech text-[7.5px] text-[#ff5714] font-bold mb-1.5">
              2026 MONTHLY HEATWAVE (TAP ANY BAR)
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
                    className={`w-full rounded-t-md transition-all ${
                      selectedMonthIdx === i || (selectedMonthIdx === null && i === peakIdx)
                        ? 'bg-[#1ed760]'
                        : 'bg-[#ff5714]/80'
                    }`}
                    style={{ height: `${c && maxM > 0 ? Math.max(14, (c / maxM) * 100) : 5}%` }}
                  />
                  <span className="font-mono-tech text-[6.5px] mt-1 opacity-80">{months[i]}</span>
                </button>
              ))}
            </div>
            <div className="font-mono-tech text-[8.5px] text-center mt-2 text-[#1ed760]">
              {selectedMonthIdx !== null
                ? `${fullMonths[selectedMonthIdx]}: ${stats.monthCounts[selectedMonthIdx]} screening(s)`
                : peakIdx >= 0
                ? `Peak Month: ${fullMonths[peakIdx]} (${maxM} screening${maxM > 1 ? 's' : ''})`
                : 'No verified show dates yet'}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 font-mono-tech text-[8.5px] stagger-3">
            <div className="rounded-xl bg-black/50 p-2.5 border border-white/15">
              <div className="text-[#ff5714] font-bold">LATE NIGHT (9PM+)</div>
              <div className="font-display text-xl leading-none mt-0.5">
                {stats.hasTimeData ? `${stats.dna.L}%` : '—'}
              </div>
            </div>
            <div className="rounded-xl bg-black/50 p-2.5 border border-white/15">
              <div className="text-[#1ed760] font-bold">OFF-PEAK NINJA</div>
              <div className="font-display text-xl leading-none mt-0.5">
                {stats.datedCount > 0 ? `${stats.dna.S}%` : '—'}
              </div>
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
        <SlideShell slide={pal} handle={handle} isFullScreen={isFullScreen} extraBg="wrapped-stripes">
          <div className="stagger-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#c4f000] text-black font-mono-tech text-[8px] font-bold">
              CINEMA AURA
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.88] mt-1">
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
                  transform: `translateX(${[-46, 0, 46][i]}px) rotate(${[-8, 0, 8][i]}deg)`,
                  zIndex: i === 1 ? 15 : 5,
                }}
              >
                <MoviePoster ticket={t} customSrc={getCustomSrc(t)} fallbackSrc={getBannerSrc(t)} compact hideBadges={i !== 1} />
              </div>
            ))}
          </div>

          <div className="space-y-1.5 stagger-3">
            <div className="flex flex-wrap gap-1">
              {topGenres.map(([g, c]) => (
                <span
                  key={g}
                  className="px-2 py-0.5 rounded-full bg-[#f8f8f6] text-black font-mono-tech text-[8px] font-bold"
                >
                  {g} · {c}
                </span>
              ))}
              {topLangs.map(([l, c]) => (
                <span
                  key={l}
                  className="px-2 py-0.5 rounded-full bg-[#c4f000] text-black font-mono-tech text-[8px] font-bold"
                >
                  {l} · {c}
                </span>
              ))}
            </div>
            <div className="rounded-xl bg-black/50 p-2 border border-white/15 font-mono-tech text-[8.5px] flex justify-between">
              <span>SHANNON DIVERSITY IQ</span>
              <strong className="text-[#c4f000]">{stats.dna.D}/100</strong>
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
          desc: 'Unlock more verified trophies next year',
          color: '#27272a',
          rot: 0,
        });
      }
      return (
        <SlideShell slide={pal} handle={handle} isFullScreen={isFullScreen} extraBg="bg-halftone-dark">
          <div className="stagger-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#ff2e93] text-white font-mono-tech text-[8px] font-bold">
              VERIFIED ACHIEVEMENTS
            </span>
            <h2 className="font-display text-2xl sm:text-3xl leading-[0.88] mt-1 text-[#ffd60a]">
              TROPHY CASE
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2 my-auto">
            {slots.map((b, i) => (
              <div
                key={`${b.title}-${i}`}
                className={
                  b.locked
                    ? 'rounded-2xl p-2.5 border border-dashed border-white/20 bg-white/5 text-white/45 flex flex-col justify-between min-h-[72px]'
                    : 'animate-stamp rounded-2xl p-2.5 border-2 border-black shadow-hard-black flex flex-col justify-between min-h-[72px]'
                }
                style={
                  b.locked
                    ? {}
                    : {
                        backgroundColor: b.color,
                        color: ['#1e40ff', '#8338ec', '#ff2e93'].includes(b.color) ? '#fff' : '#09090b',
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
          <div className="text-center font-mono-tech text-[8.5px] text-white/65">
            {Math.min(6, stats.badges.length)} of 6 stamps unlocked in 2026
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
          isFullScreen={isFullScreen}
          backdrop={
            <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
              {Array(18)
                .fill(0)
                .map((_, i) => (
                  <div
                    key={i}
                    className="absolute w-2 h-2 rounded-full"
                    style={{
                      left: `${(i * 5.8) % 96}%`,
                      top: '-10px',
                      backgroundColor: ['#1ed760', '#ff2e93', '#00f0ff', '#ffd60a'][i % 4],
                      animation: `confettiFall ${2.6 + (i % 4) * 0.4}s linear ${i * 0.07}s 1 forwards`,
                    }}
                  />
                ))}
            </div>
          }
        >
          <div className="text-center stagger-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#ff2e93] text-white font-mono-tech text-[8px] font-bold">
              #TW-2026-{String(stats.fhi).padStart(2, '0')}
              {String(stats.cinemaAge || 0).padStart(2, '0')}
            </span>
            <h2
              className="font-display text-2xl leading-[0.88] mt-1.5 uppercase"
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
            className="my-auto p-2 bg-gradient-to-br from-white/15 via-white/5 to-transparent border border-white/20 rounded-2xl transition-transform duration-150"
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
            className="w-full py-2.5 rounded-full bg-[#1ed760] text-black font-mono-tech text-[10px] font-bold flex items-center justify-center gap-1.5 shadow-lg"
          >
            <Share2 className="w-3.5 h-3.5" /> Share Collector Card
          </button>
        </SlideShell>
      );

    // 12: VIRAL BILLBOARD FINALE
    case 11:
    default:
      return (
        <SlideShell slide={pal} handle={handle} isFullScreen={isFullScreen} extraBg="bg-halftone-dark">
          <div className="grid grid-cols-4 gap-1.5 stagger-1">
            {posters.slice(0, 4).map((t) => (
              <MoviePoster key={t.id} ticket={t} customSrc={getCustomSrc(t)} fallbackSrc={getBannerSrc(t)} hideBadges compact />
            ))}
          </div>

          <div className="my-auto space-y-2 stagger-2">
            <div className="text-center">
              <h2 className="font-display text-2xl leading-[0.88]">
                MY <span className="text-[#1ed760]">2026</span> AT THE MOVIES
              </h2>
              <div className="font-mono-tech text-[9px] text-[#ff2e93] font-bold mt-0.5 uppercase">
                {stats.winningArchetype.name}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 font-mono-tech text-center">
              <div className="rounded-xl bg-white/10 p-2 border border-white/15">
                <div className="text-[7px] opacity-70">SHOWS</div>
                <div className="font-display text-lg leading-none mt-0.5">{stats.N}</div>
              </div>
              <div className="rounded-xl bg-[#1ed760] text-black p-2">
                <div className="text-[7px] font-bold">HOURS</div>
                <div className="font-display text-lg leading-none mt-0.5">
                  {stats.runtimeCount > 0 ? stats.hMovie.toFixed(1) : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-white/10 p-2 border border-white/15">
                <div className="text-[7px] opacity-70">FORMAT IQ</div>
                <div className="font-display text-lg leading-none mt-0.5">{stats.fhi}</div>
              </div>
            </div>

            <div className="rounded-xl bg-[#f8f8f6] text-black p-2 font-mono-tech text-[8.5px] text-center italic font-bold truncate">
              "{profile.hotTake || 'Best seat in the house is non-negotiable.'}"
            </div>

            <div className="bg-gradient-to-r from-[#ff2e93] to-[#ff5714] text-white p-2 rounded-full flex items-center justify-between px-3 font-mono-tech text-[8.5px] font-bold">
              <span>ADD YOURS</span>
              <span className="bg-black/30 px-2 py-0.5 rounded-full">Tag a Movie Buff →</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 stagger-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenShareSlide(11);
              }}
              className="py-2.5 rounded-full bg-[#1ed760] text-black font-mono-tech text-[9.5px] font-bold flex items-center justify-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> Save PNG
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenShareAll();
              }}
              className="py-2.5 rounded-full bg-[#ff2e93] text-white font-mono-tech text-[9.5px] font-bold flex items-center justify-center gap-1"
            >
              <Layers className="w-3.5 h-3.5" /> Pick Slides
            </button>
          </div>
        </SlideShell>
      );
  }
}

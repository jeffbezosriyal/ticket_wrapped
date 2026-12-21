import React, { useEffect, useRef, useState } from 'react';
import {
  Ticket,
  ChevronLeft,
  ChevronRight,
  Share2,
  Layers,
  Play,
  Pause,
  AlertTriangle,
  Maximize2,
  X,
} from 'lucide-react';
import { SLIDE_META } from '../data/constants.js';
import { sfx } from '../utils/audio.js';
import { formatMoney } from '../utils/formatters.js';
import StoryChromeOverlay from './StoryChromeOverlay.jsx';
import StorySlideContent from './StorySlides.jsx';

/**
 * Mobile-first Story Deck with automatic Full-Screen mode, clean exit controls
 * (top-right Exit pill, swipe-down dismiss, Escape key), and zero emoji-bar clutter.
 */
export default function WrappedDeck({
  stats,
  activeTickets,
  slideIdx,
  onGoSlide,
  profile,
  onChangeProfile,
  bufferMins,
  onToggleBuffer,
  splitMode,
  onToggleSplitMode,
  hideMoney,
  onToggleHideMoney,
  getCustomSrc,
  getBannerSrc,
  onSelectPosterTicket,
  onOpenShareSlide,
  onOpenShareAll,
  onGoUpload,
  isFullScreen = false,
  onEnterFullScreen,
  onExitFullScreen,
}) {
  const touchStartRef = useRef(null);
  const prevSlideRef = useRef(slideIdx);
  const [slideDir, setSlideDir] = useState('next');
  const [dragY, setDragY] = useState(0);

  useEffect(() => {
    if (slideIdx !== prevSlideRef.current) {
      setSlideDir(slideIdx > prevSlideRef.current ? 'next' : 'prev');
      prevSlideRef.current = slideIdx;
    }
  }, [slideIdx]);
  const [ticketTorn, setTicketTorn] = useState(false);
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [stageOverlay, setStageOverlay] = useState('off'); // 'off' | 'ig' | 'snap'
  const [autoPlay, setAutoPlay] = useState(true);
  const [holdingPause, setHoldingPause] = useState(false);

  const isRunning = autoPlay && !holdingPause && slideIdx > 0 && slideIdx < SLIDE_META.length - 1;

  // Auto-advance every 7s (paused on Cold Open and Finale, or while holding/paused)
  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = setTimeout(() => {
      onGoSlide(slideIdx + 1);
    }, 7000);
    return () => clearTimeout(timer);
  }, [isRunning, slideIdx, onGoSlide]);

  useEffect(() => {
    setDragY(0);
  }, [isFullScreen]);

  const handleTearTicket = () => {
    if (ticketTorn) return;
    setTicketTorn(true);
    sfx.playTear();
    setTimeout(() => {
      onGoSlide(1);
      setTicketTorn(false);
    }, 520);
  };

  if (stats.N === 0) {
    return (
      <div className="max-w-md mx-auto text-center py-20 space-y-4">
        <Ticket className="w-12 h-12 mx-auto text-[#1ed760]" />
        <h2 className="font-display text-3xl">NO TICKETS YET</h2>
        <p className="font-mono-tech text-xs text-white/70">
          Upload your ticket screenshots to generate your Wrapped.
        </p>
        <div className="flex justify-center font-mono-tech text-xs font-bold">
          <button onClick={onGoUpload} className="px-5 py-2.5 rounded-full disco-pill text-black">
            Upload Tickets
          </button>
        </div>
      </div>
    );
  }

  const pal = SLIDE_META[slideIdx] || SLIDE_META[0];

  const handleTouchStart = (e) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
    setHoldingPause(true);
  };

  const handleTouchMove = (e) => {
    if (!isFullScreen || !touchStartRef.current) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    if (dy > 12 && dy > Math.abs(dx) * 1.2) {
      setDragY(Math.min(180, dy));
    }
  };

  const handleTouchEnd = (e) => {
    setHoldingPause(false);
    if (!touchStartRef.current) {
      setDragY(0);
      return;
    }
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (isFullScreen && dy > 95 && dy > Math.abs(dx) * 1.35) {
      setDragY(0);
      onExitFullScreen?.();
      return;
    }
    setDragY(0);

    if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) onGoSlide(slideIdx + 1);
      else onGoSlide(slideIdx - 1);
    }
  };

  const handleStageClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < rect.width * 0.24) onGoSlide(slideIdx - 1);
    else if (x > rect.width * 0.76) onGoSlide(slideIdx + 1);
  };

  const storyStage = (
    <div
      className={
        isFullScreen
          ? 'relative w-full h-[100dvh] sm:h-[92dvh] sm:max-h-[880px] sm:w-auto sm:aspect-[9/16] sm:rounded-[30px] overflow-hidden sm:border sm:border-white/20 shadow-[0_24px_80px_rgba(0,0,0,0.85)] select-none'
          : 'relative w-full max-w-[360px] aspect-[9/16] rounded-[28px] overflow-hidden border border-white/20 shadow-[0_24px_70px_rgba(0,0,0,0.75)] select-none'
      }
      style={{
        backgroundColor: pal.bg,
        color: pal.fg,
        transition:
          dragY > 0
            ? 'none'
            : 'background-color 480ms cubic-bezier(0.22, 1, 0.36, 1), color 320ms ease, transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
        transform: isFullScreen && dragY > 0 ? `translateY(${dragY}px) scale(${1 - dragY / 1400})` : undefined,
        opacity: isFullScreen && dragY > 0 ? Math.max(0.55, 1 - dragY / 320) : 1,
      }}
      onPointerDown={() => setHoldingPause(true)}
      onPointerUp={() => setHoldingPause(false)}
      onPointerLeave={() => setHoldingPause(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onClick={handleStageClick}
    >
      {/* Top Story Progress Bars + Full-Screen Controls */}
      {(stageOverlay === 'off' || isFullScreen) && (
        <div
          className={`absolute inset-x-0 top-0 z-50 px-3.5 ${
            isFullScreen ? 'pt-[max(0.75rem,env(safe-area-inset-top))]' : 'pt-3'
          }`}
        >
          {isFullScreen && (
            <div className="w-10 h-1 rounded-full bg-white/35 mx-auto mb-2 sm:hidden" aria-hidden="true" />
          )}

          <div className="flex gap-1">
            {SLIDE_META.map((s) => (
              <button
                key={s.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onGoSlide(s.id);
                }}
                className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden"
                aria-label={`Slide ${s.num}`}
              >
                {s.id < slideIdx && <div className="h-full w-full bg-white rounded-full" />}
                {s.id === slideIdx && (
                  <div
                    key={`${slideIdx}-${autoPlay}`}
                    className={`h-full bg-white rounded-full ${isRunning ? 'animate-story-progress' : 'w-full'}`}
                    style={holdingPause ? { animationPlayState: 'paused' } : {}}
                  />
                )}
              </button>
            ))}
          </div>

          {/* Full-screen always-visible Exit + Pause/Play bar */}
          {isFullScreen && (
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setAutoPlay((v) => !v);
                  }}
                  className="h-9 px-3 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white font-mono-tech text-[10px] font-bold flex items-center gap-1.5"
                  aria-label={autoPlay ? 'Pause stories' : 'Play stories'}
                >
                  {autoPlay ? (
                    <Pause className="w-3.5 h-3.5 text-[#1ed760]" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-[#1ed760]" />
                  )}
                  <span>{autoPlay ? 'Playing' : 'Paused'}</span>
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenShareSlide(slideIdx);
                  }}
                  className="h-9 px-3 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white font-mono-tech text-[10px] font-bold flex items-center gap-1"
                  aria-label="Share slide"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#ff2e93]" />
                  <span>Share</span>
                </button>
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onExitFullScreen?.();
                }}
                className="h-9 px-3 rounded-full bg-black/70 backdrop-blur-md border border-white/25 text-white font-mono-tech text-[10px] font-bold flex items-center gap-1.5 shadow-md"
                aria-label="Exit Full Screen"
              >
                <X className="w-3.5 h-3.5 text-[#1ed760]" />
                <span>Exit</span>
              </button>
            </div>
          )}
        </div>
      )}

      {!isFullScreen && <StoryChromeOverlay mode={stageOverlay} handle={profile.handle} showGuides={false} />}

      <div
        key={slideIdx}
        className={`h-full w-full ${slideDir === 'prev' ? 'animate-slide-prev' : 'animate-slide-next'}`}
      >
        <StorySlideContent
          slideIdx={slideIdx}
          pal={pal}
          stats={stats}
          activeTickets={activeTickets}
          profile={profile}
          isFullScreen={isFullScreen}
          bufferMins={bufferMins}
          onToggleBuffer={onToggleBuffer}
          splitMode={splitMode}
          onToggleSplitMode={onToggleSplitMode}
          hideMoney={hideMoney}
          onToggleHideMoney={onToggleHideMoney}
          ticketTorn={ticketTorn}
          onTearTicket={handleTearTicket}
          selectedMonthIdx={selectedMonthIdx}
          onSelectMonthIdx={setSelectedMonthIdx}
          tilt={tilt}
          onChangeTilt={setTilt}
          getCustomSrc={getCustomSrc}
          getBannerSrc={getBannerSrc}
          onSelectPosterTicket={onSelectPosterTicket}
          onOpenShareSlide={onOpenShareSlide}
          onOpenShareAll={onOpenShareAll}
        />
      </div>

      {/* Full-Screen Clean Bottom Navigation Bar (No Emojis) */}
      {isFullScreen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-x-0 bottom-0 z-50 px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-2 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex items-center justify-between gap-2"
        >
          <button
            onClick={() => onGoSlide(slideIdx - 1)}
            disabled={slideIdx === 0}
            className="h-10 px-3.5 rounded-full bg-black/65 border border-white/20 text-white font-mono-tech text-[10.5px] font-bold flex items-center gap-1 disabled:opacity-25"
            aria-label="Previous slide"
          >
            <ChevronLeft className="w-4 h-4" /> Prev
          </button>

          <span className="px-3 py-1.5 rounded-full bg-black/60 border border-white/15 font-mono-tech text-[10px] font-bold text-white/85">
            {pal.num} / {SLIDE_META.length}
          </span>

          <button
            onClick={() => onGoSlide(slideIdx + 1)}
            disabled={slideIdx === SLIDE_META.length - 1}
            className="h-10 px-3.5 rounded-full bg-black/65 border border-white/20 text-white font-mono-tech text-[10.5px] font-bold flex items-center gap-1 disabled:opacity-25"
            aria-label="Next slide"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );

  // Full-Screen Immersive Overlay
  if (isFullScreen) {
    return (
      <div className="fixed inset-0 z-50 h-[100dvh] w-screen bg-[#09090b] flex items-center justify-center overflow-hidden">
        <div
          className="hidden sm:block pointer-events-none absolute inset-0 opacity-35 blur-3xl scale-110 transition-colors duration-500"
          style={{
            background: `radial-gradient(circle at 30% 25%, ${pal.blob1 || pal.accent}, transparent 55%), radial-gradient(circle at 75% 75%, ${pal.blob2 || pal.bg}, transparent 55%)`,
          }}
        />
        {storyStage}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Desktop Left Jump Strip (12 slides) */}
      <aside className="hidden lg:flex lg:col-span-3 flex-col gap-2 sticky top-20">
        <div className="flex items-center justify-between px-1">
          <span className="font-mono-tech text-[10px] font-bold text-white/55 uppercase">
            2026 Story Chapters
          </span>
          <button
            onClick={() => setAutoPlay((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 font-mono-tech text-[9px] font-bold text-[#1ed760]"
          >
            {autoPlay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {autoPlay ? 'Auto' : 'Paused'}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {SLIDE_META.map((s) => (
            <button
              key={s.id}
              onClick={() => onGoSlide(s.id)}
              className={`px-3 py-2 rounded-xl border text-left font-mono-tech text-[10px] font-bold transition-colors ${
                slideIdx === s.id
                  ? 'border-transparent shadow-lg'
                  : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/10'
              }`}
              style={slideIdx === s.id ? { backgroundColor: s.accent, color: '#09090b' } : {}}
            >
              <span className="opacity-65">{s.num}</span> {s.short}
            </button>
          ))}
        </div>
      </aside>

      {/* Center 9:16 Story Stage */}
      <div className="lg:col-span-6 flex flex-col items-center gap-3">
        {storyStage}

        {/* Navigation & Full-Screen Controls */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 font-mono-tech text-[11px] font-bold">
          <button
            onClick={() => onGoSlide(slideIdx - 1)}
            disabled={slideIdx === 0}
            className="px-3 py-2 bg-white/10 hover:bg-white/15 disabled:opacity-30 rounded-full flex items-center gap-0.5 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" /> Prev
          </button>
          <button
            onClick={() => onEnterFullScreen?.()}
            className="px-3.5 py-2 rounded-full disco-pill text-black hover:brightness-105 transition-all flex items-center gap-1"
            title="View in Full Screen"
          >
            <Maximize2 className="w-3.5 h-3.5" /> Full Screen
          </button>
          <button
            onClick={() => onOpenShareSlide(slideIdx)}
            className="px-3.5 py-2 rounded-full bg-[#ff2e93] text-white hover:opacity-90 transition-opacity flex items-center gap-1"
            title="Share this slide"
          >
            <Share2 className="w-3.5 h-3.5" /> Share
          </button>
          <button
            onClick={onOpenShareAll}
            className="px-3 py-2 rounded-full bg-white/10 hover:bg-white/15 text-[#1ed760] flex items-center gap-1 transition-colors"
          >
            <Layers className="w-3.5 h-3.5" /> Pack
          </button>
          <button
            onClick={() => onGoSlide(slideIdx + 1)}
            disabled={slideIdx === SLIDE_META.length - 1}
            className="px-3 py-2 bg-white/10 hover:bg-white/15 disabled:opacity-30 rounded-full flex items-center gap-0.5 transition-colors"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Live IG / Snapchat Profile-Name Clearance Check */}
        <div className="flex items-center gap-1 font-mono-tech text-[9px] font-bold bg-white/5 border border-white/10 rounded-full p-1">
          <span className="px-2 text-white/55 uppercase">Safe Preview:</span>
          {[
            { id: 'off', label: 'Clean' },
            { id: 'ig', label: 'IG Story' },
            { id: 'snap', label: 'Snapchat' },
          ].map((opt) => (
            <button
              key={opt.id}
              onClick={() => setStageOverlay(opt.id)}
              className={`px-2.5 py-1 rounded-full transition-colors ${
                stageOverlay === opt.id ? 'bg-[#1ed760] text-black' : 'text-white/75 hover:bg-white/10'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop Right Quick-Actions & Verified Stats */}
      <aside className="lg:col-span-3 space-y-3 font-mono-tech text-xs sticky top-20">
        <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2.5">
          <div className="text-[10px] font-bold text-[#1ed760] uppercase">Personalize Story Cards</div>
          <div>
            <label className="text-[9px] text-white/60 block mb-1">YOUR @HANDLE</label>
            <input
              value={profile.handle}
              onChange={(e) => onChangeProfile({ handle: e.target.value })}
              className="w-full px-3 py-1.5 rounded-xl bg-black/60 border border-white/15 text-white text-[11px] focus:outline-none focus:border-[#1ed760]"
              placeholder="@moviebuff26"
            />
          </div>
          <div>
            <label className="text-[9px] text-white/60 block mb-1">YOUR QUOTE ABOUT CINEMA</label>
            <textarea
              rows={2}
              value={profile.hotTake}
              onChange={(e) => onChangeProfile({ hotTake: e.target.value })}
              className="w-full px-3 py-1.5 rounded-xl bg-black/60 border border-white/15 text-white text-[11px] focus:outline-none focus:border-[#1ed760]"
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2">
          <div className="text-[10px] font-bold text-[#ff2e93] uppercase">Verified Stats</div>
          <div className="flex justify-between text-[11px]">
            <span className="text-white/65">Archetype</span>
            <strong className="text-right">{stats.winningArchetype.name}</strong>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="text-white/65">Format IQ</span>
            <strong className="text-[#00f0ff]">
              {stats.hasFormatData ? `${stats.fhi}/100` : '—'}
            </strong>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="text-white/65">Verified Hours</span>
            <strong>
              {stats.runtimeCount > 0 ? `${(bufferMins > 0 ? stats.hTotal : stats.hMovie).toFixed(1)} hrs` : '—'}
            </strong>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="text-white/65">FDFS Catches</span>
            <strong className="text-[#ffd60a]">
              {stats.hasOpeningData ? `${stats.fdfsCount} / ${stats.openingEligible}` : '—'}
            </strong>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="text-white/65">Total Spend</span>
            <strong className="text-[#1ed760]">
              {hideMoney ? '••••' : stats.pricedCount > 0 ? formatMoney(stats.totalSpend, stats.currency) : '—'}
            </strong>
          </div>
          {stats.dateMismatchCount > 0 && (
            <div className="mt-2 p-2 rounded-xl bg-[#ff2e93]/15 border border-[#ff2e93]/40 text-[10px] text-[#ff2e93] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{stats.dateMismatchCount} ticket(s) outside release window — verify in Tickets</span>
            </div>
          )}
        </div>

        <button
          onClick={() => onOpenShareSlide(slideIdx)}
          className="w-full py-3 rounded-full disco-pill text-black font-bold hover:brightness-105 transition-all flex items-center justify-center gap-2"
        >
          <Share2 className="w-4 h-4" /> Open Share Studio
        </button>
      </aside>
    </div>
  );
}

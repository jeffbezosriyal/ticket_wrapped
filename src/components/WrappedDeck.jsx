import React, { useRef, useState } from 'react';
import { Ticket, ChevronLeft, ChevronRight, Share2, Layers } from 'lucide-react';
import { SLIDE_META } from '../data/constants.js';
import { sfx } from '../utils/audio.js';
import { formatMoney } from '../utils/formatters.js';
import StoryChromeOverlay from './StoryChromeOverlay.jsx';
import StorySlideContent from './StorySlides.jsx';

/**
 * Manual-only 9:16 Story Deck container flanked by desktop jump strip and
 * quick personalization/stats panel. Includes live IG/Snap overlay check.
 */
export default function WrappedDeck({
  stats,
  activeTickets,
  isDemoMode,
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
  onSelectPosterTicket,
  onOpenShareSlide,
  onOpenShareAll,
  onGoUpload,
  onLoadDemo,
}) {
  const touchStartXRef = useRef(null);
  const [ticketTorn, setTicketTorn] = useState(false);
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [stageOverlay, setStageOverlay] = useState('off'); // 'off' | 'ig' | 'snap'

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
        <Ticket className="w-12 h-12 mx-auto text-[#b8ff2c]" />
        <h2 className="font-display text-3xl">NO TICKETS YET</h2>
        <p className="font-mono-tech text-xs text-white/70">
          Upload screenshots or load the 2026 demo slate to generate your Wrapped.
        </p>
        <div className="flex justify-center gap-3 font-mono-tech text-xs font-bold">
          <button onClick={onGoUpload} className="px-4 py-2 bg-white/10 border border-white/25">
            Upload
          </button>
          <button
            onClick={onLoadDemo}
            className="px-4 py-2 bg-[#b8ff2c] text-black border-2 border-black shadow-hard-black"
          >
            Load Demo
          </button>
        </div>
      </div>
    );
  }

  const pal = SLIDE_META[slideIdx] || SLIDE_META[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Desktop Left Jump Strip (12 slides) */}
      <aside className="hidden lg:flex lg:col-span-3 flex-col gap-1.5 sticky top-20">
        <div className="font-mono-tech text-[10px] font-bold text-white/55 uppercase mb-1 px-1">
          Story Deck (Manual Only)
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {SLIDE_META.map((s) => (
            <button
              key={s.id}
              onClick={() => onGoSlide(s.id)}
              className={`px-2.5 py-2 border-2 text-left font-mono-tech text-[10px] font-bold transition-all ${
                slideIdx === s.id
                  ? 'border-black shadow-hard-black scale-[1.02]'
                  : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
              }`}
              style={slideIdx === s.id ? { backgroundColor: s.accent, color: '#09090b' } : {}}
            >
              <span className="opacity-70">{s.num}</span> {s.short}
            </button>
          ))}
        </div>
      </aside>

      {/* Center 9:16 Story Stage */}
      <div className="lg:col-span-6 flex flex-col items-center gap-3">
        <div
          className="relative w-full max-w-[348px] aspect-[9/16] rounded-2xl overflow-hidden border-2 border-white/20 shadow-2xl select-none"
          style={{ backgroundColor: pal.bg, color: pal.fg }}
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touchStartXRef.current === null) return;
            const dx = e.changedTouches[0].clientX - touchStartXRef.current;
            touchStartXRef.current = null;
            if (Math.abs(dx) > 48) {
              if (dx < 0) onGoSlide(slideIdx + 1);
              else onGoSlide(slideIdx - 1);
            }
          }}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left;
            if (x < rect.width * 0.24) onGoSlide(slideIdx - 1);
            else if (x > rect.width * 0.76) onGoSlide(slideIdx + 1);
          }}
        >
          {stageOverlay === 'off' && (
            <div className="absolute top-2.5 left-3 right-3 z-30 flex gap-1">
              {SLIDE_META.map((s) => (
                <button
                  key={s.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onGoSlide(s.id);
                  }}
                  className="h-1 flex-1 rounded-full transition-colors"
                  style={{ backgroundColor: s.id <= slideIdx ? '#fff' : 'rgba(255,255,255,0.28)' }}
                  aria-label={`Slide ${s.num}`}
                />
              ))}
            </div>
          )}

          <StoryChromeOverlay mode={stageOverlay} handle={profile.handle} showGuides={false} />

          <div key={slideIdx} className="h-full w-full animate-slide-enter">
            <StorySlideContent
              slideIdx={slideIdx}
              pal={pal}
              stats={stats}
              activeTickets={activeTickets}
              isDemoMode={isDemoMode}
              profile={profile}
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
              onSelectPosterTicket={onSelectPosterTicket}
              onOpenShareSlide={onOpenShareSlide}
              onOpenShareAll={onOpenShareAll}
            />
          </div>
        </div>

        {/* Manual Navigation Controls */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 font-mono-tech text-[11px] font-bold">
          <button
            onClick={() => onGoSlide(slideIdx - 1)}
            disabled={slideIdx === 0}
            className="px-3 py-2 bg-white/10 disabled:opacity-30 rounded-full flex items-center gap-0.5"
          >
            <ChevronLeft className="w-4 h-4" /> Prev
          </button>
          <button
            onClick={() => onOpenShareSlide(slideIdx)}
            className="px-3 py-2 bg-[#ff4d9d] text-white border-2 border-black shadow-hard-black flex items-center gap-1"
            title="Share this slide"
          >
            <Share2 className="w-3.5 h-3.5" /> Share
          </button>
          <button
            onClick={onOpenShareAll}
            className="px-3.5 py-2 bg-[#b8ff2c] text-black border-2 border-black shadow-hard-black flex items-center gap-1"
          >
            <Layers className="w-3.5 h-3.5" /> Pack
          </button>
          <button
            onClick={() => onGoSlide(slideIdx + 1)}
            disabled={slideIdx === SLIDE_META.length - 1}
            className="px-3 py-2 bg-white/10 disabled:opacity-30 rounded-full flex items-center gap-0.5"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Live IG / Snapchat Profile-Name Clearance Check */}
        <div className="flex items-center gap-1 font-mono-tech text-[9px] font-bold bg-white/5 border border-white/15 rounded-full p-1">
          <span className="px-2 text-white/60 uppercase">Safe Preview:</span>
          {[
            { id: 'off', label: 'Clean' },
            { id: 'ig', label: 'IG Story' },
            { id: 'snap', label: 'Snapchat' },
          ].map((opt) => (
            <button
              key={opt.id}
              onClick={() => setStageOverlay(opt.id)}
              className={`px-2.5 py-1 rounded-full transition-colors ${
                stageOverlay === opt.id ? 'bg-[#b8ff2c] text-black' : 'text-white/75 hover:bg-white/10'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop Right Quick-Actions & Personalization */}
      <aside className="lg:col-span-3 space-y-3 font-mono-tech text-xs sticky top-20">
        <div className="bg-white/5 border-2 border-white/15 p-3.5 space-y-2.5">
          <div className="text-[10px] font-bold text-[#b8ff2c] uppercase">Personalize Story Cards</div>
          <div>
            <label className="text-[9px] text-white/60 block mb-1">YOUR @HANDLE</label>
            <input
              value={profile.handle}
              onChange={(e) => onChangeProfile({ handle: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-black border border-white/25 text-white text-[11px] focus:outline-none focus:border-[#b8ff2c]"
              placeholder="@moviebuff26"
            />
          </div>
          <div>
            <label className="text-[9px] text-white/60 block mb-1">2026 CINEMA HOT TAKE</label>
            <textarea
              rows={2}
              value={profile.hotTake}
              onChange={(e) => onChangeProfile({ hotTake: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-black border border-white/25 text-white text-[11px] focus:outline-none focus:border-[#b8ff2c]"
            />
          </div>
        </div>

        <div className="bg-white/5 border-2 border-white/15 p-3.5 space-y-2">
          <div className="text-[10px] font-bold text-[#ff4d9d] uppercase">Quick Stats</div>
          <div className="flex justify-between text-[11px]">
            <span className="text-white/65">Archetype</span>
            <strong className="text-right">{stats.winningArchetype.name}</strong>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="text-white/65">Format IQ</span>
            <strong className="text-[#00f5ff]">{stats.fhi}/100</strong>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="text-white/65">Hours Offline</span>
            <strong>{(bufferMins > 0 ? stats.hTotal : stats.hMovie).toFixed(1)} hrs</strong>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="text-white/65">Total Spend</span>
            <strong className="text-[#b8ff2c]">
              {hideMoney ? '••••' : formatMoney(stats.totalSpend, stats.currency)}
            </strong>
          </div>
        </div>

        <button
          onClick={() => onOpenShareSlide(slideIdx)}
          className="w-full py-2.5 bg-[#b8ff2c] text-black font-bold border-2 border-black shadow-hard-black flex items-center justify-center gap-2"
        >
          <Share2 className="w-4 h-4" /> Open Share Studio
        </button>
      </aside>
    </div>
  );
}

import React from 'react';
import { Volume2, VolumeX, Heart } from 'lucide-react';
import DiscoBallMark from './DiscoBallMark.jsx';

/**
 * Clean, mobile-safe sticky top header with zero text overlap down to 320px:
 * - Desktop: balanced 3-column grid (Brand left | Tabs center | Fund & Sound right)
 * - Mobile: flex row with flex-1 min-w-0 brand + shrink-0 controls + tidy 3-segment nav below
 * - Zero hover-scaling or layout shifting.
 */
export default function Header({ activeTab, onSelectTab, ticketCount, soundOn, onToggleSound }) {
  const showTicketNav = ticketCount > 0 && activeTab !== 'processing';
  const tabs = [
    { id: 'wrapped', label: 'WRAPPED' },
    { id: 'review', label: `TICKETS (${ticketCount})` },
    { id: 'upload', label: '+ ADD' },
  ];

  return (
    <header className="sticky top-0 z-30 pt-safe bg-[#09090b]/92 backdrop-blur-xl border-b border-white/10">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-5 py-2 sm:py-2.5">
        {/* Desktop 3-column grid / Mobile flex row with guaranteed non-overlapping clearance */}
        <div className="flex items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr] gap-2 sm:gap-3 min-w-0">
          {/* Left: Brand Lockup */}
          <button
            onClick={() => onSelectTab(ticketCount > 0 ? 'wrapped' : 'upload')}
            className="flex items-center gap-2 sm:gap-2.5 text-left justify-self-start min-w-0 flex-1 md:flex-initial overflow-hidden"
          >
            <DiscoBallMark
              size={30}
              className="shrink-0 drop-shadow-[0_0_10px_rgba(30,215,96,0.38)]"
            />
            <div className="min-w-0 flex-1 overflow-hidden">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-display text-[13px] sm:text-base leading-none tracking-tight text-white truncate">
                  TICKET<span className="text-[#1ed760]">WRAPPED</span>
                </span>
                <span className="px-1.5 py-[2px] rounded-md bg-[#ffd60a]/15 border border-[#ffd60a]/35 font-mono-tech text-[7px] sm:text-[8px] font-bold text-[#ffd60a] leading-none shrink-0">
                  BETA
                </span>
              </div>
              <div className="font-mono-tech text-[7.5px] sm:text-[8px] text-white/50 tracking-wider mt-0.5 truncate">
                2026 · CINEMA EDITION
              </div>
            </div>
          </button>

          {/* Center (Desktop): Pill Navigation */}
          <div className="hidden md:flex justify-self-center">
            {showTicketNav && (
              <nav className="flex items-center gap-1 bg-white/[0.05] p-1 rounded-full border border-white/10 font-mono-tech text-[10.5px] font-bold">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => onSelectTab(tab.id)}
                    className={`px-4 py-1.5 rounded-full transition-colors whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'disco-pill text-black'
                        : 'text-white/75 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>
            )}
          </div>

          {/* Right: Fund & Feedback + Sound Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 justify-self-end shrink-0">
            {activeTab !== 'processing' && (
              <button
                onClick={() =>
                  onSelectTab(activeTab === 'support' ? (ticketCount > 0 ? 'wrapped' : 'upload') : 'support')
                }
                className={`h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-full font-mono-tech text-[9.5px] sm:text-[10px] font-bold border transition-colors flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 ${
                  activeTab === 'support'
                    ? 'bg-[#ff2e93] text-white border-[#ff2e93]'
                    : 'bg-white/[0.06] text-white/90 border-white/15 hover:bg-white/12'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'support' ? 'fill-white' : 'text-[#ff2e93]'}`} />
                <span className="hidden sm:inline">FUND & FEEDBACK</span>
                <span className="sm:hidden">FUND</span>
              </button>
            )}

            <button
              onClick={onToggleSound}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/[0.07] border border-white/12 hover:bg-white/14 transition-colors flex items-center justify-center shrink-0"
              aria-label="Toggle Sound"
            >
              {soundOn ? (
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1ed760]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white/50" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Second Row: Evenly-spaced 3-column nav bar */}
        {showTicketNav && (
          <nav className="mt-2 md:hidden grid grid-cols-3 gap-1 bg-white/[0.05] p-1 rounded-full border border-white/10 font-mono-tech text-[9.5px] font-bold">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                className={`py-1.5 px-1.5 rounded-full transition-colors text-center truncate ${
                  activeTab === tab.id
                    ? 'disco-pill text-black'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}

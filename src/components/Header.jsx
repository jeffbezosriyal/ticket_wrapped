import React from 'react';
import { Film, Sparkles, Volume2, VolumeX } from 'lucide-react';

/**
 * Sticky application navigation bar with mode tabs, quick demo trigger, and audio toggle.
 */
export default function Header({
  activeTab,
  onSelectTab,
  ticketCount,
  onLoadDemo,
  soundOn,
  onToggleSound,
}) {
  const tabs = [
    { id: 'upload', label: 'UPLOAD' },
    { id: 'review', label: `REVIEW (${ticketCount})` },
    { id: 'wrapped', label: 'WRAPPED' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#09090b]/95 backdrop-blur border-b-2 border-white/10 px-3 sm:px-5 py-2.5">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-[#b8ff2c] text-black flex items-center justify-center border-2 border-black shadow-hard-black">
            <Film className="w-4 h-4" />
          </div>
          <div>
            <div className="font-display text-base leading-none tracking-tight">
              TICKET<span className="text-[#b8ff2c]">WRAPPED</span>
            </div>
            <div className="font-mono-tech text-[8.5px] text-white/55 tracking-widest">
              2026 CINEMA EDITION
            </div>
          </div>
        </div>

        <nav className="flex items-center gap-1 font-mono-tech text-[10.5px] font-bold">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`px-3 py-1.5 border-2 transition-all ${
                activeTab === tab.id
                  ? 'bg-[#b8ff2c] text-black border-black shadow-hard-black'
                  : 'bg-white/5 text-white/80 border-white/15 hover:bg-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onLoadDemo}
            className="px-2.5 py-1.5 bg-[#ff4d9d] text-white font-mono-tech text-[10px] font-bold border-2 border-black shadow-hard-black hidden sm:flex items-center gap-1"
          >
            <Sparkles className="w-3 h-3" /> DEMO 2026
          </button>
          <button
            onClick={onToggleSound}
            className="p-2 bg-white/10 border border-white/15 hover:bg-white/20"
            aria-label="Toggle Sound"
          >
            {soundOn ? (
              <Volume2 className="w-4 h-4 text-[#b8ff2c]" />
            ) : (
              <VolumeX className="w-4 h-4 text-white/50" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

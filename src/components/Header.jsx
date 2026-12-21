import React from 'react';
import { Film, Volume2, VolumeX } from 'lucide-react';

/**
 * Sticky nav. Tabs appear only once the user has tickets and is not mid-processing.
 */
export default function Header({ activeTab, onSelectTab, ticketCount, soundOn, onToggleSound }) {
  const showNav = ticketCount > 0 && activeTab !== 'processing';
  const tabs = [
    { id: 'wrapped', label: 'WRAPPED' },
    { id: 'review', label: `EDIT TICKETS (${ticketCount})` },
    { id: 'upload', label: '+ ADD MORE' },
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

        {showNav && (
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
        )}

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
    </header>
  );
}

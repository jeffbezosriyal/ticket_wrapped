import React from 'react';

/**
 * Simulates Instagram Stories or Snapchat profile headers and reply bars
 * so creators can verify zero content overlap before posting.
 */
export default function StoryChromeOverlay({ mode, handle = '@moviebuff26', showGuides = false }) {
  if (!mode || mode === 'off') return null;
  const display = (handle || 'moviebuff26').replace(/^@/, '');
  const isIG = mode === 'ig';

  return (
    <div className="absolute inset-0 pointer-events-none z-40 flex flex-col justify-between">
      {/* Top 15.4% danger zone (matches 295px / 1920px) */}
      <div
        className={`relative h-[15.4%] w-full px-3 pt-2 pb-2 flex flex-col justify-start gap-2 ${
          showGuides
            ? 'bg-[#ff4d9d]/20 border-b-2 border-dashed border-[#ff4d9d]'
            : 'bg-gradient-to-b from-black/70 via-black/35 to-transparent'
        }`}
      >
        <div className="flex gap-1">
          {[0, 1, 2, 3].map((seg) => (
            <div key={seg} className="h-[2px] flex-1 rounded-full bg-white/35 overflow-hidden">
              {seg < 2 && <div className="h-full bg-white w-full" />}
              {seg === 2 && <div className="h-full bg-white w-1/2" />}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-[10px] font-bold border ${
                isIG
                  ? 'bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] border-white'
                  : 'bg-[#FFFC00] text-black border-black'
              }`}
            >
              {(display[0] || 'M').toUpperCase()}
            </div>
            <div className="flex items-baseline gap-1.5 min-w-0 leading-none">
              <span className="text-[11px] font-bold truncate drop-shadow">{display}</span>
              <span className="text-[9px] text-white/75 shrink-0">{isIG ? '2m' : '2m ago'}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-bold text-white/90 shrink-0">
            <span>•••</span>
            <span>✕</span>
          </div>
        </div>

        {showGuides && (
          <span className="absolute bottom-0.5 right-2 font-mono-tech text-[7px] font-bold uppercase text-[#ff4d9d]">
            {isIG ? 'IG Top Zone (15.4%)' : 'Snap Top Zone (15.4%)'}
          </span>
        )}
      </div>

      {/* Bottom 14.1% danger zone (matches 270px / 1920px) */}
      <div
        className={`relative h-[14.1%] w-full px-3 pb-3 flex flex-col justify-end ${
          showGuides
            ? 'bg-[#ff4d9d]/20 border-t-2 border-dashed border-[#ff4d9d]'
            : 'bg-gradient-to-t from-black/70 via-black/35 to-transparent'
        }`}
      >
        {showGuides && (
          <span className="absolute top-0.5 right-2 font-mono-tech text-[7px] font-bold uppercase text-[#ff4d9d]">
            {isIG ? 'IG Reply Bar (14.1%)' : 'Snap Chat Bar (14.1%)'}
          </span>
        )}
        <div className="flex items-center gap-2 text-white">
          <div className="flex-1 h-7 rounded-full border border-white/60 bg-black/25 backdrop-blur-sm px-3 flex items-center text-[10px] text-white/85">
            {isIG ? 'Send message' : 'Send a chat'}
          </div>
          {isIG ? (
            <div className="flex items-center gap-2 text-[12px]">
              <span>♡</span>
              <span>➤</span>
            </div>
          ) : (
            <div className="px-2 py-1 rounded-full bg-white/20 text-[9px] font-bold">Reply</div>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useId } from 'react';
import { getPosterPalette, getPrimaryFormatLabel, hashStr } from '../utils/formatters.js';

/**
 * Renders a crisp 2:3 movie poster using either a user-uploaded custom image
 * or a deterministic procedural inline SVG motif matching the Canvas exporter.
 */
export default function MoviePoster({ ticket, customSrc = null, showCrown = false }) {
  const gradId = useId();
  const title = ticket?.title || 'Untitled';
  const pal = getPosterPalette(title);
  const fmt = getPrimaryFormatLabel(ticket?.format_tags);
  const seed = hashStr(title) % 3;

  return (
    <div className="relative aspect-[2/3] w-full overflow-hidden border-2 border-black shadow-hard-black cursor-pointer group select-none bg-[#09090b]">
      {customSrc ? (
        <img src={customSrc} alt={title} className="w-full h-full object-cover" />
      ) : (
        <svg viewBox="0 0 120 180" className="w-full h-full block">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={pal.bg1} />
              <stop offset="100%" stopColor={pal.bg2} />
            </linearGradient>
          </defs>
          <rect width="120" height="180" fill={`url(#${gradId})`} />
          {seed === 0 && (
            <>
              <circle cx="60" cy="74" r="38" fill={pal.shape} opacity="0.38" />
              <circle cx="60" cy="74" r="46" fill="none" stroke={pal.accent} strokeWidth="2.5" opacity="0.85" />
            </>
          )}
          {seed === 1 && <polygon points="10,115 60,36 110,115" fill={pal.shape} opacity="0.45" />}
          {seed === 2 && (
            <>
              <rect x="20" y="38" width="80" height="80" fill={pal.shape} opacity="0.32" />
              <circle cx="60" cy="78" r="20" fill={pal.accent} opacity="0.65" />
            </>
          )}
          <rect x="0" y="96" width="120" height="84" fill="rgba(0,0,0,0.62)" />
        </svg>
      )}
      <div
        className="absolute top-1 left-1 px-1 py-[1px] font-mono-tech text-[6.5px] font-bold uppercase text-black"
        style={{ backgroundColor: pal.accent }}
      >
        {fmt.slice(0, 9)}
      </div>
      {showCrown && (
        <div className="absolute top-1 right-1 text-[10px] leading-none drop-shadow" title="Most Rewatched">
          👑
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/95 via-black/65 to-transparent">
        <div className="font-display text-[9px] sm:text-[10px] leading-[0.95] text-white uppercase line-clamp-2 drop-shadow">
          {title}
        </div>
      </div>
    </div>
  );
}

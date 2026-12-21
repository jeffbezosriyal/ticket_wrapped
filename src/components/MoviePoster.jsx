import React, { useId, useRef, useState, useEffect } from 'react';
import { getPosterPalette, getPrimaryFormatLabel, hashStr } from '../utils/formatters.js';

/**
 * Fail-proof movie poster / widescreen banner component.
 * - Uses eager loading + imgRef.complete sync so cached banners NEVER stall at opacity-0.
 * - Supports `captionOutside` (dedicated solid footer below the image) so text NEVER
 * overlaps movie banner artwork or other badges.
 */
export default function MoviePoster({
 ticket,
 customSrc = null,
 fallbackSrc = null,
 showCrown = false,
 variant = 'poster', // 'poster' (2:3) | 'banner' (16:9) | 'card' (16:10)
 showReleaseBadge = false,
 compact = false,
 hideBadges = false,
 captionOutside = false,
}) {
 const gradId = useId();
 const imgRef = useRef(null);
 const title = ticket?.title || 'Untitled';
 const pal = getPosterPalette(title);
 const hasRealFormat = Array.isArray(ticket?.format_tags) && ticket.format_tags.filter(Boolean).length > 0;
 const fmt = hasRealFormat ? getPrimaryFormatLabel(ticket.format_tags) : '';
 const seed = hashStr(title) % 3;

 const [activeSrc, setActiveSrc] = useState(customSrc || fallbackSrc || '');
 const [loaded, setLoaded] = useState(false);
 const [failed, setFailed] = useState(false);

 useEffect(() => {
 const next = customSrc || fallbackSrc || '';
 setActiveSrc(next);
 setFailed(false);
 // Sync immediately if the browser already cached this image
 if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0 && next) {
 setLoaded(true);
 } else {
 setLoaded(false);
 }
 }, [customSrc, fallbackSrc]);

 const handleImgError = () => {
 if (activeSrc && fallbackSrc && activeSrc !== fallbackSrc) {
 setActiveSrc(fallbackSrc);
 setLoaded(false);
 return;
 }
 setFailed(true);
 };

 const aspectClass =
 variant === 'banner' ? 'aspect-[16/9]' : variant === 'card' ? 'aspect-[16/10]' : 'aspect-[2/3]';
 const relBadge = !hideBadges && showReleaseBadge ? ticket?.date_check?.shortLabel : null;
 const showFmtBadge = !hideBadges && Boolean(fmt) && (!compact || !relBadge);

 const mediaElement = (
 <div className={`relative ${aspectClass} w-full overflow-hidden bg-[#121216]`}>
 {activeSrc && !failed ? (
 <>
 {!loaded && (
 <div
 className="absolute inset-0 animate-pulse"
 style={{
 background: `linear-gradient(135deg, ${pal.bg1}, ${pal.bg2})`,
 }}
 />
 )}
 <img
 ref={imgRef}
 src={activeSrc}
 alt={title}
 loading="eager"
 decoding="async"
 referrerPolicy="no-referrer"
 onLoad={() => setLoaded(true)}
 onError={handleImgError}
 className={`w-full h-full object-cover object-center transition-all duration-300 ${
 loaded ? 'opacity-100' : 'opacity-0'
 }`}
 />
 </>
 ) : (
 <svg
 viewBox={variant === 'poster' ? '0 0 120 180' : '0 0 240 135'}
 className="w-full h-full block"
 preserveAspectRatio="xMidYMid slice"
 >
 <defs>
 <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
 <stop offset="0%" stopColor={pal.bg1} />
 <stop offset="100%" stopColor={pal.bg2} />
 </linearGradient>
 </defs>
 <rect
 width={variant === 'poster' ? 120 : 240}
 height={variant === 'poster' ? 180 : 135}
 fill={`url(#${gradId})`}
 />
 {seed === 0 && (
 <>
 <circle
 cx={variant === 'poster' ? 60 : 120}
 cy={variant === 'poster' ? 76 : 66}
 r="34"
 fill={pal.shape}
 opacity="0.4"
 />
 <circle
 cx={variant === 'poster' ? 60 : 120}
 cy={variant === 'poster' ? 76 : 66}
 r="44"
 fill="none"
 stroke={pal.accent}
 strokeWidth="2.5"
 opacity="0.82"
 />
 </>
 )}
 {seed === 1 && (
 <polygon
 points={variant === 'poster' ? '14,122 60,40 106,122' : '65,112 120,24 175,112'}
 fill={pal.shape}
 opacity="0.45"
 />
 )}
 {seed === 2 && (
 <>
 <rect
 x={variant === 'poster' ? 22 : 76}
 y={variant === 'poster' ? 40 : 28}
 width={variant === 'poster' ? 76 : 88}
 height={variant === 'poster' ? 76 : 76}
 rx="14"
 fill={pal.shape}
 opacity="0.34"
 />
 <circle
 cx={variant === 'poster' ? 60 : 120}
 cy={variant === 'poster' ? 78 : 66}
 r="18"
 fill={pal.accent}
 opacity="0.72"
 />
 </>
 )}
 </svg>
 )}

 {/* When captionOutside is true, ONLY a tiny corner crown may appear — ZERO text over artwork */}
 {captionOutside && showCrown && !hideBadges && (
 <span
 className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/75 border border-white/20 flex items-center justify-center text-[10px] leading-none shadow"
 title="Most Rewatched"
 >
 👑
 </span>
 )}

 {/* Overlay mode (used for widescreen hero banners or non-captionOutside cards) */}
 {!captionOutside && !hideBadges && (
 <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
 <div className="flex items-start justify-between gap-1 p-1.5">
 {showFmtBadge ? (
 <span
 className="max-w-[55%] truncate px-1.5 py-[2px] rounded-full font-mono-tech text-[6.5px] font-bold uppercase text-black shadow-sm leading-none"
 style={{ backgroundColor: pal.accent }}
 >
 {fmt.slice(0, 10)}
 </span>
 ) : (
 <span />
 )}

 {relBadge ? (
 <span
 className="max-w-[60%] truncate px-1.5 py-[2px] rounded-full font-mono-tech text-[6.5px] font-bold uppercase text-black shadow-sm leading-none shrink-0"
 style={{ backgroundColor: ticket.date_check.badgeColor }}
 >
 {relBadge}
 </span>
 ) : showCrown ? (
 <span className="text-[11px] leading-none drop-shadow shrink-0" title="Most Rewatched">
 👑
 </span>
 ) : null}
 </div>

 <div className="pt-6 pb-1.5 px-2 bg-gradient-to-t from-black/95 via-black/75 to-transparent">
 <div
 className={`font-display leading-[1.04] text-white uppercase line-clamp-1 break-words drop-shadow ${
 compact ? 'text-[8.5px]' : variant === 'banner' ? 'text-xs sm:text-sm' : 'text-[9.5px] sm:text-[10.5px]'
 }`}
 >
 {title}
 </div>
 </div>
 </div>
 )}
 </div>
 );

 if (captionOutside) {
    const metaChip = relBadge || fmt || null;
    const chipColor = relBadge ? ticket.date_check.badgeColor : pal.accent;
    return (
      <div className="w-full h-full overflow-hidden rounded-xl border border-white/15 bg-[#0e0e13] shadow-lg cursor-pointer group select-none flex flex-col transition-transform duration-200 active:scale-[0.98]">
        {mediaElement}
        <div className={`${compact ? 'px-2 py-1 min-h-[30px]' : 'px-2.5 py-1.5 min-h-[36px]'} bg-[#0b0b10] border-t border-white/10 flex flex-col justify-center gap-0.5 min-w-0 flex-1`}>
          <div className={`font-display ${compact ? 'text-[8.5px]' : 'text-[9.5px] sm:text-[10px]'} leading-tight text-white uppercase truncate`}>
            {title}
          </div>
          {metaChip ? (
            <div className="flex items-center gap-1 min-w-0">
              <span
                className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: chipColor }}
              />
              <span className="font-mono-tech text-[7px] font-bold uppercase text-white/75 truncate">
                {metaChip}
              </span>
            </div>
          ) : (
            <div className="font-mono-tech text-[7px] text-white/45 truncate">Tap stub</div>
          )}
        </div>
      </div>
    );
  }

  return (
 <div className="relative w-full overflow-hidden rounded-xl border border-white/15 shadow-lg cursor-pointer group select-none bg-[#121216] transition-transform duration-200">
 {mediaElement}
 </div>
 );
}

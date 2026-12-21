import React, { useRef, useState } from 'react';
import {
  Upload,
  Plus,
  AlertTriangle,
  CalendarCheck2,
  ShieldCheck,
  Maximize2,
  AtSign,
  Quote,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { SUPPORTED_IMAGE_ACCEPT } from '../services/geminiVision.js';
import DiscoBallMark from './DiscoBallMark.jsx';

/**
 * Stationary, mobile-first upload screen with @Handle & Cinema Quote personalization,
 * Beta notice, full-data screenshot guidance, and one-tap Clear & Start Fresh.
 * Zero floating blobs, zero scaling/shifting on drag, hover, or tap.
 */
export default function UploadTab({
  onFiles,
  onOpenManual,
  onClearAll,
  errors = [],
  existingCount = 0,
  onViewWrapped,
  profile = { handle: '@moviebuff26', hotTake: '' },
  onChangeProfile,
}) {
  const fileInputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  return (
    <div className="relative max-w-2xl mx-auto py-4 sm:py-8 space-y-5">
      {/* Subtle static ambient glow (does not float or move) */}
      <div
        className="pointer-events-none absolute inset-x-0 -top-6 h-56 rounded-full opacity-20 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 30% 40%, #1ed760, transparent 58%), radial-gradient(circle at 72% 45%, #ff2e93, transparent 58%)',
        }}
      />

      <div className="relative text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/15">
          <DiscoBallMark size={18} />
          <span className="font-mono-tech text-[9.5px] font-bold tracking-wider text-[#d9ff8c]">
            WRAPPED 2026 · BETA · ZERO ASSUMPTIONS
          </span>
        </div>

        <h1 className="font-display text-4xl sm:text-6xl leading-[0.88] tracking-tight">
          DROP YOUR <span className="text-[#1ed760] italic">2026</span>
          <br />
          MOVIE <span className="text-[#ff2e93]">TICKETS</span>
        </h1>

        <p className="font-mono-tech text-[11px] sm:text-xs text-white/70 max-w-md mx-auto leading-relaxed">
          Reads only what’s printed on your tickets, cross-checks your show date with the movie’s release date,
          and launches straight into full-screen Wrapped.
        </p>
      </div>

      {/* Beta Notice & Best-Results Tip */}
      <div className="relative rounded-2xl bg-[#ffd60a]/[0.08] border border-[#ffd60a]/30 p-3.5 sm:p-4 space-y-2 font-mono-tech">
        <div className="flex items-center gap-2 text-[10px] font-bold text-[#ffd60a] uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          Beta Notice · How to get the sharpest Wrapped
        </div>
        <ul className="space-y-1.5 text-[10.5px] text-white/85 leading-relaxed">
          <li>
            • <strong className="text-white">Upload full-detail screenshots:</strong> Include as much visible data as
            possible in each screenshot — movie title, show date &amp; time, cinema/screen, format, seat numbers, and
            total price breakdown.
          </li>
          <li>
            • <strong className="text-white">Currently in Beta:</strong> If your output isn’t up to the mark, clear
            your uploaded tickets and try again from the start with clearer screenshots.
          </li>
        </ul>
      </div>

      {/* Personalize Your Wrapped: @Handle & Cinema Quote */}
      <div className="relative rounded-2xl bg-white/[0.04] border border-white/15 p-4 space-y-3">
        <div className="font-mono-tech text-[10px] font-bold text-[#1ed760] uppercase tracking-wider">
          Step 1 · Your Wrapped Profile
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="font-mono-tech text-[9.5px] text-white/65 flex items-center gap-1 mb-1">
              <AtSign className="w-3 h-3 text-[#1ed760]" /> YOUR HANDLE NAME
            </label>
            <input
              type="text"
              value={profile?.handle || ''}
              onChange={(e) => onChangeProfile?.({ handle: e.target.value })}
              placeholder="@moviebuff26"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/65 border border-white/15 font-mono-tech text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#1ed760]"
            />
          </div>
          <div>
            <label className="font-mono-tech text-[9.5px] text-white/65 flex items-center gap-1 mb-1">
              <Quote className="w-3 h-3 text-[#ff2e93]" /> YOUR QUOTE ABOUT CINEMA
            </label>
            <input
              type="text"
              value={profile?.hotTake || ''}
              onChange={(e) => onChangeProfile?.({ hotTake: e.target.value })}
              placeholder="Best seat in the house is non-negotiable."
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/65 border border-white/15 font-mono-tech text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#1ed760]"
            />
          </div>
        </div>
      </div>

      {/* Stationary Upload Dropzone — fixed in place, clean color feedback only */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          onFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`relative cursor-pointer p-7 sm:p-11 rounded-3xl border-2 border-dashed text-center transition-colors wrapped-contours ${
          dragOver
            ? 'border-[#1ed760] bg-[#1ed760]/12 shadow-[0_0_32px_rgba(30,215,96,0.2)]'
            : 'border-white/20 bg-white/[0.04] hover:border-[#1ed760]/75 hover:bg-white/[0.06]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={SUPPORTED_IMAGE_ACCEPT}
          multiple
          className="hidden"
          onChange={(e) => {
            const picked = Array.from(e.target.files || []);
            e.target.value = '';
            onFiles(picked);
          }}
        />
        <div className="w-16 h-16 rounded-2xl disco-surface border border-[#1ed760]/45 flex items-center justify-center mx-auto mb-4">
          <Upload className="w-7 h-7 text-[#1ed760]" />
        </div>
        <div className="font-display text-2xl sm:text-3xl tracking-tight">STEP 2 · UPLOAD TICKETS</div>
        <div className="font-mono-tech text-[10.5px] text-white/65 mt-1.5">
          BookMyShow · District · PVR INOX · TicketNew · Counter Stubs
        </div>
        <div className="font-mono-tech text-[9.5px] text-[#d9ff8c]/85 mt-1">
          PNG · JPG · WebP · HEIC/HEIF · AVIF · GIF · BMP · TIFF
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 font-mono-tech text-[9.5px] text-white/80">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 border border-white/10">
            <CalendarCheck2 className="w-3 h-3 text-[#ffd60a]" /> Strict release-date window
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 border border-white/10">
            <ShieldCheck className="w-3 h-3 text-[#1ed760]" /> Exact-only OCR
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 border border-white/10">
            <Maximize2 className="w-3 h-3 text-[#00f0ff]" /> Auto full-screen stories
          </span>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="rounded-2xl bg-[#ff2e93]/15 border border-[#ff2e93]/50 p-3.5 space-y-1 font-mono-tech text-[11px] text-[#ff2e93]">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Upload problem
          </div>
          {errors.slice(0, 4).map((e, i) => (
            <div key={i} className="truncate text-white/85">
              {e}
            </div>
          ))}
        </div>
      )}

      <div className="relative flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-2.5 font-mono-tech text-xs font-bold">
        {existingCount > 0 && (
          <button
            onClick={onViewWrapped}
            className="py-3.5 px-6 rounded-full disco-pill text-black hover:brightness-105 transition-all flex items-center justify-center gap-2"
          >
            <Maximize2 className="w-4 h-4" />
            Play Full-Screen Wrapped ({existingCount}) →
          </button>
        )}
        <button
          onClick={onOpenManual}
          className="py-3.5 px-5 rounded-full bg-white/[0.08] text-white border border-white/15 hover:bg-white/14 flex items-center justify-center gap-2 transition-colors"
        >
          <Plus className="w-4 h-4" /> Add a ticket manually
        </button>
        {existingCount > 0 && onClearAll && (
          <button
            onClick={onClearAll}
            className="py-3.5 px-5 rounded-full bg-[#ff2e93]/15 text-[#ff2e93] border border-[#ff2e93]/40 hover:bg-[#ff2e93]/25 flex items-center justify-center gap-2 transition-colors"
          >
            <RotateCcw className="w-4 h-4" /> Clear &amp; Start Fresh
          </button>
        )}
      </div>
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { X, Eye, EyeOff, Check, Share2, Download, Archive, Copy } from 'lucide-react';
import { SLIDE_META, SHARE_THEMES } from '../data/constants.js';
import { renderShareSlideCanvas } from '../services/canvasExporter.js';
import StoryChromeOverlay from './StoryChromeOverlay.jsx';

/**
 * Interactive 1080×1920 Share Studio modal with live IG/Snap safe-zone guides,
 * multi-slide Story Pack selection, 5 poster themes, and PNG/ZIP/native share exports.
 */
export default function ShareStudioModal({
  stats,
  profile,
  onChangeProfile,
  selectedSlides,
  onChangeSelectedSlides,
  previewSlideId,
  onChangePreviewSlideId,
  shareTheme,
  onChangeShareTheme,
  hideMoney,
  onToggleHideMoney,
  includeAddYours,
  onToggleIncludeAddYours,
  splitMode,
  bufferMins,
  customPosters,
  exportBusy,
  onNativeShare,
  onDownloadSingle,
  onDownloadZip,
  onCopyCaption,
  onClose,
}) {
  const canvasRef = useRef(null);
  const [safeZoneMode, setSafeZoneMode] = useState('ig'); // 'off' | 'ig' | 'snap'

  useEffect(() => {
    if (!canvasRef.current || stats.N === 0) return;
    const render = () => {
      if (canvasRef.current) {
        renderShareSlideCanvas(canvasRef.current, previewSlideId, stats, {
          themeId: shareTheme,
          hideMoney,
          splitMode,
          bufferMins,
          customPosters,
          handle: profile.handle,
          hotTake: profile.hotTake,
          includeAddYours,
        });
      }
    };
    if (document.fonts?.ready) document.fonts.ready.then(render);
    else render();
  }, [
    previewSlideId,
    shareTheme,
    hideMoney,
    splitMode,
    bufferMins,
    customPosters,
    stats,
    profile.handle,
    profile.hotTake,
    includeAddYours,
  ]);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-[#121216] border-2 border-white/25 w-full max-w-5xl rounded-2xl p-4 sm:p-6 my-auto shadow-2xl">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/15 mb-5">
          <div>
            <h2 className="font-display text-2xl leading-none">
              SHARE <span className="text-[#b8ff2c]">STUDIO</span>
            </h2>
            <p className="font-mono-tech text-[10px] text-white/65 mt-1">
              1080×1920 PNGs engineered for Instagram Stories & Snapchat safe zones
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 bg-white/10 hover:bg-[#ff4d9d] rounded-full"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Live 9:16 Preview + Overlay Guides */}
          <div className="lg:col-span-5 flex flex-col items-center gap-3">
            <div className="relative w-full max-w-[270px] aspect-[9/16] rounded-xl overflow-hidden border-2 border-white/25 shadow-2xl">
              <canvas ref={canvasRef} className="w-full h-full block" />
              <StoryChromeOverlay mode={safeZoneMode} handle={profile.handle} showGuides />
            </div>
            <div className="flex flex-wrap justify-center gap-1.5 font-mono-tech text-[10px] font-bold">
              <button
                onClick={onToggleHideMoney}
                className={`px-2.5 py-1.5 border border-white/25 flex items-center gap-1 ${
                  hideMoney ? 'bg-[#ff4d9d] text-white' : 'bg-white/10'
                }`}
              >
                {hideMoney ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                {hideMoney ? 'Hidden' : 'Hide Money'}
              </button>
              {[
                { id: 'off', label: 'No Guide' },
                { id: 'ig', label: 'IG Overlay' },
                { id: 'snap', label: 'Snap Overlay' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setSafeZoneMode(opt.id)}
                  className={`px-2.5 py-1.5 border border-white/25 ${
                    safeZoneMode === opt.id
                      ? 'bg-[#b8ff2c] text-black border-black'
                      : 'bg-white/10 text-white/80'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="w-full max-w-[270px] flex items-center gap-2 bg-white/5 border border-white/15 px-2.5 py-1.5 rounded font-mono-tech text-[10px]">
              <span className="text-[#b8ff2c] font-bold shrink-0">HANDLE</span>
              <input
                value={profile.handle}
                onChange={(e) => onChangeProfile({ handle: e.target.value })}
                className="w-full bg-transparent text-white focus:outline-none"
                placeholder="@yourhandle"
              />
            </div>
          </div>

          {/* Right: Presets, Slide Picker, Themes & Exports */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <div className="font-mono-tech text-[10px] font-bold text-white/60 mb-2 uppercase">
                1-Tap Presets
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono-tech text-[10px] font-bold">
                <button
                  onClick={() => {
                    onChangeSelectedSlides([10, 4, 1, 11]);
                    onChangePreviewSlideId(10);
                  }}
                  className="px-2.5 py-1.5 bg-[#b8ff2c] text-black border border-black"
                >
                  IG Best 4
                </button>
                <button
                  onClick={() => {
                    onChangeSelectedSlides([10]);
                    onChangePreviewSlideId(10);
                  }}
                  className="px-2.5 py-1.5 bg-white/10 border border-white/20"
                >
                  Archetype Only
                </button>
                <button
                  onClick={() => {
                    onChangeSelectedSlides([4, 3]);
                    onChangePreviewSlideId(4);
                  }}
                  className="px-2.5 py-1.5 bg-white/10 border border-white/20"
                >
                  Format + Receipt
                </button>
                <button
                  onClick={() => onChangeSelectedSlides(SLIDE_META.map((s) => s.id))}
                  className="px-2.5 py-1.5 bg-white/10 border border-white/20"
                >
                  All Slides
                </button>
                <button
                  onClick={() => {
                    onChangeSelectedSlides([11]);
                    onChangePreviewSlideId(11);
                  }}
                  className="px-2.5 py-1.5 bg-white/10 border border-white/20"
                >
                  Clear
                </button>
              </div>
            </div>

            <div>
              <div className="font-mono-tech text-[10px] font-bold text-white/60 mb-2 uppercase">
                Pick Slides to Share ({selectedSlides.length} selected · tap name to preview)
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 font-mono-tech text-[10px] font-bold">
                {SLIDE_META.map((s) => {
                  const checked = selectedSlides.includes(s.id);
                  const isPrev = previewSlideId === s.id;
                  return (
                    <div
                      key={s.id}
                      onClick={() => onChangePreviewSlideId(s.id)}
                      className={`p-2 border-2 cursor-pointer flex items-center justify-between gap-1 ${
                        isPrev ? 'border-[#b8ff2c] bg-[#b8ff2c]/15' : 'border-white/15 bg-white/5'
                      }`}
                    >
                      <span className="truncate">
                        {s.num} {s.short}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onChangeSelectedSlides(
                            checked
                              ? selectedSlides.filter((x) => x !== s.id)
                              : [...selectedSlides, s.id]
                          );
                        }}
                        className={`w-4 h-4 shrink-0 border flex items-center justify-center ${
                          checked ? 'bg-[#b8ff2c] text-black border-black' : 'border-white/40'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="font-mono-tech text-[10px] font-bold text-white/60 mb-2 uppercase">
                Poster Theme
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 font-mono-tech text-[10px] font-bold">
                {Object.values(SHARE_THEMES).map((th) => (
                  <button
                    key={th.id}
                    onClick={() => onChangeShareTheme(th.id)}
                    className={`p-2 border-2 text-center ${
                      shareTheme === th.id ? 'border-white scale-[1.03]' : 'border-white/15 opacity-80'
                    }`}
                    style={{ backgroundColor: th.bg, color: th.fg }}
                  >
                    {th.name}
                  </button>
                ))}
              </div>
            </div>

            <label className="inline-flex items-center gap-2 font-mono-tech text-[11px] cursor-pointer">
              <input
                type="checkbox"
                checked={includeAddYours}
                onChange={onToggleIncludeAddYours}
                className="accent-[#b8ff2c]"
              />
              Include "ADD YOURS · #TW2026" watermark in bottom safe area
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono-tech text-xs font-bold pt-2">
              <button
                disabled={exportBusy}
                onClick={onNativeShare}
                className="py-3 bg-[#ff4d9d] text-white border-2 border-black shadow-hard-black flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Share2 className="w-4 h-4" /> Share to IG / Snapchat
              </button>
              <button
                disabled={exportBusy}
                onClick={onDownloadSingle}
                className="py-3 bg-[#b8ff2c] text-black border-2 border-black shadow-hard-black flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Download className="w-4 h-4" /> Download Preview PNG
              </button>
              <button
                disabled={exportBusy}
                onClick={onDownloadZip}
                className="py-3 bg-[#00f5ff] text-black border-2 border-black shadow-hard-black flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Archive className="w-4 h-4" /> Download Pack ({selectedSlides.length} .zip)
              </button>
              <button
                onClick={onCopyCaption}
                className="py-3 bg-white/10 text-white border-2 border-white/25 flex items-center justify-center gap-2"
              >
                <Copy className="w-4 h-4" /> Copy Story Caption
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

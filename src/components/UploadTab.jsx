import React, { useRef, useState } from 'react';
import { Upload, Plus, AlertTriangle } from 'lucide-react';

/**
 * Landing / upload step. Extraction runs server-side (/api/extract) or via VITE_GEMINI_API_KEY in dev.
 */
export default function UploadTab({ onFiles, onOpenManual, errors = [], existingCount = 0, onViewWrapped }) {
  const fileInputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="text-center space-y-2">
        <span className="inline-block px-2.5 py-1 bg-[#b8ff2c] text-black font-mono-tech text-[10px] font-bold border-2 border-black shadow-hard-black">
          LOCAL-FIRST • ZERO DATABASE
        </span>
        <h1 className="font-display text-3xl sm:text-5xl leading-[0.92]">
          DROP YOUR <span className="text-[#b8ff2c]">2026</span>
          <br />
          MOVIE TICKETS
        </h1>
        <p className="font-mono-tech text-xs text-white/70 max-w-xl mx-auto">
          Screenshots are compressed in your browser, read once, and discarded. Only the parsed ticket
          details stay on your device.
        </p>
      </div>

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
        className={`cursor-pointer p-8 sm:p-12 border-4 border-dashed text-center transition-all ${
          dragOver
            ? 'border-[#b8ff2c] bg-[#b8ff2c]/10 scale-[1.01]'
            : 'border-white/25 bg-white/5 hover:border-[#b8ff2c]/70'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            const picked = Array.from(e.target.files || []);
            e.target.value = '';
            onFiles(picked);
          }}
        />
        <Upload className="w-10 h-10 mx-auto mb-3 text-[#b8ff2c]" />
        <div className="font-display text-xl">TAP OR DROP SCREENSHOTS</div>
        <div className="font-mono-tech text-[11px] text-white/65 mt-1">
          BookMyShow • District • PVR INOX • TicketNew • Counter Stubs (PNG / JPG / WebP)
        </div>
      </div>

      {errors.length > 0 && (
        <div className="bg-[#ff4d9d]/15 border-2 border-[#ff4d9d]/60 p-3 space-y-1 font-mono-tech text-[11px] text-[#ff4d9d]">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Upload problem
          </div>
          {errors.slice(0, 4).map((e, i) => (
            <div key={i} className="truncate text-white/80">{e}</div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3 font-mono-tech text-xs font-bold">
        {existingCount > 0 && (
          <button
            onClick={onViewWrapped}
            className="py-2.5 px-4 bg-[#b8ff2c] text-black border-2 border-black shadow-hard-black"
          >
            View my Wrapped ({existingCount} tickets) →
          </button>
        )}
        <button
          onClick={onOpenManual}
          className="py-2.5 px-4 bg-white/10 text-white border-2 border-white/20 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Add a ticket manually
        </button>
      </div>
    </div>
  );
}
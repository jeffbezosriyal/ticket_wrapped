import React from 'react';
import { X } from 'lucide-react';

/**
 * Displays the temporary in-memory ticket screenshot thumbnail for side-by-side OCR verification.
 */
export default function ScreenshotModal({ previewThumb, onClose }) {
  if (!previewThumb) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#121216] border-2 border-[#00f5ff] max-w-md w-full p-3 space-y-2 rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between font-mono-tech text-xs">
          <span className="font-bold text-[#00f5ff] truncate pr-2">
            ORIGINAL SHOT · {previewThumb.title}
          </span>
          <button onClick={onClose} className="p-1 bg-white/10 hover:bg-[#ff4d9d]" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        <img
          src={previewThumb.src}
          alt={previewThumb.title}
          className="w-full max-h-[75vh] object-contain rounded bg-black"
        />
        <div className="font-mono-tech text-[9.5px] text-white/55 text-center">
          Held temporarily in memory only — never written to localStorage.
        </div>
      </div>
    </div>
  );
}

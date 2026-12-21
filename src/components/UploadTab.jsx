import React, { useRef, useState } from 'react';
import { Upload, Sparkles, Plus, Key, ShieldCheck } from 'lucide-react';
import { GEMINI_MODEL } from '../data/constants.js';

/**
 * Batch drag-and-drop ticket uploader, demo starter, and Gemini Vision API key panel.
 * Supports both `.env` (VITE_GEMINI_API_KEY) and local browser-saved overrides.
 */
export default function UploadTab({
  uploading,
  ocrProgress,
  onFiles,
  onLoadDemo,
  onOpenManual,
  apiKey,
  envKey,
  onChangeApiKey,
  onTestKey,
  keyTestState,
  tmdbKey,
  envTmdbKey,
  onChangeTmdbKey,
}) {
  const fileInputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [showKeyInput, setShowKeyInput] = useState(false);

  const isUsingEnv = Boolean(envKey && apiKey === envKey);
  const isUsingTmdbEnv = Boolean(envTmdbKey && tmdbKey === envTmdbKey);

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
          Screenshots are compressed locally in your browser via HTML5 Canvas. Only parsed JSON stays in
          localStorage—QR codes and payment details are never stored.
        </p>
      </div>

      {/* Drag & Drop Zone */}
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
            const picked = e.target.files;
            e.target.value = '';
            onFiles(picked);
          }}
        />
        <Upload className="w-10 h-10 mx-auto mb-3 text-[#b8ff2c]" />
        <div className="font-display text-xl">
          {uploading
            ? `SCANNING ${ocrProgress.current} / ${ocrProgress.total}...`
            : 'TAP OR DROP SCREENSHOTS'}
        </div>
        <div className="font-mono-tech text-[11px] text-white/65 mt-1">
          BookMyShow • District • PVR INOX • TicketNew • Counter Stubs (PNG / JPG / WebP)
        </div>
      </div>

      {/* Action Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono-tech text-xs font-bold">
        <button
          onClick={onLoadDemo}
          className="py-3 px-4 bg-[#b8ff2c] text-black border-2 border-black shadow-hard-black flex items-center justify-center gap-2"
        >
          <Sparkles className="w-4 h-4" /> Load 2026 Demo Year
        </button>
        <button
          onClick={onOpenManual}
          className="py-3 px-4 bg-[#ff4d9d] text-white border-2 border-black shadow-hard-black flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" /> Add Ticket Manually
        </button>
        <button
          onClick={() => setShowKeyInput((v) => !v)}
          className="py-3 px-4 bg-white/10 text-white border-2 border-white/20 flex items-center justify-center gap-2"
        >
          <Key className="w-4 h-4 text-[#00f5ff]" />
          {apiKey ? (isUsingEnv ? 'Using .env Key' : 'Vision Key Saved') : 'Optional Gemini Key'}
        </button>
      </div>

      {showKeyInput && (
        <div className="bg-white/5 border-2 border-white/15 p-4 space-y-2.5 font-mono-tech text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#00f5ff]">
              GEMINI VISION API KEY ({isUsingEnv ? 'LOADED FROM .ENV' : 'STORED LOCALLY'})
            </span>
            <span className="text-[10px] text-white/55">Model: {GEMINI_MODEL}</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={apiKey}
              onChange={(e) => onChangeApiKey(e.target.value)}
              placeholder="Paste your Google AI Studio API key..."
              className="flex-1 px-3 py-2 bg-black border border-white/25 text-white focus:outline-none focus:border-[#b8ff2c]"
            />
            <button
              type="button"
              onClick={onTestKey}
              disabled={keyTestState.status === 'testing'}
              className="px-4 py-2 bg-[#00f5ff] text-black font-bold border-2 border-black disabled:opacity-50 shrink-0"
            >
              {keyTestState.status === 'testing' ? 'Testing...' : 'Test Key'}
            </button>
            {envKey && !isUsingEnv && (
              <button
                type="button"
                onClick={() => onChangeApiKey(envKey)}
                className="px-3 py-2 bg-white/10 text-[#b8ff2c] border border-[#b8ff2c]/40 shrink-0"
              >
                Use .env
              </button>
            )}
            {apiKey && (
              <button
                type="button"
                onClick={() => onChangeApiKey('')}
                className="px-3 py-2 bg-white/10 text-white border border-white/20 shrink-0"
              >
                Clear
              </button>
            )}
          </div>
          {keyTestState.msg && (
            <div
              className={`text-[10.5px] px-2.5 py-1.5 border ${
                keyTestState.status === 'ok'
                  ? 'bg-[#b8ff2c]/15 border-[#b8ff2c]/60 text-[#b8ff2c]'
                  : keyTestState.status === 'err'
                  ? 'bg-[#ff4d9d]/15 border-[#ff4d9d]/60 text-[#ff4d9d]'
                  : 'bg-white/5 border-white/15 text-white/75'
              }`}
            >
              {keyTestState.msg}
            </div>
          )}
          <p className="text-[10px] text-white/60 flex items-start gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#b8ff2c] shrink-0 mt-0.5" />
            <span>
              Set <strong className="text-white">VITE_GEMINI_API_KEY</strong> in <strong className="text-white">.env</strong> or paste here for local testing. Sent via{' '}
              <strong className="text-white">x-goog-api-key</strong> header. When published to Cloudflare Pages, <strong className="text-white">/api/extract</strong> runs automatically server-side.
            </span>
          </p>

          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#ffd166]">
                OPTIONAL TMDB KEY ({isUsingTmdbEnv ? 'FROM .ENV' : tmdbKey ? 'SAVED LOCALLY' : 'WIKIPEDIA FALLBACK'})
              </span>
              <span className="text-[10px] text-white/55">HD Posters • Runtimes • Genres</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={tmdbKey}
                onChange={(e) => onChangeTmdbKey(e.target.value)}
                placeholder="Optional TMDB v3 key or v4 token (leave blank for free fallback)..."
                className="flex-1 px-3 py-2 bg-black border border-white/25 text-white focus:outline-none focus:border-[#ffd166]"
              />
              {tmdbKey && (
                <button
                  type="button"
                  onClick={() => onChangeTmdbKey('')}
                  className="px-3 py-2 bg-white/10 text-white border border-white/20 shrink-0"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

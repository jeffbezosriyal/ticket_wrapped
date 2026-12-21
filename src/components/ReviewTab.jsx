import React from 'react';
import {
  Plus,
  RotateCcw,
  AlertTriangle,
  GitMerge,
  Image as ImageIcon,
  Eye,
  Pencil,
  Trash2,
  ShieldCheck,
  Sparkles,
  Download,
  Upload,
} from 'lucide-react';
import MoviePoster from './MoviePoster.jsx';
import { formatMoney } from '../utils/formatters.js';

export default function ReviewTab({
  activeTickets,
  stats,
  duplicateGroups,
  splitMode,
  onToggleSplitMode,
  manualOpen,
  onToggleManualOpen,
  manualDraft,
  onChangeManualDraft,
  onAddManual,
  onClearAll,
  onLaunchWrapped,
  onMergeGroup,
  onEnrichAll,
  enriching,
  onExportBackup,
  onImportBackup,
  reviewThumbs,
  onPreviewThumb,
  getCustomSrc,
  onPosterUpload,
  editingId,
  editDraft,
  onStartEdit,
  onChangeEditDraft,
  onSaveEdit,
  onSumEditBreakdown,
  onCancelEdit,
  onDeleteTicket,
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl leading-none">
            TICKET <span className="text-[#b8ff2c]">REVIEW</span>
          </h1>
          <p className="font-mono-tech text-[11px] text-white/65 mt-1">
            {activeTickets.length} screenings • {stats.uniqueFilms} unique films • {stats.pricedCount} with visible price
          </p>
        </div>
        <div className="flex flex-wrap gap-2 font-mono-tech text-[11px] font-bold">
          <button
            onClick={onEnrichAll}
            disabled={enriching || activeTickets.length === 0}
            className="px-3 py-2 bg-[#00f5ff] text-black border-2 border-black shadow-hard-black flex items-center gap-1 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" /> {enriching ? 'Fetching Posters...' : 'Fetch Posters'}
          </button>
          <button onClick={onToggleSplitMode} className="px-3 py-2 bg-white/10 border border-white/20">
            Spend: {splitMode === 'full' ? 'Full Bill' : 'My Seat Share'}
          </button>
          <button
            onClick={onToggleManualOpen}
            className="px-3 py-2 bg-[#b8ff2c] text-black border-2 border-black shadow-hard-black flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Ticket
          </button>
          <button
            onClick={onExportBackup}
            disabled={activeTickets.length === 0}
            className="px-2.5 py-2 bg-white/10 border border-white/20 flex items-center gap-1 disabled:opacity-40"
            title="Export tickets backup (.json)"
          >
            <Download className="w-3.5 h-3.5" /> Backup
          </button>
          <label
            className="px-2.5 py-2 bg-white/10 border border-white/20 flex items-center gap-1 cursor-pointer hover:bg-white/20"
            title="Restore tickets backup (.json)"
          >
            <Upload className="w-3.5 h-3.5" /> Import
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) onImportBackup(file);
              }}
            />
          </label>
          <button
            onClick={onClearAll}
            className="px-3 py-2 bg-white/10 text-[#ff4d9d] border border-white/20 flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Clear
          </button>
          <button
            onClick={onLaunchWrapped}
            className="px-3 py-2 bg-[#ff4d9d] text-white border-2 border-black shadow-hard-black"
          >
            Launch Wrapped →
          </button>
        </div>
      </div>

      {/* Duplicate Detection Banner */}
      {duplicateGroups.length > 0 && (
        <div className="bg-[#ffd166] text-black border-2 border-black shadow-hard-black p-3 space-y-2">
          <div className="flex items-center gap-2 font-mono-tech text-xs font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {duplicateGroups.length} DUPLICATE SCREENING{duplicateGroups.length > 1 ? 'S' : ''} DETECTED (Order + M-Ticket QR)
          </div>
          {duplicateGroups.map((grp, gi) => (
            <div
              key={gi}
              className="bg-black/10 p-2 flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px]"
            >
              <span>
                <strong>{grp[0].title}</strong> · {grp[0].show_date} {grp[0].show_time} ({grp.length} copies)
              </span>
              <button
                onClick={() => onMergeGroup(grp)}
                className="px-3 py-1 bg-black text-[#b8ff2c] font-bold flex items-center gap-1"
              >
                <GitMerge className="w-3 h-3" /> Merge & Keep Best Fields
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Manual Ticket Form */}
      {manualOpen && (
        <form
          onSubmit={onAddManual}
          className="bg-white/5 border-2 border-[#b8ff2c]/50 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono-tech text-xs"
        >
          <input
            required
            placeholder="Movie Title *"
            value={manualDraft.title}
            onChange={(e) => onChangeManualDraft({ title: e.target.value })}
            className="px-2.5 py-2 bg-black border border-white/25"
          />
          <input
            placeholder="Cinema Name"
            value={manualDraft.theater_name}
            onChange={(e) => onChangeManualDraft({ theater_name: e.target.value })}
            className="px-2.5 py-2 bg-black border border-white/25"
          />
          <input
            placeholder="Formats (IMAX 2D, 3D)"
            value={manualDraft.formats}
            onChange={(e) => onChangeManualDraft({ formats: e.target.value })}
            className="px-2.5 py-2 bg-black border border-white/25"
          />
          <input
            type="date"
            value={manualDraft.show_date}
            onChange={(e) => onChangeManualDraft({ show_date: e.target.value })}
            className="px-2.5 py-2 bg-black border border-white/25"
          />
          <input
            type="time"
            value={manualDraft.show_time}
            onChange={(e) => onChangeManualDraft({ show_time: e.target.value })}
            className="px-2.5 py-2 bg-black border border-white/25"
          />
          <input
            placeholder="Language"
            value={manualDraft.language}
            onChange={(e) => onChangeManualDraft({ language: e.target.value })}
            className="px-2.5 py-2 bg-black border border-white/25"
          />
          <input
            type="number"
            placeholder="Total Paid (blank = unknown)"
            value={manualDraft.total_paid}
            onChange={(e) => onChangeManualDraft({ total_paid: e.target.value })}
            className="px-2.5 py-2 bg-black border border-white/25"
          />
          <input
            type="number"
            placeholder="Convenience Fee"
            value={manualDraft.convenience_fee}
            onChange={(e) => onChangeManualDraft({ convenience_fee: e.target.value })}
            className="px-2.5 py-2 bg-black border border-white/25"
          />
          <input
            type="number"
            placeholder="Runtime (mins)"
            value={manualDraft.runtime_mins}
            onChange={(e) => onChangeManualDraft({ runtime_mins: e.target.value })}
            className="px-2.5 py-2 bg-black border border-white/25"
          />
          <div className="sm:col-span-3 flex gap-2 justify-end">
            <button type="button" onClick={onToggleManualOpen} className="px-3 py-1.5 bg-white/10">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 bg-[#b8ff2c] text-black font-bold border-2 border-black">
              Save Ticket
            </button>
          </div>
        </form>
      )}

      {Object.keys(reviewThumbs).length > 0 && (
        <div className="text-[10px] font-mono-tech text-[#00f5ff] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          Original screenshot thumbnails stay in RAM only so you can double-check OCR — they vanish automatically when you refresh.
        </div>
      )}

      {/* Ticket Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {activeTickets.map((t) => {
          const isEditing = editingId === t.id && editDraft;
          const thumbSrc = reviewThumbs[t.id];
          return (
            <div
              key={t.id}
              className={`border-2 p-3 flex gap-3 ${
                t.status === 'needs_review'
                  ? 'bg-[#ffd166]/10 border-[#ffd166]/60'
                  : 'bg-white/5 border-white/15'
              }`}
            >
              <div className="w-16 shrink-0 space-y-1.5">
                <MoviePoster ticket={t} customSrc={getCustomSrc(t)} />
                <label className="block cursor-pointer text-center font-mono-tech text-[8px] font-bold bg-white/10 hover:bg-[#b8ff2c] hover:text-black py-1 transition-colors">
                  <ImageIcon className="w-2.5 h-2.5 inline mr-0.5" /> Poster
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      onPosterUpload(t.title, file);
                    }}
                  />
                </label>
                {thumbSrc && (
                  <button
                    type="button"
                    onClick={() => onPreviewThumb({ title: t.title, src: thumbSrc })}
                    className="w-full text-center font-mono-tech text-[8px] font-bold bg-[#00f5ff]/20 border border-[#00f5ff]/50 text-[#00f5ff] hover:bg-[#00f5ff] hover:text-black py-1 transition-colors"
                  >
                    <Eye className="w-2.5 h-2.5 inline mr-0.5" /> Shot
                  </button>
                )}
              </div>

              <div className="flex-1 min-w-0 font-mono-tech text-[11px] space-y-1">
                {isEditing ? (
                  <div className="space-y-1.5 text-[10px]">
                    <input
                      placeholder="Movie Title"
                      value={editDraft.title}
                      onChange={(e) => onChangeEditDraft({ title: e.target.value })}
                      className="w-full px-2 py-1 bg-black border border-[#b8ff2c] font-bold text-[11px]"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        placeholder="Theater Name"
                        value={editDraft.theater_name}
                        onChange={(e) => onChangeEditDraft({ theater_name: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        placeholder="Screen (e.g. Audi 3 / IMAX)"
                        value={editDraft.screen_label}
                        onChange={(e) => onChangeEditDraft({ screen_label: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        placeholder="Formats (IMAX, 3D)"
                        value={editDraft.format_tags_str}
                        onChange={(e) => onChangeEditDraft({ format_tags_str: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        placeholder="Language"
                        value={editDraft.language}
                        onChange={(e) => onChangeEditDraft({ language: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        placeholder="Genres (Sci-Fi, Drama)"
                        value={editDraft.genres_str}
                        onChange={(e) => onChangeEditDraft({ genres_str: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        type="number"
                        placeholder="Runtime (mins)"
                        value={editDraft.runtime_mins}
                        onChange={(e) => onChangeEditDraft({ runtime_mins: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        type="date"
                        title="Show Date"
                        value={editDraft.show_date}
                        onChange={(e) => onChangeEditDraft({ show_date: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        type="time"
                        title="Show Time"
                        value={editDraft.show_time}
                        onChange={(e) => onChangeEditDraft({ show_time: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        type="date"
                        title="Release Date (for FDFS score)"
                        value={editDraft.release_date}
                        onChange={(e) => onChangeEditDraft({ release_date: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <select
                        value={editDraft.seat_tier}
                        onChange={(e) => onChangeEditDraft({ seat_tier: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      >
                        <option value="Standard">Standard</option>
                        <option value="Prime">Prime</option>
                        <option value="Recliner">Recliner</option>
                        <option value="VIP">VIP</option>
                      </select>
                      <input
                        placeholder="Seats (G11, G12)"
                        value={editDraft.seat_ids_str}
                        onChange={(e) => onChangeEditDraft({ seat_ids_str: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        type="number"
                        min="1"
                        placeholder="Seat Count"
                        value={editDraft.seat_count}
                        onChange={(e) => onChangeEditDraft({ seat_count: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                      <input
                        type="number"
                        placeholder="Base Price"
                        value={editDraft.base_price}
                        onChange={(e) => onChangeEditDraft({ base_price: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        type="number"
                        placeholder="Conv. Fee"
                        value={editDraft.convenience_fee}
                        onChange={(e) => onChangeEditDraft({ convenience_fee: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        type="number"
                        placeholder="Tax"
                        value={editDraft.tax}
                        onChange={(e) => onChangeEditDraft({ tax: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        type="number"
                        placeholder="F&B"
                        value={editDraft.fnb_total}
                        onChange={(e) => onChangeEditDraft({ fnb_total: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        placeholder="Curr (₹)"
                        value={editDraft.currency}
                        onChange={(e) => onChangeEditDraft({ currency: e.target.value })}
                        className="px-2 py-1 bg-black border border-white/25"
                      />
                      <input
                        type="number"
                        placeholder="Total Paid"
                        value={editDraft.total_paid}
                        onChange={(e) => onChangeEditDraft({ total_paid: e.target.value })}
                        className="px-2 py-1 bg-black border border-[#b8ff2c]/70 font-bold"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onSaveEdit(t.id)}
                        className="px-3 py-1 bg-[#b8ff2c] text-black font-bold border border-black"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={onSumEditBreakdown}
                        className="px-2.5 py-1 bg-white/10 text-[#00f5ff] border border-[#00f5ff]/40"
                      >
                        Sum Total
                      </button>
                      <button
                        type="button"
                        onClick={onCancelEdit}
                        className="px-2.5 py-1 bg-white/10 text-white/80"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-display text-base leading-tight truncate">{t.title}</div>
                      <div className="flex gap-1 shrink-0">
                        <button
                          onClick={() => onStartEdit(t)}
                          className="p-1 bg-white/10 hover:bg-white/20"
                          aria-label="Edit"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => onDeleteTicket(t.id)}
                          className="p-1 bg-white/10 hover:bg-[#ff4d9d]"
                          aria-label="Delete"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    {t.ocr_error && (
                      <div className="text-[9.5px] bg-[#ff4d9d]/15 border border-[#ff4d9d]/50 text-[#ff4d9d] px-2 py-1 leading-snug">
                        OCR fallback: {t.ocr_error}
                      </div>
                    )}
                    <div className="text-white/70 truncate">
                      {t.theater_name}
                      {t.screen_label ? ` · ${t.screen_label}` : ''}
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {(t.format_tags || ['2D']).map((f) => (
                        <span
                          key={f}
                          className="px-1.5 py-0.5 bg-[#00f5ff]/15 border border-[#00f5ff]/40 text-[#00f5ff] text-[9px] font-bold"
                        >
                          {f}
                        </span>
                      ))}
                      <span className="px-1.5 py-0.5 bg-white/10 text-[9px]">{t.language}</span>
                      <span className="px-1.5 py-0.5 bg-white/10 text-[9px]">{t.runtime_mins || 140}m</span>
                      {t.status === 'needs_review' && (
                        <span className="px-1.5 py-0.5 bg-[#ffd166] text-black text-[9px] font-bold">
                          Needs Review
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-1 text-[10px]">
                      <span className="text-white/60">
                        {t.show_date} · {t.show_time} ·{' '}
                        {(t.seat_ids || []).length ? t.seat_ids.join(',') : `${t.seat_count || 1} seat`}
                      </span>
                      <span className={t.total_paid === null ? 'text-[#ffd166]' : 'text-[#b8ff2c] font-bold'}>
                        {t.total_paid === null ? 'Price cropped' : formatMoney(t.total_paid, t.currency)}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

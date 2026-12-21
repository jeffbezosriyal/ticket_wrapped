import React from 'react';
import { X, Image as ImageIcon, Clock, Ticket, CalendarCheck2 } from 'lucide-react';
import MoviePoster from './MoviePoster.jsx';
import { formatMoney, formatShortDate, classifyReleaseDelta } from '../utils/formatters.js';

/**
 * Ticket stub detail modal triggered by tapping any movie poster in the Story Deck.
 * Shows widescreen movie banner, exact show vs release date cross-check, and custom poster upload.
 */
export default function PosterReceiptModal({
  ticket,
  customSrc,
  bannerSrc,
  hideMoney,
  onPosterUpload,
  onClose,
}) {
  if (!ticket) return null;
  const dateCheck = ticket.date_check || classifyReleaseDelta(ticket.show_date, ticket.release_date);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-pop rounded-3xl bg-[#f8f8f6] text-black border-2 border-black shadow-2xl max-w-sm w-full p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b-2 border-dashed border-black/20 pb-2.5">
          <div className="min-w-0">
            <div className="font-mono-tech text-[9px] font-bold uppercase text-[#ff2e93] tracking-wider">
              2026 Verified Ticket Stub
            </div>
            <h3 className="font-display text-xl leading-tight uppercase break-words">{ticket.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-black text-white hover:bg-[#ff2e93] transition-colors shrink-0"
            aria-label="Close receipt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-3 items-start">
          <div className="w-24 shrink-0 space-y-1.5">
            <MoviePoster ticket={ticket} customSrc={customSrc} fallbackSrc={bannerSrc} />
            <label className="block cursor-pointer text-center rounded-full font-mono-tech text-[9px] font-bold bg-black text-[#1ed760] hover:bg-[#ff2e93] hover:text-white py-1.5 transition-colors">
              <ImageIcon className="w-3 h-3 inline mr-1" />
              Set Poster
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  onPosterUpload(ticket.title, file);
                }}
              />
            </label>
          </div>

          <div className="flex-1 min-w-0 font-mono-tech text-[10.5px] space-y-1.5">
            <div className="flex flex-wrap gap-1">
              {(ticket.format_tags || ['2D']).map((fmt) => (
                <span key={fmt} className="px-2 py-0.5 rounded-full bg-black text-[#00f0ff] text-[9px] font-bold">
                  {fmt}
                </span>
              ))}
              {ticket.language && (
                <span className="px-2 py-0.5 rounded-full bg-[#1ed760] text-black text-[9px] font-bold">
                  {ticket.language}
                </span>
              )}
            </div>

            <div className="space-y-1 pt-0.5 text-[10px]">
              <div className="font-bold leading-snug">
                {ticket.theater_name || 'Venue not printed'}
                {ticket.screen_label ? ` · ${ticket.screen_label}` : ''}
              </div>
              <div className="flex items-center gap-1 text-black/75">
                <Clock className="w-3 h-3 shrink-0" />
                <span>
                  {ticket.show_date ? formatShortDate(ticket.show_date) : 'Date missing'}
                  {ticket.show_time ? ` · ${ticket.show_time}` : ''}
                  {ticket.runtime_mins ? ` (${ticket.runtime_mins}m)` : ''}
                </span>
              </div>
              {ticket.release_date && (
                <div className="flex items-center gap-1 text-black/75">
                  <CalendarCheck2 className="w-3 h-3 shrink-0 text-[#1ed760]" />
                  <span>Released: {formatShortDate(ticket.release_date)}</span>
                </div>
              )}
              {dateCheck && (
                <div
                  className="inline-block px-2 py-0.5 rounded-full text-[8.5px] font-bold text-black"
                  style={{ backgroundColor: dateCheck.badgeColor }}
                >
                  {dateCheck.label}
                </div>
              )}
              <div className="flex items-center gap-1 text-black/75">
                <Ticket className="w-3 h-3 shrink-0" />
                <span>
                  {(ticket.seat_ids || []).length
                    ? ticket.seat_ids.join(', ')
                    : `${ticket.seat_count || 1} seat(s)`}{' '}
                  · {ticket.seat_tier || 'Standard'}
                </span>
              </div>
            </div>

            {Array.isArray(ticket.genres) && ticket.genres.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {ticket.genres.map((g) => (
                  <span
                    key={g}
                    className="px-2 py-0.5 rounded-full bg-black/10 text-[8.5px] font-bold"
                  >
                    {g}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="border-t-2 border-dashed border-black/20 pt-2.5 font-mono-tech text-[10.5px] space-y-1">
          <div className="flex justify-between">
            <span className="text-black/65">SOURCE</span>
            <span className="font-bold">{ticket.source_app || 'Ticket'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-black/65">FEES / TAX</span>
            <span className="font-bold">
              {ticket.convenience_fee !== null && ticket.convenience_fee !== undefined
                ? formatMoney(ticket.convenience_fee, ticket.currency, hideMoney)
                : '—'}
            </span>
          </div>
          <div className="flex justify-between items-center rounded-xl bg-black text-[#1ed760] px-3 py-2 font-bold mt-1">
            <span className="text-[9.5px]">TOTAL PAID</span>
            <span className="font-display text-lg leading-none">
              {ticket.total_paid === null || ticket.total_paid === undefined
                ? 'CROPPED'
                : formatMoney(ticket.total_paid, ticket.currency, hideMoney)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

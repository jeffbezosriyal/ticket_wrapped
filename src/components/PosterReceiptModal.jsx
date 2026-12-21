import React from 'react';
import { X, Image as ImageIcon, Clock, Ticket } from 'lucide-react';
import MoviePoster from './MoviePoster.jsx';
import { formatMoney } from '../utils/formatters.js';

/**
 * Ticket stub detail modal triggered by tapping any movie poster in the Story Deck.
 * Allows setting a custom movie poster directly from the modal.
 */
export default function PosterReceiptModal({
  ticket,
  customSrc,
  hideMoney,
  onPosterUpload,
  onClose,
}) {
  if (!ticket) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#fff8eb] text-black border-4 border-black shadow-hard-black-lg max-w-sm w-full p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b-2 border-dashed border-black/25 pb-2.5">
          <div className="min-w-0">
            <div className="font-mono-tech text-[9px] font-bold uppercase text-[#ff5500] tracking-wider">
              2026 Ticket Stub
            </div>
            <h3 className="font-display text-xl leading-tight uppercase break-words">{ticket.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 bg-black text-white hover:bg-[#ff4d9d] transition-colors shrink-0"
            aria-label="Close receipt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-3 items-start">
          <div className="w-24 shrink-0 space-y-1.5">
            <MoviePoster ticket={ticket} customSrc={customSrc} />
            <label className="block cursor-pointer text-center font-mono-tech text-[9px] font-bold bg-black text-[#b8ff2c] hover:bg-[#ff4d9d] hover:text-white py-1.5 transition-colors border border-black">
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
                <span key={fmt} className="px-1.5 py-0.5 bg-black text-[#00f5ff] text-[9px] font-bold">
                  {fmt}
                </span>
              ))}
              <span className="px-1.5 py-0.5 bg-[#b8ff2c] text-black border border-black text-[9px] font-bold">
                {ticket.language || 'English'}
              </span>
            </div>

            <div className="space-y-1 pt-0.5 text-[10px]">
              <div className="font-bold leading-snug">
                {ticket.theater_name || 'Local Cinema'}
                {ticket.screen_label ? ` · ${ticket.screen_label}` : ''}
              </div>
              <div className="flex items-center gap-1 text-black/75">
                <Clock className="w-3 h-3 shrink-0" />
                <span>
                  {ticket.show_date || '—'} · {ticket.show_time || '—'} ({ticket.runtime_mins || 140}m)
                </span>
              </div>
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
                    className="px-1.5 py-0.5 bg-black/10 border border-black/20 text-[8.5px] font-bold"
                  >
                    {g}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="border-t-2 border-dashed border-black/25 pt-2.5 font-mono-tech text-[10.5px] space-y-1">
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
          <div className="flex justify-between items-center bg-black text-[#b8ff2c] px-2.5 py-1.5 font-bold mt-1">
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

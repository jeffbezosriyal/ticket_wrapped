import React, { useState } from 'react';
import {
  Heart,
  MessageSquareHeart,
  Ticket,
  Copy,
  Check,
  ExternalLink,
  Send,
  Sparkles,
  Zap,
  QrCode,
} from 'lucide-react';
import {
  CINEMA_FUND_TIERS,
  CREATOR_CONFIG,
  getCinemaTierForAmount,
  buildUpiPayLink,
} from '../data/supportTiers.js';
import { safeLoadJSON } from '../utils/formatters.js';

const FEEDBACK_STORAGE_KEY = 'ticketwrapped_2026_feedback_log';

const RATINGS = [
  { val: 1, emoji: '🍅', label: 'Needs Work' },
  { val: 2, emoji: '🎟️', label: 'Decent' },
  { val: 3, emoji: '🍿', label: 'Good' },
  { val: 4, emoji: '🎬', label: 'Great' },
  { val: 5, emoji: '🔥', label: 'Absolute Cinema' },
];

const CATEGORIES = ['Feature Idea', 'Bug Report', 'OCR / Date Accuracy', 'Design Love'];

/**
 * Cinema-Ticket-Inspired Creator Funding (with themed GPay QR Pass) & Feedback Hub.
 * All widgets remain anchored in place with crisp color/border feedback and zero unwanted motion.
 */
export default function SupportTab({ onShowToast }) {
  const [section, setSection] = useState('fund'); // 'fund' | 'feedback'

  // Fund state
  const [amount, setAmount] = useState(250);
  const [supporterName, setSupporterName] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Feedback state
  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState('Feature Idea');
  const [handle, setHandle] = useState('');
  const [message, setMessage] = useState('');
  const [submittedLog, setSubmittedLog] = useState(() => safeLoadJSON(FEEDBACK_STORAGE_KEY, []));

  const activeTier = getCinemaTierForAmount(amount);
  const upiLink = buildUpiPayLink({ amount, note: `TicketWrapped 2026 - ${activeTier.title}` });

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(CREATOR_CONFIG.upiId);
      setCopiedUpi(true);
      onShowToast?.(`Copied UPI ID: ${CREATOR_CONFIG.upiId}`);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      onShowToast?.('Could not copy UPI ID.', 'err');
    }
  };

  const handleSubmitFeedback = (e) => {
    e.preventDefault();
    if (!message.trim()) {
      onShowToast?.('Write a quick note first!', 'err');
      return;
    }
    const entry = {
      id: `fb-${Date.now()}`,
      rating,
      category,
      handle: handle.trim() || 'Anonymous Cinephile',
      message: message.trim(),
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...submittedLog].slice(0, 15);
    setSubmittedLog(next);
    try {
      localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(next));
    } catch {}
    setMessage('');
    onShowToast?.('Feedback saved! You can also open it as a GitHub issue.');
  };

  const buildGithubIssueUrl = () => {
    const ratingObj = RATINGS.find((r) => r.val === rating);
    const title = `[${category}] TicketWrapped 2026 Feedback (${rating}/5 ${ratingObj?.emoji || ''})`;
    const body = `**Rating:** ${rating}/5 (${ratingObj?.label || ''})\n**Category:** ${category}\n**From:** ${
      handle.trim() || 'Anonymous'
    }\n\n**Feedback:**\n${message.trim() || '(Write your feedback here)'}`;
    return `${CREATOR_CONFIG.repoUrl}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <div className="relative max-w-4xl mx-auto py-3 sm:py-6 space-y-6">
      {/* Header & Section Switcher */}
      <div className="relative text-center space-y-3">
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#ff2e93] text-white font-mono-tech text-[10px] font-bold tracking-wider">
          <Heart className="w-3 h-3 fill-white" /> BUILT INDIE BY {CREATOR_CONFIG.name.toUpperCase()}
        </span>
        <h1 className="font-display text-3xl sm:text-5xl leading-[0.92]">
          BOX OFFICE <span className="text-[#1ed760]">TIP JAR</span> &{' '}
          <span className="text-[#ffd60a]">FEEDBACK</span>
        </h1>
        <p className="font-mono-tech text-xs text-white/70 max-w-xl mx-auto">
          TicketWrapped is 100% free, ad-free, and local-first. Buy the creator a movie seat or drop feedback to shape v2.
        </p>

        <div className="inline-flex items-center gap-1 bg-white/[0.06] border border-white/10 p-1 rounded-full font-mono-tech text-xs font-bold">
          <button
            onClick={() => setSection('fund')}
            className={`px-4 py-2 rounded-full transition-colors flex items-center gap-1.5 ${
              section === 'fund' ? 'disco-pill text-black' : 'text-white/75 hover:text-white'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" /> Fund the Creator
          </button>
          <button
            onClick={() => setSection('feedback')}
            className={`px-4 py-2 rounded-full transition-colors flex items-center gap-1.5 ${
              section === 'feedback' ? 'bg-[#ffd60a] text-black' : 'text-white/75 hover:text-white'
            }`}
          >
            <MessageSquareHeart className="w-3.5 h-3.5" /> Send Feedback
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: CINEMA-TICKET-INSPIRED FUND ME + THEMED GPAY QR PASS         */}
      {/* =================================================================== */}
      {section === 'fund' && (
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Cinema Seat Price Tiers & Custom Amount */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {CINEMA_FUND_TIERS.map((tier) => {
                const selected = activeTier.id === tier.id;
                return (
                  <button
                    key={tier.id}
                    onClick={() => setAmount(tier.amount)}
                    className={`text-left p-3.5 rounded-2xl border transition-colors ${
                      selected
                        ? 'bg-white text-black border-white shadow-[0_0_24px_rgba(30,215,96,0.22)]'
                        : 'bg-white/[0.04] text-white border-white/15 hover:bg-white/[0.08] hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-lg leading-none">{tier.emoji}</span>
                      <span
                        className="px-2 py-0.5 rounded-full font-mono-tech text-[9px] font-bold text-black"
                        style={{ backgroundColor: tier.accent }}
                      >
                        ₹{tier.amount.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="font-display text-sm leading-tight mt-2 uppercase">{tier.title}</div>
                    <div
                      className={`font-mono-tech text-[9.5px] leading-snug mt-1 ${
                        selected ? 'text-black/70' : 'text-white/60'
                      }`}
                    >
                      {tier.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Custom Amount Input */}
            <div className="rounded-2xl bg-white/[0.04] border border-white/15 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-mono-tech text-[11px] font-bold text-[#1ed760] uppercase">
                  Or Enter Any Custom Ticket Amount (₹)
                </label>
                <span
                  className="px-2.5 py-0.5 rounded-full font-mono-tech text-[10px] font-bold text-black"
                  style={{ backgroundColor: activeTier.accent }}
                >
                  {activeTier.emoji} {activeTier.title}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-display text-lg text-[#1ed760]">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="1"
                    step="10"
                    value={amount}
                    onChange={(e) => setAmount(Math.max(1, Number(e.target.value) || 0))}
                    className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-black/70 border border-white/20 font-display text-lg text-white focus:outline-none focus:border-[#1ed760]"
                    placeholder="250"
                  />
                </div>
                <input
                  type="text"
                  value={supporterName}
                  onChange={(e) => setSupporterName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/70 border border-white/20 font-mono-tech text-xs text-white focus:outline-none focus:border-[#1ed760]"
                  placeholder="Your name / @handle (for the stub)"
                />
              </div>
              <p className="font-mono-tech text-[10.5px] text-white/70">“{activeTier.tagline}”</p>
            </div>
          </div>

          {/* Right: Cinema-Themed Admit-One Supporter Pass with GPay QR Code */}
          <div className="lg:col-span-5 space-y-3">
            <div className="rounded-3xl overflow-hidden border border-white/20 bg-[#101014] shadow-2xl">
              {/* Live Tier Stub Header */}
              <div className="p-4 text-black" style={{ backgroundColor: activeTier.accent }}>
                <div className="flex items-center justify-between font-mono-tech text-[9px] font-bold tracking-widest">
                  <span>ADMIT ONE · CREATOR FUND</span>
                  <span>{activeTier.format}</span>
                </div>
                <div className="font-display text-2xl leading-[0.92] mt-1.5 uppercase">
                  {activeTier.title}
                </div>
                <div className="font-mono-tech text-[10px] font-bold mt-1 opacity-80">
                  {activeTier.subtitle} · Seat {activeTier.seat}
                </div>
              </div>

              {/* Perforated Ticket Edge + Themed GPay QR Stage */}
              <div className="p-4 border-t-2 border-dashed border-white/20 disco-surface space-y-3.5">
                <div className="flex items-center justify-between font-mono-tech text-[10px]">
                  <span className="inline-flex items-center gap-1.5 text-[#d9ff8c] font-bold uppercase tracking-wider">
                    <QrCode className="w-3.5 h-3.5 text-[#1ed760]" /> Scan with Any UPI App
                  </span>
                  <span className="font-display text-lg text-[#1ed760] leading-none">
                    ₹{Math.max(1, Number(amount) || 0).toLocaleString('en-IN')}
                  </span>
                </div>

                {/* High-Contrast Scannable QR Frame */}
                <div className="relative max-w-[216px] mx-auto p-2.5 rounded-2xl bg-[#09090b] border border-[#1ed760]/40">
                  {/* Subtle cinema viewfinder corner ticks */}
                  <span className="pointer-events-none absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-[#1ed760] rounded-tl-sm" />
                  <span className="pointer-events-none absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-[#1ed760] rounded-tr-sm" />
                  <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-[#1ed760] rounded-bl-sm" />
                  <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-[#1ed760] rounded-br-sm" />

                  <div className="bg-white rounded-xl p-1.5 overflow-hidden">
                    <img
                      src={CREATOR_CONFIG.qrImagePath}
                      alt={`Google Pay UPI QR Code for ${CREATOR_CONFIG.name}`}
                      className="w-full aspect-square object-contain block rounded-lg"
                    />
                  </div>
                </div>

                {/* Ticket Patron & Verified UPI ID Details */}
                <div className="rounded-2xl bg-black/60 border border-white/10 p-3 font-mono-tech text-[10px] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-white/55">CREATOR</span>
                    <strong className="text-white">{CREATOR_CONFIG.name}</strong>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-white/55">PATRON</span>
                    <strong className="text-white truncate max-w-[165px]">
                      {supporterName.trim() || 'VIP Cinephile'}
                    </strong>
                  </div>
                  <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-2">
                    <span className="text-white/55 shrink-0">UPI ID</span>
                    <span className="text-[#1ed760] font-bold truncate select-all">
                      {CREATOR_CONFIG.upiId}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Actions (stationary buttons) */}
            <div className="space-y-2 font-mono-tech text-xs font-bold">
              <a
                href={upiLink}
                className="w-full py-3 rounded-full disco-pill text-black hover:brightness-105 transition-all flex items-center justify-center gap-2"
              >
                <Zap className="w-4 h-4 fill-black" /> Pay ₹{Math.max(1, Number(amount) || 0).toLocaleString('en-IN')} via UPI App
              </a>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="py-2.5 px-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[11px] flex items-center justify-center gap-1.5 transition-colors"
                >
                  {copiedUpi ? <Check className="w-3.5 h-3.5 text-[#1ed760]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedUpi ? 'Copied UPI' : 'Copy UPI ID'}
                </button>
                {CREATOR_CONFIG.supportUrl ? (
                  <a
                    href={CREATOR_CONFIG.supportUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-3 rounded-full bg-[#ff2e93] text-white text-[11px] flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Tip Link
                  </a>
                ) : (
                  <a
                    href={CREATOR_CONFIG.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[11px] flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#ffd60a]" /> Star on GitHub
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: FEEDBACK PAGE                                                */}
      {/* =================================================================== */}
      {section === 'feedback' && (
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSubmitFeedback}
            className="lg:col-span-7 rounded-3xl bg-white/[0.04] border border-white/15 p-5 space-y-4"
          >
            <div>
              <div className="font-mono-tech text-[10px] font-bold text-[#ffd60a] uppercase mb-2">
                Rate Your TicketWrapped Experience
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {RATINGS.map((r) => (
                  <button
                    type="button"
                    key={r.val}
                    onClick={() => setRating(r.val)}
                    className={`py-2.5 px-1 rounded-2xl border text-center transition-colors ${
                      rating === r.val
                        ? 'bg-[#ffd60a] text-black border-[#ffd60a]'
                        : 'bg-black/40 text-white/80 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-xl leading-none">{r.emoji}</div>
                    <div className="font-mono-tech text-[8px] font-bold mt-1 truncate">{r.label}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="font-mono-tech text-[10px] font-bold text-[#1ed760] uppercase mb-2">
                Feedback Category
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-1.5 rounded-full font-mono-tech text-[10px] font-bold border transition-colors ${
                      category === cat
                        ? 'bg-[#1ed760] text-black border-[#1ed760]'
                        : 'bg-black/40 text-white/75 border-white/15 hover:bg-white/10'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-white/15 font-mono-tech text-xs text-white focus:outline-none focus:border-[#1ed760]"
                placeholder="Your @handle or name (optional)"
              />
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/60 border border-white/15 font-mono-tech text-xs text-white focus:outline-none focus:border-[#1ed760]"
                placeholder="Tell us what worked great, what ticket format broke, or what slide we should build next..."
              />
            </div>

            <div className="flex flex-wrap gap-2 font-mono-tech text-xs font-bold">
              <button
                type="submit"
                className="flex-1 py-3 px-5 rounded-full disco-pill text-black hover:brightness-105 transition-all flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" /> Save Feedback
              </button>
              <a
                href={buildGithubIssueUrl()}
                target="_blank"
                rel="noreferrer"
                className="py-3 px-4 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white flex items-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#ffd60a]" /> Open on GitHub
              </a>
            </div>
          </form>

          {/* Right: Recent Saved Feedback Log */}
          <div className="lg:col-span-5 rounded-3xl bg-white/[0.04] border border-white/15 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] font-bold text-[#ff2e93] uppercase">
                Your Recent Notes ({submittedLog.length})
              </span>
              {submittedLog.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedLog([]);
                    try {
                      localStorage.removeItem(FEEDBACK_STORAGE_KEY);
                    } catch {}
                  }}
                  className="font-mono-tech text-[9.5px] text-white/50 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>

            {submittedLog.length === 0 ? (
              <div className="py-10 text-center font-mono-tech text-xs text-white/50 space-y-1">
                <div className="text-2xl">🎬</div>
                <div>No feedback notes yet.</div>
                <div className="text-[10px]">Drop a review or bug report to help improve TicketWrapped!</div>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {submittedLog.map((item) => {
                  const rObj = RATINGS.find((r) => r.val === item.rating);
                  return (
                    <div key={item.id} className="rounded-2xl bg-black/50 border border-white/10 p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2 font-mono-tech text-[9.5px]">
                        <span className="px-2 py-0.5 rounded-full bg-white/10 text-[#1ed760] font-bold">
                          {item.category}
                        </span>
                        <span className="text-white/75">
                          {rObj?.emoji} {item.rating}/5
                        </span>
                      </div>
                      <p className="font-mono-tech text-[11px] text-white/90 whitespace-pre-wrap break-words">
                        {item.message}
                      </p>
                      <div className="font-mono-tech text-[9px] text-white/45">
                        {item.handle} · {new Date(item.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

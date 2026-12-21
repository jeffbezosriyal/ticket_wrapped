/**
 * Cinema-ticket-price-inspired creator funding tiers & UPI helper.
 * Maps any contribution amount (₹) to a matching movie-theater experience.
 */

export const CREATOR_CONFIG = {
  name: 'Jeffry Raymond',
  handle: '@jeffbezosriyal',
  repoUrl: 'https://github.com/jeffbezosriyal/ticket_wrapped',
  upiId:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_CREATOR_UPI_ID) ||
    'jeffryraymondgodofwar-2@okicici',
  qrImagePath: '/gpay-qr.png',
  supportUrl: (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPPORT_URL) || '',
  feedbackEmail: (typeof import.meta !== 'undefined' && import.meta.env?.VITE_FEEDBACK_EMAIL) || '',
};

export const CINEMA_FUND_TIERS = [
  {
    id: 'pvr_front_row',
    amount: 80,
    minAmount: 1,
    maxAmount: 119,
    title: 'PVR Front Row',
    subtitle: 'Row A · Neck-Crane Edition',
    tagline: 'Looking straight up at giant pixels. Respect the hustle.',
    seat: 'A-01',
    format: '2D FRONT',
    accent: '#00f0ff',
    emoji: '🪑',
  },
  {
    id: 'single_screen',
    amount: 150,
    minAmount: 120,
    maxAmount: 199,
    title: 'Single Screen Balcony',
    subtitle: 'First-Day Whistle Energy',
    tagline: 'Ceiling fan hum, paper confetti, pure cinema magic.',
    seat: 'BAL-12',
    format: 'RETRO 2D',
    accent: '#ffd60a',
    emoji: '📣',
  },
  {
    id: 'prime_center',
    amount: 250,
    minAmount: 200,
    maxAmount: 399,
    title: 'Multiplex Prime Center',
    subtitle: 'Row G · Acoustic Sweet Spot',
    tagline: 'Dead center, zero neck strain, elite ticket taste.',
    seat: 'G-10',
    format: '4K LASER',
    accent: '#1ed760',
    emoji: '🎯',
  },
  {
    id: 'dolby_atmos',
    amount: 450,
    minAmount: 400,
    maxAmount: 699,
    title: 'Dolby Atmos + Popcorn',
    subtitle: 'Bass-Shaking Interval Combo',
    tagline: 'Overhead sound + tub of caramel popcorn that costs more than the seat.',
    seat: 'H-08',
    format: 'ATMOS 3D',
    accent: '#ff5714',
    emoji: '🍿',
  },
  {
    id: 'imax_laser',
    amount: 1000,
    minAmount: 700,
    maxAmount: 1499,
    title: 'IMAX Laser 3D',
    subtitle: 'Full 1.43:1 Aspect Ratio',
    tagline: 'Absolute cinema. You just funded a whole sprint of new features.',
    seat: 'IMAX-J12',
    format: 'IMAX LASER',
    accent: '#ff2e93',
    emoji: '🎬',
  },
  {
    id: 'luxe_recliner',
    amount: 1800,
    minAmount: 1500,
    maxAmount: Infinity,
    title: 'PVR Luxe Gold Recliner',
    subtitle: 'Blanket + Footrest + Call Button',
    tagline: 'Executive producer energy. Your name belongs in the end credits.',
    seat: 'VIP-01',
    format: 'GOLD LUXE',
    accent: '#c4f000',
    emoji: '👑',
  },
];

export function getCinemaTierForAmount(rawAmount) {
  const amt = Math.max(1, Math.round(Number(rawAmount) || 0));
  return (
    CINEMA_FUND_TIERS.find((t) => amt >= t.minAmount && amt <= t.maxAmount) ||
    CINEMA_FUND_TIERS[0]
  );
}

export function buildUpiPayLink({ amount, upiId = CREATOR_CONFIG.upiId, note = '' }) {
  const cleanAmt = Math.max(1, Math.round(Number(amount) || 80));
  const tier = getCinemaTierForAmount(cleanAmt);
  const txnNote = note || `TicketWrapped 2026 - ${tier.title}`;
  const params = new URLSearchParams({
    pa: upiId,
    pn: CREATOR_CONFIG.name,
    am: String(cleanAmt),
    cu: 'INR',
    tn: txnNote,
  });
  return `upi://pay?${params.toString()}`;
}

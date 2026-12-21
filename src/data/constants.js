/**
 * Central configuration, localStorage keys, safe-zone dimensions,
 * Wrapped slide themes, format scoring rules, and viewer archetype definitions.
 */

// Persistent browser storage keys
export const STORAGE_KEY = 'ticketwrapped_2026_tickets_v3';
export const PROFILE_KEY = 'ticketwrapped_2026_profile_v3';
export const POSTERS_KEY = 'ticketwrapped_2026_posters_v3';
export const API_KEY_STORAGE = 'ticketwrapped_2026_gemini_key';
export const TMDB_KEY_STORAGE = 'ticketwrapped_2026_tmdb_key';

// Active Gemini multimodal model used for ticket screenshot extraction
export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

// 9:16 canvas dimensions tuned for Instagram Stories & Snapchat safe zones:
// Top 295px (~15.4%) clears profile avatar, handle, timestamp & progress bars.
// Bottom 270px (~14.1%) clears reply/chat bars, action icons & home indicator.
export const CANVAS_W = 1080;
export const CANVAS_H = 1920;
export const SAFE_TOP = 295;
export const SAFE_BOTTOM = 270;
export const SAFE_X = 80;

// Default creator metadata printed on Story cards
export const DEFAULT_PROFILE = {
  handle: '@moviebuff26',
  hotTake: 'Best seat in the house is non-negotiable.',
};

// 12 color-blocked Story Deck slides
export const SLIDE_META = [
  { id: 0, num: '01', short: 'Open', bg: '#09090b', fg: '#fff8eb', accent: '#b8ff2c', watermark: '2026' },
  { id: 1, num: '02', short: 'Wall', bg: '#1028ff', fg: '#fff8eb', accent: '#b8ff2c', watermark: 'REEL' },
  { id: 2, num: '03', short: 'Hours', bg: '#121214', fg: '#fff8eb', accent: '#b8ff2c', watermark: 'DARK' },
  { id: 3, num: '04', short: 'Receipt', bg: '#fbbf24', fg: '#09090b', accent: '#ff5500', watermark: 'PAID' },
  { id: 4, num: '05', short: 'Format', bg: '#0b192c', fg: '#fff8eb', accent: '#00f5ff', watermark: 'IMAX' },
  { id: 5, num: '06', short: 'Age', bg: '#ff4d9d', fg: '#09090b', accent: '#ffd166', watermark: 'FDFS' },
  { id: 6, num: '07', short: 'Seats', bg: '#0d3b2e', fg: '#fff8eb', accent: '#b8ff2c', watermark: 'SEAT' },
  { id: 7, num: '08', short: 'Time', bg: '#1e1b4b', fg: '#fff8eb', accent: '#ff8a00', watermark: 'TIME' },
  { id: 8, num: '09', short: 'Taste', bg: '#5b21b6', fg: '#fff8eb', accent: '#b8ff2c', watermark: 'MOOD' },
  { id: 9, num: '10', short: 'Badges', bg: '#18181b', fg: '#fff8eb', accent: '#ffbe0b', watermark: 'FLEX' },
  { id: 10, num: '11', short: 'Reveal', bg: '#09090b', fg: '#fff8eb', accent: '#ff4d9d', watermark: 'TYPE' },
  { id: 11, num: '12', short: 'Share', bg: '#09090b', fg: '#fff8eb', accent: '#b8ff2c', watermark: 'WRAP' },
];

// Exportable PNG poster themes inside Share Studio
export const SHARE_THEMES = {
  acid: { id: 'acid', name: 'Bold Acid', bg: '#b8ff2c', fg: '#09090b', accent: '#ff4d9d', card: '#fff8eb', cardFg: '#09090b' },
  obsidian: { id: 'obsidian', name: 'Obsidian Neon', bg: '#09090b', fg: '#fff8eb', accent: '#b8ff2c', card: '#18181b', cardFg: '#fff8eb' },
  thermal: { id: 'thermal', name: 'Thermal Receipt', bg: '#18181b', fg: '#fff8eb', accent: '#ff5500', card: '#fff8eb', cardFg: '#09090b' },
  cobalt: { id: 'cobalt', name: 'Cobalt IMAX', bg: '#1028ff', fg: '#fff8eb', accent: '#b8ff2c', card: '#09090b', cardFg: '#fff8eb' },
  sunset: { id: 'sunset', name: 'Matinee Pop', bg: '#ff4d9d', fg: '#09090b', accent: '#ffd166', card: '#fff8eb', cardFg: '#09090b' },
};

// Format-tier priority rules for calculating the Format Hunter Index (FHI)
export const FORMAT_RULES = [
  { tier: 'Ultra / Specialty', weight: 1.0, regex: /(imax\s*(3d|laser)|4dx|screen\s*x|dolby\s*cinema|70mm|gold|insignia|vip|mx4d|ice)/i },
  { tier: 'Large / 3D', weight: 0.85, regex: /(imax|epiq|p\[?xl\]?|bigpix|3d|reald|plf)/i },
  { tier: 'Enhanced Audio/Laser', weight: 0.5, regex: /(atmos|laser|dts:?x|4k|barco|dolby\s*7\.1)/i },
];

// Deterministic palettes for generated SVG/Canvas movie posters
export const POSTER_PALETTES = [
  { bg1: '#0f172a', bg2: '#312e81', accent: '#38bdf8', text: '#f8fafc', shape: '#f43f5e' },
  { bg1: '#1c1917', bg2: '#7c2d12', accent: '#fbbf24', text: '#fffbeb', shape: '#f97316' },
  { bg1: '#052e16', bg2: '#065f46', accent: '#a3e635', text: '#ecfccb', shape: '#22c55e' },
  { bg1: '#3b0764', bg2: '#831843', accent: '#f472b6', text: '#fdf2f8', shape: '#c084fc' },
  { bg1: '#18181b', bg2: '#3f3f46', accent: '#b8ff2c', text: '#fafafa', shape: '#ff5500' },
  { bg1: '#172554', bg2: '#1d4ed8', accent: '#fde047', text: '#eff6ff', shape: '#60a5fa' },
  { bg1: '#450a0a', bg2: '#991b1b', accent: '#fca5a5', text: '#fef2f2', shape: '#fb923c' },
  { bg1: '#042f2e', bg2: '#115e59', accent: '#2dd4bf', text: '#f0fdfa', shape: '#facc15' },
];

// 8 viewer archetypes + low-data guardrail (< 3 screenings)
export const ARCHETYPE_DEFS = {
  format_purist: {
    id: 'format_purist',
    name: 'The Format Purist',
    vibe: 'Screen specs matter more than the plot.',
    superpower: 'Spots a blurry projection from row M.',
    toxicTrait: 'Refuses a hangout if it is not Laser or IMAX.',
    idealSeat: 'Dead Center, 65% Back',
    popcorn: 'Salted Tub (Zero crinkling)',
    accent: '#00f5ff',
  },
  fdfs_prophet: {
    id: 'fdfs_prophet',
    name: 'The FDFS Prophet',
    vibe: 'Spoilers actively avoid you.',
    superpower: 'Books 6 AM tickets before servers wake up.',
    toxicTrait: 'Mutters "I saw it before the memes" weekly.',
    idealSeat: 'Middle Center, Opening Row',
    popcorn: 'No food—strictly locked in',
    accent: '#ffd166',
  },
  midnight_projectionist: {
    id: 'midnight_projectionist',
    name: 'The Midnight Projectionist',
    vibe: 'When the city sleeps, the trailers roll.',
    superpower: 'Zero crying toddlers inside your auditorium.',
    toxicTrait: 'Leaves the mall parking lot after 1:30 AM.',
    idealSeat: 'Aisle Prime, Quick Exit',
    popcorn: 'Espresso + Nachos',
    accent: '#b8ff2c',
  },
  velvet_recliner: {
    id: 'velvet_recliner',
    name: 'The Velvet Recliner',
    vibe: 'Cinema is a spa day with Dolby sound.',
    superpower: 'Knows every theater with footrests and blankets.',
    toxicTrait: 'Convinced convenience fees are a lifestyle tax.',
    idealSeat: 'Motorized VIP Lounger',
    popcorn: 'Gourmet Caramel + Cold Brew',
    accent: '#ff4d9d',
  },
  festival_nomad: {
    id: 'festival_nomad',
    name: 'The Festival Nomad',
    vibe: 'No subtitle too small, no runtime too long.',
    superpower: 'Turned four friend groups onto indie cinema.',
    toxicTrait: 'Checks Letterboxd before walking to the car.',
    idealSeat: 'Center Acoustic Sweet Spot',
    popcorn: 'Just water and moral superiority',
    accent: '#c084fc',
  },
  box_office_regular: {
    id: 'box_office_regular',
    name: 'The Box Office Regular',
    vibe: 'The multiplex staff practically knows your row.',
    superpower: 'Turns random Tuesdays into premieres.',
    toxicTrait: 'Already bought tickets for next month.',
    idealSeat: 'Your Saved Row, Every Time',
    popcorn: 'Large Combo (Habitual)',
    accent: '#ff8a00',
  },
  matinee_tactician: {
    id: 'matinee_tactician',
    name: 'The Matinee Tactician',
    vibe: 'Best seats, quietest crowds, lowest cost/hour.',
    superpower: 'Pays half price for the exact same projector.',
    toxicTrait: 'Allergic to Friday night traffic and queues.',
    idealSeat: 'Row G Center, Empty Buffers',
    popcorn: 'Smuggled confidence + small tub',
    accent: '#4ade80',
  },
  selective_sniper: {
    id: 'selective_sniper',
    name: 'The Selective Sniper',
    vibe: 'Rarely leaves home—only for event cinema.',
    superpower: '100% hit rate when you finally book a seat.',
    toxicTrait: 'Skips 90% of trailers, nails the 10% masterpiece.',
    idealSeat: 'Center Balcony, Zero Distractions',
    popcorn: 'Classic Butter Upgrade',
    accent: '#f43f5e',
  },
  trailer_watcher: {
    id: 'trailer_watcher',
    name: 'The Trailer Watcher',
    vibe: 'Just warming up the projector for 2027.',
    superpower: 'Fresh eyes ready for a blockbuster streak.',
    toxicTrait: 'Upload 3+ tickets to unlock your true persona!',
    idealSeat: 'Wherever the next ticket drops',
    popcorn: 'Starter Size',
    accent: '#b8ff2c',
  },
};

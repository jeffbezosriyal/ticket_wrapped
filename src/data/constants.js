/**
 * Central configuration, localStorage keys, safe-zone dimensions,
 * Spotify Wrapped–inspired slide palettes, format scoring rules, and viewer archetype definitions.
 */

// Persistent browser storage keys
export const STORAGE_KEY = 'ticketwrapped_2026_tickets_v3';
export const PROFILE_KEY = 'ticketwrapped_2026_profile_v3';
export const POSTERS_KEY = 'ticketwrapped_2026_posters_v3';
export const API_KEY_STORAGE = 'ticketwrapped_2026_gemini_key';
export const TMDB_KEY_STORAGE = 'ticketwrapped_2026_tmdb_key';

// Active Gemini multimodal model used for ticket screenshot extraction
export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

// 9:16 canvas dimensions tuned for Instagram Stories & Snapchat safe zones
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

// 12 Spotify Wrapped–inspired color-blocked Story Deck slides
export const SLIDE_META = [
  { id: 0, num: '01', short: 'Open', bg: '#09090b', fg: '#f8f8f6', accent: '#1ed760', blob1: '#1ed760', blob2: '#ff2e93', watermark: '2026', pattern: 'stripes' },
  { id: 1, num: '02', short: 'Films', bg: '#1e40ff', fg: '#f8f8f6', accent: '#c4f000', blob1: '#ff2e93', blob2: '#00f0ff', watermark: 'REEL', pattern: 'contours' },
  { id: 2, num: '03', short: 'Hours', bg: '#121216', fg: '#f8f8f6', accent: '#1ed760', blob1: '#1ed760', blob2: '#8338ec', watermark: 'DARK', pattern: 'halftone' },
  { id: 3, num: '04', short: 'Receipt', bg: '#ffd60a', fg: '#09090b', accent: '#ff5714', blob1: '#ff5714', blob2: '#ff2e93', watermark: 'PAID', pattern: 'hazard' },
  { id: 4, num: '05', short: 'Format', bg: '#09152b', fg: '#f8f8f6', accent: '#00f0ff', blob1: '#00f0ff', blob2: '#1e40ff', watermark: 'IMAX', pattern: 'blueprint' },
  { id: 5, num: '06', short: 'Dates', bg: '#ff2e93', fg: '#09090b', accent: '#ffd60a', blob1: '#ffd60a', blob2: '#8338ec', watermark: 'FDFS', pattern: 'stripes' },
  { id: 6, num: '07', short: 'Seats', bg: '#063b27', fg: '#f8f8f6', accent: '#1ed760', blob1: '#1ed760', blob2: '#00f0ff', watermark: 'SEAT', pattern: 'halftone' },
  { id: 7, num: '08', short: 'Time', bg: '#240046', fg: '#f8f8f6', accent: '#ff5714', blob1: '#ff5714', blob2: '#ff2e93', watermark: 'TIME', pattern: 'halftone' },
  { id: 8, num: '09', short: 'Taste', bg: '#6c2bd9', fg: '#f8f8f6', accent: '#c4f000', blob1: '#c4f000', blob2: '#ff2e93', watermark: 'AURA', pattern: 'stripes' },
  { id: 9, num: '10', short: 'Badges', bg: '#141418', fg: '#f8f8f6', accent: '#ffd60a', blob1: '#ffd60a', blob2: '#ff2e93', watermark: 'FLEX', pattern: 'halftone' },
  { id: 10, num: '11', short: 'Reveal', bg: '#09090b', fg: '#f8f8f6', accent: '#ff2e93', blob1: '#1ed760', blob2: '#ff2e93', watermark: 'TYPE', pattern: 'contours' },
  { id: 11, num: '12', short: 'Share', bg: '#0a0a0e', fg: '#f8f8f6', accent: '#1ed760', blob1: '#1ed760', blob2: '#8338ec', watermark: 'WRAP', pattern: 'halftone' },
];

// Exportable PNG poster themes inside Share Studio
export const SHARE_THEMES = {
  original: {
    id: 'original',
    name: 'Original Slide',
    swatchBg: 'linear-gradient(135deg, #1ed760 0%, #1e40ff 52%, #ff2e93 100%)',
    bg: '#121216',
    fg: '#ffffff',
    accent: '#1ed760',
    card: '#18181b',
    cardFg: '#f8f8f6',
  },
  thermal: {
    id: 'thermal',
    name: 'Thermal Receipt',
    swatchBg: '#f7f3e8',
    bg: '#141418',
    paper: '#f8f4ea',
    fg: '#161616',
    accent: '#d9381e',
    card: '#f8f4ea',
    cardFg: '#161616',
    isReceipt: true,
  },
  acid: {
    id: 'acid',
    name: 'Spotify Green',
    bg: '#1ed760',
    fg: '#09090b',
    accent: '#ff2e93',
    blob1: '#c4f000',
    blob2: '#ff2e93',
    card: '#09090b',
    cardFg: '#f8f8f6',
    pattern: 'contours',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Neon',
    bg: '#09090b',
    fg: '#f8f8f6',
    accent: '#1ed760',
    blob1: '#1ed760',
    blob2: '#00f0ff',
    card: '#16161d',
    cardFg: '#f8f8f6',
    pattern: 'halftone',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalt IMAX',
    bg: '#1e40ff',
    fg: '#f8f8f6',
    accent: '#c4f000',
    blob1: '#00f0ff',
    blob2: '#09152b',
    card: '#091124',
    cardFg: '#f8f8f6',
    pattern: 'blueprint',
  },
  sunset: {
    id: 'sunset',
    name: 'Wrapped Pink',
    bg: '#ff2e93',
    fg: '#09090b',
    accent: '#ffd60a',
    blob1: '#ffd60a',
    blob2: '#8338ec',
    card: '#09090b',
    cardFg: '#f8f8f6',
    pattern: 'stripes',
  },
};

// Format-tier priority rules for calculating the Format Hunter Index (FHI)
export const FORMAT_RULES = [
  { tier: 'Ultra / Specialty', weight: 1.0, regex: /(imax\s*(3d|laser)|4dx|screen\s*x|dolby\s*cinema|70mm|gold|insignia|vip|mx4d|ice)/i },
  { tier: 'Large / 3D', weight: 0.85, regex: /(imax|epiq|p\[?xl\]?|bigpix|3d|reald|plf)/i },
  { tier: 'Enhanced Audio/Laser', weight: 0.5, regex: /(atmos|laser|dts:?x|4k|barco|dolby\s*7\.1)/i },
];

// Deterministic palettes for fallback movie posters
export const POSTER_PALETTES = [
  { bg1: '#0f172a', bg2: '#312e81', accent: '#00f0ff', text: '#f8fafc', shape: '#ff2e93' },
  { bg1: '#1c1917', bg2: '#7c2d12', accent: '#ffd60a', text: '#fffbeb', shape: '#ff5714' },
  { bg1: '#052e16', bg2: '#065f46', accent: '#1ed760', text: '#ecfccb', shape: '#c4f000' },
  { bg1: '#3b0764', bg2: '#831843', accent: '#ff2e93', text: '#fdf2f8', shape: '#c084fc' },
  { bg1: '#18181b', bg2: '#3f3f46', accent: '#c4f000', text: '#fafafa', shape: '#ff5714' },
  { bg1: '#172554', bg2: '#1e40ff', accent: '#ffd60a', text: '#eff6ff', shape: '#00f0ff' },
  { bg1: '#450a0a', bg2: '#991b1b', accent: '#fca5a5', text: '#fef2f2', shape: '#ff5714' },
  { bg1: '#042f2e', bg2: '#115e59', accent: '#1ed760', text: '#f0fdfa', shape: '#ffd60a' },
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
    accent: '#00f0ff',
  },
  fdfs_prophet: {
    id: 'fdfs_prophet',
    name: 'The FDFS Prophet',
    vibe: 'Spoilers actively avoid you.',
    superpower: 'Books 6 AM tickets before servers wake up.',
    toxicTrait: 'Mutters "I saw it before the memes" weekly.',
    idealSeat: 'Middle Center, Opening Row',
    popcorn: 'No food—strictly locked in',
    accent: '#ffd60a',
  },
  midnight_projectionist: {
    id: 'midnight_projectionist',
    name: 'The Midnight Projectionist',
    vibe: 'When the city sleeps, the trailers roll.',
    superpower: 'Zero crying toddlers inside your auditorium.',
    toxicTrait: 'Leaves the mall parking lot after 1:30 AM.',
    idealSeat: 'Aisle Prime, Quick Exit',
    popcorn: 'Espresso + Nachos',
    accent: '#1ed760',
  },
  velvet_recliner: {
    id: 'velvet_recliner',
    name: 'The Velvet Recliner',
    vibe: 'Cinema is a spa day with Dolby sound.',
    superpower: 'Knows every theater with footrests and blankets.',
    toxicTrait: 'Convinced convenience fees are a lifestyle tax.',
    idealSeat: 'Motorized VIP Lounger',
    popcorn: 'Gourmet Caramel + Cold Brew',
    accent: '#ff2e93',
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
    accent: '#ff5714',
  },
  matinee_tactician: {
    id: 'matinee_tactician',
    name: 'The Matinee Tactician',
    vibe: 'Best seats, quietest crowds, lowest cost/hour.',
    superpower: 'Pays half price for the exact same projector.',
    toxicTrait: 'Allergic to Friday night traffic and queues.',
    idealSeat: 'Row G Center, Empty Buffers',
    popcorn: 'Smuggled confidence + small tub',
    accent: '#1ed760',
  },
  selective_sniper: {
    id: 'selective_sniper',
    name: 'The Selective Sniper',
    vibe: 'Rarely leaves home—only for event cinema.',
    superpower: '100% hit rate when you finally book a seat.',
    toxicTrait: 'Skips 90% of trailers, nails the 10% masterpiece.',
    idealSeat: 'Center Balcony, Zero Distractions',
    popcorn: 'Classic Butter Upgrade',
    accent: '#ff2e93',
  },
  trailer_watcher: {
    id: 'trailer_watcher',
    name: 'The Trailer Watcher',
    vibe: 'Just warming up the projector for 2027.',
    superpower: 'Fresh eyes ready for a blockbuster streak.',
    toxicTrait: 'Upload 3+ tickets to unlock your true persona!',
    idealSeat: 'Wherever the next ticket drops',
    popcorn: 'Starter Size',
    accent: '#1ed760',
  },
};

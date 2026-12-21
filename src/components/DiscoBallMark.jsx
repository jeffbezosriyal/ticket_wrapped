import React, { useId } from 'react';

/**
 * TicketWrapped original cinema-ticket emblem rendered in the 2026 "Discomorphism"
 * design language: faceted reflective green mirror-tile sphere with crisp specular
 * glints and a clean perforated cinema ticket stub in the center (no third-party logo).
 */
export default function DiscoBallMark({ size = 34, className = '' }) {
  const uid = useId().replace(/:/g, '');
  const sphereGrad = `disco-sphere-${uid}`;
  const sheenGrad = `disco-sheen-${uid}`;
  const clipId = `disco-clip-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={sphereGrad} cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#d9ff8c" />
          <stop offset="34%" stopColor="#1ed760" />
          <stop offset="74%" stopColor="#0f8c3d" />
          <stop offset="100%" stopColor="#052e16" />
        </radialGradient>
        <linearGradient id={sheenGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.6" />
          <stop offset="48%" stopColor="#b8ff2c" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.28" />
        </linearGradient>
        <clipPath id={clipId}>
          <circle cx="32" cy="32" r="29" />
        </clipPath>
      </defs>

      {/* Outer glossy rim */}
      <circle cx="32" cy="32" r="30.5" fill="#09090b" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />

      {/* Faceted Mirror-Tile Disco Surface */}
      <g clipPath={`url(#${clipId})`}>
        <circle cx="32" cy="32" r="29" fill={`url(#${sphereGrad})`} />

        {/* Horizontal latitude facet bands */}
        <path d="M2 16 Q32 10 62 16" stroke="rgba(0,0,0,0.26)" strokeWidth="1.1" fill="none" />
        <path d="M1 26 Q32 21 63 26" stroke="rgba(0,0,0,0.24)" strokeWidth="1.1" fill="none" />
        <path d="M1 38 Q32 34 63 38" stroke="rgba(0,0,0,0.26)" strokeWidth="1.1" fill="none" />
        <path d="M2 48 Q32 44 62 48" stroke="rgba(0,0,0,0.3)" strokeWidth="1.1" fill="none" />

        {/* Vertical longitude facet ribs */}
        <path d="M32 3 L32 61" stroke="rgba(0,0,0,0.22)" strokeWidth="1" />
        <path d="M22 4 Q16 32 22 60" stroke="rgba(0,0,0,0.22)" strokeWidth="1" fill="none" />
        <path d="M42 4 Q48 32 42 60" stroke="rgba(0,0,0,0.22)" strokeWidth="1" fill="none" />
        <path d="M12 10 Q4 32 12 54" stroke="rgba(0,0,0,0.22)" strokeWidth="1" fill="none" />
        <path d="M52 10 Q60 32 52 54" stroke="rgba(0,0,0,0.22)" strokeWidth="1" fill="none" />

        {/* Specular mirror-tile highlights */}
        <rect x="19" y="13" width="9" height="8" rx="1.5" fill="#ffffff" fillOpacity="0.45" />
        <rect x="33" y="13" width="9" height="8" rx="1.5" fill="#d9ff8c" fillOpacity="0.4" />
        <rect x="10" y="25" width="8" height="9" rx="1.5" fill="#eaffb8" fillOpacity="0.32" />
        <rect x="45" y="25" width="8" height="9" rx="1.5" fill="#ffffff" fillOpacity="0.24" />
        <rect x="22" y="45" width="9" height="7" rx="1.5" fill="#b8ff2c" fillOpacity="0.22" />
        <rect x="35" y="45" width="8" height="7" rx="1.5" fill="#ffffff" fillOpacity="0.18" />

        {/* Glossy reflection overlay */}
        <circle cx="32" cy="32" r="29" fill={`url(#${sheenGrad})`} />

        {/* Original TicketWrapped Cinema Ticket Stub Emblem */}
        <path
          d="M16 23.5 C16 22.1 17.1 21 18.5 21 H45.5 C46.9 21 48 22.1 48 23.5 V28.5 C46.1 28.5 44.5 30.1 44.5 32 C44.5 33.9 46.1 35.5 48 35.5 V40.5 C48 41.9 46.9 43 45.5 43 H18.5 C17.1 43 16 41.9 16 40.5 V35.5 C17.9 35.5 19.5 33.9 19.5 32 C19.5 30.1 17.9 28.5 16 28.5 Z"
          fill="#06120b"
        />
        {/* Ticket perforation line & play/screen mark */}
        <line x1="36.5" y1="24" x2="36.5" y2="40" stroke="#1ed760" strokeWidth="1.8" strokeDasharray="2.2 2.2" />
        <polygon points="24,27.5 32.5,32 24,36.5" fill="#d9ff8c" />
      </g>

      {/* Crisp 4-point specular glint */}
      <path
        d="M19 10 L20.1 13.4 L23.5 14.5 L20.1 15.6 L19 19 L17.9 15.6 L14.5 14.5 L17.9 13.4 Z"
        fill="#ffffff"
        opacity="0.9"
      />
    </svg>
  );
}

import React from 'react';

/**
 * 6-axis SVG radar chart visualizing a viewer's normalized Movie DNA vector.
 */
export default function RadarChart({ dna, accent = '#b8ff2c', className = 'max-w-[168px]' }) {
  const size = 230;
  const cx = size / 2;
  const cy = size / 2;
  const rMax = 76;
  const axes = [
    { key: 'V', label: 'VOL' },
    { key: 'F', label: 'FMT' },
    { key: 'U', label: 'FDFS' },
    { key: 'L', label: 'NITE' },
    { key: 'X', label: 'LUX' },
    { key: 'D', label: 'DIV' },
  ];

  const pt = (val, i, s = 1) => {
    const a = (Math.PI * 2 * i) / axes.length - Math.PI / 2;
    const r = (val / 100) * rMax * s;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };

  const ringPath = (pct) => axes.map((_, i) => pt(pct, i).join(',')).join(' ');
  const dataPath = axes.map((ax, i) => pt(Math.max(12, dna?.[ax.key] ?? 0), i).join(',')).join(' ');

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={`w-full mx-auto overflow-visible ${className}`}>
      {[25, 50, 75, 100].map((lvl) => (
        <polygon
          key={lvl}
          points={ringPath(lvl)}
          fill={lvl === 100 ? 'rgba(255,255,255,0.04)' : 'none'}
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="1"
        />
      ))}
      {axes.map((ax, i) => {
        const [ex, ey] = pt(100, i);
        const [lx, ly] = pt(126, i);
        return (
          <g key={ax.key}>
            <line x1={cx} y1={cy} x2={ex} y2={ey} stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
            <text
              x={lx}
              y={ly + 3}
              textAnchor="middle"
              fill="#fff8eb"
              fontSize="10"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {ax.label}
            </text>
          </g>
        );
      })}
      <polygon points={dataPath} fill={`${accent}55`} stroke={accent} strokeWidth="2.5" />
      {axes.map((ax, i) => {
        const [px, py] = pt(Math.max(12, dna?.[ax.key] ?? 0), i);
        return <circle key={ax.key} cx={px} cy={py} r="3.5" fill={accent} stroke="#09090b" strokeWidth="1.2" />;
      })}
    </svg>
  );
}

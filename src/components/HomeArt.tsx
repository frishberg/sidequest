import React from 'react';

type ArtProps = { className?: string };

const INK = '#1b1714';
const line = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

export const PizzaArt: React.FC<ArtProps> = ({ className }) => (
  <svg className={className} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
    <path d="M42 58 L158 58 L100 176 Z" fill="#ffe6a3" {...line} />
    <circle cx="80" cy="86" r="12" fill="#e2553a" {...line} />
    <circle cx="121" cy="92" r="11" fill="#e2553a" {...line} />
    <circle cx="100" cy="128" r="10" fill="#e2553a" {...line} />
    <path d="M34 58 Q100 34 166 58" fill="none" stroke={INK} strokeWidth="30" strokeLinecap="round" />
    <path d="M34 58 Q100 34 166 58" fill="none" stroke="#e3a15b" strokeWidth="21" strokeLinecap="round" />
  </svg>
);

export const SushiArt: React.FC<ArtProps> = ({ className }) => (
  <svg className={className} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
    <rect x="44" y="104" width="112" height="50" rx="22" fill="#fffdf5" {...line} />
    <path d="M34 110 C34 84 70 74 104 76 C142 78 168 88 166 108 C164 122 138 120 100 120 C62 120 34 124 34 110 Z" fill="#ffa477" {...line} />
    <path d="M72 86 Q66 100 74 114 M102 81 Q96 97 104 116 M132 85 Q126 99 134 113" fill="none" stroke="#ffe3d3" strokeWidth="6" strokeLinecap="round" />
  </svg>
);

export const GolfArt: React.FC<ArtProps> = ({ className }) => (
  <svg className={className} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
    <ellipse cx="100" cy="156" rx="72" ry="22" fill="#8bd17c" {...line} />
    <ellipse cx="124" cy="155" rx="10" ry="4" fill={INK} />
    <rect x="121" y="46" width="6" height="109" rx="3" fill="#fffdf5" {...line} strokeWidth={3} />
    <path d="M127 48 L176 64 L127 82 Z" fill="#f4cf65" {...line} />
    <circle cx="70" cy="146" r="14" fill="#fffdf5" {...line} />
  </svg>
);

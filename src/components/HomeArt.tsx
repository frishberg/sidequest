import React from 'react';

type ArtProps = { className?: string };

const INK = '#1b1714';
const line = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

export const PizzaArt: React.FC<ArtProps> = ({ className }) => (
  <svg className={className} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
    <path d="M40 68 Q100 48 160 68 L100 178 Z" fill="#ffe6a3" {...line} />
    <circle cx="82" cy="94" r="11" fill="#e2553a" {...line} />
    <circle cx="120" cy="98" r="10.5" fill="#e2553a" {...line} />
    <circle cx="100" cy="132" r="10" fill="#e2553a" {...line} />
    <path d="M50 64 Q100 42 150 64" fill="none" stroke="#1b1714" strokeWidth="26" strokeLinecap="round" />
    <path d="M50 64 Q100 42 150 64" fill="none" stroke="#e3a15b" strokeWidth="17" strokeLinecap="round" />
  </svg>
);

export const SushiArt: React.FC<ArtProps> = ({ className }) => (
  <svg className={className} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
    <ellipse cx="100" cy="128" rx="58" ry="28" fill="#fffaf0" {...line} />
    <path d="M28 116 C30 90 72 78 110 80 C146 82 174 92 174 108 C174 120 154 122 124 120 C88 118 50 128 28 116 Z" fill="#ff9a6b" {...line} />
    <path d="M64 90 L78 120 M94 84 L108 119 M124 85 L136 118 M150 92 L158 115" fill="none" stroke="#ffe1cf" strokeWidth="5" strokeLinecap="round" />
  </svg>
);

export const GolfArt: React.FC<ArtProps> = ({ className }) => (
  <svg className={className} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
    <ellipse cx="100" cy="156" rx="72" ry="22" fill="#8bd17c" {...line} />
    <ellipse cx="124" cy="155" rx="10" ry="4" fill={INK} />
    <rect x="121" y="46" width="6" height="109" rx="3" fill="#fffdf5" {...line} strokeWidth={3} />
    <path d="M127 48 L176 64 L127 82 Z" fill="#ef5a44" {...line} />
    <circle cx="70" cy="146" r="14" fill="#fffdf5" {...line} />
  </svg>
);

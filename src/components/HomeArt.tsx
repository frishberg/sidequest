import React from 'react';

// Hand-drawn Home illustrations (viewBox 200×200).

export const PizzaArt: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
    <defs><linearGradient id="sq-pzCheese" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffdc73"/><stop offset="1" stopColor="#f7b53c"/></linearGradient><linearGradient id="sq-pzCrust" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eeb25e"/><stop offset="1" stopColor="#c8782c"/></linearGradient><radialGradient id="sq-pzPep" cx=".38" cy=".34" r=".72"><stop offset="0" stopColor="#e45a40"/><stop offset=".72" stopColor="#bf3529"/><stop offset="1" stopColor="#8e2219"/></radialGradient></defs>
    <path d="M28 54 Q100 22 172 54 L105 184 Q100 193 95 184 Z" fill="#3b1d0c" opacity=".16" transform="translate(5 7)"/>
  <path d="M28 54 Q100 22 172 54 L105 184 Q100 193 95 184 Z" fill="#d8502c" stroke="#2a160b" strokeWidth="3.2" strokeLinejoin="round"/>
  <path d="M38 60 Q100 34 162 60 L103 175 Q100 181 97 175 Z" fill="url(#sq-pzCheese)"/>
  <path d="M46 62 q8 10 2 22 q-3 7 4 9 M150 62 q-6 12 0 20 q4 8 -3 11 M96 50 q-4 10 2 16" fill="none" stroke="#ffe9a6" strokeWidth="5" strokeLinecap="round" opacity=".9"/>
  <ellipse cx="128" cy="116" rx="5" ry="3.4" fill="#fff0bd" opacity=".9"/><ellipse cx="70" cy="104" rx="4" ry="2.8" fill="#fff0bd" opacity=".9"/><ellipse cx="106" cy="150" rx="3.4" ry="2.4" fill="#fff0bd" opacity=".9"/><ellipse cx="114" cy="72" rx="3.6" ry="2.4" fill="#fff0bd" opacity=".9"/>
  <g stroke="#2a160b" strokeWidth="2.6">
    <circle cx="76" cy="84" r="15" fill="url(#sq-pzPep)"/><circle cx="126" cy="92" r="13.5" fill="url(#sq-pzPep)"/><circle cx="98" cy="128" r="12" fill="url(#sq-pzPep)"/><circle cx="100" cy="160" r="7.5" fill="url(#sq-pzPep)"/>
  </g>
  <g fill="#ffd2c4" opacity=".55"><ellipse cx="71" cy="79" rx="5" ry="3"/><ellipse cx="122" cy="87" rx="4.4" ry="2.7"/><ellipse cx="94" cy="124" rx="4" ry="2.4"/></g>
  <g fill="#7a1a12" opacity=".5"><circle cx="81" cy="89" r="1.8"/><circle cx="72" cy="91" r="1.4"/><circle cx="131" cy="97" r="1.6"/><circle cx="102" cy="133" r="1.4"/></g>
  <path d="M112 112 q10 -10 20 -4 q-6 12 -20 4 Z" fill="#3f8a46" stroke="#2a160b" strokeWidth="2.2" strokeLinejoin="round"/><path d="M113 112 q8 -3 16 -4" stroke="#7cc17a" strokeWidth="1.6" fill="none" strokeLinecap="round"/>
  <path d="M22 51 Q100 14 178 51" fill="none" stroke="#2a160b" strokeWidth="27" strokeLinecap="round"/>
  <path d="M22 51 Q100 14 178 51" fill="none" stroke="url(#sq-pzCrust)" strokeWidth="21" strokeLinecap="round"/>
  <path d="M38 42 Q100 14 162 42" fill="none" stroke="#f8cf8e" strokeWidth="4.5" strokeLinecap="round" opacity=".85"/>
  <g fill="#a35d22" opacity=".7"><ellipse cx="60" cy="44" rx="4" ry="2"/><ellipse cx="132" cy="38" rx="5" ry="2.2"/><ellipse cx="96" cy="36" rx="3" ry="1.6"/><ellipse cx="158" cy="50" rx="3.4" ry="1.8"/></g>
  </svg>
);

export const SushiArt: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
    <defs><linearGradient id="sq-suFish" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffab7e"/><stop offset="1" stopColor="#f0643c"/></linearGradient><linearGradient id="sq-suRice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fffdf6"/><stop offset="1" stopColor="#eee5d2"/></linearGradient></defs>
    <ellipse cx="102" cy="166" rx="74" ry="9" fill="#3b1d0c" opacity=".16"/>
  <rect x="34" y="92" width="134" height="68" rx="32" fill="url(#sq-suRice)" stroke="#2a160b" strokeWidth="3.2"/>
  <g fill="none" stroke="#d9ceb6" strokeWidth="2.4" strokeLinecap="round"><path d="M52 134 q6 -3 12 0"/><path d="M78 146 q6 -3 12 0"/><path d="M110 140 q6 -3 12 0"/><path d="M136 130 q6 -3 12 0"/><path d="M96 128 q5 -2 10 0"/><path d="M64 120 q5 -2 10 0"/></g>
  <path d="M20 100 C26 70 62 58 102 58 C146 58 178 68 182 96 C184 110 172 116 150 112 C120 108 84 112 52 120 C30 125 18 116 20 100 Z" fill="url(#sq-suFish)" stroke="#2a160b" strokeWidth="3.2" strokeLinejoin="round"/>
  <g fill="none" stroke="#ffe6d6" strokeWidth="5.5" strokeLinecap="round" opacity=".9"><path d="M54 70 C48 84 48 100 54 114"/><path d="M84 62 C78 78 78 96 84 110"/><path d="M116 61 C110 77 110 93 116 107"/><path d="M148 66 C142 80 142 94 148 106"/></g>
  <path d="M40 80 C58 66 90 62 120 63" fill="none" stroke="#ffd3bb" strokeWidth="4" strokeLinecap="round" opacity=".9"/>
  </svg>
);

export const GolfArt: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
    <defs><linearGradient id="sq-gfGreen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9edb8f"/><stop offset="1" stopColor="#5fae6a"/></linearGradient><radialGradient id="sq-gfBall" cx=".36" cy=".32" r=".75"><stop offset="0" stopColor="#ffffff"/><stop offset=".7" stopColor="#eef2f4"/><stop offset="1" stopColor="#c9d3da"/></radialGradient><linearGradient id="sq-gfFlag" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#f25a45"/><stop offset="1" stopColor="#d93a2c"/></linearGradient></defs>
    <ellipse cx="102" cy="160" rx="84" ry="24" fill="url(#sq-gfGreen)" stroke="#2a160b" strokeWidth="3.2"/>
  <path d="M40 156 Q100 140 164 156" fill="none" stroke="#b9e8aa" strokeWidth="5" strokeLinecap="round" opacity=".7"/>
  <ellipse cx="124" cy="160" rx="13" ry="4.6" fill="#1d3322"/>
  <path d="M124 160 V34" stroke="#2a160b" strokeWidth="7" strokeLinecap="round"/>
  <path d="M124 160 V34" stroke="#f7f3ea" strokeWidth="3.4" strokeLinecap="round"/>
  <path d="M126 36 C142 40 156 36 176 46 C160 54 146 58 126 70 Z" fill="url(#sq-gfFlag)" stroke="#2a160b" strokeWidth="3" strokeLinejoin="round"/>
  <path d="M132 44 C144 46 154 44 162 47" stroke="#ff8f7a" strokeWidth="3" fill="none" strokeLinecap="round"/>
  <ellipse cx="70" cy="164" rx="16" ry="4" fill="#2a160b" opacity=".22"/>
  <circle cx="70" cy="146" r="17" fill="url(#sq-gfBall)" stroke="#2a160b" strokeWidth="3"/>
  <g fill="#b7c3cb"><circle cx="64" cy="141" r="2"/><circle cx="72" cy="139" r="2"/><circle cx="78" cy="146" r="2"/><circle cx="68" cy="149" r="2"/><circle cx="75" cy="153" r="1.8"/><circle cx="61" cy="150" r="1.8"/></g>
  </svg>
);

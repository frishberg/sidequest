import React, { useState } from 'react';

interface ClinkSplashProps {
  onEnter: () => void;
}

export const ClinkSplash: React.FC<ClinkSplashProps> = ({ onEnter }) => {
  const [clinking, setClinking] = useState(false);

  const handleClink = () => {
    if (clinking) return;
    setClinking(true);
    try {
      navigator.vibrate?.([14, 40, 22]);
    } catch {
      // ignore if unsupported
    }
    window.setTimeout(() => {
      onEnter();
    }, 680);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      className={`onb-splash onb-clink-splash ${clinking ? 'is-clinking' : ''}`}
      onClick={handleClink}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClink();
        }
      }}
      data-testid="onb-knock-enter"
      aria-label="Tap to clink and enter Sidequest"
    >
      <div className="onb-splash-glow" aria-hidden="true" />

      <div className="onb-clink-center">
        <span className="onb-clink-wordmark">sidequest</span>

        <div className="onb-clink-stage" aria-hidden="true">
          <svg
            className="onb-clink-svg"
            viewBox="0 0 240 164"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Clink impact sparks (appear at rim contact) */}
            <g className="sq-clink-sparks">
              <circle className="sq-clink-ring" cx="120" cy="40" r="10" />
              <line x1="120" y1="22" x2="120" y2="10" stroke="#1D211D" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="107" y1="27" x2="98" y2="18" stroke="#EF4444" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="133" y1="27" x2="142" y2="18" stroke="#E5A232" strokeWidth="2.2" strokeLinecap="round" />
            </g>

            {/* Left drink: Dirty Martini */}
            <g className="sq-drink-left">
              {/* Liquid fill */}
              <path
                d="M 48 56 L 96 56 L 72 91 Z"
                fill="#D9DDA2"
                fillOpacity="0.82"
              />
              {/* Cocktail pick */}
              <line
                x1="88"
                y1="38"
                x2="63"
                y2="78"
                stroke="#1D211D"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
              {/* Olive + red pimento */}
              <ellipse
                cx="75.5"
                cy="58"
                rx="6.2"
                ry="4.8"
                transform="rotate(-32 75.5 58)"
                fill="#768748"
                stroke="#1D211D"
                strokeWidth="1.8"
              />
              <circle cx="78.2" cy="56.3" r="1.8" fill="#EF4444" />

              {/* Martini glass outline */}
              <path
                d="M 38 44 L 106 44 L 72 94 Z"
                stroke="#1D211D"
                strokeWidth="2.4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {/* Stem + foot */}
              <line
                x1="72"
                y1="94"
                x2="72"
                y2="138"
                stroke="#1D211D"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <line
                x1="54"
                y1="138"
                x2="90"
                y2="138"
                stroke="#1D211D"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </g>

            {/* Right drink: Draft Beer Pint */}
            <g className="sq-drink-right">
              {/* Golden beer body */}
              <path
                d="M 143 56 L 195 56 L 187.5 137 L 150.5 137 Z"
                fill="#EAA93A"
                fillOpacity="0.88"
              />
              {/* White foam collar */}
              <path
                d="M 141.5 41 L 196.5 41 L 195.2 56.5 Q 186 60 178 56 Q 169 61 160 56 Q 150 60 142.8 56.5 Z"
                fill="#FFFFFF"
              />
              {/* Foam cap curve */}
              <path
                d="M 143 41 Q 150 32 160 36 Q 169 29 179 36 Q 188 32 195 41"
                fill="#FFFFFF"
                stroke="#1D211D"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Subtle glass highlight + rising bubbles */}
              <line
                x1="152"
                y1="67"
                x2="156"
                y2="122"
                stroke="#FFFFFF"
                strokeOpacity="0.55"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="174" cy="112" r="1.8" fill="#FFFFFF" fillOpacity="0.7" />
              <circle cx="180" cy="96" r="1.4" fill="#FFFFFF" fillOpacity="0.65" />
              <circle cx="171" cy="80" r="1.5" fill="#FFFFFF" fillOpacity="0.6" />

              {/* Pint glass outline */}
              <path
                d="M 141.5 41 L 150.5 138 L 187.5 138 L 196.5 41"
                stroke="#1D211D"
                strokeWidth="2.4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {/* Foam-to-beer waterline */}
              <path
                d="M 143 56.5 Q 151 60 160 56 Q 169 60.5 178 56 Q 187 60 195 56.5"
                stroke="#1D211D"
                strokeWidth="1.7"
                strokeOpacity="0.35"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          </svg>
        </div>

        <span className="onb-clink-prompt">
          {clinking ? 'cheers' : 'tap to clink'}
        </span>
      </div>
    </div>
  );
};

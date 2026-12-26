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
            {/* Minimal clink sparks */}
            <g className="sq-clink-sparks">
              <line x1="120" y1="22" x2="120" y2="11" stroke="#1D211D" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="108" y1="27" x2="100" y2="19" stroke="#769A52" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="132" y1="27" x2="140" y2="19" stroke="#EF4444" strokeWidth="2.2" strokeLinecap="round" />
            </g>

            {/* Left: Classic Martini — simple outline + solid green fill */}
            <g className="sq-drink-left">
              <path
                d="M 47 56 L 97 56 L 72 93 Z"
                fill="#769A52"
              />
              <path
                d="M 38 44 L 106 44 L 72 94 Z"
                stroke="#1D211D"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <line
                x1="72"
                y1="94"
                x2="72"
                y2="138"
                stroke="#1D211D"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <line
                x1="54"
                y1="138"
                x2="90"
                y2="138"
                stroke="#1D211D"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </g>

            {/* Right: Simple Beer Glass — simple outline + solid red fill */}
            <g className="sq-drink-right">
              <path
                d="M 143 56 L 195 56 L 187.5 137 L 150.5 137 Z"
                fill="#EF4444"
              />
              <path
                d="M 141.5 42 L 150.5 138 L 187.5 138 L 196.5 42 Z"
                stroke="#1D211D"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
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

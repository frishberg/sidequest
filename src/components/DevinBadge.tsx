import React from 'react';

interface DevinBadgeProps {
  variant?: 'warm' | 'kalshi' | 'neon';
}

export const DevinBadge: React.FC<DevinBadgeProps> = ({ variant = 'warm' }) => {
  return (
    <a
      className={`devin-pill ${
        variant === 'kalshi'
          ? 'devin-pill-kalshi'
          : variant === 'neon'
            ? 'devin-pill-neon'
            : ''
      }`}
      href="https://devin.ai"
      target="_blank"
      rel="noopener noreferrer"
      title="Built with Devin"
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="8" cy="7.5" r="3" fill="#12b886" stroke="#1b1714" strokeWidth="2" />
        <circle cx="16.5" cy="12" r="3" fill="#12b886" stroke="#1b1714" strokeWidth="2" />
        <circle cx="8" cy="16.5" r="3" fill="#12b886" stroke="#1b1714" strokeWidth="2" />
        <path
          d="M10.7 8.8L13.8 10.6M13.8 13.4L10.7 15.2"
          stroke="#1b1714"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <span>Made with Devin</span>
    </a>
  );
};

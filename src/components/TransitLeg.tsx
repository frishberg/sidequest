import React from 'react';
import { Car, Train } from 'lucide-react';

export interface TransitLegItem {
  mode: 'walk' | 'transit' | 'subway' | 'drive';
  line?: string;
  text: string;
}

function getMtaColor(line?: string): { bg: string; fg: string } {
  const key = (line || '').trim().toUpperCase();
  if (['1', '2', '3'].includes(key)) return { bg: '#ee352e', fg: '#ffffff' };
  if (['4', '5', '6'].includes(key)) return { bg: '#00933c', fg: '#ffffff' };
  if (key === '7') return { bg: '#b933ad', fg: '#ffffff' };
  if (['A', 'C', 'E'].includes(key)) return { bg: '#0039a6', fg: '#ffffff' };
  if (['B', 'D', 'F', 'M'].includes(key)) return { bg: '#ff6319', fg: '#ffffff' };
  if (key === 'G') return { bg: '#6cbe45', fg: '#ffffff' };
  if (['J', 'Z', 'J/M', 'JM'].includes(key)) return { bg: '#996633', fg: '#ffffff' };
  if (key === 'L') return { bg: '#808183', fg: '#ffffff' };
  if (['N', 'Q', 'R', 'W'].includes(key)) return { bg: '#fccc0a', fg: '#1b1714' };
  return { bg: '#1b1714', fg: '#ffffff' };
}

export const WalkingIcon: React.FC = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="13" cy="4" r="2" />
    <path d="m10 22 2-7 3 3v4" />
    <path d="m7 17 3-5 3-3 3 2 3-1" />
    <path d="m10 12-3 2" />
  </svg>
);

interface TransitLegProps {
  legs: TransitLegItem[];
  compact?: boolean;
}

function cleanWalkLabel(text: string): string {
  return text
    .replace(/\s+(north|south|east|west|uptown|downtown|northeast|northwest|southeast|southwest|nw|ne|sw|se)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export const TransitLeg: React.FC<TransitLegProps> = ({ legs, compact = false }) => {
  if (!legs || legs.length === 0) return null;
  return (
    <div
      className={`pizza-transit-leg ${compact ? 'is-compact' : ''}`}
      aria-label="Transit to next stop"
    >
      <div className="pizza-transit-pills">
        {legs.map((leg, i) => {
          const isSubway = leg.mode === 'transit' || leg.mode === 'subway';
          const isDrive = leg.mode === 'drive';
          if (isSubway && leg.line) {
            const { bg, fg } = getMtaColor(leg.line);
            return (
              <span key={i} className="pizza-transit-pill">
                <span
                  className="pizza-mta-bullet"
                  style={{ background: bg, color: fg }}
                >
                  {leg.line}
                </span>
                <span>{leg.text}</span>
              </span>
            );
          }
          return (
            <span key={i} className="pizza-transit-pill">
              {isSubway ? (
                <Train size={14} aria-hidden="true" />
              ) : isDrive ? (
                <Car size={14} aria-hidden="true" />
              ) : (
                <WalkingIcon />
              )}
              <span>{cleanWalkLabel(leg.text)}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
};

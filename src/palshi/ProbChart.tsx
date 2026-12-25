import React from 'react';
import type { PricePoint } from './types';
import { probToCents } from './lmsr';

interface ProbChartProps {
  history: PricePoint[];
  height?: number;
}

export const ProbChart: React.FC<ProbChartProps> = ({ history, height = 74 }) => {
  const points = history.length >= 2 ? history : [...history, history[0] || { ts: 'Now', probYes: 0.5 }];
  const width = 260;
  const padX = 6;
  const padY = 8;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const coords = points.map((pt, idx) => {
    const x = padX + (idx / Math.max(1, points.length - 1)) * plotW;
    const y = padY + (1 - pt.probYes) * plotH;
    return { x, y, prob: pt.probYes };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
    height - padY
  ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

  const last = coords[coords.length - 1];
  const first = coords[0];
  const isUp = last.prob >= first.prob;
  const strokeColor = isUp ? '#00b871' : '#e5484d';
  const gradId = `pg-${Math.round(last.x)}-${probToCents(last.prob)}-${points.length}`;
  const midY = padY + plotH * 0.5;

  return (
    <div className="prob-chart-wrap" aria-hidden="true">
      <svg viewBox={`0 0 ${width} ${height}`} className="prob-chart-svg" preserveAspectRatio="none">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.24" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        <line
          x1={padX}
          y1={midY}
          x2={width - padX}
          y2={midY}
          stroke="#cfe4da"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />

        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={last.x} cy={last.y} r="4.5" fill={strokeColor} stroke="#ffffff" strokeWidth="2" />
      </svg>
    </div>
  );
};

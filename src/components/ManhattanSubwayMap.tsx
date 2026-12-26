import React from 'react';

interface SubwayLine {
  id: string;
  name: string;
  color: string;
  d: string;
  delay: string;
  duration: string;
}

const MANHATTAN_PATH =
  'M 197 34 ' +
  'Q 206 32 209 42 ' +
  'Q 216 74 212 114 ' +
  'Q 209 144 217 182 ' +
  'Q 220 202 212 246 ' +
  'Q 203 292 197 332 ' +
  'Q 192 368 197 404 ' +
  'Q 207 438 202 456 ' +
  'Q 196 474 166 496 ' +
  'Q 148 510 139 524 ' +
  'Q 131 531 122 524 ' +
  'Q 113 506 112 478 ' +
  'Q 112 442 116 404 ' +
  'Q 120 364 128 326 ' +
  'Q 138 278 151 224 ' +
  'Q 165 162 178 104 ' +
  'Q 188 58 197 34 Z';

const SUBWAY_LINES: SubwayLine[] = [
  {
    id: 'red-123',
    name: '1 2 3',
    color: '#EE352E',
    d: 'M 195 48 Q 182 116 168 194 Q 156 262 149 298 Q 145 330 142 360 Q 137 404 132 444 Q 126 486 125 516',
    delay: '0.1s',
    duration: '1.5s',
  },
  {
    id: 'blue-ace',
    name: 'A C E',
    color: '#0039A6',
    d: 'M 201 56 Q 188 122 175 196 Q 163 260 155 298 Q 142 326 135 356 Q 128 394 130 416 Q 133 434 139 452 Q 139 480 134 504',
    delay: '0.26s',
    duration: '1.5s',
  },
  {
    id: 'green-456',
    name: '4 5 6',
    color: '#00933C',
    d: 'M 207 190 Q 198 248 188 302 Q 181 336 175 364 Q 168 400 163 432 Q 157 466 149 488 Q 141 506 134 517',
    delay: '0.42s',
    duration: '1.35s',
  },
  {
    id: 'orange-bdfm',
    name: 'B D F M',
    color: '#FF6319',
    d: 'M 185 156 Q 171 236 160 298 Q 157 332 153 360 Q 149 396 146 426 Q 146 440 160 447 Q 180 456 184 464 Q 182 474 173 482',
    delay: '0.58s',
    duration: '1.4s',
  },
  {
    id: 'yellow-nqrw',
    name: 'N Q R W',
    color: '#FCCC0A',
    d: 'M 202 232 Q 196 274 186 299 Q 180 309 166 310 Q 155 312 150 334 Q 149 358 156 392 Q 160 412 154 446 Q 148 476 130 518',
    delay: '0.76s',
    duration: '1.45s',
  },
  {
    id: 'purple-7',
    name: '7',
    color: '#B933AD',
    d: 'M 127 354 Q 134 339 148 337 Q 166 340 189 345',
    delay: '1.02s',
    duration: '0.88s',
  },
  {
    id: 'grey-l',
    name: 'L',
    color: '#7C8286',
    d: 'M 125 402 Q 156 406 188 411',
    delay: '1.18s',
    duration: '0.82s',
  },
];

const TRANSFER_HUBS = [
  { id: 'columbus', cx: 152, cy: 298, delay: '1.05s' },
  { id: 'times-sq', cx: 147, cy: 337, delay: '1.22s' },
  { id: 'grand-central', cx: 179, cy: 343, delay: '1.38s' },
  { id: 'union-sq', cx: 164, cy: 407, delay: '1.55s' },
  { id: 'west-4', cx: 144, cy: 432, delay: '1.7s' },
  { id: 'fulton', cx: 134, cy: 504, delay: '1.86s' },
];

export const ManhattanSubwayMap: React.FC = () => {
  return (
    <div className="onb-map-stage" aria-hidden="true">
      <svg
        className="onb-manhattan-svg"
        viewBox="96 22 138 518"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter id="manhattanShadow" x="-18%" y="-6%" width="136%" height="114%">
            <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#1D211D" floodOpacity="0.07" />
          </filter>
        </defs>

        {/* Manhattan Island Silhouette */}
        <path
          className="onb-manhattan-island"
          d={MANHATTAN_PATH}
          fill="#FFFFFF"
          stroke="rgba(29, 33, 29, 0.07)"
          strokeWidth="1.2"
          filter="url(#manhattanShadow)"
        />

        {/* Central Park */}
        <polygon
          className="onb-central-park"
          points="177,212 194,216 177,298 160,294"
          fill="rgba(166, 178, 121, 0.34)"
        />

        {/* Animated MTA Trunk Lines */}
        <g>
          {SUBWAY_LINES.map((line) => (
            <path
              key={line.id}
              className="onb-subway-line"
              d={line.d}
              pathLength={1}
              stroke={line.color}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={
                {
                  '--line-delay': line.delay,
                  '--line-dur': line.duration,
                } as React.CSSProperties
              }
            />
          ))}

          {/* Crisp Transfer Hub Dots */}
          {TRANSFER_HUBS.map((hub) => (
            <circle
              key={hub.id}
              className="onb-station-dot"
              cx={hub.cx}
              cy={hub.cy}
              r="2.8"
              fill="#FFFFFF"
              stroke="#1D211D"
              strokeWidth="1.35"
              style={{ '--dot-delay': hub.delay } as React.CSSProperties}
            />
          ))}
        </g>
      </svg>
    </div>
  );
};

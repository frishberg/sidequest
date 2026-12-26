import React from 'react';

interface SubwayLine {
  id: string;
  name: string;
  color: string;
  d: string;
  delay: string;
  duration: string;
}

/* Real Manhattan Island coastline projected from geographic lat/lon coordinates */
const MANHATTAN_PATH =
  'M 172.5 36.3 L 188.3 35.0 L 198.6 46.2 L 189.8 75.5 L 181.9 104.6 L 178.0 140.5 ' +
  'L 185.3 162.5 L 188.2 183.1 L 198.1 207.1 L 210.3 225.0 L 217.9 244.2 L 206.9 266.1 ' +
  'L 202.2 284.9 L 207.7 300.7 L 197.6 329.1 L 190.5 353.9 L 181.0 380.7 L 176.2 399.5 ' +
  'L 177.1 416.6 L 184.9 433.1 L 189.0 454.7 L 187.6 477.9 L 168.7 490.0 L 154.9 502.0 ' +
  'L 136.0 520.8 L 126.0 525.0 L 117.0 518.2 L 111.7 489.0 L 112.8 464.5 L 109.2 441.5 ' +
  'L 105.6 418.4 L 102.4 396.5 L 102.1 377.9 L 106.5 357.9 L 113.2 331.8 L 121.4 300.0 ' +
  'L 130.3 264.0 L 138.3 228.2 L 143.5 204.0 L 151.1 167.0 L 153.4 139.5 L 147.0 117.3 ' +
  'L 155.4 82.7 L 161.6 51.5 Z';

/* Real MTA trunk lines projected from actual station lat/lon coordinates */
const SUBWAY_LINES: SubwayLine[] = [
  {
    id: 'red-123',
    name: '1 2 3',
    color: '#EE352E',
    d: 'M 191.6 53.6 L 171.7 111.5 L 158.8 190.2 L 144.7 233.1 L 131.6 314.5 L 139.1 340.0 L 138.5 374.1 L 134.6 388.6 L 126.4 425.0 L 123.0 450.9 L 125.3 485.0 L 126.5 519.5',
    delay: '0.3s',
    duration: '2.6s',
  },
  {
    id: 'blue-ace',
    name: 'A C E',
    color: '#0039A6',
    d: 'M 185.2 59.5 L 166.3 138.5 L 163.8 218.2 L 156.6 260.5 L 139.6 339.0 L 131.5 370.8 L 128.8 386.3 L 121.4 420.5 L 129.9 439.5 L 129.7 470.4 L 128.3 497.6',
    delay: '0.95s',
    duration: '2.6s',
  },
  {
    id: 'green-456',
    name: '4 5 6',
    color: '#00933C',
    d: 'M 196.9 227.5 L 180.5 297.8 L 169.2 346.6 L 158.9 375.8 L 147.9 427.2 L 145.4 451.2 L 136.8 488.4 L 123.9 514.1',
    delay: '1.55s',
    duration: '2.4s',
  },
  {
    id: 'orange-bdfm',
    name: 'B D F M',
    color: '#FF6319',
    d: 'M 169.2 180.5 L 160.0 247.5 L 140.9 340.0 L 147.3 363.6 L 144.3 376.5 L 140.9 388.2 L 133.5 423.8 L 131.8 439.0 L 143.3 453.1 L 162.9 466.2 L 162.7 479.7',
    delay: '2.15s',
    duration: '2.4s',
  },
  {
    id: 'yellow-nqrw',
    name: 'N Q R W',
    color: '#FCCC0A',
    d: 'M 193.3 282.1 L 182.7 326.6 L 170.1 346.3 L 144.3 348.4 L 139.5 373.9 L 140.9 389.5 L 146.5 426.7 L 139.9 456.7 L 137.3 472.2 L 127.1 518.0',
    delay: '2.75s',
    duration: '2.4s',
  },
  {
    id: 'purple-7',
    name: '7',
    color: '#B933AD',
    d: 'M 111.4 381.9 L 138.5 374.1 L 145.2 376.2 L 159.4 376.2 L 174.9 377.1',
    delay: '3.45s',
    duration: '1.55s',
  },
  {
    id: 'grey-l',
    name: 'L',
    color: '#7C8286',
    d: 'M 121.4 420.5 L 133.5 423.8 L 147.7 427.2 L 166.2 431.8 L 177.6 432.6',
    delay: '3.95s',
    duration: '1.45s',
  },
];

export const ManhattanSubwayMap: React.FC = () => {
  return (
    <div className="onb-map-stage" aria-hidden="true">
      <svg
        className="onb-manhattan-svg"
        viewBox="88 22 144 516"
        preserveAspectRatio="xMidYMid meet"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter id="manhattanShadow" x="-18%" y="-6%" width="136%" height="114%">
            <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#1D211D" floodOpacity="0.075" />
          </filter>
        </defs>

        {/* Geographically Accurate Manhattan Island Silhouette */}
        <path
          className="onb-manhattan-island"
          d={MANHATTAN_PATH}
          fill="#FFFFFF"
          stroke="rgba(29, 33, 29, 0.08)"
          strokeWidth="1.15"
          strokeLinejoin="miter"
          filter="url(#manhattanShadow)"
        />

        {/* Central Park (59th St to 110th St, CPW to 5th Ave) */}
        <polygon
          className="onb-central-park"
          points="160.5,247.0 179.9,251.7 158.5,344.6 139.2,340.2"
          fill="rgba(166, 178, 121, 0.36)"
        />

        {/* Slowly Expanding MTA Subway Lines */}
        <g>
          {SUBWAY_LINES.map((line) => (
            <path
              key={line.id}
              className="onb-subway-line"
              d={line.d}
              pathLength={1}
              stroke={line.color}
              strokeWidth="3.1"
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
        </g>
      </svg>
    </div>
  );
};

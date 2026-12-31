import React from 'react';

// Coordinates follow the upper semicircle, from 0 at the left to 100 at the right.
function dialPoint(value, radius) {
  const angle = Math.PI * (1 - value / 100);
  return {
    x: 150 + radius * Math.cos(angle),
    y: 139 - radius * Math.sin(angle)
  };
}

export function RecallDial({ grade, label }) {
  const bands = ['#d99379', '#dcb75e', '#9dbd90'];
  return <div className="recall-dial" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={grade} aria-valuetext={grade + '%'}>
    <svg viewBox="0 0 300 164" aria-hidden="true" focusable="false">
      <path d="M 15 139 A 135 135 0 0 1 285 139" fill="none" stroke="#65768a" />
      {bands.map((color, index) => {
        const start = dialPoint(index * 100 / 3 + (index ? 0.6 : 0), 124);
        const end = dialPoint((index + 1) * 100 / 3 - (index < 2 ? 0.6 : 0), 124);
        return <path key={color} d={`M ${start.x} ${start.y} A 124 124 0 0 1 ${end.x} ${end.y}`} fill="none" stroke={color} strokeWidth="10" />;
      })}
      {Array.from({ length: 41 }, (_, index) => {
        const value = index * 2.5;
        const major = index % 10 === 0;
        const start = dialPoint(value, 114);
        const end = dialPoint(value, major ? 102 : 109);
        const tickLabel = dialPoint(value, 88);
        return <g key={value}>
          <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke={major ? '#f3eee5' : '#96a9b9'} strokeWidth={major ? 1.8 : 1} />
          {major && <text x={tickLabel.x} y={tickLabel.y + 4} textAnchor="middle" fill="#eee9df" fontSize="11">{value}</text>}
        </g>;
      })}
      <g className="recall-needle" style={{
        transform: `rotate(${grade * 1.8 - 90}deg)`
      }}>
        <path d="M 146 149 L 149 28 Q 150 24 151 28 L 154 149 Z" fill="#f6e7c9" />
      </g>
      <circle cx="150" cy="139" r="9" fill="#d5a07c" stroke="#263c50" strokeWidth="3" />
      <circle cx="150" cy="139" r="2.5" fill="#263c50" />
    </svg>
    <div className="dial-reading" aria-hidden="true">{grade}<span>%</span></div>
  </div>;
}

import React from 'react';

export const HexIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="hexBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#083344" />
        <stop offset="100%" stopColor="#0c4a6e" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="16" fill="url(#hexBg)" />
    <polygon
      points="32,10 50,20.5 50,41.5 32,52 14,41.5 14,20.5"
      fill="#0e7490"
      fillOpacity="0.45"
      stroke="#22d3ee"
      strokeWidth="2.8"
    />
    <polygon
      points="32,19 42,25 42,37 32,43 22,37 22,25"
      fill="#f43f5e"
      fillOpacity="0.9"
      stroke="#fda4af"
      strokeWidth="1.6"
    />
    <circle cx="32" cy="31" r="4" fill="#ffffff" fillOpacity="0.85" />
  </svg>
);

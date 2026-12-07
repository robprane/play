import React from 'react';

export const GomokuIcon: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="gomokuBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#4c0519" />
        <stop offset="100%" stopColor="#881337" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="16" fill="url(#gomokuBg)" />
    <path
      d="M15 20h34M15 32h34M15 44h34M20 15v34M32 15v34M44 15v34"
      stroke="#fda4af"
      strokeOpacity="0.48"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <circle cx="20" cy="20" r="5.2" fill="#0f172a" stroke="#e2e8f0" strokeOpacity="0.35" strokeWidth="1.2" />
    <circle cx="32" cy="32" r="5.2" fill="#ffffff" />
    <circle cx="44" cy="44" r="5.2" fill="#0f172a" stroke="#e2e8f0" strokeOpacity="0.35" strokeWidth="1.2" />
    <circle cx="44" cy="20" r="4.8" fill="#ffffff" />
    <circle cx="20" cy="44" r="4.8" fill="#fb7185" />
  </svg>
);

import React from 'react';

export const FourInARowIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="f4IconBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#0f2942" />
        <stop offset="100%" stopColor="#091a2e" />
      </linearGradient>
      <linearGradient id="f4IconBoard" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#2563eb" />
        <stop offset="100%" stopColor="#1d4ed8" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="16" fill="url(#f4IconBg)" />
    <rect
      x="9"
      y="12"
      width="46"
      height="40"
      rx="9"
      fill="url(#f4IconBoard)"
      stroke="#60a5fa"
      strokeOpacity="0.45"
      strokeWidth="1.5"
    />
    <circle cx="20.5" cy="23.5" r="5.5" fill="#facc15" />
    <circle cx="32" cy="23.5" r="5.5" fill="#0b1f38" />
    <circle cx="43.5" cy="23.5" r="5.5" fill="#ef4444" />
    <circle cx="20.5" cy="39.5" r="5.5" fill="#ef4444" />
    <circle cx="32" cy="39.5" r="5.5" fill="#facc15" />
    <circle cx="43.5" cy="39.5" r="5.5" fill="#facc15" />
    <path d="M13 52h38" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.65" />
  </svg>
);

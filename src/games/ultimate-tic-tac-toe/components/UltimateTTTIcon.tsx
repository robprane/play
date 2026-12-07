import React from 'react';

export const UltimateTTTIcon: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="utttBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#1e1b4b" />
        <stop offset="100%" stopColor="#3b0764" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="16" fill="url(#utttBg)" />
    <path
      d="M25 12v40M39 12v40M12 25h40M12 39h40"
      stroke="#a78bfa"
      strokeOpacity="0.65"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M15 15l7 7M22 15l-7 7"
      stroke="#38bdf8"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <circle
      cx="32"
      cy="32"
      r="4.2"
      fill="none"
      stroke="#fb7185"
      strokeWidth="2.8"
    />
    <path
      d="M42 42l7 7M49 42l-7 7"
      stroke="#38bdf8"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <circle
      cx="45.5"
      cy="18.5"
      r="3.2"
      fill="none"
      stroke="#fb7185"
      strokeOpacity="0.8"
      strokeWidth="2.2"
    />
  </svg>
);

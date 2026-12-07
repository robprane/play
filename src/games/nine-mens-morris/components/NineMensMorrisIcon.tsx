import React from 'react';

export const NineMensMorrisIcon: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="nmmBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#1e1b4b" />
        <stop offset="100%" stopColor="#3b0764" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="16" fill="url(#nmmBg)" />
    {/* Concentric squares */}
    <rect
      x="12"
      y="12"
      width="40"
      height="40"
      rx="2"
      fill="none"
      stroke="#c4b5fd"
      strokeWidth="2.4"
      strokeOpacity="0.85"
    />
    <rect
      x="20"
      y="20"
      width="24"
      height="24"
      rx="1.5"
      fill="none"
      stroke="#c4b5fd"
      strokeWidth="2.2"
      strokeOpacity="0.85"
    />
    <rect
      x="27"
      y="27"
      width="10"
      height="10"
      fill="none"
      stroke="#c4b5fd"
      strokeWidth="2"
      strokeOpacity="0.85"
    />
    {/* Midlines */}
    <line x1="32" y1="12" x2="32" y2="27" stroke="#c4b5fd" strokeWidth="2.2" />
    <line x1="32" y1="37" x2="32" y2="52" stroke="#c4b5fd" strokeWidth="2.2" />
    <line x1="12" y1="32" x2="27" y2="32" stroke="#c4b5fd" strokeWidth="2.2" />
    <line x1="37" y1="32" x2="52" y2="32" stroke="#c4b5fd" strokeWidth="2.2" />
    {/* Sample mill & opposing stones */}
    <circle cx="12" cy="12" r="4" fill="#f8fafc" stroke="#a78bfa" strokeWidth="1.5" />
    <circle cx="32" cy="12" r="4" fill="#f8fafc" stroke="#a78bfa" strokeWidth="1.5" />
    <circle cx="52" cy="12" r="4" fill="#f8fafc" stroke="#a78bfa" strokeWidth="1.5" />
    <circle cx="20" cy="44" r="4" fill="#f59e0b" stroke="#fde68a" strokeWidth="1.5" />
    <circle cx="44" cy="44" r="4" fill="#f59e0b" stroke="#fde68a" strokeWidth="1.5" />
  </svg>
);

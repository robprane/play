import React, { useId } from 'react';

export const MancalaIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bgId = `mancala-icon-bg-${uid}`;
  const boardId = `mancala-icon-board-${uid}`;

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#431407" />
          <stop offset="100%" stopColor="#1c0a03" />
        </linearGradient>
        <linearGradient id={boardId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9a3412" />
          <stop offset="100%" stopColor="#7c2d12" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="7"
        y="17"
        width="50"
        height="30"
        rx="14"
        fill={`url(#${boardId})`}
        stroke="#fb923c"
        strokeOpacity="0.65"
        strokeWidth="2"
      />
      <rect x="11" y="22" width="7" height="20" rx="3.5" fill="#291206" />
      <rect x="46" y="22" width="7" height="20" rx="3.5" fill="#291206" />
      <circle cx="25" cy="26" r="3.4" fill="#291206" />
      <circle cx="32" cy="26" r="3.4" fill="#291206" />
      <circle cx="39" cy="26" r="3.4" fill="#291206" />
      <circle cx="25" cy="38" r="3.4" fill="#291206" />
      <circle cx="32" cy="38" r="3.4" fill="#291206" />
      <circle cx="39" cy="38" r="3.4" fill="#291206" />
      <circle cx="25" cy="26" r="2.2" fill="#38bdf8" />
      <circle cx="32" cy="26" r="2.2" fill="#f472b6" />
      <circle cx="39" cy="26" r="2.2" fill="#fde047" />
      <circle cx="25" cy="38" r="2.2" fill="#4ade80" />
      <circle cx="32" cy="38" r="2.2" fill="#fb923c" />
      <circle cx="39" cy="38" r="2.2" fill="#c084fc" />
    </svg>
  );
};

import React, { useId } from 'react';

export const RenegadeIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bgId = `renegade-icon-bg-${uid}`;
  const boardId = `renegade-icon-board-${uid}`;

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#064e3b" />
          <stop offset="100%" stopColor="#022c22" />
        </linearGradient>
        <linearGradient id={boardId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#059669" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="9"
        y="9"
        width="46"
        height="46"
        rx="10"
        fill={`url(#${boardId})`}
        stroke="#34d399"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      <path
        d="M32 10v44M10 32h44"
        stroke="#a7f3d0"
        strokeOpacity="0.42"
        strokeWidth="1.8"
      />
      <circle cx="21.5" cy="21.5" r="7.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
      <circle cx="42.5" cy="21.5" r="7.5" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
      <circle cx="21.5" cy="42.5" r="7.5" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
      <circle cx="42.5" cy="42.5" r="7.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
    </svg>
  );
};

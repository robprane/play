import React from 'react';

export const CarcassonneIcon: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="gi-carc-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#92400e" />
          <stop offset="100%" stopColor="#451a03" />
        </linearGradient>
        <linearGradient id="gi-carc-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#gi-carc-bg)" />
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14"
        fill="none"
        stroke="#fbbf24"
        strokeOpacity="0.55"
        strokeWidth="2.5"
      />
      {/* Castle battlements & arched gate silhouette */}
      <path
        d="M16 48V24h6v5h5v-5h10v5h5v-5h6v24H37v-9a5 5 0 0 0-10 0v9H16z"
        fill="url(#gi-carc-gold)"
      />
      <path d="M25 14h14l-7-5-7 5z" fill="#fef3c7" />
    </svg>
  );
};

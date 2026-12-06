import React, { useId } from 'react';

export const MancalaIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bgId = `mancala-icon-bg-${uid}`;
  const pitId = `mancala-icon-pit-${uid}`;
  const blueId = `mancala-icon-blue-${uid}`;
  const orchidId = `mancala-icon-orchid-${uid}`;
  const tealId = `mancala-icon-teal-${uid}`;

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2f333c" />
          <stop offset="100%" stopColor="#202329" />
        </linearGradient>

        {/* Oblique concave recess mirroring .mancala-concave */}
        <linearGradient id={pitId} x1="0.85" y1="0.15" x2="0.15" y2="0.85">
          <stop offset="0%" stopColor="#16181d" />
          <stop offset="52%" stopColor="#24272d" />
          <stop offset="100%" stopColor="#353942" />
        </linearGradient>

        {/* Azure glass marble (echoes a.oreki.co/prod/mancala/icon.svg) */}
        <radialGradient id={blueId} cx="38%" cy="35%" r="62%">
          <stop offset="0%" stopColor="#bae6fd" />
          <stop offset="48%" stopColor="#60a5fa" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </radialGradient>

        {/* Orchid glass marble (echoes default lch hue 328.12) */}
        <radialGradient id={orchidId} cx="38%" cy="35%" r="62%">
          <stop offset="0%" stopColor="#fae8ff" />
          <stop offset="48%" stopColor="#e879f9" />
          <stop offset="100%" stopColor="#a21caf" />
        </radialGradient>

        {/* Seafoam-teal glass marble */}
        <radialGradient id={tealId} cx="38%" cy="35%" r="62%">
          <stop offset="0%" stopColor="#ccfbf1" />
          <stop offset="48%" stopColor="#2dd4bf" />
          <stop offset="100%" stopColor="#0f766e" />
        </radialGradient>
      </defs>

      {/* Matte neumorphic card base */}
      <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.08"
        strokeWidth="1.2"
      />

      {/* Recessed concave pit */}
      <circle
        cx="32"
        cy="32"
        r="22.5"
        fill={`url(#${pitId})`}
        stroke="#13151a"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
      {/* Subtle lower-right rim highlight for concave depth */}
      <path
        d="M 16 48 A 22.5 22.5 0 0 0 48 16"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.12"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Soft contact shadows under the three nestled glass marbles */}
      <ellipse cx="25.5" cy="28.5" rx="9.2" ry="8.4" fill="#090a0d" fillOpacity="0.38" />
      <ellipse cx="40.5" cy="31" rx="8.8" ry="8" fill="#090a0d" fillOpacity="0.38" />
      <ellipse cx="31" cy="42.5" rx="8.8" ry="8" fill="#090a0d" fillOpacity="0.4" />

      {/* Marble 1: Sky Azure */}
      <g>
        <circle cx="24.5" cy="26.5" r="10.2" fill={`url(#${blueId})`} fillOpacity="0.92" />
        <ellipse
          cx="20.8"
          cy="22.4"
          rx="3.2"
          ry="2.0"
          fill="#ffffff"
          fillOpacity="0.54"
          transform="rotate(-30 20.8 22.4)"
        />
        <circle cx="19" cy="26.2" r="1.1" fill="#ffffff" fillOpacity="0.36" />
      </g>

      {/* Marble 2: Orchid Rose */}
      <g>
        <circle cx="39.5" cy="29" r="9.8" fill={`url(#${orchidId})`} fillOpacity="0.9" />
        <ellipse
          cx="36"
          cy="25"
          rx="3.0"
          ry="1.9"
          fill="#ffffff"
          fillOpacity="0.52"
          transform="rotate(-30 36 25)"
        />
        <circle cx="34.2" cy="28.6" r="1.05" fill="#ffffff" fillOpacity="0.34" />
      </g>

      {/* Marble 3: Mint Teal */}
      <g>
        <circle cx="30" cy="40.5" r="9.8" fill={`url(#${tealId})`} fillOpacity="0.92" />
        <ellipse
          cx="26.5"
          cy="36.5"
          rx="3.0"
          ry="1.9"
          fill="#ffffff"
          fillOpacity="0.54"
          transform="rotate(-30 26.5 36.5)"
        />
        <circle cx="24.7" cy="40.1" r="1.05" fill="#ffffff" fillOpacity="0.34" />
      </g>
    </svg>
  );
};

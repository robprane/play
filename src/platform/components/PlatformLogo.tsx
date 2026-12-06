import React, { useId } from 'react';

interface PlatformLogoProps {
  themed?: boolean;
  className?: string;
}

export const PlatformLogo: React.FC<PlatformLogoProps> = ({
  themed = false,
  className = 'w-9 h-9',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `logo-grad-${uid}`;
  const outerClipId = `logo-outer-${uid}`;
  const stopTransition = { transition: 'stop-color 500ms ease' };

  const stop0 = themed ? 'var(--game-logo-0, var(--game-accent, #FEA145))' : '#FEA145';
  const stop1 = themed ? 'var(--game-logo-1, var(--game-accent, #F6815C))' : '#F6815C';
  const stop2 = themed ? 'var(--game-logo-2, var(--game-accent, #E95D77))' : '#E95D77';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={36}
      height={36}
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={gradId}
          gradientUnits="userSpaceOnUse"
          x1="256"
          y1="0"
          x2="256"
          y2="512"
        >
          <stop offset="0%" stopColor={stop0} style={stopTransition} />
          <stop offset="50%" stopColor={stop1} style={stopTransition} />
          <stop offset="100%" stopColor={stop2} style={stopTransition} />
        </linearGradient>
        <clipPath id={outerClipId}>
          <circle cx="256" cy="256" r="256" />
        </clipPath>
        <clipPath id={`${uid}-corner-0`}>
          <circle cx="444.09" cy="-2.89" r="176.58" />
        </clipPath>
        <clipPath id={`${uid}-corner-1`}>
          <circle cx="560.34" cy="354.89" r="176.58" />
        </clipPath>
        <clipPath id={`${uid}-corner-2`}>
          <circle cx="256" cy="576" r="176.58" />
        </clipPath>
        <clipPath id={`${uid}-corner-3`}>
          <circle cx="-48.34" cy="354.89" r="176.58" />
        </clipPath>
        <clipPath id={`${uid}-corner-4`}>
          <circle cx="67.91" cy="-2.89" r="176.58" />
        </clipPath>

        <mask id={`${uid}-mask-main-0`} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
          <rect width="512" height="512" fill="#FFFFFF" />
          <circle cx="560.34" cy="354.89" r="254.04" fill="none" stroke="#000000" strokeWidth="51.64" />
        </mask>
        <mask id={`${uid}-mask-main-1`} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
          <rect width="512" height="512" fill="#FFFFFF" />
          <circle cx="256" cy="576" r="254.04" fill="none" stroke="#000000" strokeWidth="51.64" />
        </mask>
        <mask id={`${uid}-mask-main-2`} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
          <rect width="512" height="512" fill="#FFFFFF" />
          <circle cx="-48.34" cy="354.89" r="254.04" fill="none" stroke="#000000" strokeWidth="51.64" />
        </mask>
        <mask id={`${uid}-mask-main-3`} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
          <rect width="512" height="512" fill="#FFFFFF" />
          <circle cx="67.91" cy="-2.89" r="254.04" fill="none" stroke="#000000" strokeWidth="51.64" />
        </mask>
        <mask id={`${uid}-mask-main-4`} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
          <rect width="512" height="512" fill="#FFFFFF" />
          <circle cx="444.09" cy="-2.89" r="254.04" fill="none" stroke="#000000" strokeWidth="51.64" />
        </mask>

        <mask id={`${uid}-mask-wedge-0`} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
          <rect width="512" height="512" fill="#000000" />
          <circle cx="67.91" cy="-2.89" r="176.58" fill="#FFFFFF" />
          <circle cx="-48.34" cy="354.89" r="357.5" fill="#000000" />
        </mask>
        <mask id={`${uid}-mask-wedge-1`} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
          <rect width="512" height="512" fill="#000000" />
          <circle cx="444.09" cy="-2.89" r="176.58" fill="#FFFFFF" />
          <circle cx="67.91" cy="-2.89" r="357.5" fill="#000000" />
        </mask>
        <mask id={`${uid}-mask-wedge-2`} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
          <rect width="512" height="512" fill="#000000" />
          <circle cx="560.34" cy="354.89" r="176.58" fill="#FFFFFF" />
          <circle cx="444.09" cy="-2.89" r="357.5" fill="#000000" />
        </mask>
        <mask id={`${uid}-mask-wedge-3`} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
          <rect width="512" height="512" fill="#000000" />
          <circle cx="256" cy="576" r="176.58" fill="#FFFFFF" />
          <circle cx="560.34" cy="354.89" r="357.5" fill="#000000" />
        </mask>
        <mask id={`${uid}-mask-wedge-4`} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
          <rect width="512" height="512" fill="#000000" />
          <circle cx="-48.34" cy="354.89" r="176.58" fill="#FFFFFF" />
          <circle cx="256" cy="576" r="357.5" fill="#000000" />
        </mask>
      </defs>

      <g clipPath={`url(#${outerClipId})`} fill="none" stroke={`url(#${gradId})`} strokeWidth="52.02">
        <circle cx="444.09" cy="-2.89" r="228.22" mask={`url(#${uid}-mask-main-0)`} />
        <circle cx="444.09" cy="-2.89" r="305.87" clipPath={`url(#${uid}-corner-1)`} />
        <circle cx="444.09" cy="-2.89" r="305.87" mask={`url(#${uid}-mask-wedge-0)`} />

        <circle cx="560.34" cy="354.89" r="228.22" mask={`url(#${uid}-mask-main-1)`} />
        <circle cx="560.34" cy="354.89" r="305.87" clipPath={`url(#${uid}-corner-2)`} />
        <circle cx="560.34" cy="354.89" r="305.87" mask={`url(#${uid}-mask-wedge-1)`} />

        <circle cx="256" cy="576" r="228.22" mask={`url(#${uid}-mask-main-2)`} />
        <circle cx="256" cy="576" r="305.87" clipPath={`url(#${uid}-corner-3)`} />
        <circle cx="256" cy="576" r="305.87" mask={`url(#${uid}-mask-wedge-2)`} />

        <circle cx="-48.34" cy="354.89" r="228.22" mask={`url(#${uid}-mask-main-3)`} />
        <circle cx="-48.34" cy="354.89" r="305.87" clipPath={`url(#${uid}-corner-4)`} />
        <circle cx="-48.34" cy="354.89" r="305.87" mask={`url(#${uid}-mask-wedge-3)`} />

        <circle cx="67.91" cy="-2.89" r="228.22" mask={`url(#${uid}-mask-main-4)`} />
        <circle cx="67.91" cy="-2.89" r="305.87" clipPath={`url(#${uid}-corner-0)`} />
        <circle cx="67.91" cy="-2.89" r="305.87" mask={`url(#${uid}-mask-wedge-4)`} />
      </g>
    </svg>
  );
};

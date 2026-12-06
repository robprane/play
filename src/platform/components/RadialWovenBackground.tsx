import React, { useMemo } from 'react';
import { ResolvedTheme } from '../theme';

interface RadialWovenBackgroundProps {
  theme: ResolvedTheme;
}

// Exact concave pentagon path provided by the user (original viewBox 0 0 167 159)
const CONCAVE_PENTAGON_PATH =
  'M83.4814 0C106.721 25.5406 135.09 46.3296 166.963 60.7373C150.091 90.247 138.963 123.463 135.103 158.863C118.434 155.425 101.168 153.618 83.4814 153.618C65.7945 153.618 48.5292 155.424 31.8604 158.862C27.9997 123.463 16.8718 90.2469 0 60.7373C31.8726 46.3297 60.2422 25.5406 83.4814 0Z';

function buildPentagonTileDataUri(theme: ResolvedTheme): string {
  // Staggered 180x180 seamless repeating tile with warm-sunset tinted pentagons
  // Top-left center (~45,45), bottom-right center (~135,135) -> scale ~0.34 => ~56.8 x 54.1 px
  const fillPrimary = theme === 'light' ? '#ea7a45' : '#FEA145';
  const fillSecondary = theme === 'light' ? '#df4e6d' : '#E95D77';
  const opPrimary = theme === 'light' ? '0.16' : '0.11';
  const opSecondary = theme === 'light' ? '0.14' : '0.10';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180" fill="none">
  <g transform="translate(16.5 18) scale(0.34)">
    <path d="${CONCAVE_PENTAGON_PATH}" fill="${fillPrimary}" fill-opacity="${opPrimary}"/>
  </g>
  <g transform="translate(106.5 108) scale(0.34)">
    <path d="${CONCAVE_PENTAGON_PATH}" fill="${fillSecondary}" fill-opacity="${opSecondary}"/>
  </g>
</svg>`;

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * Clean infinite sideways-drifting concave pentagon pattern background.
 * Zero cursor glow or spotlight overlays.
 */
export const RadialWovenBackground: React.FC<RadialWovenBackgroundProps> = ({ theme }) => {
  const tileUrl = useMemo(() => buildPentagonTileDataUri(theme), [theme]);

  return (
    <div
      aria-hidden="true"
      className="pentagon-drift pointer-events-none fixed inset-0 z-0"
      style={{
        backgroundImage: `url("${tileUrl}")`,
        backgroundSize: '180px 180px',
        backgroundRepeat: 'repeat',
      }}
    />
  );
};

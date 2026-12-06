import React, { useMemo } from 'react';
import { ResolvedTheme } from '../theme';

interface RadialWovenBackgroundProps {
  theme: ResolvedTheme;
}

// Exact concave pentagon path provided by the user (original viewBox 0 0 167 159)
const CONCAVE_PENTAGON_PATH =
  'M83.4814 0C106.721 25.5406 135.09 46.3296 166.963 60.7373C150.091 90.247 138.963 123.463 135.103 158.863C118.434 155.425 101.168 153.618 83.4814 153.618C65.7945 153.618 48.5292 155.424 31.8604 158.862C27.9997 123.463 16.8718 90.2469 0 60.7373C31.8726 46.3297 60.2422 25.5406 83.4814 0Z';

const TILE_W = 64;
const TILE_H = Number((TILE_W * Math.sqrt(3)).toFixed(2));
const GRID_ROTATION_DEG = 15;

function buildPentagonMaskDataUri(): string {
  // Equilateral triangular lattice (2x SVG coordinates -> 128 x 221.7025)
  // Alpha mask rendered as solid black pentagons; continuous screen gradient is applied via CSS background
  const svgW = TILE_W * 2;
  const svgH = Number((svgW * Math.sqrt(3)).toFixed(4));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" fill="none">
  <g transform="translate(3.62 28.42) scale(0.34) rotate(-15)">
    <path d="${CONCAVE_PENTAGON_PATH}" fill="#000"/>
  </g>
  <g transform="translate(67.62 139.27) scale(0.34) rotate(-15)">
    <path d="${CONCAVE_PENTAGON_PATH}" fill="#000"/>
  </g>
</svg>`;

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * Clean infinite drifting concave pentagon pattern on a 15deg-tilted equilateral triangular grid,
 * colored by a continuous top-to-bottom full-screen Warm Sunset gradient.
 */
export const RadialWovenBackground: React.FC<RadialWovenBackgroundProps> = ({ theme }) => {
  const maskUrl = useMemo(() => buildPentagonMaskDataUri(), []);
  const gradient =
    theme === 'light'
      ? `linear-gradient(${180 - GRID_ROTATION_DEG}deg, #ea7a45 calc(50% - 50vh), #e86259 50%, #df4e6d calc(50% + 50vh))`
      : `linear-gradient(${180 - GRID_ROTATION_DEG}deg, #FEA145 calc(50% - 50vh), #F6815C 50%, #E95D77 calc(50% + 50vh))`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div
        className="pentagon-drift absolute left-1/2 top-1/2"
        style={
          {
            width: '160vmax',
            height: '160vmax',
            transform: `translate(-50%, -50%) rotate(${GRID_ROTATION_DEG}deg)`,
            '--pentagon-tile-w': `${TILE_W}px`,
            '--pentagon-tile-h': `${TILE_H}px`,
            opacity: theme === 'light' ? 0.17 : 0.12,
            backgroundImage: gradient,
            maskImage: `url("${maskUrl}")`,
            WebkitMaskImage: `url("${maskUrl}")`,
            maskSize: `${TILE_W}px ${TILE_H}px`,
            WebkitMaskSize: `${TILE_W}px ${TILE_H}px`,
            maskRepeat: 'repeat',
            WebkitMaskRepeat: 'repeat',
          } as React.CSSProperties
        }
      />
    </div>
  );
};

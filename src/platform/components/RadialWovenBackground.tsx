import React, { useMemo } from 'react';
import {
  RADIAL_PRESETS,
  buildWovenTilePatternDataUri,
  generateRadialWovenSvg,
  prefixSvgIds,
} from '../RadialWovenLogo';

/**
 * Logo-driven animated platform background generated mathematically using the exact
 * radial woven geometry algorithm from svg_logo_workbench.html:
 * 1) Base diagonal panning field of 4/5/6/8-pair woven emblems (subtle monochrome)
 * 2) Cursor-tracking spotlight layer illuminating the scrolling emblems in Warm Sunset gradient
 * 3) Slow rotating 5-pair monumental woven emblem watermark + soft sunset ambient glows
 */
export const RadialWovenBackground: React.FC = () => {
  const { monoTileUrl, gradientTileUrl, watermarkSvg } = useMemo(() => {
    const monoUrl = buildWovenTilePatternDataUri('mono');
    const gradUrl = buildWovenTilePatternDataUri('gradient');
    const rawCenter = generateRadialWovenSvg({
      ...RADIAL_PRESETS.p5,
      swRatio: 0.56,
      gapMult: 1.15,
      colorMode: 'gradient',
      c0: '#FEA145',
      c1: '#F6815C',
      c2: '#E95D77',
      gradAngle: 165,
      size: 512,
    });
    return {
      monoTileUrl: monoUrl,
      gradientTileUrl: gradUrl,
      watermarkSvg: prefixSvgIds(rawCenter, 'bg-center'),
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
      {/* Warm Sunset Ambient Glows */}
      <div
        className="woven-orb w-[34rem] h-[34rem] -top-36 -left-24 opacity-20"
        style={{ background: 'radial-gradient(circle, #FEA145 0%, transparent 70%)' }}
      />
      <div
        className="woven-orb w-[38rem] h-[38rem] -bottom-44 -right-28 opacity-20"
        style={{
          background: 'radial-gradient(circle, #E95D77 0%, transparent 70%)',
          animationDelay: '-8s',
        }}
      />

      {/* Base Monochromatic Panning Woven Tile Layer */}
      <div
        className="woven-pattern-pan absolute inset-0 opacity-[0.065]"
        style={{
          backgroundImage: `url("${monoTileUrl}")`,
          backgroundSize: '288px 288px',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 80% at 50% 45%, #000 35%, transparent 100%)',
          maskImage:
            'radial-gradient(ellipse 85% 80% at 50% 45%, #000 35%, transparent 100%)',
        }}
      />

      {/* Interactive Cursor Spotlight Layer — Lights Up Woven Emblems in Warm Sunset */}
      <div
        className="woven-pattern-pan absolute inset-0 opacity-45"
        style={{
          backgroundImage: `url("${gradientTileUrl}")`,
          backgroundSize: '288px 288px',
          WebkitMaskImage:
            'radial-gradient(420px circle at var(--spot-x, 50vw) var(--spot-y, 35vh), #000 0%, rgba(0,0,0,0.45) 45%, transparent 75%)',
          maskImage:
            'radial-gradient(420px circle at var(--spot-x, 50vw) var(--spot-y, 35vh), #000 0%, rgba(0,0,0,0.45) 45%, transparent 75%)',
        }}
      />

      {/* Soft Cursor Glow Aura */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(560px circle at var(--spot-x, 50vw) var(--spot-y, 35vh), rgba(246, 129, 92, 0.11), rgba(233, 93, 119, 0.05) 45%, transparent 75%)',
        }}
      />

      {/* Monumental Slow-Rotating Radial Woven Emblem */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className="woven-slow-spin w-[min(86vw,78vh)] h-[min(86vw,78vh)] opacity-[0.055]"
          dangerouslySetInnerHTML={{ __html: watermarkSvg }}
        />
      </div>
    </div>
  );
};

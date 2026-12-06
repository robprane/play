export interface RadialWovenLogoOptions {
  n?: number;
  d?: number;
  dtNear?: number;
  dtFar?: number;
  swRatio?: number;
  gapMult?: number;
  rotOffset?: number;
  padding?: number;
  mergeV?: boolean;
  showWedge?: boolean;
  colorMode?: 'gradient' | 'solid';
  solidColor?: string;
  c0?: string;
  c1?: string;
  c2?: string;
  gradAngle?: number;
  size?: number;
}

export const RADIAL_PRESETS: Record<'p4' | 'p5' | 'p6' | 'p8', RadialWovenLogoOptions> = {
  p4: {
    n: 4,
    d: 420,
    dtNear: 56.25,
    dtFar: 78.75,
    swRatio: 0.68,
    gapMult: 1,
    rotOffset: 0,
    padding: 0,
    mergeV: true,
    showWedge: true,
  },
  p5: {
    n: 5,
    d: 320,
    dtNear: 45,
    dtFar: 63,
    swRatio: 0.67,
    gapMult: 1,
    rotOffset: 0,
    padding: 0,
    mergeV: true,
    showWedge: true,
  },
  p6: {
    n: 6,
    d: 255,
    dtNear: 37.5,
    dtFar: 52.5,
    swRatio: 0.67,
    gapMult: 1,
    rotOffset: 0,
    padding: 0,
    mergeV: true,
    showWedge: true,
  },
  p8: {
    n: 8,
    d: 215,
    dtNear: 28.125,
    dtFar: 39.375,
    swRatio: 0.65,
    gapMult: 1,
    rotOffset: 0,
    padding: 0,
    mergeV: true,
    showWedge: true,
  },
};

/**
 * Exact radial woven geometry generator ported from svg_logo_workbench.html.
 */
export function generateRadialWovenSvg({
  n = 5,
  d = 320,
  dtNear = 45,
  dtFar = 63,
  swRatio = 0.67,
  gapMult = 1.0,
  rotOffset = 0,
  padding = 0,
  mergeV = true,
  showWedge = true,
  colorMode = 'gradient',
  solidColor = '#ffffff',
  c0 = '#FEA145',
  c1 = '#F6815C',
  c2 = '#E95D77',
  gradAngle = 180,
  size = 512,
}: RadialWovenLogoOptions = {}): string {
  const half = size / 2;
  const r = Math.max(64, half - padding);
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const fmt = (v: number) => Number(v.toFixed(2)).toString();

  const rNear = Math.sqrt(r * r + d * d - 2 * r * d * Math.cos(rad(dtNear)));
  const rFar = Math.sqrt(r * r + d * d - 2 * r * d * Math.cos(rad(dtFar)));
  const pitch = Math.max(2, rFar - rNear);
  const sw = pitch * swRatio;
  const gap = Math.max(0, (pitch - sw) * gapMult);

  const cutW = mergeV ? sw / 2 + gap : sw + 2 * gap;
  const rCutMid = mergeV ? rNear + cutW / 2 : rNear;
  const rLim = Math.max(1, rNear - sw / 2 - gap);
  const rWedgeCut = rFar + sw / 2 + gap;

  const step = 360 / n;
  const offset = -90 + step / 2 + rotOffset;
  const centers = Array.from({ length: n }, (_, i) => {
    const a = rad(offset + i * step);
    return [half + d * Math.cos(a), half + d * Math.sin(a)] as const;
  });

  const gRad = rad(gradAngle - 90);
  const gx1 = half - r * Math.cos(gRad);
  const gy1 = half - r * Math.sin(gRad);
  const gx2 = half + r * Math.cos(gRad);
  const gy2 = half + r * Math.sin(gRad);

  const strokeAttr = colorMode === 'gradient' ? 'url(#warm-sunset)' : solidColor;
  const gradientDef =
    colorMode === 'gradient'
      ? `    <linearGradient id="warm-sunset" gradientUnits="userSpaceOnUse" x1="${fmt(gx1)}" y1="${fmt(gy1)}" x2="${fmt(gx2)}" y2="${fmt(gy2)}">
      <stop offset="0%" stop-color="${c0}"/>
      <stop offset="50%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>\n`
      : '';

  const clips = centers
    .map(
      ([cx, cy], i) =>
        `    <clipPath id="corner-${i}"><circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(rLim)}"/></clipPath>`
    )
    .join('\n');

  const mainMasks = centers
    .map((_, i) => {
      const [nx, ny] = centers[(i + 1) % n];
      return `    <mask id="mask-main-${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="${size}" height="${size}">
      <rect width="${size}" height="${size}" fill="#FFFFFF"/>
      <circle cx="${fmt(nx)}" cy="${fmt(ny)}" r="${fmt(rCutMid)}" fill="none" stroke="#000000" stroke-width="${fmt(cutW)}"/>
    </mask>`;
    })
    .join('\n');

  const wedgeMasks = showWedge
    ? '\n' +
      centers
        .map((_, i) => {
          const [px, py] = centers[(i + n - 1) % n];
          const [ox, oy] = centers[(i + n - 2) % n];
          return `    <mask id="mask-wedge-${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="${size}" height="${size}">
      <rect width="${size}" height="${size}" fill="#000000"/>
      <circle cx="${fmt(px)}" cy="${fmt(py)}" r="${fmt(rLim)}" fill="#FFFFFF"/>
      <circle cx="${fmt(ox)}" cy="${fmt(oy)}" r="${fmt(rWedgeCut)}" fill="#000000"/>
    </mask>`;
        })
        .join('\n')
    : '';

  const circles = centers
    .map(([cx, cy], i) => {
      const cw = (i + 1) % n;
      const wedgeLine = showWedge
        ? `\n    <circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(rFar)}" mask="url(#mask-wedge-${i})"/>`
        : '';
      return `    <circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(rNear)}" mask="url(#mask-main-${i})"/>
    <circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(rFar)}" clip-path="url(#corner-${cw})"/>${wedgeLine}`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  <defs>
${gradientDef}    <clipPath id="outer-circle"><circle cx="${fmt(half)}" cy="${fmt(half)}" r="${fmt(r)}"/></clipPath>
${clips}
${mainMasks}${wedgeMasks}
  </defs>
  <g clip-path="url(#outer-circle)" fill="none" stroke="${strokeAttr}" stroke-width="${fmt(sw)}">
${circles}
  </g>
</svg>`;
}

export function prefixSvgIds(svgMarkup: string, prefix: string): string {
  return svgMarkup
    .replace(/^<\?xml[^>]*\?>\s*/i, '')
    .replace(/id="([^"]+)"/g, `id="${prefix}-$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefix}-$1)`);
}

function buildNestedEmblem(
  prefix: string,
  opts: RadialWovenLogoOptions,
  x: number,
  y: number,
  tileSize: number
): string {
  const raw = generateRadialWovenSvg(opts);
  const scoped = prefixSvgIds(raw, prefix);
  return scoped.replace(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">',
    `<svg x="${x}" y="${y}" width="${tileSize}" height="${tileSize}" viewBox="0 0 512 512">`
  );
}

/**
 * Generates a seamless 288x288 repeating pattern SVG data URI composed from the
 * 4-pair, 5-pair, 6-pair, and 8-pair radial woven variants from the workbench.
 */
export function buildWovenTilePatternDataUri(mode: 'mono' | 'gradient'): string {
  const styleOpts: RadialWovenLogoOptions =
    mode === 'gradient'
      ? { colorMode: 'gradient', c0: '#FEA145', c1: '#F6815C', c2: '#E95D77', gradAngle: 155 }
      : { colorMode: 'solid', solidColor: '#e5e7eb' };

  const emblem5 = buildNestedEmblem(
    `${mode}-p5`,
    { ...RADIAL_PRESETS.p5, ...styleOpts, rotOffset: 8 },
    18,
    18,
    108
  );
  const emblem4 = buildNestedEmblem(
    `${mode}-p4`,
    { ...RADIAL_PRESETS.p4, ...styleOpts, rotOffset: 15 },
    162,
    18,
    108
  );
  const emblem6 = buildNestedEmblem(
    `${mode}-p6`,
    { ...RADIAL_PRESETS.p6, ...styleOpts, rotOffset: -12 },
    162,
    162,
    108
  );
  const emblem8 = buildNestedEmblem(
    `${mode}-p8`,
    { ...RADIAL_PRESETS.p8, ...styleOpts, rotOffset: 6 },
    18,
    162,
    108
  );

  const guideStroke = mode === 'gradient' ? '#F6815C' : '#9ca3af';
  const tileSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="288" height="288" viewBox="0 0 288 288">
  <circle cx="144" cy="144" r="3" fill="${guideStroke}" opacity="0.45"/>
  <circle cx="0" cy="0" r="3" fill="${guideStroke}" opacity="0.45"/>
  <circle cx="288" cy="0" r="3" fill="${guideStroke}" opacity="0.45"/>
  <circle cx="0" cy="288" r="3" fill="${guideStroke}" opacity="0.45"/>
  <circle cx="288" cy="288" r="3" fill="${guideStroke}" opacity="0.45"/>
  ${emblem5}
  ${emblem4}
  ${emblem6}
  ${emblem8}
</svg>`;

  return `data:image/svg+xml,${encodeURIComponent(tileSvg)}`;
}

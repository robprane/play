import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { getPlatformColorMeta } from '../../../platform/colors';
import { ResolvedTheme } from '../../../platform/theme';
import { MancalaEngine, MancalaMovePreview } from '../engine/MancalaEngine';
import { useMancalaT } from '../i18n';

export interface FlyingStoneVisual {
  fromPit: number;
  toPit: number;
  progress: number; // 0..1
  targetSlotIndex: number;
}

export interface ActiveMancalaAnimFrame {
  displayedPits: number[];
  flyingStones: FlyingStoneVisual[];
  activePit: number | null;
  activeKind: 'pickup' | 'relay' | 'drop' | 'capture' | 'sweep' | null;
  handCount: number | null;
}

interface MancalaBoardProps {
  engine: MancalaEngine;
  version: number;
  canInteract: boolean;
  animationsEnabled: boolean;
  showPreview: boolean;
  resolvedTheme: ResolvedTheme;
  modalOpen?: boolean;
  animFrame?: ActiveMancalaAnimFrame | null;
  svgRef?: React.Ref<SVGSVGElement>;
  onOrientationChange?: (isPortrait: boolean) => void;
  onSowPit: (pitIndex: number) => void;
  onHoverPreviewChange?: (preview: MancalaMovePreview | null) => void;
}

// Jewel marble palette for deterministic pit stone rendering
const JEWEL_PALETTE = [
  ['#bae6fd', '#0284c7', '#0c4a6e'], // sapphire
  ['#fde68a', '#f59e0b', '#78350f'], // amber
  ['#a7f3d0', '#10b981', '#064e3b'], // emerald
  ['#fbcfe8', '#ec4899', '#831843'], // rose
  ['#ddd6fe', '#8b5cf6', '#4c1d95'], // amethyst
  ['#fed7aa', '#f97316', '#7c2d12'], // sunset
];

interface PitLayoutCoord {
  pitIndex: number;
  cx: number;
  cy: number;
  isStore: boolean;
  badgeX: number;
  badgeY: number;
}

interface StoreBox {
  pitIndex: number;
  x: number;
  y: number;
  w: number;
  h: number;
  rx: number;
  cx: number;
  cy: number;
  badgeX: number;
  badgeY: number;
}

interface MancalaLayout {
  isPortrait: boolean;
  totalW: number;
  totalH: number;
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
  pitR: number;
  p0Label: { x: number; y: number };
  p1Label: { x: number; y: number };
  stores: [StoreBox, StoreBox]; // index 0 -> store 13 (P1), index 1 -> store 6 (P0)
  pitsByIndex: PitLayoutCoord[]; // 0..13 ordered by pitIndex
}

const LANDSCAPE_PIT_X = [194, 300, 406, 512, 618, 724];
const PORTRAIT_PIT_Y = [194, 292, 390, 488, 586, 684];

function buildMancalaLayout(isPortrait: boolean): MancalaLayout {
  if (!isPortrait) {
    const pitR = 45;
    const topY = 122;
    const botY = 258;
    const store13: StoreBox = {
      pitIndex: 13,
      x: 44,
      y: 58,
      w: 88,
      h: 264,
      rx: 42,
      cx: 44 + 44,
      cy: 58 + 132,
      badgeX: 44 + 44,
      badgeY: 58 + 264 - 24,
    };
    const store6: StoreBox = {
      pitIndex: 6,
      x: 788,
      y: 58,
      w: 88,
      h: 264,
      rx: 42,
      cx: 788 + 44,
      cy: 58 + 132,
      badgeX: 788 + 44,
      badgeY: 58 + 264 - 24,
    };

    const pits: PitLayoutCoord[] = [];
    for (let i = 0; i <= 5; i++) {
      const cx = LANDSCAPE_PIT_X[i];
      pits.push({
        pitIndex: i,
        cx,
        cy: botY,
        isStore: false,
        badgeX: cx,
        badgeY: botY - pitR - 11,
      });
    }
    pits.push({
      pitIndex: 6,
      cx: store6.cx,
      cy: store6.cy,
      isStore: true,
      badgeX: store6.badgeX,
      badgeY: store6.badgeY,
    });
    for (let slot = 0; slot <= 5; slot++) {
      const pitIndex = 7 + slot;
      const visualCol = 5 - slot;
      const cx = LANDSCAPE_PIT_X[visualCol];
      pits.push({
        pitIndex,
        cx,
        cy: topY,
        isStore: false,
        badgeX: cx,
        badgeY: topY + pitR + 9,
      });
    }
    pits.push({
      pitIndex: 13,
      cx: store13.cx,
      cy: store13.cy,
      isStore: true,
      badgeX: store13.badgeX,
      badgeY: store13.badgeY,
    });

    return {
      isPortrait: false,
      totalW: 920,
      totalH: 380,
      boardX: 16,
      boardY: 26,
      boardW: 888,
      boardH: 328,
      pitR,
      p1Label: { x: 460, y: 14 },
      p0Label: { x: 460, y: 367 },
      stores: [store13, store6],
      pitsByIndex: pits,
    };
  }

  // Portrait 380x880: 90 deg CW layout (Left column = P0 [0..5], Right column = P1 [12..7])
  const pitR = 43;
  const leftColX = 100;
  const rightColX = 280;
  const store13: StoreBox = {
    pitIndex: 13,
    x: 54,
    y: 48,
    w: 272,
    h: 82,
    rx: 41,
    cx: 190,
    cy: 48 + 41,
    badgeX: 190,
    badgeY: 126,
  };
  const store6: StoreBox = {
    pitIndex: 6,
    x: 54,
    y: 750,
    w: 272,
    h: 82,
    rx: 41,
    cx: 190,
    cy: 750 + 41,
    badgeX: 190,
    badgeY: 754,
  };

  const pits: PitLayoutCoord[] = [];
  for (let i = 0; i <= 5; i++) {
    const cy = PORTRAIT_PIT_Y[i];
    pits.push({
      pitIndex: i,
      cx: leftColX,
      cy,
      isStore: false,
      badgeX: leftColX + pitR + 21,
      badgeY: cy,
    });
  }
  pits.push({
    pitIndex: 6,
    cx: store6.cx,
    cy: store6.cy,
    isStore: true,
    badgeX: store6.badgeX,
    badgeY: store6.badgeY,
  });
  for (let slot = 0; slot <= 5; slot++) {
    const pitIndex = 7 + slot;
    const visualRow = 5 - slot; // 12 at top, 7 at bottom
    const cy = PORTRAIT_PIT_Y[visualRow];
    pits.push({
      pitIndex,
      cx: rightColX,
      cy,
      isStore: false,
      badgeX: rightColX - pitR - 21,
      badgeY: cy,
    });
  }
  pits.push({
    pitIndex: 13,
    cx: store13.cx,
    cy: store13.cy,
    isStore: true,
    badgeX: store13.badgeX,
    badgeY: store13.badgeY,
  });

  return {
    isPortrait: true,
    totalW: 380,
    totalH: 880,
    boardX: 18,
    boardY: 28,
    boardW: 344,
    boardH: 824,
    pitR,
    p1Label: { x: 190, y: 14 },
    p0Label: { x: 190, y: 867 },
    stores: [store13, store6],
    pitsByIndex: pits,
  };
}

const LANDSCAPE_LAYOUT = buildMancalaLayout(false);
const PORTRAIT_LAYOUT = buildMancalaLayout(true);

function getStoneSlotOffset(
  pitIndex: number,
  slotIndex: number,
  isStore: boolean,
  isPortrait: boolean
): { dx: number; dy: number; paletteIdx: number } {
  const goldenAngle = 2.399963229728653;
  const paletteIdx = (pitIndex * 3 + slotIndex) % JEWEL_PALETTE.length;
  const theta = slotIndex * goldenAngle + pitIndex * 0.73;

  if (isStore) {
    const layerIdx = slotIndex % 28;
    const t = Math.sqrt((layerIdx + 0.45) / 28);
    const rx = (isPortrait ? 88 : 25) * t;
    const ry = (isPortrait ? 21 : 88) * t;
    return {
      dx: Math.cos(theta) * rx,
      dy: Math.sin(theta) * ry,
      paletteIdx,
    };
  }

  if (slotIndex === 0) {
    return { dx: 0, dy: 0, paletteIdx };
  }
  const ringIdx = slotIndex <= 12 ? slotIndex : ((slotIndex - 1) % 12) + 1;
  const r = Math.min(25, 7.2 * Math.sqrt(ringIdx));
  return {
    dx: Math.cos(theta) * r,
    dy: Math.sin(theta) * r,
    paletteIdx,
  };
}

function getStoneOffsets(
  pitIndex: number,
  count: number,
  isStore: boolean,
  isPortrait: boolean
): { dx: number; dy: number; paletteIdx: number }[] {
  const maxRender = isStore ? 42 : 24;
  const shown = Math.min(count, maxRender);
  const out: { dx: number; dy: number; paletteIdx: number }[] = [];
  for (let i = 0; i < shown; i++) {
    out.push(getStoneSlotOffset(pitIndex, i, isStore, isPortrait));
  }
  return out;
}

export const MancalaBoard: React.FC<MancalaBoardProps> = ({
  engine,
  version,
  canInteract,
  animationsEnabled,
  showPreview,
  resolvedTheme,
  modalOpen = false,
  animFrame = null,
  svgRef,
  onOrientationChange,
  onSowPit,
  onHoverPreviewChange,
}) => {
  const { t } = useMancalaT();
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const woodGradId = `mancala-wood-${rawUid}`;
  const recessGradId = `mancala-recess-${rawUid}`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth * 1.05;
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nextPortrait = rect.height > rect.width * 1.05;
      setIsPortrait((prev) => (prev === nextPortrait ? prev : nextPortrait));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    onOrientationChange?.(isPortrait);
  }, [isPortrait, onOrientationChange]);

  const layout = isPortrait ? PORTRAIT_LAYOUT : LANDSCAPE_LAYOUT;
  const renderPits = animFrame ? animFrame.displayedPits : engine.pits;

  const currentPlayer = engine.getCurrentPlayer();
  const activeColor = getPlatformColorMeta(currentPlayer.color);
  const p0Color = getPlatformColorMeta(engine.players[0]?.color ?? 2);
  const p1Color = getPlatformColorMeta(engine.players[1]?.color ?? 0);

  const [hoveredPit, setHoveredPit] = useState<number | null>(null);
  const [focusedSlot, setFocusedSlot] = useState<number>(0);

  useEffect(() => {
    if (!canInteract) {
      setHoveredPit(null);
    }
  }, [canInteract, version]);

  const activeVisualPits = useMemo(() => {
    if (isPortrait) {
      return currentPlayer.id === 0 ? [0, 1, 2, 3, 4, 5] : [12, 11, 10, 9, 8, 7];
    }
    return currentPlayer.id === 0 ? [0, 1, 2, 3, 4, 5] : [12, 11, 10, 9, 8, 7];
  }, [currentPlayer.id, isPortrait]);

  // Keep keyboard focus on a playable pit when available
  useEffect(() => {
    if (!canInteract) return;
    const focusedPit = activeVisualPits[focusedSlot] ?? activeVisualPits[0];
    if (!engine.canSow(focusedPit, currentPlayer.id)) {
      const firstLegal = activeVisualPits.findIndex((p) => engine.canSow(p, currentPlayer.id));
      if (firstLegal !== -1) {
        setFocusedSlot(firstLegal);
      }
    }
  }, [canInteract, activeVisualPits, focusedSlot, engine, currentPlayer.id, version]);

  // Keyboard navigation (Arrows in both horizontal & portrait orientations)
  useEffect(() => {
    if (!canInteract || modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedSlot((prev) => (prev - 1 + 6) % 6);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedSlot((prev) => (prev + 1) % 6);
      } else if (e.key === 'Enter' || e.key === ' ') {
        const pit = activeVisualPits[focusedSlot];
        if (pit !== undefined && engine.canSow(pit, currentPlayer.id)) {
          e.preventDefault();
          onSowPit(pit);
        }
      } else if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        const pit = activeVisualPits[idx];
        setFocusedSlot(idx);
        if (pit !== undefined && engine.canSow(pit, currentPlayer.id)) {
          e.preventDefault();
          onSowPit(pit);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canInteract, modalOpen, activeVisualPits, focusedSlot, engine, currentPlayer.id, onSowPit]);

  const activePreviewPit =
    canInteract && hoveredPit !== null && engine.canSow(hoveredPit, currentPlayer.id)
      ? hoveredPit
      : null;

  const hoverPreview = useMemo(() => {
    if (activePreviewPit === null) return null;
    return engine.previewMove(activePreviewPit, currentPlayer.id);
  }, [activePreviewPit, engine, currentPlayer.id, version]);

  useEffect(() => {
    onHoverPreviewChange?.(hoverPreview);
  }, [hoverPreview, onHoverPreviewChange]);

  const previewVisitedSet = useMemo(() => {
    if (!showPreview || !hoverPreview) return new Set<number>();
    return new Set(hoverPreview.visitedPits);
  }, [showPreview, hoverPreview]);

  const isLight = resolvedTheme === 'light';
  const p0Active = !engine.isGameOver() && currentPlayer.id === 0;
  const p1Active = !engine.isGameOver() && currentPlayer.id === 1;

  // Locate floating hand-counter anchor near the active flying stone or active pit
  const handCounterCoord = useMemo(() => {
    if (!animFrame || animFrame.handCount === null || animFrame.handCount <= 0) return null;
    if (animFrame.flyingStones.length > 0) {
      const fs = animFrame.flyingStones[0];
      const from = layout.pitsByIndex[fs.fromPit];
      const to = layout.pitsByIndex[fs.toPit];
      if (from && to) {
        const toSlot = getStoneSlotOffset(fs.toPit, fs.targetSlotIndex, to.isStore, isPortrait);
        const destX = to.cx + toSlot.dx;
        const destY = to.cy + toSlot.dy;
        const ease = 1 - Math.pow(1 - fs.progress, 3);
        const arc = Math.sin(fs.progress * Math.PI) * 26;
        return {
          x: from.cx + (destX - from.cx) * ease,
          y: from.cy + (destY - from.cy) * ease - arc - 26,
        };
      }
    }
    if (animFrame.activePit !== null) {
      const p = layout.pitsByIndex[animFrame.activePit];
      if (p) return { x: p.cx, y: p.cy - 26 };
    }
    return null;
  }, [animFrame, layout, isPortrait]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex flex-col items-center justify-center p-2 sm:p-4 select-none"
    >
      <svg
        ref={svgRef}
        data-reaction-target="mancala-board"
        viewBox={`0 0 ${layout.totalW} ${layout.totalH}`}
        preserveAspectRatio="xMidYMid meet"
        className={`w-full h-full overflow-visible drop-shadow-[0_24px_45px_rgba(20,8,2,0.5)] ${
          isPortrait
            ? 'max-w-[min(100%,25rem)] max-h-[calc(100dvh-10.5rem)]'
            : 'max-w-[min(100%,54rem)] max-h-[calc(100dvh-11.5rem)]'
        }`}
      >
        <defs>
          <linearGradient id={woodGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={isLight ? '#b45309' : '#7c2d12'} />
            <stop offset="52%" stopColor={isLight ? '#92400e' : '#5c210d'} />
            <stop offset="100%" stopColor={isLight ? '#78350f' : '#431407'} />
          </linearGradient>

          <radialGradient id={recessGradId} cx="50%" cy="45%" r="65%">
            <stop offset="0%" stopColor={isLight ? '#451a03' : '#1f0b04'} />
            <stop offset="100%" stopColor={isLight ? '#2c1002' : '#120602'} />
          </radialGradient>

          {JEWEL_PALETTE.map(([lightHex, midHex, darkHex], idx) => (
            <radialGradient key={idx} id={`mancala-stone-${rawUid}-${idx}`} cx="34%" cy="28%" r="72%">
              <stop offset="0%" stopColor={lightHex} />
              <stop offset="55%" stopColor={midHex} />
              <stop offset="100%" stopColor={darkHex} />
            </radialGradient>
          ))}
        </defs>

        {/* Carved Wooden Board Frame */}
        <rect
          x={layout.boardX}
          y={layout.boardY}
          width={layout.boardW}
          height={layout.boardH}
          rx="54"
          fill={`url(#${woodGradId})`}
          stroke={isLight ? '#d97706' : '#fb923c'}
          strokeOpacity={isLight ? '0.55' : '0.42'}
          strokeWidth="3"
        />

        {/* Subtle Inner Carved Trim */}
        <rect
          x={layout.boardX + 10}
          y={layout.boardY + 10}
          width={layout.boardW - 20}
          height={layout.boardH - 20}
          rx="46"
          fill="none"
          stroke="#fed7aa"
          strokeOpacity="0.16"
          strokeWidth="1.5"
        />

        {/* Side Ownership Labels */}
        <text
          x={layout.p1Label.x}
          y={layout.p1Label.y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="14"
          fontWeight="500"
          fill={p1Active ? p1Color.lightHex : isLight ? '#7c2d12' : '#d6d3d1'}
          fillOpacity={p1Active ? 1 : 0.72}
        >
          {engine.players[1]?.name}
        </text>
        <text
          x={layout.p0Label.x}
          y={layout.p0Label.y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="14"
          fontWeight="500"
          fill={p0Active ? p0Color.lightHex : isLight ? '#7c2d12' : '#d6d3d1'}
          fillOpacity={p0Active ? 1 : 0.72}
        >
          {engine.players[0]?.name}
        </text>

        {/* Both Player Stores */}
        {layout.stores.map((store) => {
          const isP0 = store.pitIndex === 6;
          const player = isP0 ? engine.players[0] : engine.players[1];
          const color = isP0 ? p0Color : p1Color;
          const active = isP0 ? p0Active : p1Active;
          const count = renderPits[store.pitIndex] ?? 0;
          const stones = getStoneOffsets(store.pitIndex, count, true, isPortrait);
          const isPreviewLanding = showPreview && hoverPreview?.landingPit === store.pitIndex;
          const isAnimTarget = animFrame?.activePit === store.pitIndex;

          return (
            <g
              key={`store-${store.pitIndex}`}
              aria-label={t('game.storeLabel', { name: player?.name || '', stones: count })}
            >
              <rect
                x={store.x}
                y={store.y}
                width={store.w}
                height={store.h}
                rx={store.rx}
                fill={`url(#${recessGradId})`}
                stroke={
                  isAnimTarget
                    ? '#fde047'
                    : isPreviewLanding
                      ? '#fde047'
                      : color.hex
                }
                strokeOpacity={isAnimTarget || isPreviewLanding ? 0.95 : active ? 0.8 : 0.36}
                strokeWidth={isAnimTarget || isPreviewLanding ? 3.5 : active ? 2.5 : 1.8}
              />

              {stones.map((st, idx) => (
                <circle
                  key={idx}
                  cx={store.cx + st.dx}
                  cy={store.cy + st.dy}
                  r="8"
                  fill={`url(#mancala-stone-${rawUid}-${st.paletteIdx})`}
                  stroke="#0c0a09"
                  strokeOpacity="0.4"
                  strokeWidth="0.8"
                />
              ))}

              {/* Crisp Store Score Badge */}
              <rect
                x={store.badgeX - 24}
                y={store.badgeY - 14}
                width="48"
                height="28"
                rx="14"
                fill="#0c0a09"
                fillOpacity="0.78"
                stroke={color.lightHex}
                strokeOpacity="0.6"
                strokeWidth="1.2"
              />
              <text
                x={store.badgeX}
                y={store.badgeY}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#fafaf9"
                fontSize="16"
                fontWeight="500"
              >
                {count}
              </text>
            </g>
          );
        })}

        {/* 12 Small Pits */}
        {layout.pitsByIndex
          .filter((p) => !p.isStore)
          .map(({ pitIndex, cx, cy, badgeX, badgeY }) => {
            const count = renderPits[pitIndex] ?? 0;
            const stones = getStoneOffsets(pitIndex, count, false, isPortrait);
            const ownerId = pitIndex <= 5 ? 0 : 1;
            const ownerColor = ownerId === 0 ? p0Color : p1Color;
            const playable = canInteract && engine.canSow(pitIndex, currentPlayer.id);
            const visualIndex = activeVisualPits.indexOf(pitIndex);
            const isKeyboardFocused = canInteract && visualIndex === focusedSlot;
            const isHovered = activePreviewPit === pitIndex;

            const inPreviewPath = showPreview && previewVisitedSet.has(pitIndex);
            const isPreviewLanding = showPreview && hoverPreview?.landingPit === pitIndex;
            const isPreviewCaptureOpp = showPreview && hoverPreview?.capturedPit === pitIndex;

            const isAnimActive = animFrame?.activePit === pitIndex;
            const animRingColor =
              animFrame?.activeKind === 'pickup' || animFrame?.activeKind === 'relay'
                ? '#fde047'
                : animFrame?.activeKind === 'capture'
                  ? '#fb7185'
                  : '#34d399';

            const borderStroke = isAnimActive
              ? animRingColor
              : isHovered
                ? '#fde047'
                : isPreviewCaptureOpp
                  ? '#fb7185'
                  : isPreviewLanding
                    ? '#34d399'
                    : inPreviewPath
                      ? '#fdba74'
                      : playable
                        ? activeColor.lightHex
                        : ownerColor.hex;

            const borderOpacity =
              isAnimActive || isHovered || isPreviewLanding || isPreviewCaptureOpp
                ? 0.96
                : inPreviewPath
                  ? 0.8
                  : playable
                    ? 0.65
                    : 0.25;

            const borderWidth =
              isAnimActive || isHovered || isPreviewLanding || isPreviewCaptureOpp
                ? 3.4
                : playable
                  ? 2.2
                  : 1.5;

            const slotNumber = ownerId === 0 ? pitIndex + 1 : 13 - pitIndex;

            return (
              <g key={`pit-${pitIndex}`}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={layout.pitR}
                  fill={`url(#${recessGradId})`}
                  stroke={borderStroke}
                  strokeOpacity={borderOpacity}
                  strokeWidth={borderWidth}
                />

                {playable && (isKeyboardFocused || isHovered) && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={layout.pitR + 5}
                    fill="none"
                    stroke={activeColor.lightHex}
                    strokeOpacity="0.85"
                    strokeWidth="2"
                    strokeDasharray={isHovered ? undefined : '5 4'}
                    className={animationsEnabled && !isHovered ? 'mancala-hint-ring' : undefined}
                  />
                )}

                <g className="pointer-events-none">
                  {stones.map((st, idx) => (
                    <circle
                      key={idx}
                      cx={cx + st.dx}
                      cy={cy + st.dy}
                      r="8"
                      fill={`url(#mancala-stone-${rawUid}-${st.paletteIdx})`}
                      stroke="#0c0a09"
                      strokeOpacity="0.45"
                      strokeWidth="0.9"
                    />
                  ))}
                </g>

                {/* Count Badge */}
                <g className="pointer-events-none">
                  <rect
                    x={badgeX - 16}
                    y={badgeY - 12}
                    width="32"
                    height="24"
                    rx="12"
                    fill="#0c0a09"
                    fillOpacity="0.8"
                    stroke={ownerColor.lightHex}
                    strokeOpacity={playable || isAnimActive ? 0.8 : 0.35}
                    strokeWidth="1.2"
                  />
                  <text
                    x={badgeX}
                    y={badgeY}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={count > 0 ? '#fafaf9' : '#78716c'}
                    fontSize="14"
                    fontWeight="500"
                  >
                    {count}
                  </text>
                </g>

                {/* Interactive Hit Target */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={layout.pitR + 6}
                  fill="transparent"
                  role={playable ? 'button' : undefined}
                  aria-label={
                    playable
                      ? t('game.pitLabel', { pit: slotNumber, stones: count })
                      : undefined
                  }
                  className={playable ? 'cursor-pointer' : 'cursor-default'}
                  onMouseEnter={() => {
                    if (playable) {
                      setHoveredPit(pitIndex);
                      if (visualIndex !== -1) setFocusedSlot(visualIndex);
                    } else {
                      setHoveredPit(null);
                    }
                  }}
                  onMouseLeave={() => {
                    setHoveredPit((prev) => (prev === pitIndex ? null : prev));
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (playable) {
                      onSowPit(pitIndex);
                    }
                  }}
                />
              </g>
            );
          })}

        {/* Flying Stones Layer (Rendered on top during step-by-step animation) */}
        {animFrame && animFrame.flyingStones.length > 0 && (
          <g className="pointer-events-none">
            {animFrame.flyingStones.map((fs, idx) => {
              const from = layout.pitsByIndex[fs.fromPit];
              const to = layout.pitsByIndex[fs.toPit];
              if (!from || !to) return null;
              const toSlot = getStoneSlotOffset(
                fs.toPit,
                fs.targetSlotIndex,
                to.isStore,
                isPortrait
              );
              const destX = to.cx + toSlot.dx;
              const destY = to.cy + toSlot.dy;
              const tVal = Math.max(0, Math.min(1, fs.progress));
              const ease = 1 - Math.pow(1 - tVal, 3);
              const arc = Math.sin(tVal * Math.PI) * 26;
              const x = from.cx + (destX - from.cx) * ease;
              const y = from.cy + (destY - from.cy) * ease - arc;
              const stoneR = 8 + Math.sin(tVal * Math.PI) * 3;
              const palIdx = toSlot.paletteIdx;

              return (
                <g key={`fly-${idx}`} transform={`translate(${x}, ${y})`}>
                  <ellipse
                    cx={0}
                    cy={arc * 0.55 + 8}
                    rx={stoneR * 0.85}
                    ry={stoneR * 0.45}
                    fill="#020617"
                    fillOpacity="0.32"
                  />
                  <circle r={stoneR + 3} fill="none" stroke="#fde047" strokeOpacity="0.7" strokeWidth="1.8" />
                  <circle
                    r={stoneR}
                    fill={`url(#mancala-stone-${rawUid}-${palIdx})`}
                    stroke="#fef3c7"
                    strokeWidth="1.2"
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* Floating Hand Counter Pill while Sowing */}
        {handCounterCoord && animFrame && animFrame.handCount !== null && (
          <g
            transform={`translate(${handCounterCoord.x}, ${handCounterCoord.y})`}
            className="pointer-events-none"
          >
            <rect
              x="-20"
              y="-13"
              width="40"
              height="26"
              rx="13"
              fill="#fbbf24"
              stroke="#451a03"
              strokeWidth="1.6"
            />
            <text
              x="0"
              y="0.5"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#1c1917"
              fontSize="14"
              fontWeight="500"
            >
              ×{animFrame.handCount}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};

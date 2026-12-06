import React, { useEffect, useId, useMemo, useState } from 'react';
import { getPlatformColorMeta } from '../../../platform/colors';
import { ResolvedTheme } from '../../../platform/theme';
import { MancalaEngine, MancalaMovePreview } from '../engine/MancalaEngine';
import { useMancalaT } from '../i18n';

interface MancalaBoardProps {
  engine: MancalaEngine;
  version: number;
  canInteract: boolean;
  animationsEnabled: boolean;
  showPreview: boolean;
  resolvedTheme: ResolvedTheme;
  modalOpen?: boolean;
  onSowPit: (pitIndex: number) => void;
  onHoverPreviewChange?: (preview: MancalaMovePreview | null) => void;
}

const TOTAL_W = 920;
const TOTAL_H = 380;
const BOARD_X = 16;
const BOARD_Y = 26;
const BOARD_W = 888;
const BOARD_H = 328;

const LEFT_STORE_X = 44;
const RIGHT_STORE_X = 788;
const STORE_W = 88;
const STORE_Y = 58;
const STORE_H = 264;

const PIT_CENTER_X = [194, 300, 406, 512, 618, 724];
const TOP_ROW_Y = 122;
const BOTTOM_ROW_Y = 258;
const PIT_R = 45;

// Jewel marble palette for deterministic pit stone rendering
const JEWEL_PALETTE = [
  ['#bae6fd', '#0284c7', '#0c4a6e'], // sapphire
  ['#fde68a', '#f59e0b', '#78350f'], // amber
  ['#a7f3d0', '#10b981', '#064e3b'], // emerald
  ['#fbcfe8', '#ec4899', '#831843'], // rose
  ['#ddd6fe', '#8b5cf6', '#4c1d95'], // amethyst
  ['#fed7aa', '#f97316', '#7c2d12'], // sunset
];

interface PitCoord {
  pitIndex: number;
  cx: number;
  cy: number;
  isStore: boolean;
}

const PIT_COORDS: PitCoord[] = [
  // Player 0 small pits: left -> right (0..5)
  ...PIT_CENTER_X.map((cx, i) => ({ pitIndex: i, cx, cy: BOTTOM_ROW_Y, isStore: false })),
  // Player 0 store (6) on right
  {
    pitIndex: 6,
    cx: RIGHT_STORE_X + STORE_W / 2,
    cy: STORE_Y + STORE_H / 2,
    isStore: true,
  },
  // Player 1 small pits: visual right -> left is 7..12 so top row left -> right is 12..7
  ...[5, 4, 3, 2, 1, 0].map((slot, visualCol) => ({
    pitIndex: 7 + slot,
    cx: PIT_CENTER_X[visualCol],
    cy: TOP_ROW_Y,
    isStore: false,
  })),
  // Player 1 store (13) on left
  {
    pitIndex: 13,
    cx: LEFT_STORE_X + STORE_W / 2,
    cy: STORE_Y + STORE_H / 2,
    isStore: true,
  },
].sort((a, b) => a.pitIndex - b.pitIndex);

function getStoneOffsets(
  pitIndex: number,
  count: number,
  isStore: boolean
): { dx: number; dy: number; paletteIdx: number }[] {
  const maxRender = isStore ? 42 : 24;
  const shown = Math.min(count, maxRender);
  const out: { dx: number; dy: number; paletteIdx: number }[] = [];
  const goldenAngle = 2.399963229728653;

  for (let i = 0; i < shown; i++) {
    const theta = i * goldenAngle + pitIndex * 0.7;
    if (isStore) {
      const t = Math.sqrt((i + 0.5) / Math.max(1, shown));
      const rx = 25 * t;
      const ry = 88 * t;
      out.push({
        dx: Math.cos(theta) * rx,
        dy: Math.sin(theta) * ry,
        paletteIdx: (pitIndex * 3 + i) % JEWEL_PALETTE.length,
      });
    } else {
      const r = shown === 1 ? 0 : 25 * Math.sqrt((i + 0.4) / shown);
      out.push({
        dx: Math.cos(theta) * r,
        dy: Math.sin(theta) * r,
        paletteIdx: (pitIndex * 3 + i) % JEWEL_PALETTE.length,
      });
    }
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
  onSowPit,
  onHoverPreviewChange,
}) => {
  const { t } = useMancalaT();
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const woodGradId = `mancala-wood-${rawUid}`;
  const recessGradId = `mancala-recess-${rawUid}`;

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
    // Visual left -> right indices on the active player's row
    return currentPlayer.id === 0 ? [0, 1, 2, 3, 4, 5] : [12, 11, 10, 9, 8, 7];
  }, [currentPlayer.id]);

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

  // Keyboard navigation
  useEffect(() => {
    if (!canInteract || modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFocusedSlot((prev) => (prev - 1 + 6) % 6);
      } else if (e.key === 'ArrowRight') {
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

  const lastVisitedMap = useMemo(() => {
    const map = new Map<number, number>();
    if (!engine.lastMove) return map;
    engine.lastMove.visitedPits.forEach((pit, stepIdx) => {
      if (!map.has(pit)) map.set(pit, stepIdx);
    });
    return map;
  }, [engine.lastMove]);

  const isLight = resolvedTheme === 'light';
  const lastMove = engine.lastMove;
  const p0Active = !engine.isGameOver() && currentPlayer.id === 0;
  const p1Active = !engine.isGameOver() && currentPlayer.id === 1;

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-2 sm:p-4 select-none">
      <svg
        data-reaction-target="mancala-board"
        viewBox={`0 0 ${TOTAL_W} ${TOTAL_H}`}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full max-w-[min(100%,54rem)] max-h-[calc(100dvh-11.5rem)] overflow-visible drop-shadow-[0_24px_45px_rgba(20,8,2,0.5)]"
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
          x={BOARD_X}
          y={BOARD_Y}
          width={BOARD_W}
          height={BOARD_H}
          rx="54"
          fill={`url(#${woodGradId})`}
          stroke={isLight ? '#d97706' : '#fb923c'}
          strokeOpacity={isLight ? '0.55' : '0.42'}
          strokeWidth="3"
        />

        {/* Subtle Inner Carved Trim */}
        <rect
          x={BOARD_X + 10}
          y={BOARD_Y + 10}
          width={BOARD_W - 20}
          height={BOARD_H - 20}
          rx="46"
          fill="none"
          stroke="#fed7aa"
          strokeOpacity="0.16"
          strokeWidth="1.5"
        />

        {/* Top & Bottom Side Ownership Strips */}
        <text
          x={TOTAL_W / 2}
          y={15}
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
          x={TOTAL_W / 2}
          y={TOTAL_H - 13}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="14"
          fontWeight="500"
          fill={p0Active ? p0Color.lightHex : isLight ? '#7c2d12' : '#d6d3d1'}
          fillOpacity={p0Active ? 1 : 0.72}
        >
          {engine.players[0]?.name}
        </text>

        {/* Stores (Left = Player 1 [13], Right = Player 0 [6]) */}
        {[
          { pitIndex: 13, x: LEFT_STORE_X, player: engine.players[1], color: p1Color, active: p1Active },
          { pitIndex: 6, x: RIGHT_STORE_X, player: engine.players[0], color: p0Color, active: p0Active },
        ].map(({ pitIndex, x, player, color, active }) => {
          const count = engine.pits[pitIndex];
          const stones = getStoneOffsets(pitIndex, count, true);
          const cx = x + STORE_W / 2;
          const cy = STORE_Y + STORE_H / 2;
          const isPreviewLanding = showPreview && hoverPreview?.landingPit === pitIndex;
          const wasBumped =
            animationsEnabled &&
            lastMove !== null &&
            (lastVisitedMap.has(pitIndex) ||
              (lastMove.capturedPit !== null &&
                lastMove.playerId === (pitIndex === 6 ? 0 : 1)));

          return (
            <g
              key={
                wasBumped
                  ? `store-${pitIndex}-${lastMove?.moveIndex ?? 0}`
                  : `store-${pitIndex}`
              }
              aria-label={t('game.storeLabel', { name: player?.name || '', stones: count })}
            >
              <g className={wasBumped ? 'mancala-store-bump' : undefined}>
                <rect
                  x={x}
                  y={STORE_Y}
                  width={STORE_W}
                  height={STORE_H}
                  rx="42"
                  fill={`url(#${recessGradId})`}
                  stroke={isPreviewLanding ? '#fde047' : color.hex}
                  strokeOpacity={isPreviewLanding ? 0.95 : active ? 0.8 : 0.36}
                  strokeWidth={isPreviewLanding ? 3.5 : active ? 2.5 : 1.8}
                />

                {/* Stones inside Store */}
                {stones.map((st, idx) => (
                  <circle
                    key={idx}
                    cx={cx + st.dx}
                    cy={cy + st.dy}
                    r="8"
                    fill={`url(#mancala-stone-${rawUid}-${st.paletteIdx})`}
                    stroke="#0c0a09"
                    strokeOpacity="0.4"
                    strokeWidth="0.8"
                  />
                ))}

                {/* Crisp Store Score Badge */}
                <rect
                  x={cx - 24}
                  y={STORE_Y + STORE_H - 38}
                  width="48"
                  height="28"
                  rx="14"
                  fill="#0c0a09"
                  fillOpacity="0.72"
                  stroke={color.lightHex}
                  strokeOpacity="0.55"
                  strokeWidth="1.2"
                />
                <text
                  x={cx}
                  y={STORE_Y + STORE_H - 24}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#fafaf9"
                  fontSize="16"
                  fontWeight="500"
                >
                  {count}
                </text>
              </g>
            </g>
          );
        })}

        {/* 12 Small Pits */}
        {PIT_COORDS.filter((p) => !p.isStore).map(({ pitIndex, cx, cy }) => {
          const count = engine.pits[pitIndex];
          const stones = getStoneOffsets(pitIndex, count, false);
          const ownerId = pitIndex <= 5 ? 0 : 1;
          const ownerColor = ownerId === 0 ? p0Color : p1Color;
          const playable = canInteract && engine.canSow(pitIndex, currentPlayer.id);
          const visualIndex = activeVisualPits.indexOf(pitIndex);
          const isKeyboardFocused = canInteract && visualIndex === focusedSlot;
          const isHovered = activePreviewPit === pitIndex;

          const inPreviewPath = showPreview && previewVisitedSet.has(pitIndex);
          const isPreviewLanding = showPreview && hoverPreview?.landingPit === pitIndex;
          const isPreviewCaptureOpp = showPreview && hoverPreview?.capturedPit === pitIndex;

          const lastStepIdx = lastVisitedMap.get(pitIndex);
          const wasSownLast = animationsEnabled && lastStepIdx !== undefined;
          const wasSourceLast = animationsEnabled && lastMove?.sourcePit === pitIndex;

          const borderStroke = isHovered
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

          const borderOpacity = isHovered || isPreviewLanding || isPreviewCaptureOpp
            ? 0.95
            : inPreviewPath
              ? 0.8
              : playable
                ? 0.65
                : 0.25;

          const borderWidth = isHovered || isPreviewLanding || isPreviewCaptureOpp ? 3.2 : playable ? 2.2 : 1.5;

          const slotNumber = ownerId === 0 ? pitIndex + 1 : 13 - pitIndex;

          return (
            <g key={`pit-${pitIndex}`}>
              {/* Pit Recess */}
              <circle
                cx={cx}
                cy={cy}
                r={PIT_R}
                fill={`url(#${recessGradId})`}
                stroke={borderStroke}
                strokeOpacity={borderOpacity}
                strokeWidth={borderWidth}
              />

              {/* Subtle keyboard focus or playable ring */}
              {playable && (isKeyboardFocused || isHovered) && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={PIT_R + 5}
                  fill="none"
                  stroke={activeColor.lightHex}
                  strokeOpacity="0.85"
                  strokeWidth="2"
                  strokeDasharray={isHovered ? undefined : '5 4'}
                  className={animationsEnabled && !isHovered ? 'mancala-hint-ring' : undefined}
                />
              )}

              {/* Staggered Pulse Ring from Last Move */}
              {(wasSownLast || wasSourceLast) && (
                <circle
                  key={`pulse-${pitIndex}-${lastMove?.moveIndex ?? 0}`}
                  cx={cx}
                  cy={cy}
                  r={PIT_R - 4}
                  fill="none"
                  stroke={wasSourceLast ? '#fde047' : '#fdba74'}
                  strokeWidth="3"
                  className="mancala-pit-pulse pointer-events-none"
                  style={
                    {
                      '--sow-delay': `${Math.min(10, (lastStepIdx ?? 0)) * 38}ms`,
                    } as React.CSSProperties
                  }
                />
              )}

              {/* Stones inside Small Pit */}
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

              {/* Count Badge positioned toward board center for instant legibility */}
              <g className="pointer-events-none">
                <rect
                  x={cx - 16}
                  y={ownerId === 0 ? cy - PIT_R - 23 : cy + PIT_R - 3}
                  width="32"
                  height="24"
                  rx="12"
                  fill="#0c0a09"
                  fillOpacity="0.78"
                  stroke={ownerColor.lightHex}
                  strokeOpacity={playable ? 0.72 : 0.35}
                  strokeWidth="1.2"
                />
                <text
                  x={cx}
                  y={ownerId === 0 ? cy - PIT_R - 11 : cy + PIT_R + 9}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={count > 0 ? '#fafaf9' : '#78716c'}
                  fontSize="14"
                  fontWeight="500"
                >
                  {count}
                </text>
              </g>

              {/* Invisible Hit Target for Pit */}
              <circle
                cx={cx}
                cy={cy}
                r={PIT_R + 6}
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
      </svg>
    </div>
  );
};

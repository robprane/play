import React, { useEffect, useId, useMemo, useState } from 'react';
import { getPlatformColorMeta } from '../../../platform/colors';
import { ResolvedTheme } from '../../../platform/theme';
import { BoardCoord, RenegadeEngine } from '../engine/RenegadeEngine';
import { useRenegadeT } from '../i18n';

interface RenegadeBoardProps {
  engine: RenegadeEngine;
  version: number;
  canInteract: boolean;
  animationsEnabled: boolean;
  showHints: boolean;
  resolvedTheme: ResolvedTheme;
  modalOpen?: boolean;
  onPlaceDisc: (row: number, col: number) => void;
  onHoveredFlipCountChange?: (count: number | null) => void;
}

const FRAME_PAD = 34;
const BOARD_BODY_SIZE = 600;
const TOTAL_SIZE = BOARD_BODY_SIZE + FRAME_PAD * 2;
const COL_LABELS = 'ABCDEFGHIJ';

export const RenegadeBoard: React.FC<RenegadeBoardProps> = ({
  engine,
  version,
  canInteract,
  animationsEnabled,
  showHints,
  resolvedTheme,
  modalOpen = false,
  onPlaceDisc,
  onHoveredFlipCountChange,
}) => {
  const { t } = useRenegadeT();
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const frameGradId = `renegade-frame-${rawUid}`;
  const feltGradId = `renegade-felt-${rawUid}`;

  const size = engine.config.boardSize;
  const cellSize = BOARD_BODY_SIZE / size;
  const discRadius = cellSize * 0.39;

  const [hoveredCell, setHoveredCell] = useState<BoardCoord | null>(null);
  const [focusedCell, setFocusedCell] = useState<BoardCoord>({
    row: Math.floor(size / 2) - 1,
    col: Math.floor(size / 2) - 1,
  });
  const [keyboardActive, setKeyboardActive] = useState<boolean>(
    () =>
      typeof document !== 'undefined' &&
      (document.documentElement.dataset.inputModality === 'keyboard' ||
        document.documentElement.dataset.inputModality === 'gamepad')
  );

  useEffect(() => {
    setFocusedCell((prev) => ({
      row: Math.max(0, Math.min(size - 1, prev.row)),
      col: Math.max(0, Math.min(size - 1, prev.col)),
    }));
    setHoveredCell(null);
  }, [size]);

  useEffect(() => {
    if (!canInteract) {
      setHoveredCell(null);
    }
  }, [canInteract, version]);

  const currentPlayer = engine.getCurrentPlayer();
  const activeColor = getPlatformColorMeta(currentPlayer.color);

  const legalMoveMap = useMemo(() => {
    if (!canInteract) return new Map<string, BoardCoord[]>();
    return engine.getLegalMoveMap(currentPlayer.id);
  }, [canInteract, engine, currentPlayer.id, version]);

  const legalList = useMemo(() => {
    const out: BoardCoord[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (legalMoveMap.has(`${r},${c}`)) {
          out.push({ row: r, col: c });
        }
      }
    }
    return out;
  }, [legalMoveMap, size]);

  // Snap keyboard focus to a legal move only on turn changes (never block crossing cells with arrows)
  useEffect(() => {
    if (!canInteract || legalList.length === 0) return;
    if (
      typeof document !== 'undefined' &&
      (document.documentElement.dataset.inputModality === 'keyboard' ||
        document.documentElement.dataset.inputModality === 'gamepad')
    ) {
      setKeyboardActive(true);
    }
    setFocusedCell((prev) =>
      legalMoveMap.has(`${prev.row},${prev.col}`) ? prev : legalList[0]
    );
  }, [canInteract, legalList, legalMoveMap]);

  const previewCoord = useMemo(() => {
    if (!canInteract) return null;
    if (hoveredCell && legalMoveMap.has(`${hoveredCell.row},${hoveredCell.col}`)) {
      return hoveredCell;
    }
    if (keyboardActive && legalMoveMap.has(`${focusedCell.row},${focusedCell.col}`)) {
      return focusedCell;
    }
    return null;
  }, [canInteract, hoveredCell, keyboardActive, focusedCell, legalMoveMap]);

  const previewFlips = useMemo(() => {
    if (!previewCoord) return [];
    return legalMoveMap.get(`${previewCoord.row},${previewCoord.col}`) ?? [];
  }, [previewCoord, legalMoveMap]);

  const previewFlipSet = useMemo(() => {
    const s = new Set<string>();
    for (const c of previewFlips) s.add(`${c.row},${c.col}`);
    return s;
  }, [previewFlips]);

  useEffect(() => {
    onHoveredFlipCountChange?.(previewCoord ? previewFlips.length : null);
  }, [previewCoord, previewFlips.length, onHoveredFlipCountChange]);

  // Keyboard navigation
  useEffect(() => {
    if (!canInteract || modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target && (target.closest('header') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setKeyboardActive(true);
        setHoveredCell(null);
        setFocusedCell((prev) => ({ row: (prev.row - 1 + size) % size, col: prev.col }));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setKeyboardActive(true);
        setHoveredCell(null);
        setFocusedCell((prev) => ({ row: (prev.row + 1) % size, col: prev.col }));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setKeyboardActive(true);
        setHoveredCell(null);
        setFocusedCell((prev) => ({ row: prev.row, col: (prev.col - 1 + size) % size }));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setKeyboardActive(true);
        setHoveredCell(null);
        setFocusedCell((prev) => ({ row: prev.row, col: (prev.col + 1) % size }));
      } else if (e.key === 'Tab' && legalList.length > 0) {
        e.preventDefault();
        setKeyboardActive(true);
        setHoveredCell(null);
        const currIdx = legalList.findIndex(
          (p) => p.row === focusedCell.row && p.col === focusedCell.col
        );
        const nextIdx = e.shiftKey
          ? (currIdx - 1 + legalList.length) % legalList.length
          : (currIdx + 1) % legalList.length;
        setFocusedCell(legalList[nextIdx]);
      } else if (e.key === 'Enter' || e.key === ' ') {
        const key = `${focusedCell.row},${focusedCell.col}`;
        if (legalMoveMap.has(key)) {
          e.preventDefault();
          onPlaceDisc(focusedCell.row, focusedCell.col);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canInteract, modalOpen, size, legalList, legalMoveMap, focusedCell, onPlaceDisc]);

  const isLight = resolvedTheme === 'light';
  const lastMove = engine.lastMove;
  const flippedSet = useMemo(() => {
    const map = new Map<string, number>();
    if (!lastMove) return map;
    for (const c of lastMove.flipped) {
      const dist = Math.max(Math.abs(c.row - lastMove.row), Math.abs(c.col - lastMove.col));
      map.set(`${c.row},${c.col}`, dist);
    }
    return map;
  }, [lastMove]);

  const cellCenterX = (c: number) => FRAME_PAD + c * cellSize + cellSize / 2;
  const cellCenterY = (r: number) => FRAME_PAD + r * cellSize + cellSize / 2;

  const starPoints = useMemo(() => {
    if (size === 8) {
      return [
        [2, 2],
        [6, 2],
        [2, 6],
        [6, 6],
      ];
    }
    if (size === 10) {
      return [
        [2, 2],
        [8, 2],
        [2, 8],
        [8, 8],
      ];
    }
    return [];
  }, [size]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-2 sm:p-4 select-none">
      <svg
        data-reaction-target="renegade-board"
        viewBox={`0 0 ${TOTAL_SIZE} ${TOTAL_SIZE}`}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full max-w-[min(100%,40rem)] max-h-[calc(100dvh-11.5rem)] overflow-visible drop-shadow-[0_24px_45px_rgba(2,12,8,0.48)]"
      >
        <defs>
          <linearGradient id={frameGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={isLight ? '#065f46' : '#082c21'} />
            <stop offset="100%" stopColor={isLight ? '#064e3b' : '#041c14'} />
          </linearGradient>

          <radialGradient id={feltGradId} cx="50%" cy="45%" r="72%">
            <stop offset="0%" stopColor={isLight ? '#10b981' : '#0c5c43'} />
            <stop offset="100%" stopColor={isLight ? '#059669' : '#063d2c'} />
          </radialGradient>

          {engine.players.map((pl) => {
            const cMeta = getPlatformColorMeta(pl.color);
            const gid = `renegade-disc-${rawUid}-${pl.id}`;
            return (
              <radialGradient key={pl.id} id={gid} cx="34%" cy="28%" r="72%">
                <stop offset="0%" stopColor={cMeta.lightHex} />
                <stop offset="54%" stopColor={cMeta.hex} />
                <stop offset="100%" stopColor={cMeta.darkHex} />
              </radialGradient>
            );
          })}
        </defs>

        {/* Outer wooden/emerald bevel frame */}
        <rect
          x={0}
          y={0}
          width={TOTAL_SIZE}
          height={TOTAL_SIZE}
          rx="26"
          fill={`url(#${frameGradId})`}
          stroke={isLight ? '#047857' : '#34d399'}
          strokeOpacity={isLight ? '0.45' : '0.32'}
          strokeWidth="2.5"
        />

        {/* Coordinate labels along outer frame */}
        <g className="pointer-events-none" fill={isLight ? '#a7f3d0' : '#6ee7b7'} fillOpacity="0.72">
          {Array.from({ length: size }).map((_, idx) => (
            <React.Fragment key={`coord-${idx}`}>
              <text
                x={cellCenterX(idx)}
                y={FRAME_PAD * 0.56}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="14"
                fontWeight="500"
              >
                {COL_LABELS[idx]}
              </text>
              <text
                x={FRAME_PAD * 0.52}
                y={cellCenterY(idx)}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="14"
                fontWeight="500"
              >
                {idx + 1}
              </text>
            </React.Fragment>
          ))}
        </g>

        {/* Inner Emerald Felt Surface */}
        <rect
          x={FRAME_PAD}
          y={FRAME_PAD}
          width={BOARD_BODY_SIZE}
          height={BOARD_BODY_SIZE}
          rx="14"
          fill={`url(#${feltGradId})`}
          stroke={isLight ? '#047857' : '#022c22'}
          strokeWidth="2.5"
        />

        {/* Subtle Board Grid */}
        <g
          className="pointer-events-none"
          stroke={isLight ? '#d1fae5' : '#6ee7b7'}
          strokeOpacity={isLight ? '0.35' : '0.24'}
          strokeWidth="1.5"
        >
          {Array.from({ length: size - 1 }).map((_, idx) => {
            const offset = FRAME_PAD + (idx + 1) * cellSize;
            return (
              <React.Fragment key={`grid-${idx}`}>
                <line x1={offset} y1={FRAME_PAD} x2={offset} y2={FRAME_PAD + BOARD_BODY_SIZE} />
                <line x1={FRAME_PAD} y1={offset} x2={FRAME_PAD + BOARD_BODY_SIZE} y2={offset} />
              </React.Fragment>
            );
          })}
        </g>

        {/* Classic Othello Star Intersections */}
        {starPoints.length > 0 && (
          <g className="pointer-events-none" fill={isLight ? '#ecfdf5' : '#a7f3d0'} fillOpacity="0.48">
            {starPoints.map(([gc, gr]) => (
              <circle
                key={`star-${gc}-${gr}`}
                cx={FRAME_PAD + gc * cellSize}
                cy={FRAME_PAD + gr * cellSize}
                r="4"
              />
            ))}
          </g>
        )}

        {/* Hovered or keyboard-focused legal square highlight */}
        {canInteract && (previewCoord || legalMoveMap.has(`${focusedCell.row},${focusedCell.col}`)) && (
          <rect
            x={
              FRAME_PAD +
              (previewCoord ? previewCoord.col : focusedCell.col) * cellSize +
              3
            }
            y={
              FRAME_PAD +
              (previewCoord ? previewCoord.row : focusedCell.row) * cellSize +
              3
            }
            width={cellSize - 6}
            height={cellSize - 6}
            rx="8"
            fill={activeColor.hex}
            fillOpacity="0.16"
            stroke={activeColor.lightHex}
            strokeOpacity="0.55"
            strokeWidth="1.8"
            className="pointer-events-none"
          />
        )}

        {/* Legal Move Hints */}
        {canInteract && showHints && (
          <g className="pointer-events-none">
            {legalList.map(({ row, col }) => {
              const isHovered = previewCoord?.row === row && previewCoord?.col === col;
              if (isHovered) return null;
              return (
                <circle
                  key={`hint-${row}-${col}`}
                  cx={cellCenterX(col)}
                  cy={cellCenterY(row)}
                  r={discRadius * 0.34}
                  fill={activeColor.hex}
                  fillOpacity="0.28"
                  stroke={activeColor.lightHex}
                  strokeOpacity="0.72"
                  strokeWidth="2"
                  className={animationsEnabled ? 'renegade-hint-ring' : undefined}
                />
              );
            })}
          </g>
        )}

        {/* Placed Discs */}
        <g>
          {engine.cells.map((rowArr, r) =>
            rowArr.map((playerId, c) => {
              if (playerId === -1) return null;
              const cx = cellCenterX(c);
              const cy = cellCenterY(r);
              const pMeta = getPlatformColorMeta(engine.players[playerId]?.color ?? 0);
              const isPlacedLast =
                animationsEnabled &&
                lastMove !== null &&
                lastMove.row === r &&
                lastMove.col === c;
              const flipDist = flippedSet.get(`${r},${c}`);
              const isFlippedLast = animationsEnabled && flipDist !== undefined;
              const willFlipOnHover = previewFlipSet.has(`${r},${c}`);
              const isDimGameOver = engine.isGameOver() && engine.winnerId !== null && engine.winnerId !== playerId;

              const animClass = isPlacedLast
                ? 'renegade-disc-place'
                : isFlippedLast
                  ? 'renegade-disc-flip'
                  : undefined;

              const animStyle = isFlippedLast
                ? ({
                    '--flip-delay': `${Math.max(0, (flipDist ?? 1) - 1) * 45}ms`,
                  } as React.CSSProperties)
                : undefined;

              const animKey = isPlacedLast
                ? `place-${r}-${c}-${lastMove?.moveIndex ?? 0}`
                : isFlippedLast
                  ? `flip-${r}-${c}-${lastMove?.moveIndex ?? 0}`
                  : `disc-${r}-${c}-${playerId}`;

              return (
                <g key={animKey} transform={`translate(${cx}, ${cy})`}>
                  <g className={animClass} style={animStyle} opacity={isDimGameOver ? 0.8 : 1}>
                    {/* Soft disc shadow */}
                    <circle cy="2.5" r={discRadius} fill="#020617" fillOpacity="0.34" />
                    <circle
                      r={discRadius}
                      fill={`url(#renegade-disc-${rawUid}-${playerId})`}
                      stroke={pMeta.darkHex}
                      strokeOpacity="0.7"
                      strokeWidth="1.6"
                    />
                    <circle
                      r={discRadius * 0.68}
                      fill="none"
                      stroke="#ffffff"
                      strokeOpacity="0.26"
                      strokeWidth="2"
                    />
                    {/* Preview capture halo when hovering a legal square */}
                    {willFlipOnHover && (
                      <circle
                        r={discRadius + 3}
                        fill="none"
                        stroke={activeColor.lightHex}
                        strokeWidth="2.4"
                        strokeDasharray="5 4"
                      />
                    )}
                    {/* Subtle last-placed pip */}
                    {!engine.isGameOver() &&
                      lastMove !== null &&
                      lastMove.row === r &&
                      lastMove.col === c && (
                        <circle r={discRadius * 0.16} fill="#ffffff" fillOpacity="0.78" />
                      )}
                  </g>
                </g>
              );
            })
          )}
        </g>

        {/* Ghost Disc Preview on Hover */}
        {previewCoord && (
          <g
            transform={`translate(${cellCenterX(previewCoord.col)}, ${cellCenterY(previewCoord.row)})`}
            className="pointer-events-none"
          >
            <circle
              r={discRadius}
              fill={`url(#renegade-disc-${rawUid}-${currentPlayer.id})`}
              fillOpacity="0.58"
              stroke={activeColor.lightHex}
              strokeWidth="2"
            />
          </g>
        )}

        {/* Keyboard cursor outline (visible across both legal and non-legal cells) */}
        {canInteract && keyboardActive && (
          <rect
            x={FRAME_PAD + focusedCell.col * cellSize + 3}
            y={FRAME_PAD + focusedCell.row * cellSize + 3}
            width={cellSize - 6}
            height={cellSize - 6}
            rx="8"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="3"
            className="pointer-events-none"
          />
        )}

        {/* Interactive Cell Hit Targets */}
        {Array.from({ length: size }).map((_, r) =>
          Array.from({ length: size }).map((__, c) => {
            const flips = legalMoveMap.get(`${r},${c}`);
            const playable = canInteract && Boolean(flips && flips.length > 0);
            const label = playable
              ? t('game.cellLabel', {
                  coord: `${COL_LABELS[c]}${r + 1}`,
                  count: flips!.length,
                })
              : undefined;

            return (
              <rect
                key={`hit-${r}-${c}`}
                x={FRAME_PAD + c * cellSize}
                y={FRAME_PAD + r * cellSize}
                width={cellSize}
                height={cellSize}
                fill="transparent"
                role={playable ? 'button' : undefined}
                aria-label={label}
                className={playable ? 'cursor-pointer' : 'cursor-default'}
                onMouseEnter={() => {
                  if (playable) {
                    setHoveredCell({ row: r, col: c });
                    setFocusedCell({ row: r, col: c });
                  } else {
                    setHoveredCell(null);
                  }
                }}
                onMouseLeave={() => {
                  setHoveredCell((prev) =>
                    prev && prev.row === r && prev.col === c ? null : prev
                  );
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (playable) {
                    onPlaceDisc(r, c);
                  }
                }}
              />
            );
          })
        )}
      </svg>
    </div>
  );
};

import React, { useEffect, useId, useMemo, useState } from 'react';
import { getPlatformColorMeta } from '../../../platform/colors';
import { ResolvedTheme } from '../../../platform/theme';
import { FourInARowEngine } from '../engine/FourInARowEngine';
import { useFourInARowT } from '../i18n';

interface FourInARowBoardProps {
  engine: FourInARowEngine;
  version: number;
  canInteract: boolean;
  animationsEnabled: boolean;
  resolvedTheme: ResolvedTheme;
  modalOpen?: boolean;
  onDropDisc: (col: number) => void;
  onPopOutDisc: (col: number) => void;
}

const CELL_SIZE = 88;
const DISC_RADIUS = 34;
const HOLE_RADIUS = 35;
const PAD_X = 22;
const PAD_TOP = 18;
const PAD_BOTTOM = 20;
const HOVER_LANE_H = 82;
const STAND_H = 26;
const POPOUT_LANE_H = 56;

export const FourInARowBoard: React.FC<FourInARowBoardProps> = ({
  engine,
  version,
  canInteract,
  animationsEnabled,
  resolvedTheme,
  modalOpen = false,
  onDropDisc,
  onPopOutDisc,
}) => {
  const { t } = useFourInARowT();
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const maskId = `f4-board-mask-${rawUid}`;
  const frameGradId = `f4-frame-grad-${rawUid}`;
  const frameBorderGradId = `f4-frame-border-${rawUid}`;

  const { width: cols, height: rows, popOut } = engine.config;
  const [hoveredCol, setHoveredCol] = useState<number | null>(null);
  const [focusedCol, setFocusedCol] = useState<number>(() => Math.floor(cols / 2));
  const [popOutFocus, setPopOutFocus] = useState(false);

  useEffect(() => {
    setFocusedCol((prev) => Math.max(0, Math.min(cols - 1, prev)));
    setHoveredCol((prev) => (prev !== null && prev < cols ? prev : null));
  }, [cols]);

  // Clear hover highlight if turn changes away
  useEffect(() => {
    if (!canInteract) {
      setHoveredCol(null);
      setPopOutFocus(false);
    } else if (!popOut || engine.isGameOver() || !engine.canPopOut(focusedCol, engine.getCurrentPlayer().id)) {
      setPopOutFocus(false);
    }
  }, [canInteract, version, popOut, engine, focusedCol]);

  // Keyboard navigation for desktop & gamepad play
  useEffect(() => {
    if (!canInteract || modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target && (target.closest('header') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;

      const popOutAllowed = popOut && !engine.isGameOver();
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const nextCol = (focusedCol - 1 + cols) % cols;
        setFocusedCol(nextCol);
        if (!popOutAllowed || !engine.canPopOut(nextCol, engine.getCurrentPlayer().id)) {
          setPopOutFocus(false);
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const nextCol = (focusedCol + 1) % cols;
        setFocusedCol(nextCol);
        if (!popOutAllowed || !engine.canPopOut(nextCol, engine.getCurrentPlayer().id)) {
          setPopOutFocus(false);
        }
      } else if (e.key === 'ArrowDown' || e.key === 'p' || e.key === 'P') {
        if (popOutAllowed && engine.canPopOut(focusedCol, engine.getCurrentPlayer().id)) {
          e.preventDefault();
          setPopOutFocus(e.key === 'ArrowDown' ? true : !popOutFocus);
        }
      } else if (e.key === 'ArrowUp') {
        if (popOutFocus) {
          e.preventDefault();
          setPopOutFocus(false);
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (popOutFocus && popOutAllowed && engine.canPopOut(focusedCol, engine.getCurrentPlayer().id)) {
          onPopOutDisc(focusedCol);
        } else if (engine.canDrop(focusedCol)) {
          onDropDisc(focusedCol);
        }
      } else if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < cols) {
          e.preventDefault();
          setFocusedCol(idx);
          setPopOutFocus(false);
          if (engine.canDrop(idx)) {
            onDropDisc(idx);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canInteract, modalOpen, cols, focusedCol, popOut, popOutFocus, engine, onDropDisc, onPopOutDisc]);

  const currentPlayer = engine.getCurrentPlayer();
  const activeColor = getPlatformColorMeta(currentPlayer.color);

  const boardW = cols * CELL_SIZE + PAD_X * 2;
  const boardH = rows * CELL_SIZE + PAD_TOP + PAD_BOTTOM;
  const boardX = 0;
  const boardY = HOVER_LANE_H;
  const totalW = boardW;
  const popOutAvailable = popOut && !engine.isGameOver();
  const totalH = HOVER_LANE_H + boardH + STAND_H + (popOutAvailable ? POPOUT_LANE_H : 0);

  const cellCenterX = (c: number) => PAD_X + c * CELL_SIZE + CELL_SIZE / 2;
  const cellCenterY = (r: number) => boardY + PAD_TOP + r * CELL_SIZE + CELL_SIZE / 2;
  const hoverDiscY = HOVER_LANE_H / 2 - 4;

  const winningSet = useMemo(() => {
    const s = new Set<string>();
    for (const coord of engine.winningCells) {
      s.add(`${coord.row},${coord.col}`);
    }
    return s;
  }, [engine.winningCells]);

  const activePreviewCol = hoveredCol ?? (canInteract ? focusedCol : null);
  const showPreview =
    canInteract &&
    !popOutFocus &&
    activePreviewCol !== null &&
    activePreviewCol >= 0 &&
    activePreviewCol < cols &&
    engine.canDrop(activePreviewCol);

  const isLight = resolvedTheme === 'light';
  const lastMove = engine.lastMove;
  const popOutColumns = useMemo(() => {
    if (!popOutAvailable || !canInteract) return [] as number[];
    const list: number[] = [];
    for (let c = 0; c < cols; c++) {
      if (engine.canPopOut(c, currentPlayer.id)) list.push(c);
    }
    return list;
  }, [popOutAvailable, canInteract, cols, engine, currentPlayer.id, version]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-2 sm:p-4 select-none">
      <svg
        data-reaction-target="f4-board"
        viewBox={`0 0 ${totalW} ${totalH}`}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full max-w-[min(100%,46rem)] max-h-[calc(100dvh-11.5rem)] overflow-visible drop-shadow-[0_24px_45px_rgba(2,6,23,0.45)]"
      >
        <defs>
          {/* Board faceplate gradient */}
          <linearGradient id={frameGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isLight ? '#2563eb' : '#1d4ed8'} />
            <stop offset="55%" stopColor={isLight ? '#1d4ed8' : '#1e40af'} />
            <stop offset="100%" stopColor={isLight ? '#1e40af' : '#172554'} />
          </linearGradient>

          <linearGradient id={frameBorderGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.8" />
          </linearGradient>

          {/* Disc gradients per player */}
          {engine.players.map((pl) => {
            const cMeta = getPlatformColorMeta(pl.color);
            const gid = `f4-disc-${rawUid}-${pl.id}`;
            return (
              <radialGradient key={pl.id} id={gid} cx="35%" cy="30%" r="72%">
                <stop offset="0%" stopColor={cMeta.lightHex} />
                <stop offset="52%" stopColor={cMeta.hex} />
                <stop offset="100%" stopColor={cMeta.darkHex} />
              </radialGradient>
            );
          })}

          {/* Board cutout mask */}
          <mask id={maskId}>
            <rect x={boardX} y={boardY} width={boardW} height={boardH} rx="24" fill="#ffffff" />
            {Array.from({ length: rows }).map((_, r) =>
              Array.from({ length: cols }).map((__, c) => (
                <circle
                  key={`${r}-${c}`}
                  cx={cellCenterX(c)}
                  cy={cellCenterY(r)}
                  r={HOLE_RADIUS}
                  fill="#000000"
                />
              ))
            )}
          </mask>
        </defs>

        {/* Slot backing recess for crisp interior contrast */}
        <rect
          x={boardX + 6}
          y={boardY + 6}
          width={boardW - 12}
          height={boardH - 12}
          rx="20"
          fill={isLight ? '#dbeafe' : '#081020'}
          fillOpacity={isLight ? '0.92' : '0.88'}
        />

        {/* Subtle active column highlight behind holes */}
        {showPreview && activePreviewCol !== null && (
          <rect
            x={cellCenterX(activePreviewCol) - CELL_SIZE / 2 + 4}
            y={boardY + 8}
            width={CELL_SIZE - 8}
            height={boardH - 16}
            rx="16"
            fill={activeColor.hex}
            fillOpacity={isLight ? '0.14' : '0.12'}
          />
        )}

        {/* Base stand legs */}
        <g>
          <path
            d={`M ${boardX + 18} ${boardY + boardH - 6} L ${boardX + 4} ${boardY + boardH + STAND_H - 4} Q ${boardX + 2} ${boardY + boardH + STAND_H} ${boardX + 10} ${boardY + boardH + STAND_H} L ${boardX + 54} ${boardY + boardH + STAND_H} L ${boardX + 44} ${boardY + boardH - 6} Z`}
            fill={isLight ? '#1e40af' : '#172554'}
          />
          <path
            d={`M ${boardX + boardW - 18} ${boardY + boardH - 6} L ${boardX + boardW - 4} ${boardY + boardH + STAND_H - 4} Q ${boardX + boardW - 2} ${boardY + boardH + STAND_H} ${boardX + boardW - 10} ${boardY + boardH + STAND_H} L ${boardX + boardW - 54} ${boardY + boardH + STAND_H} L ${boardX + boardW - 44} ${boardY + boardH - 6} Z`}
            fill={isLight ? '#1e40af' : '#172554'}
          />
        </g>

        {/* Floating ghost preview disc above active column */}
        {showPreview && activePreviewCol !== null && (
          <g
            transform={`translate(${cellCenterX(activePreviewCol)}, ${hoverDiscY})`}
            className="pointer-events-none"
          >
            <circle
              r={DISC_RADIUS}
              fill={`url(#f4-disc-${rawUid}-${currentPlayer.id})`}
              fillOpacity="0.92"
              stroke={activeColor.lightHex}
              strokeWidth="2"
            />
            <circle
              r={DISC_RADIUS * 0.68}
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.28"
              strokeWidth="2"
            />
          </g>
        )}

        {/* Placed discs layer (behind masked faceplate) */}
        <g>
          {engine.cells.map((rowArr, r) =>
            rowArr.map((playerId, c) => {
              if (playerId === -1) return null;
              const cx = cellCenterX(c);
              const cy = cellCenterY(r);
              const pMeta = getPlatformColorMeta(engine.players[playerId]?.color ?? 0);
              const isDropTarget =
                animationsEnabled &&
                lastMove?.type === 'DROP' &&
                lastMove.row === r &&
                lastMove.col === c;
              const isPopShift =
                animationsEnabled &&
                lastMove?.type === 'POP_OUT' &&
                lastMove.col === c;
              const isWinningCell = winningSet.has(`${r},${c}`);
              const dimNonWinner = engine.winnerId !== null && !isWinningCell;
              const dropDistance = cy - hoverDiscY;
              const dropDuration = Math.round(190 + r * 34);

              const discStyle = isDropTarget
                ? ({
                    '--drop-start': `-${dropDistance}px`,
                    '--drop-duration': `${dropDuration}ms`,
                  } as React.CSSProperties)
                : undefined;

              const animKey = isDropTarget
                ? `drop-${r}-${c}-${lastMove?.moveIndex ?? 0}`
                : isPopShift
                  ? `pop-${r}-${c}-${lastMove?.moveIndex ?? 0}`
                  : `cell-${r}-${c}`;

              return (
                <g key={animKey} transform={`translate(${cx}, ${cy})`}>
                  <g
                    className={
                      isDropTarget
                        ? 'f4-disc-drop'
                        : isPopShift
                          ? 'f4-disc-shift'
                          : undefined
                    }
                    style={discStyle}
                    opacity={dimNonWinner ? 0.56 : 1}
                  >
                    <circle
                      r={DISC_RADIUS}
                      fill={`url(#f4-disc-${rawUid}-${playerId})`}
                      stroke={pMeta.darkHex}
                      strokeOpacity="0.55"
                      strokeWidth="1.5"
                    />
                    <circle
                      r={DISC_RADIUS * 0.67}
                      fill="none"
                      stroke="#ffffff"
                      strokeOpacity="0.24"
                      strokeWidth="2.2"
                    />
                    {/* Subtle last move pip while match is active */}
                    {!engine.isGameOver() &&
                      lastMove?.type === 'DROP' &&
                      lastMove.row === r &&
                      lastMove.col === c && (
                        <circle
                          r="4.5"
                          fill="#ffffff"
                          fillOpacity="0.72"
                        />
                      )}
                  </g>
                </g>
              );
            })
          )}
        </g>

        {/* Front Masked Board Faceplate + Inner Bevel Rings */}
        <g className="pointer-events-none">
          <rect
            x={boardX}
            y={boardY}
            width={boardW}
            height={boardH}
            rx="24"
            fill={`url(#${frameGradId})`}
            mask={`url(#${maskId})`}
          />
          <rect
            x={boardX + 1.5}
            y={boardY + 1.5}
            width={boardW - 3}
            height={boardH - 3}
            rx="22.5"
            fill="none"
            stroke={`url(#${frameBorderGradId})`}
            strokeWidth="3"
          />
          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) => (
              <circle
                key={`rim-${r}-${c}`}
                cx={cellCenterX(c)}
                cy={cellCenterY(r)}
                r={HOLE_RADIUS + 0.5}
                fill="none"
                stroke={isLight ? '#1e3a8a' : '#60a5fa'}
                strokeOpacity={isLight ? '0.32' : '0.22'}
                strokeWidth="2"
              />
            ))
          )}
        </g>

        {/* Winning Line Highlight Halos (over faceplate for crystal clarity) */}
        {engine.winningCells.length > 0 && (
          <g className="pointer-events-none">
            {engine.winningCells.map(({ row, col }) => (
              <circle
                key={`win-${row}-${col}`}
                cx={cellCenterX(col)}
                cy={cellCenterY(row)}
                r={DISC_RADIUS + 3}
                fill="none"
                stroke="#fde047"
                strokeWidth="4.5"
                className="f4-win-halo"
              />
            ))}
          </g>
        )}

        {/* Interactive Column Hit Areas */}
        {Array.from({ length: cols }).map((_, c) => {
          const playable = canInteract && engine.canDrop(c);
          return (
            <rect
              key={`hit-${c}`}
              x={cellCenterX(c) - CELL_SIZE / 2}
              y={0}
              width={CELL_SIZE}
              height={boardY + boardH}
              fill="transparent"
              role={playable ? 'button' : undefined}
              aria-label={playable ? t('game.columnLabel', { col: c + 1 }) : undefined}
              className={playable ? 'cursor-pointer' : 'cursor-default'}
              onMouseEnter={() => {
                if (canInteract) {
                  setHoveredCol(c);
                  setFocusedCol(c);
                }
              }}
              onMouseLeave={() => {
                setHoveredCol((prev) => (prev === c ? null : prev));
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (playable) onDropDisc(c);
              }}
            />
          );
        })}

        {/* Optional Pop Out Eject Triggers directly beneath bottom slots */}
        {popOutAvailable && (
          <g>
            {Array.from({ length: cols }).map((_, c) => {
              const allowed = popOutColumns.includes(c);
              if (!allowed) return null;
              const cx = cellCenterX(c);
              const cy = boardY + boardH + STAND_H + 24;
              return (
                <g key={`popout-${c}`} transform={`translate(${cx}, ${cy})`}>
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label={t('game.popOutBtn', { col: c + 1 })}
                    className="cursor-pointer f4-popout-btn focus:outline-none"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPopOutDisc(c);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        onPopOutDisc(c);
                      }
                    }}
                  >
                    <title>{t('game.popOutBtn', { col: c + 1 })}</title>
                    <circle r="32" fill="transparent" />
                    <circle
                      r="21"
                      fill={activeColor.hex}
                      fillOpacity={popOutFocus && focusedCol === c ? '0.48' : '0.28'}
                      stroke={popOutFocus && focusedCol === c ? '#fde047' : activeColor.hex}
                      strokeWidth={popOutFocus && focusedCol === c ? '3.6' : '2.2'}
                    />
                    <path
                      d="M0 -8 V7 M-6.5 1.5 L0 8 L6.5 1.5"
                      fill="none"
                      stroke={isLight ? '#0f172a' : '#f8fafc'}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                </g>
              );
            })}
          </g>
        )}
      </svg>
    </div>
  );
};

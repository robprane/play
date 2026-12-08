import React, { useEffect, useMemo, useState } from 'react';
import { getPlatformColorMeta } from '../../../platform/colors';
import { ResolvedTheme } from '../../../platform/theme';
import { UltimateTTTEngine } from '../engine/UltimateTTTEngine';

interface UltimateTTTBoardProps {
  engine: UltimateTTTEngine;
  version: number;
  canInteract: boolean;
  animationsEnabled: boolean;
  showRoutingHints: boolean;
  resolvedTheme: ResolvedTheme;
  modalOpen?: boolean;
  onPlaceMark: (boardIndex: number, cellIndex: number) => void;
  onHoverTargetChange?: (targetBoard: number | null) => void;
}

export const UltimateTTTBoard: React.FC<UltimateTTTBoardProps> = ({
  engine,
  version,
  canInteract,
  animationsEnabled,
  showRoutingHints,
  resolvedTheme,
  modalOpen = false,
  onPlaceMark,
  onHoverTargetChange,
}) => {
  const [hoveredCell, setHoveredCell] = useState<{
    boardIndex: number;
    cellIndex: number;
  } | null>(null);
  const [cursor, setCursor] = useState<{ boardIndex: number; cellIndex: number }>({
    boardIndex: 4,
    cellIndex: 4,
  });
  const [showCursor, setShowCursor] = useState(
    () =>
      typeof document !== 'undefined' &&
      (document.documentElement.dataset.inputModality === 'keyboard' ||
        document.documentElement.dataset.inputModality === 'gamepad')
  );

  // Snap keyboard cursor only on turn/board changes (never while arrowing across occupied cells)
  useEffect(() => {
    if (!canInteract) {
      setHoveredCell(null);
      return;
    }
    if (
      typeof document !== 'undefined' &&
      (document.documentElement.dataset.inputModality === 'keyboard' ||
        document.documentElement.dataset.inputModality === 'gamepad')
    ) {
      setShowCursor(true);
    }
    setCursor((prev) => {
      if (engine.activeBoard !== null) {
        const targetBoard = engine.activeBoard;
        if (prev.boardIndex === targetBoard && engine.canPlace(prev.boardIndex, prev.cellIndex)) {
          return prev;
        }
        const nextCell = engine.boards[targetBoard]?.findIndex((v) => v === -1) ?? 4;
        return { boardIndex: targetBoard, cellIndex: nextCell >= 0 ? nextCell : 4 };
      }
      if (engine.canPlace(prev.boardIndex, prev.cellIndex)) {
        return prev;
      }
      for (let b = 0; b < 9; b++) {
        if (!engine.isSubBoardPlayable(b)) continue;
        const cIdx = engine.boards[b].findIndex((v) => v === -1);
        if (cIdx !== -1) {
          return { boardIndex: b, cellIndex: cIdx };
        }
      }
      return prev;
    });
  }, [canInteract, version, engine]);

  useEffect(() => {
    if (!canInteract || modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (target && target.closest('header')) return;

      const moves: Record<string, [number, number] | undefined> = {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      };
      const delta = moves[e.key];
      if (delta) {
        e.preventDefault();
        setShowCursor(true);
        const [dr, dc] = delta;
        let nextBoard = cursor.boardIndex;
        let nextCell = cursor.cellIndex;

        if (engine.activeBoard !== null) {
          nextBoard = engine.activeBoard;
          const lr = (Math.floor(cursor.cellIndex / 3) + dr + 3) % 3;
          const lc = ((cursor.cellIndex % 3) + dc + 3) % 3;
          nextCell = lr * 3 + lc;
        } else {
          const gr =
            (Math.floor(cursor.boardIndex / 3) * 3 + Math.floor(cursor.cellIndex / 3) + dr + 9) % 9;
          const gc =
            ((cursor.boardIndex % 3) * 3 + (cursor.cellIndex % 3) + dc + 9) % 9;
          nextBoard = Math.floor(gr / 3) * 3 + Math.floor(gc / 3);
          nextCell = (gr % 3) * 3 + (gc % 3);
        }
        const nextPos = { boardIndex: nextBoard, cellIndex: nextCell };
        setHoveredCell(null);
        setCursor(nextPos);
        return;
      }

      if (e.key === 'Enter' || e.key === ' ') {
        if (engine.canPlace(cursor.boardIndex, cursor.cellIndex)) {
          e.preventDefault();
          onPlaceMark(cursor.boardIndex, cursor.cellIndex);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const p0Color = getPlatformColorMeta(engine.players[0]?.color ?? 2);
  const p1Color = getPlatformColorMeta(engine.players[1]?.color ?? 0);
  const currentPlayer = engine.getCurrentPlayer();
  const activeColor = currentPlayer.id === 0 ? p0Color : p1Color;

  const activePreviewCell = useMemo(() => {
    if (!canInteract) return null;
    if (hoveredCell) return hoveredCell;
    if (showCursor) return cursor;
    return null;
  }, [canInteract, hoveredCell, showCursor, cursor]);

  const computeRoutingTarget = (boardIndex: number, cellIndex: number): number | null => {
    if (!canInteract || !engine.canPlace(boardIndex, cellIndex)) return null;
    if (cellIndex !== boardIndex) {
      return engine.isSubBoardPlayable(cellIndex) ? cellIndex : -1;
    }
    const remainsPlayable = engine.boards[cellIndex].some(
      (v, idx) => v === -1 && idx !== cellIndex
    );
    return remainsPlayable ? cellIndex : -1;
  };

  const destinationPreviewBoard = useMemo(() => {
    if (!showRoutingHints || !activePreviewCell) return null;
    return computeRoutingTarget(activePreviewCell.boardIndex, activePreviewCell.cellIndex);
  }, [showRoutingHints, canInteract, activePreviewCell, engine, version]);

  useEffect(() => {
    if (!activePreviewCell) {
      onHoverTargetChange?.(null);
      return;
    }
    onHoverTargetChange?.(
      computeRoutingTarget(activePreviewCell.boardIndex, activePreviewCell.cellIndex)
    );
  }, [canInteract, activePreviewCell, engine, version, onHoverTargetChange]);

  const winningSet = useMemo(() => new Set(engine.winningLine ?? []), [engine.winningLine]);

  const handleHover = (boardIndex: number, cellIndex: number) => {
    setHoveredCell({ boardIndex, cellIndex });
  };

  const handleClearHover = () => {
    setHoveredCell(null);
  };

  const renderMark = (playerId: number, size: 'cell' | 'big') => {
    const color = playerId === 0 ? p0Color : p1Color;
    const strokeW = size === 'big' ? 9 : 8;
    if (playerId === 0) {
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <path
            d="M16 16 L48 48 M48 16 L16 48"
            stroke={color.hex}
            strokeWidth={strokeW}
            strokeLinecap="round"
          />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        <circle
          cx="32"
          cy="32"
          r="17"
          fill="none"
          stroke={color.hex}
          strokeWidth={strokeW}
        />
      </svg>
    );
  };

  const isLight = resolvedTheme === 'light';

  return (
    <div className="w-full h-full flex items-center justify-center p-2.5 sm:p-4 pb-16 sm:pb-20">
      <div
        data-reaction-target="uttt-board"
        className="w-full max-w-[min(86vw,540px)] max-h-[min(72dvh,540px)] aspect-square rounded-3xl p-2 sm:p-3 game-panel shadow-2xl grid grid-cols-3 grid-rows-3 gap-2 sm:gap-2.5"
        onMouseLeave={handleClearHover}
      >
        {engine.boards.map((subCells, boardIdx) => {
          const subWinner = engine.subWinners[boardIdx];
          const isTargetActive =
            canInteract &&
            engine.isSubBoardPlayable(boardIdx) &&
            (engine.activeBoard === null || engine.activeBoard === boardIdx);
          const isMetaWinCell = winningSet.has(boardIdx);
          const isDestinationHover =
            destinationPreviewBoard === boardIdx ||
            (destinationPreviewBoard === -1 && engine.isSubBoardPlayable(boardIdx));

          let borderStyle: React.CSSProperties | undefined;
          if (isMetaWinCell && engine.winnerId !== null) {
            const winC = engine.winnerId === 0 ? p0Color : p1Color;
            borderStyle = {
              borderColor: winC.hex,
              boxShadow: `0 0 0 2px ${winC.hex}, 0 0 18px ${winC.hex}55`,
            };
          } else if (isTargetActive) {
            borderStyle = {
              borderColor: activeColor.hex,
              boxShadow: `0 0 0 1.5px ${activeColor.hex}88, inset 0 0 14px ${activeColor.hex}22`,
            };
          } else if (isDestinationHover) {
            borderStyle = {
              borderColor: '#a78bfa',
              boxShadow: '0 0 0 1.5px rgba(167, 139, 250, 0.75)',
            };
          }

          return (
            <div
              key={boardIdx}
              style={borderStyle}
              className={`relative rounded-xl sm:rounded-2xl border p-1 sm:p-1.5 grid grid-cols-3 grid-rows-3 gap-1 transition-all ${
                isTargetActive
                  ? isLight
                    ? 'bg-white/95 border-violet-500'
                    : 'bg-slate-900/95 border-violet-400'
                  : subWinner !== null
                    ? isLight
                      ? 'bg-slate-100/75 border-slate-300/80'
                      : 'bg-slate-950/65 border-slate-800/80'
                    : isLight
                      ? 'bg-slate-50/85 border-slate-300/70'
                      : 'bg-slate-950/80 border-slate-800/90'
              }`}
            >
              {subCells.map((cellVal, cellIdx) => {
                const isLegal = canInteract && engine.canPlace(boardIdx, cellIdx);
                const isLastMove =
                  engine.lastMove?.boardIndex === boardIdx &&
                  engine.lastMove?.cellIndex === cellIdx;
                const isPreviewed =
                  activePreviewCell?.boardIndex === boardIdx &&
                  activePreviewCell?.cellIndex === cellIdx;
                const isKeyboardCursor =
                  canInteract &&
                  showCursor &&
                  cursor.boardIndex === boardIdx &&
                  cursor.cellIndex === cellIdx;

                return (
                  <button
                    key={cellIdx}
                    type="button"
                    disabled={!isLegal}
                    onMouseEnter={() => {
                      setShowCursor(false);
                      handleHover(boardIdx, cellIdx);
                    }}
                    onFocus={() => handleHover(boardIdx, cellIdx)}
                    onClick={(e) => {
                      if (!isLegal) return;
                      e.stopPropagation();
                      setShowCursor(false);
                      handleClearHover();
                      onPlaceMark(boardIdx, cellIdx);
                    }}
                    aria-label={`Board ${boardIdx + 1}, Cell ${cellIdx + 1}`}
                    className={`relative rounded-md sm:rounded-lg flex items-center justify-center p-1 sm:p-1.5 transition ${
                      isKeyboardCursor
                        ? 'ring-2 ring-amber-400 bg-violet-500/20 border border-amber-400'
                        : isLastMove
                          ? isLight
                            ? 'bg-violet-100 ring-1 ring-violet-400/70'
                            : 'bg-violet-950/70 ring-1 ring-violet-400/60'
                          : isLegal
                            ? isLight
                              ? 'bg-white hover:bg-violet-50 border border-slate-200/90 hover:border-violet-400'
                              : 'bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-violet-400/70'
                            : isLight
                              ? 'bg-slate-100/65 border border-slate-200/50 cursor-default'
                              : 'bg-slate-950/55 border border-slate-900/80 cursor-default'
                    }`}
                  >
                    {cellVal !== -1 ? (
                      <div
                        className={`w-full h-full ${
                          animationsEnabled && isLastMove ? 'uttt-mark-pop' : ''
                        }`}
                      >
                        {renderMark(cellVal, 'cell')}
                      </div>
                    ) : isLegal && isPreviewed ? (
                      <div className="w-full h-full opacity-35 pointer-events-none">
                        {renderMark(currentPlayer.id, 'cell')}
                      </div>
                    ) : null}
                  </button>
                );
              })}

              {/* Sub-board Victory / Draw Stamp Overlay */}
              {subWinner !== null && (
                <div
                  className={`pointer-events-none absolute inset-0 rounded-xl sm:rounded-2xl flex items-center justify-center p-3 sm:p-4 ${
                    subWinner === 'draw'
                      ? isLight
                        ? 'bg-slate-200/55'
                        : 'bg-slate-950/55'
                      : isLight
                        ? 'bg-white/62'
                        : 'bg-slate-950/62'
                  }`}
                >
                  {subWinner === 'draw' ? (
                    <span className="text-2xl sm:text-3xl font-bold text-slate-400 select-none">
                      —
                    </span>
                  ) : (
                    <div className="w-full h-full drop-shadow-lg">
                      {renderMark(subWinner, 'big')}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

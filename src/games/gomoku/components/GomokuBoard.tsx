import React, { useEffect, useMemo, useState } from 'react';
import { getPlatformColorMeta } from '../../../platform/colors';
import { ResolvedTheme } from '../../../platform/theme';
import { GomokuEngine } from '../engine/GomokuEngine';

interface GomokuBoardProps {
  engine: GomokuEngine;
  version: number;
  canInteract: boolean;
  animationsEnabled: boolean;
  resolvedTheme: ResolvedTheme;
  modalOpen: boolean;
  onPlaceStone: (row: number, col: number) => void;
}

export const GomokuBoard: React.FC<GomokuBoardProps> = ({
  engine,
  canInteract,
  animationsEnabled,
  resolvedTheme,
  modalOpen,
  onPlaceStone,
}) => {
  const n = engine.config.boardSize;
  const [hovered, setHovered] = useState<{ row: number; col: number } | null>(null);
  const [cursor, setCursor] = useState<{ row: number; col: number }>({
    row: Math.floor(n / 2),
    col: Math.floor(n / 2),
  });

  useEffect(() => {
    setCursor({ row: Math.floor(n / 2), col: Math.floor(n / 2) });
  }, [n]);

  useEffect(() => {
    if (!canInteract || modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target && (target.closest('header') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHovered(null);
        setCursor((c) => ({ ...c, row: Math.max(0, c.row - 1) }));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHovered(null);
        setCursor((c) => ({ ...c, row: Math.min(n - 1, c.row + 1) }));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setHovered(null);
        setCursor((c) => ({ ...c, col: Math.max(0, c.col - 1) }));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setHovered(null);
        setCursor((c) => ({ ...c, col: Math.min(n - 1, c.col + 1) }));
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (engine.canPlace(cursor.row, cursor.col)) {
          e.preventDefault();
          onPlaceStone(cursor.row, cursor.col);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canInteract, modalOpen, n, cursor, engine, onPlaceStone]);

  const starPoints = useMemo(() => {
    if (n === 11) return [2, 5, 8];
    if (n === 15) return [3, 7, 11];
    return [3, 9, 15];
  }, [n]);

  const winSet = useMemo(() => {
    const s = new Set<string>();
    for (const c of engine.winningCells) {
      s.add(`${c.row},${c.col}`);
    }
    return s;
  }, [engine.winningCells]);

  const p0Color = getPlatformColorMeta(engine.players[0]?.color ?? 6);
  const p1Color = getPlatformColorMeta(engine.players[1]?.color ?? 0);
  const currPlayer = engine.getCurrentPlayer();
  const currColor = currPlayer.id === 0 ? p0Color : p1Color;

  const pad = 28;
  const step = 34;
  const boardSpan = pad * 2 + step * (n - 1);
  const isLight = resolvedTheme === 'light';
  const lineStroke = isLight ? 'rgba(120, 53, 15, 0.42)' : 'rgba(253, 186, 116, 0.32)';
  const stoneRadius = step * 0.43;

  return (
    <div className="w-full h-full flex items-center justify-center p-2 sm:p-4 pb-16 sm:pb-20">
      <div
        data-reaction-target="gomoku-board"
        className="w-full max-w-[min(90vw,580px)] max-h-[min(74dvh,580px)] aspect-square rounded-3xl p-2 sm:p-3 game-panel shadow-2xl flex items-center justify-center"
      >
        <svg
          viewBox={`0 0 ${boardSpan} ${boardSpan}`}
          className="w-full h-full rounded-2xl touch-manipulation select-none"
          style={{
            background: isLight
              ? 'linear-gradient(145deg, #f3d6a4 0%, #e5be7d 100%)'
              : 'linear-gradient(145deg, #2d1a14 0%, #1c100c 100%)',
          }}
          onMouseLeave={() => setHovered(null)}
        >
          {/* Grid Lines */}
          {Array.from({ length: n }).map((_, idx) => {
            const pos = pad + idx * step;
            return (
              <g key={idx}>
                <line
                  x1={pad}
                  y1={pos}
                  x2={boardSpan - pad}
                  y2={pos}
                  stroke={lineStroke}
                  strokeWidth={idx === 0 || idx === n - 1 ? 1.8 : 1.1}
                />
                <line
                  x1={pos}
                  y1={pad}
                  x2={pos}
                  y2={boardSpan - pad}
                  stroke={lineStroke}
                  strokeWidth={idx === 0 || idx === n - 1 ? 1.8 : 1.1}
                />
              </g>
            );
          })}

          {/* Hoshi Star Points */}
          {starPoints.map((sr) =>
            starPoints.map((sc) => (
              <circle
                key={`hoshi-${sr}-${sc}`}
                cx={pad + sc * step}
                cy={pad + sr * step}
                r={3.2}
                fill={isLight ? 'rgba(120, 53, 15, 0.65)' : 'rgba(253, 186, 116, 0.55)'}
              />
            ))
          )}

          {/* Winning Line Highlight */}
          {engine.winningCells.length >= 5 && (
            <line
              x1={pad + engine.winningCells[0].col * step}
              y1={pad + engine.winningCells[0].row * step}
              x2={pad + engine.winningCells[engine.winningCells.length - 1].col * step}
              y2={pad + engine.winningCells[engine.winningCells.length - 1].row * step}
              stroke="#fbbf24"
              strokeWidth={6}
              strokeOpacity={0.75}
              strokeLinecap="round"
            />
          )}

          {/* Intersections & Stones */}
          {Array.from({ length: n }).map((_, row) =>
            Array.from({ length: n }).map((__, col) => {
              const cx = pad + col * step;
              const cy = pad + row * step;
              const val = engine.getCell(row, col);
              const isLegal = canInteract && val === -1;
              const isLast =
                engine.lastMove?.row === row && engine.lastMove?.col === col;
              const isHovered = hovered?.row === row && hovered?.col === col;
              const isCursor = canInteract && cursor.row === row && cursor.col === col;
              const isWinCell = winSet.has(`${row},${col}`);
              const stoneColor = val === 0 ? p0Color : p1Color;

              return (
                <g
                  key={`${row}-${col}`}
                  style={{ cursor: isLegal ? 'pointer' : 'default' }}
                  onMouseEnter={() => {
                    if (isLegal) {
                      setHovered({ row, col });
                      setCursor({ row, col });
                    }
                  }}
                  onClick={(e) => {
                    if (!isLegal) return;
                    e.stopPropagation();
                    setHovered(null);
                    onPlaceStone(row, col);
                  }}
                >
                  {/* Invisible Hit Target */}
                  <rect
                    x={cx - step / 2}
                    y={cy - step / 2}
                    width={step}
                    height={step}
                    fill="transparent"
                  />

                  {val !== -1 && (
                    <g className={animationsEnabled && isLast ? 'gomoku-stone-drop' : undefined}>
                      <circle
                        cx={cx}
                        cy={cy + 1.4}
                        r={stoneRadius}
                        fill="rgba(0,0,0,0.38)"
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={stoneRadius}
                        fill={stoneColor.hex}
                        stroke={isWinCell ? '#fde047' : 'rgba(255,255,255,0.45)'}
                        strokeWidth={isWinCell ? 2.8 : 1.1}
                      />
                      <circle
                        cx={cx - stoneRadius * 0.28}
                        cy={cy - stoneRadius * 0.28}
                        r={stoneRadius * 0.28}
                        fill="rgba(255,255,255,0.28)"
                      />
                      {isLast && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={stoneRadius * 0.28}
                          fill="#ffffff"
                          fillOpacity={0.9}
                        />
                      )}
                    </g>
                  )}

                  {isLegal && (isHovered || (isCursor && !hovered)) && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={stoneRadius}
                      fill={currColor.hex}
                      fillOpacity={0.42}
                      stroke={currColor.lightHex}
                      strokeWidth={1.5}
                      pointerEvents="none"
                    />
                  )}

                  {isCursor && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={val !== -1 ? stoneRadius + 2.5 : stoneRadius * 0.72}
                      fill="none"
                      stroke={val !== -1 ? '#fbbf24' : currColor.lightHex}
                      strokeOpacity={val !== -1 ? 0.95 : 0.78}
                      strokeWidth={val !== -1 ? 2.2 : 1.8}
                      strokeDasharray={val !== -1 ? undefined : '3 2'}
                      pointerEvents="none"
                    />
                  )}
                </g>
              );
            })
          )}
        </svg>
      </div>
    </div>
  );
};

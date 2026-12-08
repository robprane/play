import React, { useEffect, useMemo, useState } from 'react';
import { getPlatformColorMeta } from '../../../platform/colors';
import { ResolvedTheme } from '../../../platform/theme';
import { HexEngine } from '../engine/HexEngine';

interface HexBoardProps {
  engine: HexEngine;
  version: number;
  canInteract: boolean;
  animationsEnabled: boolean;
  resolvedTheme: ResolvedTheme;
  modalOpen: boolean;
  onPlaceHex: (row: number, col: number) => void;
}

function hexCornerPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30); // pointy-top
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

export const HexBoard: React.FC<HexBoardProps> = ({
  engine,
  canInteract,
  animationsEnabled,
  resolvedTheme,
  modalOpen,
  onPlaceHex,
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
          onPlaceHex(cursor.row, cursor.col);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canInteract, modalOpen, n, cursor, engine, onPlaceHex]);

  const winSet = useMemo(() => {
    const s = new Set<string>();
    for (const c of engine.winningPath) {
      s.add(`${c.row},${c.col}`);
    }
    return s;
  }, [engine.winningPath]);

  const p0Color = getPlatformColorMeta(engine.players[0]?.color ?? 4);
  const p1Color = getPlatformColorMeta(engine.players[1]?.color ?? 0);
  const currPlayer = engine.getCurrentPlayer();
  const currColor = currPlayer.id === 0 ? p0Color : p1Color;

  const r = 20;
  const dx = Math.sqrt(3) * r;
  const dy = 1.5 * r;
  const padX = 28;
  const padY = 28;

  const centerOf = (row: number, col: number) => ({
    x: padX + r + col * dx + row * (dx * 0.5),
    y: padY + r + row * dy,
  });

  const maxCorner = centerOf(n - 1, n - 1);
  const svgW = maxCorner.x + r + padX;
  const svgH = maxCorner.y + r + padY;

  const topLeft = centerOf(0, 0);
  const topRight = centerOf(0, n - 1);
  const bottomLeft = centerOf(n - 1, 0);
  const bottomRight = centerOf(n - 1, n - 1);

  const isLight = resolvedTheme === 'light';
  const emptyFill = isLight ? '#f8fafc' : '#0f2933';
  const emptyStroke = isLight ? 'rgba(15, 23, 42, 0.2)' : 'rgba(103, 232, 249, 0.25)';

  return (
    <div className="w-full h-full flex items-center justify-center p-2 sm:p-4 pb-16 sm:pb-20">
      <div
        data-reaction-target="hex-board"
        className="w-full max-w-[min(94vw,720px)] max-h-[min(74dvh,540px)] rounded-3xl p-2 sm:p-3 game-panel shadow-2xl flex items-center justify-center"
      >
        <svg
          viewBox={`0 0 ${svgW.toFixed(1)} ${svgH.toFixed(1)}`}
          className="w-full h-full max-h-[min(70dvh,500px)] touch-manipulation select-none"
          onMouseLeave={() => setHovered(null)}
        >
          {/* Colored Edge Goal Strips */}
          {/* Top & Bottom = Player 0 */}
          <line
            x1={topLeft.x - dx * 0.4}
            y1={topLeft.y - r * 1.15}
            x2={topRight.x + dx * 0.3}
            y2={topRight.y - r * 1.15}
            stroke={p0Color.hex}
            strokeWidth={7}
            strokeLinecap="round"
          />
          <line
            x1={bottomLeft.x - dx * 0.3}
            y1={bottomLeft.y + r * 1.15}
            x2={bottomRight.x + dx * 0.4}
            y2={bottomRight.y + r * 1.15}
            stroke={p0Color.hex}
            strokeWidth={7}
            strokeLinecap="round"
          />
          {/* Left & Right = Player 1 */}
          <line
            x1={topLeft.x - dx * 0.72}
            y1={topLeft.y - r * 0.55}
            x2={bottomLeft.x - dx * 0.72}
            y2={bottomLeft.y + r * 0.55}
            stroke={p1Color.hex}
            strokeWidth={7}
            strokeLinecap="round"
          />
          <line
            x1={topRight.x + dx * 0.72}
            y1={topRight.y - r * 0.55}
            x2={bottomRight.x + dx * 0.72}
            y2={bottomRight.y + r * 0.55}
            stroke={p1Color.hex}
            strokeWidth={7}
            strokeLinecap="round"
          />

          {/* Hex Cells */}
          {Array.from({ length: n }).map((_, row) =>
            Array.from({ length: n }).map((__, col) => {
              const { x, y } = centerOf(row, col);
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
                    onPlaceHex(row, col);
                  }}
                >
                  <polygon
                    points={hexCornerPoints(x, y, r - 0.8)}
                    fill={val !== -1 ? stoneColor.hex : emptyFill}
                    fillOpacity={val !== -1 ? 0.94 : 1}
                    stroke={
                      isWinCell
                        ? '#fde047'
                        : isCursor
                          ? '#fbbf24'
                          : isLast
                            ? '#ffffff'
                            : emptyStroke
                    }
                    strokeWidth={isWinCell ? 3 : isCursor ? 2.6 : isLast ? 2.2 : 1.2}
                    className={animationsEnabled && isLast && val !== -1 ? 'hex-stone-pop' : undefined}
                  />

                  {isLegal && (isHovered || (isCursor && !hovered)) && (
                    <polygon
                      points={hexCornerPoints(x, y, r - 2.2)}
                      fill={currColor.hex}
                      fillOpacity={0.45}
                      pointerEvents="none"
                    />
                  )}

                  {isLast && val !== -1 && (
                    <circle cx={x} cy={y} r={4.2} fill="#ffffff" fillOpacity={0.92} pointerEvents="none" />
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

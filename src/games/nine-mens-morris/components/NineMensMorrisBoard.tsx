import React, { useEffect, useMemo, useState } from 'react';
import { getPlatformColorMeta } from '../../../platform/colors';
import { ResolvedTheme } from '../../../platform/theme';
import {
  NMM_BASE_EDGES,
  NMM_DIAG_EDGES,
  NMM_NODE_COORDS,
  NineMensMorrisEngine,
  NineMensMorrisMoveAction,
} from '../engine/NineMensMorrisEngine';

interface NineMensMorrisBoardProps {
  engine: NineMensMorrisEngine;
  version: number;
  canInteract: boolean;
  animationsEnabled: boolean;
  resolvedTheme: ResolvedTheme;
  modalOpen?: boolean;
  onAction: (action: NineMensMorrisMoveAction) => void;
}

function toPixelCoord(gridCoord: number): number {
  return 60 + gridCoord * 80;
}

export const NineMensMorrisBoard: React.FC<NineMensMorrisBoardProps> = ({
  engine,
  version,
  canInteract,
  animationsEnabled,
  resolvedTheme,
  modalOpen = false,
  onAction,
}) => {
  const [selectedNode, setSelectedNode] = useState<number | null>(null);
  const [hoveredNode, setHoveredNode] = useState<number | null>(null);
  const [focusedNode, setFocusedNode] = useState<number | null>(0);
  const [showCursor, setShowCursor] = useState(
    () =>
      typeof document !== 'undefined' &&
      (document.documentElement.dataset.inputModality === 'keyboard' ||
        document.documentElement.dataset.inputModality === 'gamepad')
  );

  const currentPlayer = engine.getCurrentPlayer();
  const phase = engine.phase;
  const playerColorMeta = getPlatformColorMeta(currentPlayer.color);
  const p0Color = getPlatformColorMeta(engine.players[0]?.color ?? 0);
  const p1Color = getPlatformColorMeta(engine.players[1]?.color ?? 1);

  useEffect(() => {
    setSelectedNode(null);
  }, [version, phase, currentPlayer.id, canInteract]);

  const legalDestinations = useMemo(() => {
    if (!canInteract || phase !== 'MOVE' || selectedNode === null) return new Set<number>();
    return new Set(engine.getLegalDestinations(selectedNode, currentPlayer.id));
  }, [canInteract, phase, selectedNode, engine, currentPlayer.id, version]);

  const movableNodes = useMemo(() => {
    if (!canInteract || phase !== 'MOVE') return new Set<number>();
    const set = new Set<number>();
    for (let i = 0; i < 24; i++) {
      if (
        engine.nodes[i] === currentPlayer.id &&
        engine.getLegalDestinations(i, currentPlayer.id).length > 0
      ) {
        set.add(i);
      }
    }
    return set;
  }, [canInteract, phase, engine, currentPlayer.id, version]);

  const removableNodes = useMemo(() => {
    if (!canInteract || phase !== 'REMOVE') return new Set<number>();
    return new Set(engine.getRemovableOpponentNodes(currentPlayer.id));
  }, [canInteract, phase, engine, currentPlayer.id, version]);

  const activeMillSet = useMemo(() => {
    const s = new Set<number>();
    for (const [a, b, c] of engine.activeMills) {
      s.add(a);
      s.add(b);
      s.add(c);
    }
    return s;
  }, [engine, version]);

  const isLight = resolvedTheme === 'light';
  const boardFill = isLight ? '#f3ede2' : '#1b152a';
  const boardInnerFill = isLight ? '#e9dfcf' : '#231b35';
  const boardStroke = isLight ? '#cbb89d' : 'rgba(196, 181, 253, 0.34)';
  const lineColor = isLight ? '#5b4636' : '#a78bfa';
  const lineOpacity = isLight ? 0.82 : 0.72;
  const nodeHoleFill = isLight ? '#d6c7b2' : '#140f20';

  const lastAction = engine.lastMove?.action ?? null;

  const isNodeClickable = (node: number): boolean => {
    if (!canInteract || engine.isGameOver()) return false;
    if (phase === 'PLACE') {
      return engine.nodes[node] === -1;
    }
    if (phase === 'MOVE') {
      if (movableNodes.has(node)) return true;
      if (selectedNode !== null && legalDestinations.has(node)) return true;
      return false;
    }
    if (phase === 'REMOVE') {
      return removableNodes.has(node);
    }
    return false;
  };

  const handleNodeClick = (node: number) => {
    if (!canInteract || engine.isGameOver()) return;

    if (phase === 'PLACE') {
      if (engine.nodes[node] === -1) {
        onAction({ type: 'PLACE', node });
      }
      return;
    }

    if (phase === 'MOVE') {
      if (selectedNode !== null && legalDestinations.has(node)) {
        const from = selectedNode;
        setSelectedNode(null);
        onAction({ type: 'MOVE', from, to: node });
        return;
      }
      if (movableNodes.has(node)) {
        setSelectedNode((prev) => (prev === node ? null : node));
      } else {
        setSelectedNode(null);
      }
      return;
    }

    if (phase === 'REMOVE') {
      if (removableNodes.has(node)) {
        onAction({ type: 'REMOVE', node });
      }
    }
  };

  useEffect(() => {
    if (!canInteract || modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (target && target.closest('header')) return;

      const dirs: Record<string, [number, number] | undefined> = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
      };
      const vec = dirs[e.key];
      if (vec) {
        e.preventDefault();
        setShowCursor(true);
        if (focusedNode === null) {
          let first = 0;
          for (let i = 0; i < 24; i++) {
            if (isNodeClickable(i)) {
              first = i;
              break;
            }
          }
          setFocusedNode(first);
          return;
        }
        const [cx, cy] = NMM_NODE_COORDS[focusedNode];
        const [dx, dy] = vec;
        let best = focusedNode;
        let bestScore = Infinity;
        for (let i = 0; i < 24; i++) {
          if (i === focusedNode) continue;
          const [nx, ny] = NMM_NODE_COORDS[i];
          const vx = nx - cx;
          const vy = ny - cy;
          const proj = vx * dx + vy * dy;
          if (proj <= 0) continue;
          const ortho = Math.abs(dx !== 0 ? vy : vx);
          const score = proj + ortho * 2.2;
          if (score < bestScore) {
            bestScore = score;
            best = i;
          }
        }
        setFocusedNode(best);
        return;
      }

      if (e.key === 'Enter' || e.key === ' ') {
        if (focusedNode !== null && isNodeClickable(focusedNode)) {
          e.preventDefault();
          handleNodeClick(focusedNode);
        }
      } else if (e.key === 'Escape' && selectedNode !== null) {
        e.preventDefault();
        setSelectedNode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const edges = engine.config.allowDiagonals
    ? [...NMM_BASE_EDGES, ...NMM_DIAG_EDGES]
    : NMM_BASE_EDGES;

  return (
    <div
      data-board-anchor="root"
      className="relative w-full h-full flex items-center justify-center p-3 sm:p-5 select-none"
    >
      <div className="relative w-full max-w-[min(86vw,540px)] max-h-[calc(100dvh-10.5rem)] aspect-square flex items-center justify-center">
        <svg
          viewBox="0 0 600 600"
          className="w-full h-full drop-shadow-2xl touch-manipulation"
          role="grid"
          aria-label="Nine Men's Morris Board"
        >
          {/* Board Frame */}
          <rect
            x="16"
            y="16"
            width="568"
            height="568"
            rx="32"
            fill={boardFill}
            stroke={boardStroke}
            strokeWidth="3"
          />
          <rect
            x="34"
            y="34"
            width="532"
            height="532"
            rx="22"
            fill={boardInnerFill}
            stroke={boardStroke}
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />

          {/* Grid Lines */}
          {edges.map(([a, b]) => {
            const [gx1, gy1] = NMM_NODE_COORDS[a];
            const [gx2, gy2] = NMM_NODE_COORDS[b];
            return (
              <line
                key={`e-${a}-${b}`}
                x1={toPixelCoord(gx1)}
                y1={toPixelCoord(gy1)}
                x2={toPixelCoord(gx2)}
                y2={toPixelCoord(gy2)}
                stroke={lineColor}
                strokeOpacity={lineOpacity}
                strokeWidth="5"
                strokeLinecap="round"
              />
            );
          })}

          {/* Active Mill Highlight Lines */}
          {engine.activeMills.map(([a, , c], idx) => {
            const [gx1, gy1] = NMM_NODE_COORDS[a];
            const [gx2, gy2] = NMM_NODE_COORDS[c];
            return (
              <line
                key={`mill-${idx}`}
                x1={toPixelCoord(gx1)}
                y1={toPixelCoord(gy1)}
                x2={toPixelCoord(gx2)}
                y2={toPixelCoord(gy2)}
                stroke="#f59e0b"
                strokeWidth="10"
                strokeOpacity="0.7"
                strokeLinecap="round"
              />
            );
          })}

          {/* Last Move Trail if MOVE */}
          {lastAction?.type === 'MOVE' && (
            <line
              x1={toPixelCoord(NMM_NODE_COORDS[lastAction.from][0])}
              y1={toPixelCoord(NMM_NODE_COORDS[lastAction.from][1])}
              x2={toPixelCoord(NMM_NODE_COORDS[lastAction.to][0])}
              y2={toPixelCoord(NMM_NODE_COORDS[lastAction.to][1])}
              stroke="#a78bfa"
              strokeWidth="4"
              strokeDasharray="8 6"
              strokeOpacity="0.85"
              strokeLinecap="round"
            />
          )}

          {/* 24 Nodes & Stones */}
          {NMM_NODE_COORDS.map(([gx, gy], node) => {
            const cx = toPixelCoord(gx);
            const cy = toPixelCoord(gy);
            const owner = engine.nodes[node];
            const clickable = isNodeClickable(node);
            const isSelected = selectedNode === node;
            const isDest = legalDestinations.has(node);
            const isRemovable = removableNodes.has(node);
            const isHovered = hoveredNode === node && clickable;
            const isInActiveMill = activeMillSet.has(node);

            const isLastMovedTo =
              (lastAction?.type === 'PLACE' && lastAction.node === node) ||
              (lastAction?.type === 'MOVE' && lastAction.to === node);
            const isLastFrom = lastAction?.type === 'MOVE' && lastAction.from === node;

            const stoneHex =
              owner === 0 ? p0Color.hex : owner === 1 ? p1Color.hex : null;

            return (
              <g
                key={node}
                onClick={() => {
                  setShowCursor(false);
                  handleNodeClick(node);
                }}
                onMouseEnter={() => {
                  setShowCursor(false);
                  setHoveredNode(node);
                }}
                onMouseLeave={() => setHoveredNode((curr) => (curr === node ? null : curr))}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && clickable) {
                    e.preventDefault();
                    handleNodeClick(node);
                  }
                }}
                role={clickable ? 'button' : undefined}
                tabIndex={clickable ? 0 : -1}
                aria-label={`Point ${node + 1}`}
                className={clickable ? 'cursor-pointer focus:outline-none' : 'cursor-default'}
              >
                {/* Invisible generous hit area */}
                <circle cx={cx} cy={cy} r="33" fill="transparent" />

                {/* Keyboard / Gamepad Cursor Ring */}
                {canInteract && showCursor && focusedNode === node && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r="31"
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="3.5"
                    strokeDasharray="6 4"
                  />
                )}

                {/* Socket */}
                <circle
                  cx={cx}
                  cy={cy}
                  r="10"
                  fill={nodeHoleFill}
                  stroke={lineColor}
                  strokeOpacity={0.75}
                  strokeWidth="2.5"
                />

                {/* Previous origin subtle ring */}
                {isLastFrom && owner === -1 && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r="14"
                    fill="none"
                    stroke="#a78bfa"
                    strokeOpacity="0.65"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                )}

                {/* Valid Move Destination Ring */}
                {isDest && (
                  <>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="17"
                      fill={playerColorMeta.hex}
                      fillOpacity={isHovered ? 0.36 : 0.22}
                      stroke={playerColorMeta.hex}
                      strokeWidth="3"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r="6"
                      fill={playerColorMeta.hex}
                    />
                  </>
                )}

                {/* Hover Ghost during PLACE */}
                {phase === 'PLACE' && owner === -1 && isHovered && clickable && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r="21"
                    fill={playerColorMeta.hex}
                    fillOpacity="0.4"
                    stroke="#ffffff"
                    strokeOpacity="0.65"
                    strokeWidth="2"
                  />
                )}

                {/* Placed Stone */}
                {owner !== -1 && stoneHex && (
                  <g className={animationsEnabled && isLastMovedTo ? 'nmm-stone-pop' : undefined}>
                    {/* Selection or Movable Halo */}
                    {isSelected && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="28"
                        fill="none"
                        stroke="#f8fafc"
                        strokeWidth="3.5"
                      />
                    )}

                    {!isSelected && phase === 'MOVE' && movableNodes.has(node) && isHovered && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="26"
                        fill="none"
                        stroke={stoneHex}
                        strokeOpacity="0.7"
                        strokeWidth="3"
                      />
                    )}

                    {/* Capture Target Ring */}
                    {isRemovable && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isHovered ? 29 : 27}
                        fill="#f43f5e"
                        fillOpacity={isHovered ? 0.34 : 0.2}
                        stroke="#fb7185"
                        strokeWidth="3.5"
                        strokeDasharray="6 4"
                      />
                    )}

                    {/* Mill Highlight Ring */}
                    {isInActiveMill && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="27"
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="3"
                      />
                    )}

                    {/* Stone Body */}
                    <circle
                      cx={cx}
                      cy={cy + 2}
                      r="22"
                      fill="rgba(0,0,0,0.35)"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r="22"
                      fill={stoneHex}
                      stroke={isSelected ? '#ffffff' : 'rgba(255,255,255,0.75)'}
                      strokeWidth={isSelected ? '3' : '2'}
                    />
                    <circle
                      cx={cx - 6}
                      cy={cy - 6}
                      r="6"
                      fill="#ffffff"
                      fillOpacity="0.28"
                    />

                    {/* Subtle dot on last placed/moved piece */}
                    {isLastMovedTo && !isRemovable && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="4.5"
                        fill="#ffffff"
                        fillOpacity="0.9"
                      />
                    )}
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

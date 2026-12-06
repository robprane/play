import { SeededRNG } from '../../../platform/SeededRNG';
import { AIDifficulty } from '../../../platform/types';
import { FourInARowEngine, FourInARowMoveAction } from './FourInARowEngine';

interface FastBoard {
  w: number;
  h: number;
  k: number;
  popOut: boolean;
  grid: Int8Array; // w * h row-major (-1 empty, 0/1 player)
  colHeights: Int8Array; // count of discs currently in each column
  totalDiscs: number;
}

const WIN_SCORE = 1_000_000;
const DIRS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

function createFastBoard(engine: FourInARowEngine): FastBoard {
  const w = engine.config.width;
  const h = engine.config.height;
  const grid = new Int8Array(w * h);
  const colHeights = new Int8Array(w);
  let totalDiscs = 0;

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const val = engine.cells[r][c];
      grid[r * w + c] = val;
      if (val !== -1) {
        colHeights[c] += 1;
        totalDiscs += 1;
      }
    }
  }

  return {
    w,
    h,
    k: engine.config.connectLength,
    popOut: engine.config.popOut,
    grid,
    colHeights,
    totalDiscs,
  };
}

function centerColumnOrder(w: number): number[] {
  const order: number[] = [];
  const center = (w - 1) / 2;
  for (let c = 0; c < w; c++) order.push(c);
  order.sort((a, b) => Math.abs(a - center) - Math.abs(b - center) || a - b);
  return order;
}

function listOrderedMoves(
  b: FastBoard,
  playerId: number,
  colOrder: number[]
): FourInARowMoveAction[] {
  const moves: FourInARowMoveAction[] = [];
  for (const col of colOrder) {
    if (b.colHeights[col] < b.h) {
      moves.push({ type: 'DROP', col });
    }
  }
  if (b.popOut) {
    const bottomOffset = (b.h - 1) * b.w;
    for (const col of colOrder) {
      if (b.grid[bottomOffset + col] === playerId) {
        moves.push({ type: 'POP_OUT', col });
      }
    }
  }
  return moves;
}

function applyFastMove(b: FastBoard, move: FourInARowMoveAction, playerId: number): number {
  if (move.type === 'DROP') {
    const row = b.h - 1 - b.colHeights[move.col];
    b.grid[row * b.w + move.col] = playerId;
    b.colHeights[move.col] += 1;
    b.totalDiscs += 1;
    return row;
  }
  // POP_OUT: pop bottom disc, remember nothing extra since caller un-applies by shifting back
  const col = move.col;
  for (let r = b.h - 1; r > 0; r--) {
    b.grid[r * b.w + col] = b.grid[(r - 1) * b.w + col];
  }
  b.grid[col] = -1;
  b.colHeights[col] -= 1;
  b.totalDiscs -= 1;
  return b.h - 1;
}

function undoFastMove(b: FastBoard, move: FourInARowMoveAction, playerId: number, row: number): void {
  if (move.type === 'DROP') {
    b.grid[row * b.w + move.col] = -1;
    b.colHeights[move.col] -= 1;
    b.totalDiscs -= 1;
    return;
  }
  const col = move.col;
  for (let r = 0; r < b.h - 1; r++) {
    b.grid[r * b.w + col] = b.grid[(r + 1) * b.w + col];
  }
  b.grid[(b.h - 1) * b.w + col] = playerId;
  b.colHeights[col] += 1;
  b.totalDiscs += 1;
}

function hasConnectWin(b: FastBoard, playerId: number): boolean {
  const { w, h, k, grid } = b;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (grid[r * w + c] !== playerId) continue;
      for (const [dr, dc] of DIRS) {
        const er = r + (k - 1) * dr;
        const ec = c + (k - 1) * dc;
        if (er < 0 || er >= h || ec < 0 || ec >= w) continue;
        let ok = true;
        for (let s = 1; s < k; s++) {
          if (grid[(r + s * dr) * w + (c + s * dc)] !== playerId) {
            ok = false;
            break;
          }
        }
        if (ok) return true;
      }
    }
  }
  return false;
}

function evaluateBoard(b: FastBoard, me: number): number {
  const opp = 1 - me;
  const { w, h, k, grid } = b;
  let score = 0;

  // Center column affinity
  const center = (w - 1) / 2;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const v = grid[r * w + c];
      if (v === -1) continue;
      const centerBonus = Math.max(1, Math.round(4 - Math.abs(c - center)));
      score += v === me ? centerBonus * 3 : -centerBonus * 3;
    }
  }

  // Sliding window line potential
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      for (const [dr, dc] of DIRS) {
        const er = r + (k - 1) * dr;
        const ec = c + (k - 1) * dc;
        if (er < 0 || er >= h || ec < 0 || ec >= w) continue;

        let myCount = 0;
        let oppCount = 0;
        let playableMissing = 0;

        for (let s = 0; s < k; s++) {
          const wr = r + s * dr;
          const wc = c + s * dc;
          const val = grid[wr * w + wc];
          if (val === me) myCount++;
          else if (val === opp) oppCount++;
          else if (wr === h - 1 || grid[(wr + 1) * w + wc] !== -1) {
            playableMissing++;
          }
        }

        if (myCount > 0 && oppCount > 0) continue;
        if (myCount > 0) {
          if (myCount === k - 1) score += playableMissing > 0 ? 1200 : 420;
          else if (myCount === k - 2) score += 85;
          else if (myCount >= 2) score += 16;
        } else if (oppCount > 0) {
          if (oppCount === k - 1) score -= playableMissing > 0 ? 1350 : 460;
          else if (oppCount === k - 2) score -= 95;
          else if (oppCount >= 2) score -= 18;
        }
      }
    }
  }

  return score;
}

export function computeBestFourInARowMove(
  engine: FourInARowEngine,
  difficulty: AIDifficulty,
  rngSeed: string
): FourInARowMoveAction | null {
  const aiId = engine.getCurrentPlayer().id;
  const oppId = 1 - aiId;
  const board = createFastBoard(engine);
  const colOrder = centerColumnOrder(board.w);
  const moves = listOrderedMoves(board, aiId, colOrder);

  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  const rng = new SeededRNG(`${rngSeed}:f4:${engine.moveCount}`);

  // 1. Immediate winning move
  for (const move of moves) {
    const row = applyFastMove(board, move, aiId);
    const won = hasConnectWin(board, aiId);
    undoFastMove(board, move, aiId, row);
    if (won) return move;
  }

  // 2. Immediate opponent win block (skip 20% on Easy so casual players can win)
  const shouldCheckDirectBlock = difficulty !== 'low' || rng.nextFloat() >= 0.2;
  if (shouldCheckDirectBlock) {
    const oppWinCols = new Set<number>();
    for (const col of colOrder) {
      if (board.colHeights[col] < board.h) {
        const oppMove: FourInARowMoveAction = { type: 'DROP', col };
        const row = applyFastMove(board, oppMove, oppId);
        const oppWon = hasConnectWin(board, oppId);
        undoFastMove(board, oppMove, oppId, row);
        if (oppWon) oppWinCols.add(col);
      }
    }
    if (oppWinCols.size > 0) {
      const blockingDrop = moves.find((m) => m.type === 'DROP' && oppWinCols.has(m.col));
      if (blockingDrop) return blockingDrop;
    }
  }

  // 3. Depth-limited alpha-beta search with strict deadline
  const maxDepth =
    difficulty === 'low'
      ? 2
      : difficulty === 'medium'
        ? 4
        : board.w === 7 && board.h === 6 && !board.popOut
          ? 6
          : 5;

  const deadline = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 240;
  let nodes = 0;

  const negamax = (
    depth: number,
    alpha: number,
    beta: number,
    activePlayer: number,
    lastMover: number
  ): number => {
    nodes++;
    if ((nodes & 255) === 0) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now > deadline) {
        return activePlayer === aiId ? evaluateBoard(board, aiId) : -evaluateBoard(board, aiId);
      }
    }

    // Check if previous move decided the game
    if (hasConnectWin(board, lastMover)) {
      return lastMover === activePlayer ? WIN_SCORE + depth : -(WIN_SCORE + depth);
    }
    const other = 1 - lastMover;
    if (board.popOut && hasConnectWin(board, other)) {
      return other === activePlayer ? WIN_SCORE + depth : -(WIN_SCORE + depth);
    }

    if (!board.popOut && board.totalDiscs >= board.w * board.h) {
      return 0;
    }

    if (depth === 0) {
      const evalForAi = evaluateBoard(board, aiId);
      return activePlayer === aiId ? evalForAi : -evalForAi;
    }

    const legal = listOrderedMoves(board, activePlayer, colOrder);
    if (legal.length === 0) return 0;

    let best = -Infinity;
    let a = alpha;
    for (const move of legal) {
      const row = applyFastMove(board, move, activePlayer);
      const score = -negamax(depth - 1, -beta, -a, 1 - activePlayer, activePlayer);
      undoFastMove(board, move, activePlayer, row);
      if (score > best) best = score;
      if (best > a) a = best;
      if (a >= beta) break;
    }
    return best;
  };

  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const move of moves) {
    const row = applyFastMove(board, move, aiId);
    const won = hasConnectWin(board, aiId);
    let score: number;
    if (won) {
      score = WIN_SCORE + maxDepth;
    } else if (!board.popOut && board.totalDiscs >= board.w * board.h) {
      score = 0;
    } else {
      score = -negamax(maxDepth - 1, -Infinity, Infinity, oppId, aiId);
    }
    undoFastMove(board, move, aiId, row);

    if (difficulty === 'low') {
      score += (rng.nextFloat() - 0.5) * 45;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}

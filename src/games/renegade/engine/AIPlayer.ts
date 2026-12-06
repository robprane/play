import { SeededRNG } from '../../../platform/SeededRNG';
import { AIDifficulty } from '../../../platform/types';
import { RenegadeEngine, RenegadeMoveAction } from './RenegadeEngine';

interface FastBoard {
  size: number;
  misere: boolean;
  grid: Int8Array; // size * size (-1 empty, 0/1 player)
  emptyCount: number;
}

interface FastMove {
  row: number;
  col: number;
  pos: number;
  flipped: number[];
}

const WIN_SCORE = 1_000_000;
const DIRS: readonly [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

function createFastBoard(engine: RenegadeEngine): FastBoard {
  const size = engine.config.boardSize;
  const grid = new Int8Array(size * size);
  let emptyCount = 0;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const val = engine.cells[r][c];
      grid[r * size + c] = val;
      if (val === -1) emptyCount++;
    }
  }

  return {
    size,
    misere: engine.config.misere,
    grid,
    emptyCount,
  };
}

function getCornerIndexForAdjacent(size: number, r: number, c: number): number {
  const last = size - 1;
  const nearTop = r <= 1;
  const nearBottom = r >= last - 1;
  const nearLeft = c <= 1;
  const nearRight = c >= last - 1;

  if (nearTop && nearLeft && !(r === 0 && c === 0)) return 0;
  if (nearTop && nearRight && !(r === 0 && c === last)) return last;
  if (nearBottom && nearLeft && !(r === last && c === 0)) return last * size;
  if (nearBottom && nearRight && !(r === last && c === last)) return last * size + last;
  return -1;
}

function isCorner(size: number, r: number, c: number): boolean {
  const last = size - 1;
  return (r === 0 || r === last) && (c === 0 || c === last);
}

function isXSquare(size: number, r: number, c: number): boolean {
  const last = size - 1;
  return (r === 1 || r === last - 1) && (c === 1 || c === last - 1);
}

function isCSquare(size: number, r: number, c: number): boolean {
  const last = size - 1;
  return (
    ((r === 0 || r === last) && (c === 1 || c === last - 1)) ||
    ((c === 0 || c === last) && (r === 1 || r === last - 1))
  );
}

function dynamicSquareWeight(b: FastBoard, r: number, c: number, occupant: number): number {
  const size = b.size;
  const last = size - 1;

  if (isCorner(size, r, c)) return 120;

  if (isXSquare(size, r, c)) {
    const cornerIdx = getCornerIndexForAdjacent(size, r, c);
    const cornerOwner = cornerIdx >= 0 ? b.grid[cornerIdx] : -1;
    if (cornerOwner === occupant) return 14;
    if (cornerOwner === -1) return -45;
    return -18;
  }

  if (isCSquare(size, r, c)) {
    const cornerIdx = getCornerIndexForAdjacent(size, r, c);
    const cornerOwner = cornerIdx >= 0 ? b.grid[cornerIdx] : -1;
    if (cornerOwner === occupant) return 10;
    if (cornerOwner === -1) return -22;
    return -10;
  }

  const onEdge = r === 0 || r === last || c === 0 || c === last;
  if (onEdge) return 12;

  const innerBuffer = r === 1 || r === last - 1 || c === 1 || c === last - 1;
  if (innerBuffer) return -4;

  return 3;
}

function listMoves(b: FastBoard, playerId: number): FastMove[] {
  const { size, grid, misere } = b;
  const opp = 1 - playerId;
  const moves: FastMove[] = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const pos = r * size + c;
      if (grid[pos] !== -1) continue;

      let flipped: number[] | null = null;
      for (const [dr, dc] of DIRS) {
        let nr = r + dr;
        let nc = c + dc;
        const line: number[] = [];

        while (nr >= 0 && nr < size && nc >= 0 && nc < size && grid[nr * size + nc] === opp) {
          line.push(nr * size + nc);
          nr += dr;
          nc += dc;
        }

        if (
          line.length > 0 &&
          nr >= 0 &&
          nr < size &&
          nc >= 0 &&
          nc < size &&
          grid[nr * size + nc] === playerId
        ) {
          if (!flipped) flipped = [];
          for (const idx of line) flipped.push(idx);
        }
      }

      if (flipped && flipped.length > 0) {
        moves.push({ row: r, col: c, pos, flipped });
      }
    }
  }

  // Order promising squares first to maximize alpha-beta pruning
  moves.sort((a, cMove) => {
    const wA = dynamicSquareWeight(b, a.row, a.col, playerId);
    const wB = dynamicSquareWeight(b, cMove.row, cMove.col, playerId);
    if (misere) {
      return a.flipped.length - wA * 0.25 - (cMove.flipped.length - wB * 0.25);
    }
    return wB - wA || cMove.flipped.length - a.flipped.length;
  });

  return moves;
}

function countLegalMovesQuick(b: FastBoard, playerId: number): number {
  const { size, grid } = b;
  const opp = 1 - playerId;
  let count = 0;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r * size + c] !== -1) continue;
      let legal = false;
      for (const [dr, dc] of DIRS) {
        let nr = r + dr;
        let nc = c + dc;
        let stepped = false;
        while (nr >= 0 && nr < size && nc >= 0 && nc < size && grid[nr * size + nc] === opp) {
          stepped = true;
          nr += dr;
          nc += dc;
        }
        if (stepped && nr >= 0 && nr < size && nc >= 0 && nc < size && grid[nr * size + nc] === playerId) {
          legal = true;
          break;
        }
      }
      if (legal) count++;
    }
  }

  return count;
}

function applyFastMove(b: FastBoard, move: FastMove, playerId: number): void {
  b.grid[move.pos] = playerId;
  for (let i = 0; i < move.flipped.length; i++) {
    b.grid[move.flipped[i]] = playerId;
  }
  b.emptyCount -= 1;
}

function undoFastMove(b: FastBoard, move: FastMove, oppId: number): void {
  b.grid[move.pos] = -1;
  for (let i = 0; i < move.flipped.length; i++) {
    b.grid[move.flipped[i]] = oppId;
  }
  b.emptyCount += 1;
}

function scoreTerminalBoard(b: FastBoard, activePlayer: number): number {
  const { size, grid, misere } = b;
  let myCount = 0;
  let oppCount = 0;
  const opp = 1 - activePlayer;

  for (let i = 0; i < size * size; i++) {
    if (grid[i] === activePlayer) myCount++;
    else if (grid[i] === opp) oppCount++;
  }

  const diff = misere ? oppCount - myCount : myCount - oppCount;
  if (diff > 0) return WIN_SCORE + diff * 100;
  if (diff < 0) return -WIN_SCORE + diff * 100;
  return 0;
}

function evaluateFastBoard(b: FastBoard, me: number): number {
  const opp = 1 - me;
  const { size, grid, emptyCount, misere } = b;
  const totalSquares = size * size;
  const progress = 1 - emptyCount / totalSquares;

  let posScore = 0;
  let myDiscs = 0;
  let oppDiscs = 0;
  let myFrontier = 0;
  let oppFrontier = 0;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const val = grid[r * size + c];
      if (val === -1) continue;

      const w = dynamicSquareWeight(b, r, c, val);
      let isFrontier = false;
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && grid[nr * size + nc] === -1) {
          isFrontier = true;
          break;
        }
      }

      if (val === me) {
        myDiscs++;
        posScore += w;
        if (isFrontier) myFrontier++;
      } else {
        oppDiscs++;
        posScore -= w;
        if (isFrontier) oppFrontier++;
      }
    }
  }

  const myMobility = countLegalMovesQuick(b, me);
  const oppMobility = countLegalMovesQuick(b, opp);
  const mobilityScore = (myMobility - oppMobility) * (emptyCount > totalSquares * 0.25 ? 16 : 9);
  const frontierScore = (oppFrontier - myFrontier) * 5;
  const parityWeight = progress > 0.72 ? 12 : progress > 0.45 ? 2 : -1;
  const discScore = (myDiscs - oppDiscs) * parityWeight;

  if (misere) {
    // In Reverse Reversi, keep own disc count low, preserve mobility, and avoid corner lock-ins late
    return (oppDiscs - myDiscs) * (progress > 0.55 ? 22 : 11) + (myMobility - oppMobility) * 14 - posScore * 0.35;
  }

  return posScore + mobilityScore + frontierScore + discScore;
}

export function computeBestRenegadeMove(
  engine: RenegadeEngine,
  difficulty: AIDifficulty,
  rngSeed: string
): RenegadeMoveAction | null {
  const aiId = engine.getCurrentPlayer().id;
  const oppId = 1 - aiId;
  const board = createFastBoard(engine);
  const moves = listMoves(board, aiId);

  if (moves.length === 0) return null;
  if (moves.length === 1) {
    return { type: 'PLACE', row: moves[0].row, col: moves[0].col };
  }

  const rng = new SeededRNG(`${rngSeed}:renegade:${engine.moveCount}`);

  const baseDepth =
    difficulty === 'low'
      ? 2
      : difficulty === 'medium'
        ? board.size === 6 || board.emptyCount <= 12
          ? 4
          : 3
        : board.size === 6 || board.emptyCount <= 10
          ? 6
          : board.size === 10 && board.emptyCount > 24
            ? 4
            : 5;

  const deadline = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 240;
  let nodes = 0;

  const negamax = (
    depth: number,
    alpha: number,
    beta: number,
    activePlayer: number,
    consecutivePasses: number
  ): number => {
    nodes++;
    if ((nodes & 255) === 0) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now > deadline) {
        const evalVal = evaluateFastBoard(board, aiId);
        return activePlayer === aiId ? evalVal : -evalVal;
      }
    }

    if (board.emptyCount === 0 || consecutivePasses >= 2) {
      return scoreTerminalBoard(board, activePlayer);
    }

    if (depth <= 0) {
      const evalVal = evaluateFastBoard(board, aiId);
      return activePlayer === aiId ? evalVal : -evalVal;
    }

    const legal = listMoves(board, activePlayer);
    if (legal.length === 0) {
      const otherMoves = countLegalMovesQuick(board, 1 - activePlayer);
      if (otherMoves === 0) {
        return scoreTerminalBoard(board, activePlayer);
      }
      return -negamax(depth, -beta, -alpha, 1 - activePlayer, consecutivePasses + 1);
    }

    let best = -Infinity;
    let a = alpha;
    const nextPlayer = 1 - activePlayer;

    for (let i = 0; i < legal.length; i++) {
      const m = legal[i];
      applyFastMove(board, m, activePlayer);
      const score = -negamax(depth - 1, -beta, -a, nextPlayer, 0);
      undoFastMove(board, m, nextPlayer);
      if (score > best) best = score;
      if (best > a) a = best;
      if (a >= beta) break;
    }

    return best;
  };

  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    applyFastMove(board, m, aiId);
    const score = -negamax(baseDepth - 1, -Infinity, Infinity, oppId, 0);
    undoFastMove(board, m, oppId);

    let adjusted = score;
    if (difficulty === 'low') {
      adjusted += (rng.nextFloat() - 0.5) * 110;
    } else if (difficulty === 'medium') {
      adjusted += (rng.nextFloat() - 0.5) * 12;
    }

    if (adjusted > bestScore) {
      bestScore = adjusted;
      bestMove = m;
    }
  }

  return { type: 'PLACE', row: bestMove.row, col: bestMove.col };
}

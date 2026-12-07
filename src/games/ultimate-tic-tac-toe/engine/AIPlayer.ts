import { AIDifficulty } from '../../../platform/types';
import {
  SubBoardStatus,
  UTTT_WIN_LINES,
  UltimateTTTEngine,
  UltimateTTTMoveAction,
} from './UltimateTTTEngine';

const CELL_WEIGHTS = [3, 2, 3, 2, 4, 2, 3, 2, 3];
const BOARD_WEIGHTS = [1.35, 1.0, 1.35, 1.0, 1.8, 1.0, 1.35, 1.0, 1.35];

function evaluateSubBoard(cells: number[], aiId: number, oppId: number): number {
  let score = 0;
  for (const [a, b, c] of UTTT_WIN_LINES) {
    const vals = [cells[a], cells[b], cells[c]];
    let aiCount = 0;
    let oppCount = 0;
    for (const v of vals) {
      if (v === aiId) aiCount++;
      else if (v === oppId) oppCount++;
    }
    if (aiCount > 0 && oppCount === 0) {
      score += aiCount === 2 ? 12 : 2;
    } else if (oppCount > 0 && aiCount === 0) {
      score -= oppCount === 2 ? 12 : 2;
    }
  }
  for (let i = 0; i < 9; i++) {
    if (cells[i] === aiId) score += CELL_WEIGHTS[i] * 0.4;
    else if (cells[i] === oppId) score -= CELL_WEIGHTS[i] * 0.4;
  }
  return score;
}

function evaluateMetaLines(subWinners: SubBoardStatus[], aiId: number, oppId: number): number {
  let score = 0;
  for (const [a, b, c] of UTTT_WIN_LINES) {
    const vals = [subWinners[a], subWinners[b], subWinners[c]];
    let aiCount = 0;
    let oppCount = 0;
    let drawCount = 0;
    for (const v of vals) {
      if (v === aiId) aiCount++;
      else if (v === oppId) oppCount++;
      else if (v === 'draw') drawCount++;
    }
    if (drawCount > 0) continue;
    if (aiCount > 0 && oppCount === 0) {
      score += aiCount === 2 ? 420 : 55;
    } else if (oppCount > 0 && aiCount === 0) {
      score -= oppCount === 2 ? 420 : 55;
    }
  }
  return score;
}

function evaluatePosition(eng: UltimateTTTEngine, aiId: number, depthRemaining: number): number {
  const oppId = 1 - aiId;
  if (eng.winnerId !== null) {
    return eng.winnerId === aiId ? 100000 + depthRemaining * 100 : -100000 - depthRemaining * 100;
  }
  if (eng.isDraw) return 0;

  let score = evaluateMetaLines(eng.subWinners, aiId, oppId);

  for (let b = 0; b < 9; b++) {
    const bw = BOARD_WEIGHTS[b];
    const sw = eng.subWinners[b];
    if (sw === aiId) {
      score += 110 * bw;
    } else if (sw === oppId) {
      score -= 110 * bw;
    } else if (sw === null) {
      score += evaluateSubBoard(eng.boards[b], aiId, oppId) * bw;
    }
  }

  // Giving free choice (activeBoard === null) is a significant disadvantage to the player who gave it
  if (eng.activeBoard === null) {
    const moverToPlay = eng.getCurrentPlayer().id;
    score += moverToPlay === aiId ? 55 : -55;
  }

  return score;
}

function scoreMoveOrdering(
  eng: UltimateTTTEngine,
  move: { boardIndex: number; cellIndex: number },
  playerId: number
): number {
  let s = CELL_WEIGHTS[move.cellIndex] * 3 + BOARD_WEIGHTS[move.boardIndex] * 4;
  const cells = eng.boards[move.boardIndex];
  const oppId = 1 - playerId;

  // Check if move wins or blocks sub-board
  if (eng.subWinners[move.boardIndex] === null) {
    for (const [a, b, c] of UTTT_WIN_LINES) {
      if (a !== move.cellIndex && b !== move.cellIndex && c !== move.cellIndex) continue;
      const others = [a, b, c].filter((idx) => idx !== move.cellIndex);
      if (cells[others[0]] === playerId && cells[others[1]] === playerId) s += 200;
      else if (cells[others[0]] === oppId && cells[others[1]] === oppId) s += 130;
    }
  }

  // Penalize sending opponent to a closed board (giving free choice)
  if (!eng.isSubBoardPlayable(move.cellIndex)) {
    s -= 45;
  }
  return s;
}

function alphaBeta(
  eng: UltimateTTTEngine,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  aiId: number,
  deadline: number
): number {
  if (depth === 0 || eng.isGameOver() || Date.now() >= deadline) {
    return evaluatePosition(eng, aiId, depth);
  }

  const moverId = eng.getCurrentPlayer().id;
  const moves = eng.getLegalMoves();
  if (moves.length === 0) {
    return evaluatePosition(eng, aiId, depth);
  }

  moves.sort((a, b) => scoreMoveOrdering(eng, b, moverId) - scoreMoveOrdering(eng, a, moverId));
  const capped = moves.length > 18 ? moves.slice(0, 18) : moves;

  if (maximizing) {
    let best = -Infinity;
    for (const m of capped) {
      const next = eng.clone();
      next.applyMove({ type: 'PLACE', boardIndex: m.boardIndex, cellIndex: m.cellIndex });
      const val = alphaBeta(
        next,
        depth - 1,
        alpha,
        beta,
        next.getCurrentPlayer().id === aiId,
        aiId,
        deadline
      );
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (alpha >= beta || Date.now() >= deadline) break;
    }
    return best;
  }

  let best = Infinity;
  for (const m of capped) {
    const next = eng.clone();
    next.applyMove({ type: 'PLACE', boardIndex: m.boardIndex, cellIndex: m.cellIndex });
    const val = alphaBeta(
      next,
      depth - 1,
      alpha,
      beta,
      next.getCurrentPlayer().id === aiId,
      aiId,
      deadline
    );
    if (val < best) best = val;
    if (val < beta) beta = val;
    if (alpha >= beta || Date.now() >= deadline) break;
  }
  return best;
}

export function computeBestUltimateTTTMove(
  engine: UltimateTTTEngine,
  difficulty: AIDifficulty
): UltimateTTTMoveAction | null {
  const moves = engine.getLegalMoves();
  if (moves.length === 0) return null;

  const aiId = engine.getCurrentPlayer().id;

  // Immediate win check across all difficulties
  for (const m of moves) {
    const sim = engine.clone();
    sim.applyMove({ type: 'PLACE', boardIndex: m.boardIndex, cellIndex: m.cellIndex });
    if (sim.winnerId === aiId) {
      return { type: 'PLACE', boardIndex: m.boardIndex, cellIndex: m.cellIndex };
    }
  }

  if (difficulty === 'low') {
    const scored = moves.map((m) => ({
      move: m,
      score: scoreMoveOrdering(engine, m, aiId) + Math.random() * 65,
    }));
    scored.sort((a, b) => b.score - a.score);
    const chosen = scored[0].move;
    return { type: 'PLACE', boardIndex: chosen.boardIndex, cellIndex: chosen.cellIndex };
  }

  const maxDepth = difficulty === 'high' ? 4 : 2;
  const timeBudgetMs = difficulty === 'high' ? 220 : 95;
  const deadline = Date.now() + timeBudgetMs;

  moves.sort((a, b) => scoreMoveOrdering(engine, b, aiId) - scoreMoveOrdering(engine, a, aiId));

  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const m of moves) {
    if (Date.now() >= deadline) break;
    const next = engine.clone();
    next.applyMove({ type: 'PLACE', boardIndex: m.boardIndex, cellIndex: m.cellIndex });
    const val = alphaBeta(
      next,
      maxDepth,
      bestScore === -Infinity ? -Infinity : bestScore - 1,
      Infinity,
      next.getCurrentPlayer().id === aiId,
      aiId,
      deadline
    );
    const jitter = difficulty === 'medium' ? (Math.random() - 0.5) * 8 : 0;
    if (val + jitter > bestScore) {
      bestScore = val + jitter;
      bestMove = m;
    }
  }

  return { type: 'PLACE', boardIndex: bestMove.boardIndex, cellIndex: bestMove.cellIndex };
}

import { AIDifficulty } from '../../../platform/types';
import {
  NMM_BASE_MILLS,
  NMM_DIAG_MILLS,
  NineMensMorrisEngine,
  NineMensMorrisMoveAction,
} from './NineMensMorrisEngine';

function evaluateNMMPosition(eng: NineMensMorrisEngine, aiId: number, depth: number): number {
  const oppId = 1 - aiId;
  if (eng.winnerId === aiId) return 100000 + depth * 200;
  if (eng.winnerId === oppId) return -100000 - depth * 200;
  if (eng.isDraw) return 0;

  const boardCounts = eng.getBoardCounts();
  const aiTotal = eng.piecesInHand[aiId] + boardCounts[aiId];
  const oppTotal = eng.piecesInHand[oppId] + boardCounts[oppId];

  let score = (aiTotal - oppTotal) * 260;

  const mills = eng.config.allowDiagonals
    ? [...NMM_BASE_MILLS, ...NMM_DIAG_MILLS]
    : NMM_BASE_MILLS;

  let aiMills = 0;
  let oppMills = 0;
  let aiTwo = 0;
  let oppTwo = 0;

  for (const [a, b, c] of mills) {
    const va = eng.nodes[a];
    const vb = eng.nodes[b];
    const vc = eng.nodes[c];
    const aiC = (va === aiId ? 1 : 0) + (vb === aiId ? 1 : 0) + (vc === aiId ? 1 : 0);
    const oppC = (va === oppId ? 1 : 0) + (vb === oppId ? 1 : 0) + (vc === oppId ? 1 : 0);
    const emptyC = (va === -1 ? 1 : 0) + (vb === -1 ? 1 : 0) + (vc === -1 ? 1 : 0);

    if (aiC === 3) aiMills++;
    else if (oppC === 3) oppMills++;
    else if (aiC === 2 && emptyC === 1) aiTwo++;
    else if (oppC === 2 && emptyC === 1) oppTwo++;
  }

  score += (aiMills - oppMills) * 65 + (aiTwo - oppTwo) * 28;

  // Mobility & junction centrality
  let aiAdj = 0;
  let oppAdj = 0;
  for (let i = 0; i < 24; i++) {
    const owner = eng.nodes[i];
    if (owner === -1) continue;
    const deg = eng.getNeighbors(i).length;
    if (owner === aiId) score += deg * 2.5;
    else score -= deg * 2.5;

    for (const nb of eng.getNeighbors(i)) {
      if (eng.nodes[nb] === -1) {
        if (owner === aiId) aiAdj++;
        else oppAdj++;
      }
    }
  }
  score += (aiAdj - oppAdj) * 7;

  return score;
}

function orderMoves(
  eng: NineMensMorrisEngine,
  moves: NineMensMorrisMoveAction[],
  playerId: number
): NineMensMorrisMoveAction[] {
  return [...moves].sort((a, b) => scoreMoveQuick(eng, b, playerId) - scoreMoveQuick(eng, a, playerId));
}

function scoreMoveQuick(
  eng: NineMensMorrisEngine,
  action: NineMensMorrisMoveAction,
  playerId: number
): number {
  if (action.type === 'REMOVE') {
    let s = eng.getNeighbors(action.node).length * 4;
    if (eng.isInMill(action.node, 1 - playerId)) s += 5;
    return s;
  }
  const sim = eng.clone();
  const res = sim.applyMove(action);
  let s = 0;
  if (res.formedMill) s += 300;
  const targetNode = action.type === 'PLACE' ? action.node : action.to;
  s += eng.getNeighbors(targetNode).length * 3;
  // Bonus for blocking an opponent 2-in-a-row
  if (eng.getFormedMillsAt(targetNode, 1 - playerId).length > 0) {
    s += 45;
  }
  return s;
}

function alphaBeta(
  eng: NineMensMorrisEngine,
  depth: number,
  alpha: number,
  beta: number,
  aiId: number,
  deadline: number
): number {
  if (depth === 0 || eng.isGameOver() || Date.now() >= deadline) {
    return evaluateNMMPosition(eng, aiId, depth);
  }

  const moverId = eng.getCurrentPlayer().id;
  const maximizing = moverId === aiId;
  const rawMoves = eng.getLegalMovesForPlayer(moverId);
  if (rawMoves.length === 0) {
    return evaluateNMMPosition(eng, aiId, depth);
  }
  const moves = orderMoves(eng, rawMoves, moverId).slice(0, 16);

  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const next = eng.clone();
      next.applyMove(m);
      const val = alphaBeta(next, depth - 1, alpha, beta, aiId, deadline);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (alpha >= beta || Date.now() >= deadline) break;
    }
    return best;
  }

  let best = Infinity;
  for (const m of moves) {
    const next = eng.clone();
    next.applyMove(m);
    const val = alphaBeta(next, depth - 1, alpha, beta, aiId, deadline);
    if (val < best) best = val;
    if (val < beta) beta = val;
    if (alpha >= beta || Date.now() >= deadline) break;
  }
  return best;
}

export function computeBestNineMensMorrisMove(
  engine: NineMensMorrisEngine,
  difficulty: AIDifficulty
): NineMensMorrisMoveAction | null {
  if (engine.isGameOver()) return null;
  const aiId = engine.getCurrentPlayer().id;
  const legal = engine.getLegalMovesForPlayer(aiId);
  if (legal.length === 0) return null;

  // Immediate win check
  for (const m of legal) {
    const sim = engine.clone();
    sim.applyMove(m);
    if (sim.winnerId === aiId) return m;
  }

  const ordered = orderMoves(engine, legal, aiId);

  if (difficulty === 'low') {
    const pool = ordered.slice(0, Math.min(4, ordered.length));
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const depth = difficulty === 'high' ? 3 : 1;
  const deadline = Date.now() + (difficulty === 'high' ? 240 : 85);

  let bestMove = ordered[0];
  let bestScore = -Infinity;

  for (const m of ordered.slice(0, 18)) {
    if (Date.now() >= deadline) break;
    const next = engine.clone();
    next.applyMove(m);
    const val = alphaBeta(next, depth, bestScore, Infinity, aiId, deadline);
    const jitter = difficulty === 'medium' ? (Math.random() - 0.5) * 14 : 0;
    if (val + jitter > bestScore) {
      bestScore = val + jitter;
      bestMove = m;
    }
  }

  return bestMove;
}

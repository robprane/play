import { AIDifficulty } from '../../../platform/types';
import { GomokuEngine, GomokuMoveAction } from './GomokuEngine';

const AXES: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

function evaluatePointAxis(
  cells: Int8Array,
  n: number,
  row: number,
  col: number,
  playerId: number,
  exactFive: boolean
): number {
  let total = 0;

  for (const [dr, dc] of AXES) {
    let forward = 0;
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < n && c >= 0 && c < n && cells[r * n + c] === playerId) {
      forward++;
      r += dr;
      c += dc;
    }
    const openFwd = r >= 0 && r < n && c >= 0 && c < n && cells[r * n + c] === -1;

    let backward = 0;
    r = row - dr;
    c = col - dc;
    while (r >= 0 && r < n && c >= 0 && c < n && cells[r * n + c] === playerId) {
      backward++;
      r -= dr;
      c -= dc;
    }
    const openBwd = r >= 0 && r < n && c >= 0 && c < n && cells[r * n + c] === -1;

    const len = 1 + forward + backward;
    const openEnds = (openFwd ? 1 : 0) + (openBwd ? 1 : 0);

    if (exactFive ? len === 5 : len >= 5) {
      total += 100000;
    } else if (len > 5 && exactFive) {
      total += 0;
    } else if (len === 4) {
      total += openEnds === 2 ? 15000 : openEnds === 1 ? 1800 : 0;
    } else if (len === 3) {
      total += openEnds === 2 ? 1400 : openEnds === 1 ? 140 : 0;
    } else if (len === 2) {
      total += openEnds === 2 ? 110 : openEnds === 1 ? 18 : 0;
    } else if (len === 1 && openEnds === 2) {
      total += 6;
    }
  }

  return total;
}

function getCandidateMoves(eng: GomokuEngine, maxCount: number): { row: number; col: number; heur: number }[] {
  const n = eng.config.boardSize;
  const cells = eng.cells;
  const moverId = eng.getCurrentPlayer().id;
  const oppId = 1 - moverId;
  const exactFive = eng.config.exactFive;

  if (eng.moveCount === 0) {
    const mid = Math.floor(n / 2);
    return [{ row: mid, col: mid, heur: 100 }];
  }

  const seen = new Uint8Array(n * n);
  const candidates: { row: number; col: number; heur: number }[] = [];
  const center = (n - 1) / 2;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (cells[r * n + c] === -1) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
          const idx = nr * n + nc;
          if (seen[idx] || cells[idx] !== -1) continue;
          seen[idx] = 1;

          const off = evaluatePointAxis(cells, n, nr, nc, moverId, exactFive);
          const def = evaluatePointAxis(cells, n, nr, nc, oppId, exactFive);
          const centerDist = Math.abs(nr - center) + Math.abs(nc - center);
          const heur = off * 1.08 + def * 0.98 - centerDist * 0.5;
          candidates.push({ row: nr, col: nc, heur });
        }
      }
    }
  }

  if (candidates.length === 0) {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (cells[r * n + c] === -1) {
          candidates.push({ row: r, col: c, heur: 0 });
        }
      }
    }
  }

  candidates.sort((a, b) => b.heur - a.heur);
  return candidates.slice(0, maxCount);
}

function evaluateBoardStatic(eng: GomokuEngine, aiId: number): number {
  const n = eng.config.boardSize;
  const cells = eng.cells;
  const oppId = 1 - aiId;
  const exactFive = eng.config.exactFive;

  let aiBest = 0;
  let oppBest = 0;
  let aiSum = 0;
  let oppSum = 0;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (cells[r * n + c] !== -1) continue;
      let hasNeighbor = false;
      for (let dr = -1; dr <= 1 && !hasNeighbor; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && cells[nr * n + nc] !== -1) {
            hasNeighbor = true;
            break;
          }
        }
      }
      if (!hasNeighbor) continue;

      const sAi = evaluatePointAxis(cells, n, r, c, aiId, exactFive);
      const sOpp = evaluatePointAxis(cells, n, r, c, oppId, exactFive);
      if (sAi > aiBest) aiBest = sAi;
      if (sOpp > oppBest) oppBest = sOpp;
      aiSum += sAi * 0.15;
      oppSum += sOpp * 0.15;
    }
  }

  return aiBest + aiSum - (oppBest * 1.05 + oppSum);
}

function alphaBeta(
  eng: GomokuEngine,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  aiId: number,
  deadline: number
): number {
  if (eng.winnerId !== null) {
    return eng.winnerId === aiId ? 1000000 + depth * 500 : -1000000 - depth * 500;
  }
  if (eng.isDraw) return 0;
  if (depth === 0 || Date.now() >= deadline) {
    return evaluateBoardStatic(eng, aiId);
  }

  const cands = getCandidateMoves(eng, 12);
  if (cands.length === 0) return 0;

  if (maximizing) {
    let best = -Infinity;
    for (const m of cands) {
      const next = eng.clone();
      next.applyMove({ type: 'PLACE', row: m.row, col: m.col });
      const val = alphaBeta(next, depth - 1, alpha, beta, false, aiId, deadline);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (alpha >= beta || Date.now() >= deadline) break;
    }
    return best;
  }

  let best = Infinity;
  for (const m of cands) {
    const next = eng.clone();
    next.applyMove({ type: 'PLACE', row: m.row, col: m.col });
    const val = alphaBeta(next, depth - 1, alpha, beta, true, aiId, deadline);
    if (val < best) best = val;
    if (val < beta) beta = val;
    if (alpha >= beta || Date.now() >= deadline) break;
  }
  return best;
}

export function computeBestGomokuMove(
  engine: GomokuEngine,
  difficulty: AIDifficulty
): GomokuMoveAction | null {
  if (engine.isGameOver()) return null;
  const aiId = engine.getCurrentPlayer().id;
  const oppId = 1 - aiId;
  const cands = getCandidateMoves(engine, difficulty === 'high' ? 14 : 10);
  if (cands.length === 0) return null;

  // 1. Immediate winning move
  for (const m of cands) {
    const sim = engine.clone();
    sim.applyMove({ type: 'PLACE', row: m.row, col: m.col });
    if (sim.winnerId === aiId) {
      return { type: 'PLACE', row: m.row, col: m.col };
    }
  }

  // 2. Must-block opponent's immediate win
  const n = engine.config.boardSize;
  const exactFive = engine.config.exactFive;
  for (const m of cands) {
    if (evaluatePointAxis(engine.cells, n, m.row, m.col, oppId, exactFive) >= 100000) {
      return { type: 'PLACE', row: m.row, col: m.col };
    }
  }

  if (difficulty === 'low') {
    const pool = cands.slice(0, Math.min(5, cands.length));
    const idx = Math.floor(Math.random() * Math.min(3, pool.length));
    return { type: 'PLACE', row: pool[idx].row, col: pool[idx].col };
  }

  const depth = difficulty === 'high' ? 3 : 1;
  const deadline = Date.now() + (difficulty === 'high' ? 250 : 90);
  let bestMove = cands[0];
  let bestScore = -Infinity;

  for (const m of cands) {
    if (Date.now() >= deadline) break;
    const next = engine.clone();
    next.applyMove({ type: 'PLACE', row: m.row, col: m.col });
    const val = alphaBeta(next, depth, bestScore, Infinity, false, aiId, deadline);
    const jitter = difficulty === 'medium' ? (Math.random() - 0.5) * 20 : 0;
    if (val + jitter > bestScore) {
      bestScore = val + jitter;
      bestMove = m;
    }
  }

  return { type: 'PLACE', row: bestMove.row, col: bestMove.col };
}

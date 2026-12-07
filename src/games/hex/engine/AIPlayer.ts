import { AIDifficulty } from '../../../platform/types';
import { HEX_NEIGHBORS, HexEngine, HexMoveAction } from './HexEngine';

/**
 * 0-1 BFS shortest connection distance for `playerId`:
 * - Own stone = cost 0
 * - Empty cell = cost 1
 * - Opponent stone = impassable
 */
function shortestConnectionDistance(eng: HexEngine, playerId: number): number {
  const n = eng.config.boardSize;
  const total = n * n;
  const INF = 1e6;
  const dist = new Int32Array(total).fill(INF);
  const deque: number[] = [];

  if (playerId === 0) {
    for (let c = 0; c < n; c++) {
      const cell = eng.cells[c];
      if (cell === 1) continue;
      const cost = cell === 0 ? 0 : 1;
      dist[c] = cost;
      if (cost === 0) deque.unshift(c);
      else deque.push(c);
    }
  } else {
    for (let r = 0; r < n; r++) {
      const idx = r * n;
      const cell = eng.cells[idx];
      if (cell === 0) continue;
      const cost = cell === 1 ? 0 : 1;
      dist[idx] = cost;
      if (cost === 0) deque.unshift(idx);
      else deque.push(idx);
    }
  }

  while (deque.length > 0) {
    const curr = deque.shift()!;
    const d = dist[curr];
    const r = Math.floor(curr / n);
    const c = curr % n;

    if ((playerId === 0 && r === n - 1) || (playerId === 1 && c === n - 1)) {
      return d;
    }

    for (const [dr, dc] of HEX_NEIGHBORS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
      const nIdx = nr * n + nc;
      const cell = eng.cells[nIdx];
      if (cell === 1 - playerId) continue;
      const stepCost = cell === playerId ? 0 : 1;
      const nd = d + stepCost;
      if (nd < dist[nIdx]) {
        dist[nIdx] = nd;
        if (stepCost === 0) deque.unshift(nIdx);
        else deque.push(nIdx);
      }
    }
  }

  return INF;
}

const BRIDGE_PATTERNS: readonly {
  jump: [number, number];
  carriers: [[number, number], [number, number]];
}[] = [
  { jump: [-1, 2], carriers: [[-1, 1], [0, 1]] },
  { jump: [1, 1], carriers: [[0, 1], [1, 0]] },
  { jump: [2, -1], carriers: [[1, 0], [1, -1]] },
  { jump: [1, -2], carriers: [[1, -1], [0, -1]] },
  { jump: [-1, -1], carriers: [[0, -1], [-1, 0]] },
  { jump: [-2, 1], carriers: [[-1, 0], [-1, 1]] },
];

function evaluateHexPosition(eng: HexEngine, aiId: number): number {
  const oppId = 1 - aiId;
  if (eng.winnerId === aiId) return 100000;
  if (eng.winnerId === oppId) return -100000;

  const aiDist = shortestConnectionDistance(eng, aiId);
  const oppDist = shortestConnectionDistance(eng, oppId);

  let score = (oppDist - aiDist) * 140;

  // Virtual connection (two-bridge) bonus & intruder defense
  const n = eng.config.boardSize;
  const center = (n - 1) / 2;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const owner = eng.cells[r * n + c];
      if (owner === -1) continue;
      const centerBonus = 6 - (Math.abs(r - center) + Math.abs(c - center)) * 0.4;
      score += owner === aiId ? centerBonus : -centerBonus;

      for (const pat of BRIDGE_PATTERNS) {
        const jr = r + pat.jump[0];
        const jc = c + pat.jump[1];
        if (jr < 0 || jr >= n || jc < 0 || jc >= n) continue;
        if (eng.cells[jr * n + jc] !== owner) continue;
        const [ca, cb] = pat.carriers;
        const c1r = r + ca[0];
        const c1c = c + ca[1];
        const c2r = r + cb[0];
        const c2c = c + cb[1];
        if (
          c1r >= 0 &&
          c1r < n &&
          c1c >= 0 &&
          c1c < n &&
          c2r >= 0 &&
          c2r < n &&
          c2c >= 0 &&
          c2c < n &&
          eng.cells[c1r * n + c1c] === -1 &&
          eng.cells[c2r * n + c2c] === -1
        ) {
          score += owner === aiId ? 14 : -14;
        }
      }
    }
  }

  return score;
}

function getCandidateHexMoves(eng: HexEngine, maxCount: number): { row: number; col: number; heur: number }[] {
  const n = eng.config.boardSize;
  const center = (n - 1) / 2;

  if (eng.moveCount === 0) {
    const mid = Math.floor(n / 2);
    return [{ row: mid, col: mid, heur: 100 }];
  }

  const moverId = eng.getCurrentPlayer().id;
  const oppId = 1 - moverId;
  const cands: { row: number; col: number; heur: number }[] = [];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (eng.cells[r * n + c] !== -1) continue;

      let nearStone = false;
      let ownAdj = 0;
      let oppAdj = 0;
      for (const [dr, dc] of HEX_NEIGHBORS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
        const v = eng.cells[nr * n + nc];
        if (v !== -1) {
          nearStone = true;
          if (v === moverId) ownAdj++;
          else oppAdj++;
        }
      }
      // Also include 2-bridge jumps from existing stones
      let bridgeTouch = 0;
      for (const pat of BRIDGE_PATTERNS) {
        const jr = r + pat.jump[0];
        const jc = c + pat.jump[1];
        if (jr >= 0 && jr < n && jc >= 0 && jc < n && eng.cells[jr * n + jc] !== -1) {
          nearStone = true;
          bridgeTouch += eng.cells[jr * n + jc] === moverId ? 2 : 1.5;
        }
      }

      if (!nearStone && eng.moveCount > 2) continue;
      const centerDist = Math.abs(r - center) + Math.abs(c - center);
      const heur = ownAdj * 4 + oppAdj * 3.5 + bridgeTouch * 3 - centerDist * 0.7;
      cands.push({ row: r, col: c, heur });
    }
  }

  if (cands.length === 0) {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (eng.cells[r * n + c] === -1) {
          cands.push({ row: r, col: c, heur: -Math.abs(r - center) - Math.abs(c - center) });
        }
      }
    }
  }

  // Boost cells that complete or save a bridge after opponent's last move
  if (eng.lastMove) {
    const lr = eng.lastMove.row;
    const lc = eng.lastMove.col;
    for (const item of cands) {
      if (Math.abs(item.row - lr) <= 2 && Math.abs(item.col - lc) <= 2) {
        item.heur += 5;
      }
      if (oppId === 0 ? item.row === 0 || item.row === n - 1 : item.col === 0 || item.col === n - 1) {
        item.heur += 1;
      }
    }
  }

  cands.sort((a, b) => b.heur - a.heur);
  return cands.slice(0, maxCount);
}

export function computeBestHexMove(
  engine: HexEngine,
  difficulty: AIDifficulty
): HexMoveAction | null {
  if (engine.isGameOver()) return null;
  const aiId = engine.getCurrentPlayer().id;
  const n = engine.config.boardSize;

  // Consider Swap (Pie Rule) on move 2 if opening was near center
  if (engine.canSwap() && engine.lastMove) {
    const center = (n - 1) / 2;
    const distFromCenter =
      Math.abs(engine.lastMove.row - center) + Math.abs(engine.lastMove.col - center);
    if (difficulty !== 'low' && distFromCenter <= Math.max(1.5, n * 0.25)) {
      return { type: 'SWAP' };
    }
  }

  const cands = getCandidateHexMoves(engine, difficulty === 'high' ? 16 : 12);
  if (cands.length === 0) return null;

  // Immediate win check
  for (const m of cands) {
    const sim = engine.clone();
    sim.applyMove({ type: 'PLACE', row: m.row, col: m.col });
    if (sim.winnerId === aiId) {
      return { type: 'PLACE', row: m.row, col: m.col };
    }
  }

  if (difficulty === 'low') {
    const pool = cands.slice(0, Math.min(5, cands.length));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return { type: 'PLACE', row: pick.row, col: pick.col };
  }

  const deadline = Date.now() + (difficulty === 'high' ? 220 : 80);
  let bestMove = cands[0];
  let bestScore = -Infinity;

  for (const m of cands) {
    if (Date.now() >= deadline) break;
    const next = engine.clone();
    next.applyMove({ type: 'PLACE', row: m.row, col: m.col });

    let val: number;
    if (difficulty === 'high') {
      // 2-ply minimax over top opponent replies
      const oppReplies = getCandidateHexMoves(next, 6);
      let worstReply = Infinity;
      for (const rep of oppReplies) {
        if (Date.now() >= deadline) break;
        const after = next.clone();
        after.applyMove({ type: 'PLACE', row: rep.row, col: rep.col });
        const s = evaluateHexPosition(after, aiId);
        if (s < worstReply) worstReply = s;
      }
      val = oppReplies.length > 0 && worstReply < Infinity ? worstReply : evaluateHexPosition(next, aiId);
    } else {
      val = evaluateHexPosition(next, aiId) + (Math.random() - 0.5) * 18;
    }

    if (val > bestScore) {
      bestScore = val;
      bestMove = m;
    }
  }

  return { type: 'PLACE', row: bestMove.row, col: bestMove.col };
}

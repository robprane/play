import { SeededRNG } from '../../../platform/SeededRNG';
import { AIDifficulty } from '../../../platform/types';
import { MancalaRuleVariant } from '../config';
import { MancalaEngine, MancalaMoveAction } from './MancalaEngine';

const WIN_SCORE = 1_000_000;

interface FastSimResult {
  nextPits: Int16Array;
  nextPlayer: number;
  finished: boolean;
  extraTurn: boolean;
  captured: number;
}

function simulateFastMove(
  pits: Int16Array,
  pitIndex: number,
  playerId: number,
  variant: MancalaRuleVariant,
  extraTurnEnabled: boolean
): FastSimResult {
  const nextPits = new Int16Array(pits);
  const ownStore = playerId === 0 ? 6 : 13;
  const oppStore = playerId === 0 ? 13 : 6;

  let stones = nextPits[pitIndex];
  nextPits[pitIndex] = 0;
  let cursor = pitIndex;
  let relays = 0;

  while (true) {
    while (stones > 0) {
      cursor = (cursor + 1) % 14;
      if (cursor === oppStore) continue;
      nextPits[cursor] += 1;
      stones -= 1;
    }

    if (
      variant === 'avalanche' &&
      cursor !== ownStore &&
      nextPits[cursor] > 1 &&
      relays < 200
    ) {
      stones = nextPits[cursor];
      nextPits[cursor] = 0;
      relays += 1;
      continue;
    }
    break;
  }

  let extraTurn = false;
  let captured = 0;

  if (cursor === ownStore && extraTurnEnabled) {
    extraTurn = true;
  } else if (variant === 'capture') {
    const isOwn = playerId === 0 ? cursor >= 0 && cursor <= 5 : cursor >= 7 && cursor <= 12;
    if (isOwn && nextPits[cursor] === 1) {
      const oppPit = 12 - cursor;
      if (nextPits[oppPit] > 0) {
        captured = nextPits[oppPit] + 1;
        nextPits[ownStore] += captured;
        nextPits[cursor] = 0;
        nextPits[oppPit] = 0;
      }
    }
  }

  let s0 = 0;
  for (let i = 0; i <= 5; i++) s0 += nextPits[i];
  let s1 = 0;
  for (let i = 7; i <= 12; i++) s1 += nextPits[i];

  let finished = false;
  if (s0 === 0 || s1 === 0) {
    finished = true;
    extraTurn = false;
    nextPits[6] += s0;
    nextPits[13] += s1;
    for (let i = 0; i <= 5; i++) nextPits[i] = 0;
    for (let i = 7; i <= 12; i++) nextPits[i] = 0;
  }

  return {
    nextPits,
    nextPlayer: extraTurn ? playerId : 1 - playerId,
    finished,
    extraTurn,
    captured,
  };
}

function listOrderedPits(
  pits: Int16Array,
  playerId: number,
  variant: MancalaRuleVariant,
  extraTurnEnabled: boolean
): number[] {
  const start = playerId === 0 ? 0 : 7;
  const ownStore = playerId === 0 ? 6 : 13;
  const candidates: { pit: number; priority: number }[] = [];

  for (let offset = 5; offset >= 0; offset--) {
    const p = start + offset;
    const count = pits[p];
    if (count <= 0) continue;

    let priority = offset; // Prefer rightmost pits first (closer to store)
    const distToStore = ownStore - p;
    if (extraTurnEnabled && count === distToStore && variant === 'capture') {
      priority += 500;
    } else if (variant === 'capture') {
      // Quick capture estimate inside 13-pit cycle
      const landing = (p + count) % 13;
      const targetPit = p + count === distToStore ? ownStore : p + count < ownStore ? p + count : -1;
      if (targetPit >= start && targetPit <= start + 5 && pits[targetPit] === 0 && pits[12 - targetPit] > 0) {
        priority += 200 + pits[12 - targetPit] * 10;
      } else if (landing === distToStore) {
        priority += 80;
      }
    }
    candidates.push({ pit: p, priority });
  }

  candidates.sort((a, b) => b.priority - a.priority || b.pit - a.pit);
  return candidates.map((c) => c.pit);
}

function evaluatePits(
  pits: Int16Array,
  me: number,
  totalStones: number,
  variant: MancalaRuleVariant,
  extraTurnEnabled: boolean
): number {
  const myStore = pits[me === 0 ? 6 : 13];
  const oppStore = pits[me === 0 ? 13 : 6];
  const majority = totalStones / 2;

  if (myStore > majority) return WIN_SCORE + (myStore - oppStore) * 100;
  if (oppStore > majority) return -WIN_SCORE + (myStore - oppStore) * 100;

  let mySide = 0;
  let oppSide = 0;
  const myStart = me === 0 ? 0 : 7;
  const oppStart = me === 0 ? 7 : 0;

  let myExtraHits = 0;
  let oppExtraHits = 0;
  let myCaptureThreat = 0;

  for (let i = 0; i < 6; i++) {
    const mp = myStart + i;
    const op = oppStart + i;
    const ms = pits[mp];
    const os = pits[op];
    mySide += ms;
    oppSide += os;

    if (extraTurnEnabled) {
      if (ms > 0 && ms === 6 - i) myExtraHits += 1;
      if (os > 0 && os === 6 - i) oppExtraHits += 1;
    }

    if (variant === 'capture' && ms === 0 && pits[12 - mp] > 0) {
      myCaptureThreat += pits[12 - mp];
    }
  }

  return (
    (myStore - oppStore) * 28 +
    (mySide - oppSide) * 4 +
    (myExtraHits - oppExtraHits) * 11 +
    Math.min(18, myCaptureThreat) * 3
  );
}

function scoreTerminal(pits: Int16Array, playerId: number): number {
  const myScore = pits[playerId === 0 ? 6 : 13];
  const oppScore = pits[playerId === 0 ? 13 : 6];
  const diff = myScore - oppScore;
  if (diff > 0) return WIN_SCORE + diff * 100;
  if (diff < 0) return -WIN_SCORE + diff * 100;
  return 0;
}

export function computeBestMancalaMove(
  engine: MancalaEngine,
  difficulty: AIDifficulty,
  rngSeed: string
): MancalaMoveAction | null {
  const aiId = engine.getCurrentPlayer().id;
  const rootPits = Int16Array.from(engine.pits);
  const variant = engine.config.ruleVariant;
  const extraTurnEnabled = engine.config.extraTurn;
  const totalStones = engine.config.stonesPerPit * 12;

  const legalPits = listOrderedPits(rootPits, aiId, variant, extraTurnEnabled);
  if (legalPits.length === 0) return null;
  if (legalPits.length === 1) {
    return { type: 'SOW', pitIndex: legalPits[0] };
  }

  const rng = new SeededRNG(`${rngSeed}:mancala:${engine.moveCount}`);

  const maxDepth =
    difficulty === 'low'
      ? 2
      : difficulty === 'medium'
        ? 5
        : variant === 'avalanche'
          ? 6
          : 8;

  const deadline = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 240;
  let nodes = 0;

  const negamax = (
    pits: Int16Array,
    depth: number,
    alpha: number,
    beta: number,
    activePlayer: number
  ): number => {
    nodes++;
    if ((nodes & 255) === 0) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now > deadline) {
        return evaluatePits(pits, activePlayer, totalStones, variant, extraTurnEnabled);
      }
    }

    if (depth <= 0) {
      return evaluatePits(pits, activePlayer, totalStones, variant, extraTurnEnabled);
    }

    const moves = listOrderedPits(pits, activePlayer, variant, extraTurnEnabled);
    if (moves.length === 0) {
      return scoreTerminal(pits, activePlayer);
    }

    let best = -Infinity;
    let a = alpha;

    for (let i = 0; i < moves.length; i++) {
      const sim = simulateFastMove(pits, moves[i], activePlayer, variant, extraTurnEnabled);
      let score: number;
      if (sim.finished) {
        score = scoreTerminal(sim.nextPits, activePlayer);
      } else if (sim.nextPlayer === activePlayer) {
        // Extra turn keeps active player as maximizer
        score = negamax(sim.nextPits, depth - 1, a, beta, activePlayer);
      } else {
        score = -negamax(sim.nextPits, depth - 1, -beta, -a, sim.nextPlayer);
      }

      if (score > best) best = score;
      if (best > a) a = best;
      if (a >= beta) break;
    }

    return best;
  };

  let bestPit = legalPits[0];
  let bestScore = -Infinity;

  for (let i = 0; i < legalPits.length; i++) {
    const pit = legalPits[i];
    const sim = simulateFastMove(rootPits, pit, aiId, variant, extraTurnEnabled);
    let score: number;
    if (sim.finished) {
      score = scoreTerminal(sim.nextPits, aiId);
    } else if (sim.nextPlayer === aiId) {
      score = negamax(sim.nextPits, maxDepth - 1, -Infinity, Infinity, aiId);
    } else {
      score = -negamax(sim.nextPits, maxDepth - 1, -Infinity, Infinity, sim.nextPlayer);
    }

    if (difficulty === 'low') {
      score += (rng.nextFloat() - 0.5) * 110;
    } else if (difficulty === 'medium') {
      score += (rng.nextFloat() - 0.5) * 14;
    }

    if (score > bestScore) {
      bestScore = score;
      bestPit = pit;
    }
  }

  return { type: 'SOW', pitIndex: bestPit };
}

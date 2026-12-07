import { AIDifficulty, UniversalPlayerSlot } from '../../../platform/types';
import {
  DEFAULT_NINE_MENS_MORRIS_CONFIG,
  NineMensMorrisConfig,
  normalizeNineMensMorrisConfig,
} from '../config';

export type NineMensMorrisMoveAction =
  | { type: 'PLACE'; node: number }
  | { type: 'MOVE'; from: number; to: number }
  | { type: 'REMOVE'; node: number };

export type NineMensMorrisPhase = 'PLACE' | 'MOVE' | 'REMOVE';

export interface NineMensMorrisPlayer {
  id: number;
  name: string;
  color: number;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  ownerPeerId?: string;
}

export interface NineMensMorrisLastMove {
  action: NineMensMorrisMoveAction;
  playerId: number;
  moveIndex: number;
}

/** 24 nodes in 0..6 grid units */
export const NMM_NODE_COORDS: readonly [number, number][] = [
  // Outer ring (0..7)
  [0, 0], [3, 0], [6, 0], [6, 3], [6, 6], [3, 6], [0, 6], [0, 3],
  // Middle ring (8..15)
  [1, 1], [3, 1], [5, 1], [5, 3], [5, 5], [3, 5], [1, 5], [1, 3],
  // Inner ring (16..23)
  [2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4], [2, 3],
];

export const NMM_BASE_EDGES: readonly [number, number][] = [
  // Outer square
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0],
  // Middle square
  [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 8],
  // Inner square
  [16, 17], [17, 18], [18, 19], [19, 20], [20, 21], [21, 22], [22, 23], [23, 16],
  // Cross midlines
  [1, 9], [9, 17],
  [3, 11], [11, 19],
  [5, 13], [13, 21],
  [7, 15], [15, 23],
];

export const NMM_DIAG_EDGES: readonly [number, number][] = [
  [0, 8], [8, 16],
  [2, 10], [10, 18],
  [4, 12], [12, 20],
  [6, 14], [14, 22],
];

export const NMM_BASE_MILLS: readonly [number, number, number][] = [
  [0, 1, 2], [2, 3, 4], [4, 5, 6], [6, 7, 0],
  [8, 9, 10], [10, 11, 12], [12, 13, 14], [14, 15, 8],
  [16, 17, 18], [18, 19, 20], [20, 21, 22], [22, 23, 16],
  [1, 9, 17], [3, 11, 19], [5, 13, 21], [7, 15, 23],
];

export const NMM_DIAG_MILLS: readonly [number, number, number][] = [
  [0, 8, 16],
  [2, 10, 18],
  [4, 12, 20],
  [6, 14, 22],
];

function buildAdjacency(allowDiagonals: boolean): number[][] {
  const adj: number[][] = Array.from({ length: 24 }, () => []);
  const edges = allowDiagonals ? [...NMM_BASE_EDGES, ...NMM_DIAG_EDGES] : NMM_BASE_EDGES;
  for (const [a, b] of edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  return adj;
}

export class NineMensMorrisEngine {
  public readonly config: NineMensMorrisConfig;
  public readonly players: NineMensMorrisPlayer[];
  public nodes: Int8Array;
  public piecesInHand: [number, number];
  public phase: NineMensMorrisPhase;
  public currentPlayerIndex: number;
  public turnNumber: number;
  public moveCount: number;
  public noCaptureMoves: number;
  public winnerId: number | null;
  public isDraw: boolean;
  public activeMills: readonly [number, number, number][];
  public lastMove: NineMensMorrisLastMove | null;
  private readonly adjacency: number[][];
  private readonly allMills: readonly [number, number, number][];

  constructor(
    players: NineMensMorrisPlayer[],
    config: Partial<NineMensMorrisConfig> = DEFAULT_NINE_MENS_MORRIS_CONFIG,
    startingPlayerIndex = 0
  ) {
    this.config = normalizeNineMensMorrisConfig(config);
    this.players = players.slice(0, 2).map((p, idx) => ({ ...p, id: idx }));
    this.nodes = new Int8Array(24).fill(-1);
    this.piecesInHand = [9, 9];
    this.phase = 'PLACE';
    const total = Math.max(1, this.players.length);
    this.currentPlayerIndex = ((startingPlayerIndex % total) + total) % total;
    this.turnNumber = 1;
    this.moveCount = 0;
    this.noCaptureMoves = 0;
    this.winnerId = null;
    this.isDraw = false;
    this.activeMills = [];
    this.lastMove = null;
    this.adjacency = buildAdjacency(this.config.allowDiagonals);
    this.allMills = this.config.allowDiagonals
      ? [...NMM_BASE_MILLS, ...NMM_DIAG_MILLS]
      : NMM_BASE_MILLS;
  }

  public getCurrentPlayer(): NineMensMorrisPlayer {
    return this.players[this.currentPlayerIndex] ?? this.players[0];
  }

  public isGameOver(): boolean {
    return this.winnerId !== null || this.isDraw;
  }

  public getNeighbors(node: number): number[] {
    return this.adjacency[node] ?? [];
  }

  public getBoardCounts(): [number, number] {
    let c0 = 0;
    let c1 = 0;
    for (let i = 0; i < 24; i++) {
      if (this.nodes[i] === 0) c0++;
      else if (this.nodes[i] === 1) c1++;
    }
    return [c0, c1];
  }

  public canFly(playerId: number): boolean {
    if (!this.config.allowFlying) return false;
    if (this.piecesInHand[playerId] > 0) return false;
    return this.getBoardCounts()[playerId] === 3;
  }

  public isInMill(node: number, playerId: number): boolean {
    for (const [a, b, c] of this.allMills) {
      if (a !== node && b !== node && c !== node) continue;
      if (
        this.nodes[a] === playerId &&
        this.nodes[b] === playerId &&
        this.nodes[c] === playerId
      ) {
        return true;
      }
    }
    return false;
  }

  public getFormedMillsAt(node: number, playerId: number): [number, number, number][] {
    const formed: [number, number, number][] = [];
    for (const mill of this.allMills) {
      const [a, b, c] = mill;
      if (a !== node && b !== node && c !== node) continue;
      if (
        this.nodes[a] === playerId &&
        this.nodes[b] === playerId &&
        this.nodes[c] === playerId
      ) {
        formed.push([a, b, c]);
      }
    }
    return formed;
  }

  public getRemovableOpponentNodes(attackerId: number): number[] {
    const oppId = 1 - attackerId;
    const allOpp: number[] = [];
    const nonMillOpp: number[] = [];
    for (let i = 0; i < 24; i++) {
      if (this.nodes[i] === oppId) {
        allOpp.push(i);
        if (!this.isInMill(i, oppId)) {
          nonMillOpp.push(i);
        }
      }
    }
    return nonMillOpp.length > 0 ? nonMillOpp : allOpp;
  }

  public getLegalMovesForPlayer(playerId: number): NineMensMorrisMoveAction[] {
    if (this.isGameOver()) return [];
    if (this.phase === 'REMOVE') {
      return this.getRemovableOpponentNodes(playerId).map((node) => ({
        type: 'REMOVE',
        node,
      }));
    }
    if (this.piecesInHand[playerId] > 0) {
      const moves: NineMensMorrisMoveAction[] = [];
      for (let i = 0; i < 24; i++) {
        if (this.nodes[i] === -1) moves.push({ type: 'PLACE', node: i });
      }
      return moves;
    }

    const moves: NineMensMorrisMoveAction[] = [];
    const flying = this.canFly(playerId);
    for (let from = 0; from < 24; from++) {
      if (this.nodes[from] !== playerId) continue;
      if (flying) {
        for (let to = 0; to < 24; to++) {
          if (this.nodes[to] === -1) moves.push({ type: 'MOVE', from, to });
        }
      } else {
        for (const to of this.adjacency[from]) {
          if (this.nodes[to] === -1) moves.push({ type: 'MOVE', from, to });
        }
      }
    }
    return moves;
  }

  public getLegalDestinations(from: number, playerId = this.getCurrentPlayer().id): number[] {
    if (this.isGameOver() || this.phase !== 'MOVE') return [];
    if (this.nodes[from] !== playerId) return [];
    if (this.canFly(playerId)) {
      const res: number[] = [];
      for (let i = 0; i < 24; i++) {
        if (this.nodes[i] === -1) res.push(i);
      }
      return res;
    }
    return this.adjacency[from].filter((n) => this.nodes[n] === -1);
  }

  private advanceToNextTurn(moverId: number): void {
    const nextIdx = (this.currentPlayerIndex + 1) % this.players.length;
    const nextId = this.players[nextIdx].id;
    const nextHasInHand = this.piecesInHand[nextId] > 0;
    this.phase = nextHasInHand ? 'PLACE' : 'MOVE';
    this.currentPlayerIndex = nextIdx;
    if (nextIdx === 0) {
      this.turnNumber += 1;
    }

    // Check if next player lost due to <3 pieces (once all placed) or no legal moves
    const totalNextPieces = this.piecesInHand[nextId] + this.getBoardCounts()[nextId];
    if (totalNextPieces < 3) {
      this.winnerId = moverId;
      return;
    }
    if (this.phase === 'MOVE' && this.getLegalMovesForPlayer(nextId).length === 0) {
      this.winnerId = moverId;
      return;
    }
    if (this.noCaptureMoves >= 50) {
      this.isDraw = true;
    }
  }

  public applyMove(action: NineMensMorrisMoveAction): {
    ok: boolean;
    formedMill?: boolean;
    captured?: boolean;
    error?: string;
  } {
    if (this.isGameOver()) return { ok: false, error: 'Game over' };
    const player = this.getCurrentPlayer();

    if (action.type === 'PLACE') {
      if (this.phase !== 'PLACE' || this.piecesInHand[player.id] <= 0) {
        return { ok: false, error: 'Not in place phase' };
      }
      const { node } = action;
      if (node < 0 || node >= 24 || this.nodes[node] !== -1) {
        return { ok: false, error: 'Node not empty' };
      }
      this.nodes[node] = player.id;
      this.piecesInHand[player.id] -= 1;
      this.moveCount += 1;
      this.lastMove = { action, playerId: player.id, moveIndex: this.moveCount };

      const mills = this.getFormedMillsAt(node, player.id);
      if (mills.length > 0 && this.getRemovableOpponentNodes(player.id).length > 0) {
        this.activeMills = mills;
        this.phase = 'REMOVE';
        return { ok: true, formedMill: true };
      }

      this.activeMills = [];
      this.noCaptureMoves += 1;
      this.advanceToNextTurn(player.id);
      return { ok: true, formedMill: false };
    }

    if (action.type === 'MOVE') {
      if (this.phase !== 'MOVE') {
        return { ok: false, error: 'Not in move phase' };
      }
      const { from, to } = action;
      if (from < 0 || from >= 24 || to < 0 || to >= 24) {
        return { ok: false, error: 'Invalid node' };
      }
      if (this.nodes[from] !== player.id || this.nodes[to] !== -1) {
        return { ok: false, error: 'Illegal move' };
      }
      if (!this.canFly(player.id) && !this.adjacency[from].includes(to)) {
        return { ok: false, error: 'Nodes not adjacent' };
      }

      this.nodes[from] = -1;
      this.nodes[to] = player.id;
      this.moveCount += 1;
      this.lastMove = { action, playerId: player.id, moveIndex: this.moveCount };

      const mills = this.getFormedMillsAt(to, player.id);
      if (mills.length > 0 && this.getRemovableOpponentNodes(player.id).length > 0) {
        this.activeMills = mills;
        this.phase = 'REMOVE';
        return { ok: true, formedMill: true };
      }

      this.activeMills = [];
      this.noCaptureMoves += 1;
      this.advanceToNextTurn(player.id);
      return { ok: true, formedMill: false };
    }

    if (action.type === 'REMOVE') {
      if (this.phase !== 'REMOVE') {
        return { ok: false, error: 'Not in remove phase' };
      }
      const removable = this.getRemovableOpponentNodes(player.id);
      if (!removable.includes(action.node)) {
        return { ok: false, error: 'Cannot remove that piece' };
      }
      this.nodes[action.node] = -1;
      this.moveCount += 1;
      this.noCaptureMoves = 0;
      this.activeMills = [];
      this.lastMove = { action, playerId: player.id, moveIndex: this.moveCount };

      const oppId = 1 - player.id;
      const oppTotal = this.piecesInHand[oppId] + this.getBoardCounts()[oppId];
      if (oppTotal < 3) {
        this.winnerId = player.id;
        return { ok: true, captured: true };
      }

      this.advanceToNextTurn(player.id);
      return { ok: true, captured: true };
    }

    return { ok: false, error: 'Unknown action' };
  }

  public clone(): NineMensMorrisEngine {
    const copy = new NineMensMorrisEngine(this.players, this.config, this.currentPlayerIndex);
    copy.nodes = new Int8Array(this.nodes);
    copy.piecesInHand = [this.piecesInHand[0], this.piecesInHand[1]];
    copy.phase = this.phase;
    copy.currentPlayerIndex = this.currentPlayerIndex;
    copy.turnNumber = this.turnNumber;
    copy.moveCount = this.moveCount;
    copy.noCaptureMoves = this.noCaptureMoves;
    copy.winnerId = this.winnerId;
    copy.isDraw = this.isDraw;
    copy.activeMills = this.activeMills.map((m) => [m[0], m[1], m[2]]);
    copy.lastMove = this.lastMove ? { ...this.lastMove } : null;
    return copy;
  }

  public computeStateHash(): string {
    let nodeStr = '';
    for (let i = 0; i < 24; i++) {
      nodeStr += this.nodes[i] === -1 ? '.' : String(this.nodes[i]);
    }
    const payload = `${nodeStr}|${this.piecesInHand[0]},${this.piecesInHand[1]}|${this.phase}|${this.currentPlayerIndex}|${this.moveCount}|${this.noCaptureMoves}|${this.winnerId ?? 'none'}|${this.isDraw ? 1 : 0}`;
    let hash = 2166136261;
    for (let i = 0; i < payload.length; i++) {
      hash ^= payload.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }
}

export function buildPlayersFromUniversalSlots(
  slots: UniversalPlayerSlot[]
): NineMensMorrisPlayer[] {
  return slots.slice(0, 2).map((s, idx) => ({
    id: idx,
    name: s.name,
    color: s.color,
    isAI: s.isAI,
    aiDifficulty: s.aiDifficulty,
    ownerPeerId: s.ownerPeerId,
  }));
}

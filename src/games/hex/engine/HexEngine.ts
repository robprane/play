import { AIDifficulty, UniversalPlayerSlot } from '../../../platform/types';
import { DEFAULT_HEX_CONFIG, HexConfig, normalizeHexConfig } from '../config';

export type HexMoveAction =
  | { type: 'PLACE'; row: number; col: number }
  | { type: 'SWAP' };

export interface HexPlayer {
  id: number;
  name: string;
  color: number;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  ownerPeerId?: string;
}

export interface HexCoord {
  row: number;
  col: number;
}

export interface HexLastMove {
  row: number;
  col: number;
  playerId: number;
  swapped: boolean;
  moveIndex: number;
}

export const HEX_NEIGHBORS: readonly [number, number][] = [
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
];

export class HexEngine {
  public readonly config: HexConfig;
  public readonly players: HexPlayer[];
  public cells: Int8Array;
  public currentPlayerIndex: number;
  public turnNumber: number;
  public moveCount: number;
  public swapUsed: boolean;
  public winnerId: number | null;
  public winningPath: HexCoord[];
  public lastMove: HexLastMove | null;

  constructor(
    players: HexPlayer[],
    config: Partial<HexConfig> = DEFAULT_HEX_CONFIG,
    startingPlayerIndex = 0
  ) {
    this.config = normalizeHexConfig(config);
    this.players = players.slice(0, 2).map((p, idx) => ({ ...p, id: idx }));
    const n = this.config.boardSize;
    this.cells = new Int8Array(n * n).fill(-1);
    const total = Math.max(1, this.players.length);
    this.currentPlayerIndex = ((startingPlayerIndex % total) + total) % total;
    this.turnNumber = 1;
    this.moveCount = 0;
    this.swapUsed = false;
    this.winnerId = null;
    this.winningPath = [];
    this.lastMove = null;
  }

  public getCurrentPlayer(): HexPlayer {
    return this.players[this.currentPlayerIndex] ?? this.players[0];
  }

  public isGameOver(): boolean {
    return this.winnerId !== null;
  }

  public getCell(row: number, col: number): number {
    const n = this.config.boardSize;
    if (row < 0 || row >= n || col < 0 || col >= n) return -2;
    return this.cells[row * n + col];
  }

  public canPlace(row: number, col: number): boolean {
    if (this.isGameOver()) return false;
    return this.getCell(row, col) === -1;
  }

  public canSwap(): boolean {
    return (
      !this.isGameOver() &&
      this.config.swapRule &&
      this.moveCount === 1 &&
      !this.swapUsed &&
      this.lastMove !== null
    );
  }

  public findWinningPath(playerId: number): HexCoord[] | null {
    const n = this.config.boardSize;
    const total = n * n;
    const parent = new Int32Array(total).fill(-1);
    const visited = new Uint8Array(total);
    const queue: number[] = [];

    if (playerId === 0) {
      // Top (row = 0) -> Bottom (row = n - 1)
      for (let c = 0; c < n; c++) {
        if (this.cells[c] === 0) {
          visited[c] = 1;
          queue.push(c);
        }
      }
    } else {
      // Left (col = 0) -> Right (col = n - 1)
      for (let r = 0; r < n; r++) {
        const idx = r * n;
        if (this.cells[idx] === 1) {
          visited[idx] = 1;
          queue.push(idx);
        }
      }
    }

    let head = 0;
    let endIdx = -1;
    while (head < queue.length) {
      const curr = queue[head++];
      const r = Math.floor(curr / n);
      const c = curr % n;

      if ((playerId === 0 && r === n - 1) || (playerId === 1 && c === n - 1)) {
        endIdx = curr;
        break;
      }

      for (const [dr, dc] of HEX_NEIGHBORS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
        const nIdx = nr * n + nc;
        if (visited[nIdx] || this.cells[nIdx] !== playerId) continue;
        visited[nIdx] = 1;
        parent[nIdx] = curr;
        queue.push(nIdx);
      }
    }

    if (endIdx === -1) return null;

    const path: HexCoord[] = [];
    let cur = endIdx;
    while (cur !== -1) {
      path.push({ row: Math.floor(cur / n), col: cur % n });
      cur = parent[cur];
    }
    path.reverse();
    return path;
  }

  public applyMove(action: HexMoveAction): { ok: boolean; error?: string } {
    if (this.isGameOver()) return { ok: false, error: 'Game over' };
    const n = this.config.boardSize;
    const player = this.getCurrentPlayer();

    if (action.type === 'SWAP') {
      if (!this.canSwap() || !this.lastMove) {
        return { ok: false, error: 'Swap not allowed' };
      }
      const prevRow = this.lastMove.row;
      const prevCol = this.lastMove.col;
      this.cells[prevRow * n + prevCol] = -1;

      // Reflect opening stone onto the second player's orthogonal axis
      const newRow = prevCol;
      const newCol = prevRow;
      this.cells[newRow * n + newCol] = player.id;
      this.swapUsed = true;
      this.moveCount += 1;
      this.lastMove = {
        row: newRow,
        col: newCol,
        playerId: player.id,
        swapped: true,
        moveIndex: this.moveCount,
      };
      this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
      if (this.currentPlayerIndex === 0) {
        this.turnNumber += 1;
      }
      return { ok: true };
    }

    if (action.type !== 'PLACE') return { ok: false, error: 'Unsupported action' };
    const { row, col } = action;
    if (!this.canPlace(row, col)) {
      return { ok: false, error: 'Illegal move' };
    }

    this.cells[row * n + col] = player.id;
    this.moveCount += 1;
    this.lastMove = {
      row,
      col,
      playerId: player.id,
      swapped: false,
      moveIndex: this.moveCount,
    };

    const winPath = this.findWinningPath(player.id);
    if (winPath) {
      this.winnerId = player.id;
      this.winningPath = winPath;
      return { ok: true };
    }

    this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
    if (this.currentPlayerIndex === 0) {
      this.turnNumber += 1;
    }
    return { ok: true };
  }

  public clone(): HexEngine {
    const copy = new HexEngine(this.players, this.config, this.currentPlayerIndex);
    copy.cells = new Int8Array(this.cells);
    copy.currentPlayerIndex = this.currentPlayerIndex;
    copy.turnNumber = this.turnNumber;
    copy.moveCount = this.moveCount;
    copy.swapUsed = this.swapUsed;
    copy.winnerId = this.winnerId;
    copy.winningPath = this.winningPath.map((c) => ({ ...c }));
    copy.lastMove = this.lastMove ? { ...this.lastMove } : null;
    return copy;
  }

  public computeStateHash(): string {
    let boardStr = '';
    for (let i = 0; i < this.cells.length; i++) {
      boardStr += this.cells[i] === -1 ? '.' : String(this.cells[i]);
    }
    const payload = `${this.config.boardSize}|${boardStr}|${this.swapUsed ? 1 : 0}|${this.currentPlayerIndex}|${this.moveCount}|${this.winnerId ?? 'none'}`;
    let hash = 2166136261;
    for (let i = 0; i < payload.length; i++) {
      hash ^= payload.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }
}

export function buildPlayersFromUniversalSlots(slots: UniversalPlayerSlot[]): HexPlayer[] {
  return slots.slice(0, 2).map((s, idx) => ({
    id: idx,
    name: s.name,
    color: s.color,
    isAI: s.isAI,
    aiDifficulty: s.aiDifficulty,
    ownerPeerId: s.ownerPeerId,
  }));
}

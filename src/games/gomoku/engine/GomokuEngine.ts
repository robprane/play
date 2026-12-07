import { AIDifficulty, UniversalPlayerSlot } from '../../../platform/types';
import { DEFAULT_GOMOKU_CONFIG, GomokuConfig, normalizeGomokuConfig } from '../config';

export type GomokuMoveAction = { type: 'PLACE'; row: number; col: number };

export interface GomokuPlayer {
  id: number;
  name: string;
  color: number;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  ownerPeerId?: string;
}

export interface GomokuCoord {
  row: number;
  col: number;
}

export interface GomokuLastMove {
  row: number;
  col: number;
  playerId: number;
  moveIndex: number;
}

const AXES: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export class GomokuEngine {
  public readonly config: GomokuConfig;
  public readonly players: GomokuPlayer[];
  public cells: Int8Array;
  public currentPlayerIndex: number;
  public turnNumber: number;
  public moveCount: number;
  public winnerId: number | null;
  public isDraw: boolean;
  public winningCells: GomokuCoord[];
  public lastMove: GomokuLastMove | null;

  constructor(
    players: GomokuPlayer[],
    config: Partial<GomokuConfig> = DEFAULT_GOMOKU_CONFIG,
    startingPlayerIndex = 0
  ) {
    this.config = normalizeGomokuConfig(config);
    this.players = players.slice(0, 2).map((p, idx) => ({ ...p, id: idx }));
    const n = this.config.boardSize;
    this.cells = new Int8Array(n * n).fill(-1);
    const total = Math.max(1, this.players.length);
    this.currentPlayerIndex = ((startingPlayerIndex % total) + total) % total;
    this.turnNumber = 1;
    this.moveCount = 0;
    this.winnerId = null;
    this.isDraw = false;
    this.winningCells = [];
    this.lastMove = null;
  }

  public getCurrentPlayer(): GomokuPlayer {
    return this.players[this.currentPlayerIndex] ?? this.players[0];
  }

  public isGameOver(): boolean {
    return this.winnerId !== null || this.isDraw;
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

  public getStoneCounts(): [number, number] {
    let c0 = 0;
    let c1 = 0;
    for (let i = 0; i < this.cells.length; i++) {
      if (this.cells[i] === 0) c0++;
      else if (this.cells[i] === 1) c1++;
    }
    return [c0, c1];
  }

  public checkWinFrom(row: number, col: number, playerId: number): GomokuCoord[] | null {
    const n = this.config.boardSize;
    for (const [dr, dc] of AXES) {
      const line: GomokuCoord[] = [{ row, col }];

      let r = row + dr;
      let c = col + dc;
      while (r >= 0 && r < n && c >= 0 && c < n && this.cells[r * n + c] === playerId) {
        line.push({ row: r, col: c });
        r += dr;
        c += dc;
      }

      r = row - dr;
      c = col - dc;
      while (r >= 0 && r < n && c >= 0 && c < n && this.cells[r * n + c] === playerId) {
        line.unshift({ row: r, col: c });
        r -= dr;
        c -= dc;
      }

      if (this.config.exactFive ? line.length === 5 : line.length >= 5) {
        return line.slice(0, 5);
      }
    }
    return null;
  }

  public applyMove(action: GomokuMoveAction): { ok: boolean; error?: string } {
    if (action.type !== 'PLACE') return { ok: false, error: 'Unsupported action' };
    const { row, col } = action;
    if (!this.canPlace(row, col)) {
      return { ok: false, error: 'Illegal move' };
    }

    const n = this.config.boardSize;
    const player = this.getCurrentPlayer();
    this.cells[row * n + col] = player.id;
    this.moveCount += 1;
    this.lastMove = {
      row,
      col,
      playerId: player.id,
      moveIndex: this.moveCount,
    };

    const winLine = this.checkWinFrom(row, col, player.id);
    if (winLine) {
      this.winnerId = player.id;
      this.winningCells = winLine;
      return { ok: true };
    }

    if (this.moveCount >= n * n) {
      this.isDraw = true;
      return { ok: true };
    }

    this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
    if (this.currentPlayerIndex === 0) {
      this.turnNumber += 1;
    }
    return { ok: true };
  }

  public clone(): GomokuEngine {
    const copy = new GomokuEngine(this.players, this.config, this.currentPlayerIndex);
    copy.cells = new Int8Array(this.cells);
    copy.currentPlayerIndex = this.currentPlayerIndex;
    copy.turnNumber = this.turnNumber;
    copy.moveCount = this.moveCount;
    copy.winnerId = this.winnerId;
    copy.isDraw = this.isDraw;
    copy.winningCells = this.winningCells.map((c) => ({ ...c }));
    copy.lastMove = this.lastMove ? { ...this.lastMove } : null;
    return copy;
  }

  public computeStateHash(): string {
    let boardStr = '';
    for (let i = 0; i < this.cells.length; i++) {
      boardStr += this.cells[i] === -1 ? '.' : String(this.cells[i]);
    }
    const payload = `${this.config.boardSize}|${boardStr}|${this.currentPlayerIndex}|${this.moveCount}|${this.winnerId ?? 'none'}|${this.isDraw ? 1 : 0}`;
    let hash = 2166136261;
    for (let i = 0; i < payload.length; i++) {
      hash ^= payload.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }
}

export function buildPlayersFromUniversalSlots(slots: UniversalPlayerSlot[]): GomokuPlayer[] {
  return slots.slice(0, 2).map((s, idx) => ({
    id: idx,
    name: s.name,
    color: s.color,
    isAI: s.isAI,
    aiDifficulty: s.aiDifficulty,
    ownerPeerId: s.ownerPeerId,
  }));
}

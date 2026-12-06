import { AIDifficulty, UniversalPlayerSlot } from '../../../platform/types';
import {
  DEFAULT_FOUR_IN_A_ROW_CONFIG,
  FourInARowConfig,
  normalizeFourInARowConfig,
} from '../config';

export type FourInARowMoveAction =
  | { type: 'DROP'; col: number }
  | { type: 'POP_OUT'; col: number };

export interface FourInARowPlayer {
  id: number;
  name: string;
  color: number;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  ownerPeerId?: string;
}

export interface BoardCoord {
  row: number;
  col: number;
}

export interface LastMoveInfo {
  type: 'DROP' | 'POP_OUT';
  col: number;
  row: number;
  playerId: number;
  moveIndex: number;
}

const DIRECTIONS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export class FourInARowEngine {
  public readonly config: FourInARowConfig;
  public readonly players: FourInARowPlayer[];
  public cells: number[][];
  public currentPlayerIndex: number;
  public turnNumber: number;
  public moveCount: number;
  public winnerId: number | null;
  public isDraw: boolean;
  public winningCells: BoardCoord[];
  public lastMove: LastMoveInfo | null;
  public positionCounts: Map<string, number>;

  constructor(
    players: FourInARowPlayer[],
    config: Partial<FourInARowConfig> = DEFAULT_FOUR_IN_A_ROW_CONFIG,
    startingPlayerIndex = 0
  ) {
    this.config = normalizeFourInARowConfig(config);
    this.players = players.slice(0, 2).map((p, idx) => ({ ...p, id: idx }));
    this.cells = Array.from({ length: this.config.height }, () =>
      Array<number>(this.config.width).fill(-1)
    );
    const totalPlayers = Math.max(1, this.players.length);
    this.currentPlayerIndex = ((startingPlayerIndex % totalPlayers) + totalPlayers) % totalPlayers;
    this.turnNumber = 1;
    this.moveCount = 0;
    this.winnerId = null;
    this.isDraw = false;
    this.winningCells = [];
    this.lastMove = null;
    this.positionCounts = new Map<string, number>();

    if (this.config.popOut) {
      this.positionCounts.set(this.serializePositionKey(), 1);
    }
  }

  public getCurrentPlayer(): FourInARowPlayer {
    return this.players[this.currentPlayerIndex] ?? this.players[0];
  }

  public isGameOver(): boolean {
    return this.winnerId !== null || this.isDraw;
  }

  public getDropRow(col: number): number {
    if (col < 0 || col >= this.config.width) return -1;
    for (let r = this.config.height - 1; r >= 0; r--) {
      if (this.cells[r][col] === -1) return r;
    }
    return -1;
  }

  public canDrop(col: number): boolean {
    if (this.isGameOver()) return false;
    return this.getDropRow(col) !== -1;
  }

  public canPopOut(col: number, playerId = this.getCurrentPlayer().id): boolean {
    if (this.isGameOver() || !this.config.popOut) return false;
    if (col < 0 || col >= this.config.width) return false;
    return this.cells[this.config.height - 1][col] === playerId;
  }

  public getLegalMoves(playerId = this.getCurrentPlayer().id): FourInARowMoveAction[] {
    if (this.isGameOver()) return [];
    const moves: FourInARowMoveAction[] = [];
    for (let c = 0; c < this.config.width; c++) {
      if (this.canDrop(c)) {
        moves.push({ type: 'DROP', col: c });
      }
    }
    if (this.config.popOut) {
      for (let c = 0; c < this.config.width; c++) {
        if (this.canPopOut(c, playerId)) {
          moves.push({ type: 'POP_OUT', col: c });
        }
      }
    }
    return moves;
  }

  public countPlayerDiscs(playerId: number): number {
    let count = 0;
    for (let r = 0; r < this.config.height; r++) {
      for (let c = 0; c < this.config.width; c++) {
        if (this.cells[r][c] === playerId) count++;
      }
    }
    return count;
  }

  public applyMove(action: FourInARowMoveAction): { ok: boolean; row: number; error?: string } {
    if (this.isGameOver()) {
      return { ok: false, row: -1, error: 'Game is already over' };
    }

    const activePlayer = this.getCurrentPlayer();
    const activeId = activePlayer.id;
    let affectedRow = -1;

    if (action.type === 'DROP') {
      const row = this.getDropRow(action.col);
      if (row === -1) {
        return { ok: false, row: -1, error: 'Column is full or invalid' };
      }
      this.cells[row][action.col] = activeId;
      affectedRow = row;
    } else if (action.type === 'POP_OUT') {
      if (!this.canPopOut(action.col, activeId)) {
        return { ok: false, row: -1, error: 'Cannot pop out from that column' };
      }
      for (let r = this.config.height - 1; r > 0; r--) {
        this.cells[r][action.col] = this.cells[r - 1][action.col];
      }
      this.cells[0][action.col] = -1;
      affectedRow = this.config.height - 1;
    } else {
      return { ok: false, row: -1, error: 'Unknown action type' };
    }

    this.moveCount += 1;
    this.turnNumber = this.moveCount + 1;
    this.lastMove = {
      type: action.type,
      col: action.col,
      row: affectedRow,
      playerId: activeId,
      moveIndex: this.moveCount,
    };

    const activeWinning = this.findWinningCells(activeId);
    const opponentId = 1 - activeId;
    const opponentWinning = this.findWinningCells(opponentId);

    if (activeWinning.length > 0) {
      this.winnerId = activeId;
      this.winningCells = activeWinning;
    } else if (opponentWinning.length > 0) {
      this.winnerId = opponentId;
      this.winningCells = opponentWinning;
    } else {
      this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
      if (this.config.popOut) {
        const key = this.serializePositionKey();
        const count = (this.positionCounts.get(key) ?? 0) + 1;
        this.positionCounts.set(key, count);
        if (count >= 3 || this.getLegalMoves().length === 0) {
          this.isDraw = true;
        }
      } else {
        const boardFull = this.cells[0].every((cell) => cell !== -1);
        if (boardFull) {
          this.isDraw = true;
        }
      }
    }

    return { ok: true, row: affectedRow };
  }

  private findWinningCells(playerId: number): BoardCoord[] {
    const need = this.config.connectLength;
    const { width, height } = this.config;
    const matched = new Map<string, BoardCoord>();

    for (let r = 0; r < height; r++) {
      for (let c = 0; c < width; c++) {
        if (this.cells[r][c] !== playerId) continue;
        for (const [dr, dc] of DIRECTIONS) {
          const endR = r + (need - 1) * dr;
          const endC = c + (need - 1) * dc;
          if (endR < 0 || endR >= height || endC < 0 || endC >= width) continue;

          let allMatch = true;
          for (let step = 1; step < need; step++) {
            if (this.cells[r + step * dr][c + step * dc] !== playerId) {
              allMatch = false;
              break;
            }
          }
          if (allMatch) {
            for (let step = 0; step < need; step++) {
              const wr = r + step * dr;
              const wc = c + step * dc;
              matched.set(`${wr},${wc}`, { row: wr, col: wc });
            }
          }
        }
      }
    }

    return Array.from(matched.values());
  }

  private serializePositionKey(): string {
    return `${this.currentPlayerIndex}|${this.cells.map((row) => row.join(',')).join(';')}`;
  }

  public computeStateHash(): string {
    const payload = JSON.stringify({
      cfg: [
        this.config.width,
        this.config.height,
        this.config.connectLength,
        this.config.popOut ? 1 : 0,
      ],
      cells: this.cells,
      cur: this.currentPlayerIndex,
      mc: this.moveCount,
      win: this.winnerId,
      draw: this.isDraw ? 1 : 0,
    });
    let hash = 0x811c9dc5;
    for (let i = 0; i < payload.length; i++) {
      hash ^= payload.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }

  public clone(): FourInARowEngine {
    const copy = new FourInARowEngine(
      this.players.map((p) => ({ ...p })),
      this.config,
      this.currentPlayerIndex
    );
    copy.cells = this.cells.map((row) => [...row]);
    copy.turnNumber = this.turnNumber;
    copy.moveCount = this.moveCount;
    copy.winnerId = this.winnerId;
    copy.isDraw = this.isDraw;
    copy.winningCells = this.winningCells.map((c) => ({ ...c }));
    copy.lastMove = this.lastMove ? { ...this.lastMove } : null;
    copy.positionCounts = new Map(this.positionCounts);
    return copy;
  }
}

export function buildPlayersFromUniversalSlots(
  slots: UniversalPlayerSlot[]
): FourInARowPlayer[] {
  return slots.slice(0, 2).map((slot, idx) => ({
    id: idx,
    name: slot.name || `Player ${idx + 1}`,
    color: slot.color,
    isAI: Boolean(slot.isAI),
    aiDifficulty: slot.aiDifficulty || 'medium',
    ownerPeerId: slot.ownerPeerId,
  }));
}

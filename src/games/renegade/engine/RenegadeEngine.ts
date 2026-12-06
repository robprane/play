import { AIDifficulty, UniversalPlayerSlot } from '../../../platform/types';
import {
  DEFAULT_RENEGADE_CONFIG,
  RenegadeConfig,
  normalizeRenegadeConfig,
} from '../config';

export type RenegadeMoveAction = { type: 'PLACE'; row: number; col: number };

export interface RenegadePlayer {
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

export interface RenegadeLastMove {
  row: number;
  col: number;
  playerId: number;
  flipped: BoardCoord[];
  moveIndex: number;
  passedOpponentId: number | null;
}

const DIRECTIONS: readonly [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

export class RenegadeEngine {
  public readonly config: RenegadeConfig;
  public readonly players: RenegadePlayer[];
  public cells: number[][];
  public currentPlayerIndex: number;
  public turnNumber: number;
  public moveCount: number;
  public winnerId: number | null;
  public isDraw: boolean;
  public lastMove: RenegadeLastMove | null;

  constructor(
    players: RenegadePlayer[],
    config: Partial<RenegadeConfig> = DEFAULT_RENEGADE_CONFIG,
    startingPlayerIndex = 0
  ) {
    this.config = normalizeRenegadeConfig(config);
    this.players = players.slice(0, 2).map((p, idx) => ({ ...p, id: idx }));
    const size = this.config.boardSize;
    this.cells = Array.from({ length: size }, () => Array<number>(size).fill(-1));

    const totalPlayers = Math.max(1, this.players.length);
    this.currentPlayerIndex = ((startingPlayerIndex % totalPlayers) + totalPlayers) % totalPlayers;
    const starter = this.currentPlayerIndex;
    const opponent = totalPlayers > 1 ? 1 - starter : starter;

    const mid = size / 2;
    if (this.config.openingLayout === 'parallel') {
      this.cells[mid - 1][mid - 1] = starter;
      this.cells[mid][mid - 1] = starter;
      this.cells[mid - 1][mid] = opponent;
      this.cells[mid][mid] = opponent;
    } else {
      // Classic Othello diagonal cross opening
      this.cells[mid - 1][mid - 1] = opponent;
      this.cells[mid][mid] = opponent;
      this.cells[mid - 1][mid] = starter;
      this.cells[mid][mid - 1] = starter;
    }

    this.turnNumber = 1;
    this.moveCount = 0;
    this.winnerId = null;
    this.isDraw = false;
    this.lastMove = null;
  }

  public getCurrentPlayer(): RenegadePlayer {
    return this.players[this.currentPlayerIndex] ?? this.players[0];
  }

  public isGameOver(): boolean {
    return this.winnerId !== null || this.isDraw;
  }

  public getFlipsForMove(
    row: number,
    col: number,
    playerId = this.getCurrentPlayer().id
  ): BoardCoord[] {
    const size = this.config.boardSize;
    if (row < 0 || row >= size || col < 0 || col >= size) return [];
    if (this.cells[row][col] !== -1) return [];

    const oppId = 1 - playerId;
    const flips: BoardCoord[] = [];

    for (const [dr, dc] of DIRECTIONS) {
      let r = row + dr;
      let c = col + dc;
      const line: BoardCoord[] = [];

      while (r >= 0 && r < size && c >= 0 && c < size && this.cells[r][c] === oppId) {
        line.push({ row: r, col: c });
        r += dr;
        c += dc;
      }

      if (
        line.length > 0 &&
        r >= 0 &&
        r < size &&
        c >= 0 &&
        c < size &&
        this.cells[r][c] === playerId
      ) {
        for (const coord of line) {
          flips.push(coord);
        }
      }
    }

    // Sort by Chebyshev distance from the placed disc for crisp radial flip wave
    if (flips.length > 1) {
      flips.sort((a, b) => {
        const da = Math.max(Math.abs(a.row - row), Math.abs(a.col - col));
        const db = Math.max(Math.abs(b.row - row), Math.abs(b.col - col));
        return da - db || a.row - b.row || a.col - b.col;
      });
    }

    return flips;
  }

  public canPlace(
    row: number,
    col: number,
    playerId = this.getCurrentPlayer().id
  ): boolean {
    if (this.isGameOver()) return false;
    return this.getFlipsForMove(row, col, playerId).length > 0;
  }

  public hasAnyLegalMove(playerId: number): boolean {
    const size = this.config.boardSize;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (this.cells[r][c] === -1 && this.getFlipsForMove(r, c, playerId).length > 0) {
          return true;
        }
      }
    }
    return false;
  }

  public getLegalMoves(playerId = this.getCurrentPlayer().id): RenegadeMoveAction[] {
    if (this.isGameOver()) return [];
    const size = this.config.boardSize;
    const moves: RenegadeMoveAction[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (this.cells[r][c] === -1 && this.getFlipsForMove(r, c, playerId).length > 0) {
          moves.push({ type: 'PLACE', row: r, col: c });
        }
      }
    }
    return moves;
  }

  public getLegalMoveMap(playerId = this.getCurrentPlayer().id): Map<string, BoardCoord[]> {
    const map = new Map<string, BoardCoord[]>();
    if (this.isGameOver()) return map;
    const size = this.config.boardSize;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (this.cells[r][c] !== -1) continue;
        const flips = this.getFlipsForMove(r, c, playerId);
        if (flips.length > 0) {
          map.set(`${r},${c}`, flips);
        }
      }
    }
    return map;
  }

  public countPlayerDiscs(playerId: number): number {
    const size = this.config.boardSize;
    let count = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (this.cells[r][c] === playerId) count++;
      }
    }
    return count;
  }

  public getCounts(): [number, number] {
    let c0 = 0;
    let c1 = 0;
    const size = this.config.boardSize;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const val = this.cells[r][c];
        if (val === 0) c0++;
        else if (val === 1) c1++;
      }
    }
    return [c0, c1];
  }

  public applyMove(action: RenegadeMoveAction): {
    ok: boolean;
    flipped: BoardCoord[];
    passedOpponentId: number | null;
    error?: string;
  } {
    if (this.isGameOver()) {
      return { ok: false, flipped: [], passedOpponentId: null, error: 'Game is already over' };
    }
    if (!action || action.type !== 'PLACE') {
      return { ok: false, flipped: [], passedOpponentId: null, error: 'Unknown action type' };
    }

    const activeId = this.getCurrentPlayer().id;
    const flips = this.getFlipsForMove(action.row, action.col, activeId);
    if (flips.length === 0) {
      return {
        ok: false,
        flipped: [],
        passedOpponentId: null,
        error: 'Illegal move: must flank at least one opponent disc',
      };
    }

    this.cells[action.row][action.col] = activeId;
    for (const coord of flips) {
      this.cells[coord.row][coord.col] = activeId;
    }

    this.moveCount += 1;
    this.turnNumber = this.moveCount + 1;

    const opponentId = 1 - activeId;
    let passedOpponentId: number | null = null;

    if (this.hasAnyLegalMove(opponentId)) {
      this.currentPlayerIndex = opponentId;
    } else if (this.hasAnyLegalMove(activeId)) {
      // Opponent has no valid flanking moves; active player goes again
      this.currentPlayerIndex = activeId;
      passedOpponentId = opponentId;
    } else {
      // Neither player has a legal move — match concludes immediately
      const [c0, c1] = this.getCounts();
      if (c0 === c1) {
        this.isDraw = true;
      } else if (this.config.misere) {
        this.winnerId = c0 < c1 ? 0 : 1;
      } else {
        this.winnerId = c0 > c1 ? 0 : 1;
      }
    }

    this.lastMove = {
      row: action.row,
      col: action.col,
      playerId: activeId,
      flipped: flips,
      moveIndex: this.moveCount,
      passedOpponentId,
    };

    return { ok: true, flipped: flips, passedOpponentId };
  }

  public computeStateHash(): string {
    const payload = JSON.stringify({
      cfg: [
        this.config.boardSize,
        this.config.openingLayout,
        this.config.misere ? 1 : 0,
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

  public clone(): RenegadeEngine {
    const copy = new RenegadeEngine(
      this.players.map((p) => ({ ...p })),
      this.config,
      this.currentPlayerIndex
    );
    copy.cells = this.cells.map((row) => [...row]);
    copy.turnNumber = this.turnNumber;
    copy.moveCount = this.moveCount;
    copy.winnerId = this.winnerId;
    copy.isDraw = this.isDraw;
    copy.lastMove = this.lastMove
      ? {
          ...this.lastMove,
          flipped: this.lastMove.flipped.map((c) => ({ ...c })),
        }
      : null;
    return copy;
  }
}

export function buildPlayersFromUniversalSlots(slots: UniversalPlayerSlot[]): RenegadePlayer[] {
  return slots.slice(0, 2).map((slot, idx) => ({
    id: idx,
    name: slot.name || `Player ${idx + 1}`,
    color: slot.color,
    isAI: Boolean(slot.isAI),
    aiDifficulty: slot.aiDifficulty || 'medium',
    ownerPeerId: slot.ownerPeerId,
  }));
}

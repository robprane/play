import { AIDifficulty, UniversalPlayerSlot } from '../../../platform/types';
import {
  DEFAULT_ULTIMATE_TTT_CONFIG,
  UltimateTTTConfig,
  normalizeUltimateTTTConfig,
} from '../config';

export type UltimateTTTMoveAction = {
  type: 'PLACE';
  boardIndex: number;
  cellIndex: number;
};

export interface UltimateTTTPlayer {
  id: number;
  name: string;
  color: number;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  ownerPeerId?: string;
}

export interface UltimateTTTLastMove {
  boardIndex: number;
  cellIndex: number;
  playerId: number;
  capturedBoard: boolean;
  moveIndex: number;
}

export const UTTT_WIN_LINES: readonly [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export type SubBoardStatus = number | 'draw' | null;

export class UltimateTTTEngine {
  public readonly config: UltimateTTTConfig;
  public readonly players: UltimateTTTPlayer[];
  /** 9 mini-boards × 9 cells (-1 = empty, 0 = player 0, 1 = player 1) */
  public boards: number[][];
  public subWinners: SubBoardStatus[];
  public subWinLines: (readonly [number, number, number] | null)[];
  public activeBoard: number | null;
  public currentPlayerIndex: number;
  public turnNumber: number;
  public moveCount: number;
  public winnerId: number | null;
  public isDraw: boolean;
  public wonByTiebreak: boolean;
  public winningLine: number[] | null;
  public lastMove: UltimateTTTLastMove | null;

  constructor(
    players: UltimateTTTPlayer[],
    config: Partial<UltimateTTTConfig> = DEFAULT_ULTIMATE_TTT_CONFIG,
    startingPlayerIndex = 0
  ) {
    this.config = normalizeUltimateTTTConfig(config);
    this.players = players.slice(0, 2).map((p, idx) => ({ ...p, id: idx }));
    this.boards = Array.from({ length: 9 }, () => Array<number>(9).fill(-1));
    this.subWinners = Array<SubBoardStatus>(9).fill(null);
    this.subWinLines = Array<readonly [number, number, number] | null>(9).fill(null);
    this.activeBoard = null;
    const total = Math.max(1, this.players.length);
    this.currentPlayerIndex = ((startingPlayerIndex % total) + total) % total;
    this.turnNumber = 1;
    this.moveCount = 0;
    this.winnerId = null;
    this.isDraw = false;
    this.wonByTiebreak = false;
    this.winningLine = null;
    this.lastMove = null;
  }

  public getCurrentPlayer(): UltimateTTTPlayer {
    return this.players[this.currentPlayerIndex] ?? this.players[0];
  }

  public isGameOver(): boolean {
    return this.winnerId !== null || this.isDraw;
  }

  public isSubBoardPlayable(boardIndex: number): boolean {
    if (boardIndex < 0 || boardIndex >= 9) return false;
    if (this.config.allowFreeChoiceOnWon && this.subWinners[boardIndex] !== null) {
      return false;
    }
    return this.boards[boardIndex].some((c) => c === -1);
  }

  public getLegalMoves(): { boardIndex: number; cellIndex: number }[] {
    if (this.isGameOver()) return [];
    const moves: { boardIndex: number; cellIndex: number }[] = [];
    const targetBoards =
      this.activeBoard !== null && this.isSubBoardPlayable(this.activeBoard)
        ? [this.activeBoard]
        : [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((b) => this.isSubBoardPlayable(b));

    for (const b of targetBoards) {
      const cells = this.boards[b];
      for (let c = 0; c < 9; c++) {
        if (cells[c] === -1) {
          moves.push({ boardIndex: b, cellIndex: c });
        }
      }
    }
    return moves;
  }

  public canPlace(boardIndex: number, cellIndex: number): boolean {
    if (this.isGameOver()) return false;
    if (boardIndex < 0 || boardIndex >= 9 || cellIndex < 0 || cellIndex >= 9) return false;
    if (!this.isSubBoardPlayable(boardIndex)) return false;
    if (
      this.activeBoard !== null &&
      this.isSubBoardPlayable(this.activeBoard) &&
      this.activeBoard !== boardIndex
    ) {
      return false;
    }
    return this.boards[boardIndex][cellIndex] === -1;
  }

  public getSubBoardCounts(): [number, number] {
    let c0 = 0;
    let c1 = 0;
    for (const w of this.subWinners) {
      if (w === 0) c0++;
      else if (w === 1) c1++;
    }
    return [c0, c1];
  }

  public applyMove(
    action: UltimateTTTMoveAction
  ): { ok: boolean; capturedBoard?: boolean; error?: string } {
    if (action.type !== 'PLACE') return { ok: false, error: 'Unsupported action' };
    const { boardIndex, cellIndex } = action;
    if (!this.canPlace(boardIndex, cellIndex)) {
      return { ok: false, error: 'Illegal move' };
    }

    const player = this.getCurrentPlayer();
    this.boards[boardIndex][cellIndex] = player.id;
    this.moveCount += 1;

    let capturedBoard = false;
    if (this.subWinners[boardIndex] === null) {
      const subCells = this.boards[boardIndex];
      for (const line of UTTT_WIN_LINES) {
        const [a, b, c] = line;
        if (
          subCells[a] === player.id &&
          subCells[b] === player.id &&
          subCells[c] === player.id
        ) {
          this.subWinners[boardIndex] = player.id;
          this.subWinLines[boardIndex] = line;
          capturedBoard = true;
          break;
        }
      }
      if (this.subWinners[boardIndex] === null && subCells.every((v) => v !== -1)) {
        this.subWinners[boardIndex] = 'draw';
      }
    }

    this.lastMove = {
      boardIndex,
      cellIndex,
      playerId: player.id,
      capturedBoard,
      moveIndex: this.moveCount,
    };

    // Check meta-board 3-in-a-row win
    for (const line of UTTT_WIN_LINES) {
      const [a, b, c] = line;
      if (
        this.subWinners[a] === player.id &&
        this.subWinners[b] === player.id &&
        this.subWinners[c] === player.id
      ) {
        this.winnerId = player.id;
        this.winningLine = [...line];
        this.activeBoard = null;
        return { ok: true, capturedBoard };
      }
    }

    // Determine next activeBoard
    this.activeBoard = this.isSubBoardPlayable(cellIndex) ? cellIndex : null;

    // Check if any legal move remains
    const hasAnyPlayable = [0, 1, 2, 3, 4, 5, 6, 7, 8].some((b) =>
      this.isSubBoardPlayable(b)
    );
    if (!hasAnyPlayable) {
      if (this.config.tiebreakBySubBoards) {
        const [c0, c1] = this.getSubBoardCounts();
        if (c0 > c1) {
          this.winnerId = 0;
          this.wonByTiebreak = true;
        } else if (c1 > c0) {
          this.winnerId = 1;
          this.wonByTiebreak = true;
        } else {
          this.isDraw = true;
        }
      } else {
        this.isDraw = true;
      }
      this.activeBoard = null;
      return { ok: true, capturedBoard };
    }

    this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
    if (this.currentPlayerIndex === 0) {
      this.turnNumber += 1;
    }

    return { ok: true, capturedBoard };
  }

  public clone(): UltimateTTTEngine {
    const copy = new UltimateTTTEngine(this.players, this.config, this.currentPlayerIndex);
    copy.boards = this.boards.map((b) => [...b]);
    copy.subWinners = [...this.subWinners];
    copy.subWinLines = [...this.subWinLines];
    copy.activeBoard = this.activeBoard;
    copy.currentPlayerIndex = this.currentPlayerIndex;
    copy.turnNumber = this.turnNumber;
    copy.moveCount = this.moveCount;
    copy.winnerId = this.winnerId;
    copy.isDraw = this.isDraw;
    copy.wonByTiebreak = this.wonByTiebreak;
    copy.winningLine = this.winningLine ? [...this.winningLine] : null;
    copy.lastMove = this.lastMove ? { ...this.lastMove } : null;
    return copy;
  }

  public computeStateHash(): string {
    const flatBoards = this.boards
      .map((b) => b.map((v) => (v === -1 ? '.' : String(v))).join(''))
      .join('/');
    const subs = this.subWinners
      .map((w) => (w === null ? '.' : w === 'draw' ? 'd' : String(w)))
      .join('');
    const payload = `${flatBoards}|${subs}|${this.activeBoard ?? 'any'}|${this.currentPlayerIndex}|${this.moveCount}|${this.winnerId ?? 'none'}|${this.isDraw ? 1 : 0}`;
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
): UltimateTTTPlayer[] {
  return slots.slice(0, 2).map((s, idx) => ({
    id: idx,
    name: s.name,
    color: s.color,
    isAI: s.isAI,
    aiDifficulty: s.aiDifficulty,
    ownerPeerId: s.ownerPeerId,
  }));
}

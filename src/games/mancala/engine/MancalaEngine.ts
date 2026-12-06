import { AIDifficulty, UniversalPlayerSlot } from '../../../platform/types';
import {
  DEFAULT_MANCALA_CONFIG,
  MancalaConfig,
  normalizeMancalaConfig,
} from '../config';

export type MancalaMoveAction = { type: 'SOW'; pitIndex: number };

export interface MancalaPlayer {
  id: number;
  name: string;
  color: number;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  ownerPeerId?: string;
}

export type MancalaAnimStep =
  | { type: 'PICKUP'; pit: number; count: number; pitsAfter: number[]; relay: boolean }
  | { type: 'DROP'; fromPit: number; toPit: number; remainingInHand: number; pitsAfter: number[] }
  | { type: 'CAPTURE'; fromPit: number; oppPit: number; toStore: number; count: number; pitsAfter: number[] }
  | { type: 'SWEEP'; pitsAfter: number[] };

export interface MancalaMovePreview {
  sourcePit: number;
  stonesPicked: number;
  visitedPits: number[];
  landingPit: number;
  earnedExtraTurn: boolean;
  capturedPit: number | null;
  capturedCount: number;
  relayCount: number;
}

export interface MancalaLastMove extends MancalaMovePreview {
  playerId: number;
  moveIndex: number;
}

/**
 * 14-pit counter-clockwise Kalah / Mancala ring:
 * - Player 0 pits: 0..5, Store: 6
 * - Player 1 pits: 7..12, Store: 13
 */
export class MancalaEngine {
  public readonly config: MancalaConfig;
  public readonly players: MancalaPlayer[];
  public pits: number[];
  public currentPlayerIndex: number;
  public turnNumber: number;
  public moveCount: number;
  public winnerId: number | null;
  public isDraw: boolean;
  public lastMove: MancalaLastMove | null;

  constructor(
    players: MancalaPlayer[],
    config: Partial<MancalaConfig> = DEFAULT_MANCALA_CONFIG,
    startingPlayerIndex = 0
  ) {
    this.config = normalizeMancalaConfig(config);
    this.players = players.slice(0, 2).map((p, idx) => ({ ...p, id: idx }));
    const s = this.config.stonesPerPit;
    this.pits = [
      s, s, s, s, s, s, 0, // Player 0: pits 0..5 + store 6
      s, s, s, s, s, s, 0, // Player 1: pits 7..12 + store 13
    ];
    const totalPlayers = Math.max(1, this.players.length);
    this.currentPlayerIndex = ((startingPlayerIndex % totalPlayers) + totalPlayers) % totalPlayers;
    this.turnNumber = 1;
    this.moveCount = 0;
    this.winnerId = null;
    this.isDraw = false;
    this.lastMove = null;
  }

  public getCurrentPlayer(): MancalaPlayer {
    return this.players[this.currentPlayerIndex] ?? this.players[0];
  }

  public isGameOver(): boolean {
    return this.winnerId !== null || this.isDraw;
  }

  public getStoreIndex(playerId: number): number {
    return playerId === 0 ? 6 : 13;
  }

  public isOwnPit(pitIndex: number, playerId: number): boolean {
    return playerId === 0
      ? pitIndex >= 0 && pitIndex <= 5
      : pitIndex >= 7 && pitIndex <= 12;
  }

  public getOppositePit(pitIndex: number): number {
    return 12 - pitIndex;
  }

  public getSideSum(playerId: number): number {
    const start = playerId === 0 ? 0 : 7;
    let sum = 0;
    for (let i = start; i < start + 6; i++) {
      sum += this.pits[i];
    }
    return sum;
  }

  public getScores(): [number, number] {
    return [this.pits[6], this.pits[13]];
  }

  public canSow(pitIndex: number, playerId = this.getCurrentPlayer().id): boolean {
    if (this.isGameOver()) return false;
    if (!this.isOwnPit(pitIndex, playerId)) return false;
    return this.pits[pitIndex] > 0;
  }

  public getLegalMoves(playerId = this.getCurrentPlayer().id): MancalaMoveAction[] {
    if (this.isGameOver()) return [];
    const start = playerId === 0 ? 0 : 7;
    const moves: MancalaMoveAction[] = [];
    for (let p = start; p < start + 6; p++) {
      if (this.pits[p] > 0) {
        moves.push({ type: 'SOW', pitIndex: p });
      }
    }
    return moves;
  }

  private simulateSow(
    pitsArr: number[],
    pitIndex: number,
    playerId: number,
    recordSteps = false
  ): { preview: MancalaMovePreview; steps: MancalaAnimStep[] } | null {
    if (!this.isOwnPit(pitIndex, playerId) || pitsArr[pitIndex] <= 0) {
      return null;
    }

    const ownStore = this.getStoreIndex(playerId);
    const oppStore = this.getStoreIndex(1 - playerId);
    const visitedPits: number[] = [];
    const steps: MancalaAnimStep[] = [];
    const initialPicked = pitsArr[pitIndex];

    let stones = initialPicked;
    pitsArr[pitIndex] = 0;
    if (recordSteps) {
      steps.push({
        type: 'PICKUP',
        pit: pitIndex,
        count: stones,
        pitsAfter: [...pitsArr],
        relay: false,
      });
    }
    let cursor = pitIndex;
    let lastDropPit = pitIndex;
    let relayCount = 0;

    while (true) {
      while (stones > 0) {
        cursor = (cursor + 1) % 14;
        if (cursor === oppStore) continue;
        pitsArr[cursor] += 1;
        stones -= 1;
        visitedPits.push(cursor);
        if (recordSteps) {
          steps.push({
            type: 'DROP',
            fromPit: lastDropPit,
            toPit: cursor,
            remainingInHand: stones,
            pitsAfter: [...pitsArr],
          });
        }
        lastDropPit = cursor;
      }

      if (
        this.config.ruleVariant === 'avalanche' &&
        cursor !== ownStore &&
        pitsArr[cursor] > 1 &&
        relayCount < 200
      ) {
        stones = pitsArr[cursor];
        pitsArr[cursor] = 0;
        relayCount += 1;
        if (recordSteps) {
          steps.push({
            type: 'PICKUP',
            pit: cursor,
            count: stones,
            pitsAfter: [...pitsArr],
            relay: true,
          });
        }
        continue;
      }
      break;
    }

    let earnedExtraTurn = false;
    let capturedPit: number | null = null;
    let capturedCount = 0;

    if (cursor === ownStore && this.config.extraTurn) {
      earnedExtraTurn = true;
    } else if (
      this.config.ruleVariant === 'capture' &&
      this.isOwnPit(cursor, playerId) &&
      pitsArr[cursor] === 1
    ) {
      const oppPit = this.getOppositePit(cursor);
      if (pitsArr[oppPit] > 0) {
        capturedCount = pitsArr[oppPit] + 1;
        pitsArr[ownStore] += capturedCount;
        pitsArr[cursor] = 0;
        pitsArr[oppPit] = 0;
        capturedPit = oppPit;
        if (recordSteps) {
          steps.push({
            type: 'CAPTURE',
            fromPit: cursor,
            oppPit,
            toStore: ownStore,
            count: capturedCount,
            pitsAfter: [...pitsArr],
          });
        }
      }
    }

    // Check if either side ran empty
    let s0 = 0;
    for (let i = 0; i <= 5; i++) s0 += pitsArr[i];
    let s1 = 0;
    for (let i = 7; i <= 12; i++) s1 += pitsArr[i];

    if (s0 === 0 || s1 === 0) {
      earnedExtraTurn = false;
    }

    return {
      preview: {
        sourcePit: pitIndex,
        stonesPicked: initialPicked,
        visitedPits,
        landingPit: cursor,
        earnedExtraTurn,
        capturedPit,
        capturedCount,
        relayCount,
      },
      steps,
    };
  }

  public previewMove(
    pitIndex: number,
    playerId = this.getCurrentPlayer().id
  ): MancalaMovePreview | null {
    if (this.isGameOver()) return null;
    const scratch = [...this.pits];
    const sim = this.simulateSow(scratch, pitIndex, playerId, false);
    return sim ? sim.preview : null;
  }

  public applyMove(action: MancalaMoveAction): {
    ok: boolean;
    preview?: MancalaMovePreview;
    pitsBefore?: number[];
    steps?: MancalaAnimStep[];
    error?: string;
  } {
    if (this.isGameOver()) {
      return { ok: false, error: 'Game is already over' };
    }
    if (!action || action.type !== 'SOW') {
      return { ok: false, error: 'Unknown action type' };
    }

    const activeId = this.getCurrentPlayer().id;
    if (!this.canSow(action.pitIndex, activeId)) {
      return { ok: false, error: 'Pit is empty or does not belong to active player' };
    }

    const pitsBefore = [...this.pits];
    const working = [...this.pits];
    const sim = this.simulateSow(working, action.pitIndex, activeId, true);
    if (!sim) {
      return { ok: false, error: 'Failed to sow selected pit' };
    }
    const { preview, steps } = sim;

    this.pits = working;
    this.moveCount += 1;
    this.turnNumber = this.moveCount + 1;

    const s0 = this.getSideSum(0);
    const s1 = this.getSideSum(1);
    if (s0 === 0 || s1 === 0) {
      const sweptAny = s0 > 0 || s1 > 0;
      // Sweep all remaining side stones into each owner's store
      for (let i = 0; i <= 5; i++) {
        this.pits[6] += this.pits[i];
        this.pits[i] = 0;
      }
      for (let i = 7; i <= 12; i++) {
        this.pits[13] += this.pits[i];
        this.pits[i] = 0;
      }
      if (sweptAny) {
        steps.push({ type: 'SWEEP', pitsAfter: [...this.pits] });
      }
      const [score0, score1] = this.getScores();
      if (score0 === score1) {
        this.isDraw = true;
      } else {
        this.winnerId = score0 > score1 ? 0 : 1;
      }
      preview.earnedExtraTurn = false;
    } else if (!preview.earnedExtraTurn) {
      this.currentPlayerIndex = 1 - activeId;
    }

    this.lastMove = {
      ...preview,
      playerId: activeId,
      moveIndex: this.moveCount,
    };

    return { ok: true, preview, pitsBefore, steps };
  }

  public computeStateHash(): string {
    const payload = JSON.stringify({
      cfg: [
        this.config.stonesPerPit,
        this.config.ruleVariant,
        this.config.extraTurn ? 1 : 0,
      ],
      pits: this.pits,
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

  public clone(): MancalaEngine {
    const copy = new MancalaEngine(
      this.players.map((p) => ({ ...p })),
      this.config,
      this.currentPlayerIndex
    );
    copy.pits = [...this.pits];
    copy.turnNumber = this.turnNumber;
    copy.moveCount = this.moveCount;
    copy.winnerId = this.winnerId;
    copy.isDraw = this.isDraw;
    copy.lastMove = this.lastMove
      ? {
          ...this.lastMove,
          visitedPits: [...this.lastMove.visitedPits],
        }
      : null;
    return copy;
  }
}

export function buildPlayersFromUniversalSlots(slots: UniversalPlayerSlot[]): MancalaPlayer[] {
  return slots.slice(0, 2).map((slot, idx) => ({
    id: idx,
    name: slot.name || `Player ${idx + 1}`,
    color: slot.color,
    isAI: Boolean(slot.isAI),
    aiDifficulty: slot.aiDifficulty || 'medium',
    ownerPeerId: slot.ownerPeerId,
  }));
}

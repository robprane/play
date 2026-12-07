import { UniversalSaveRecord } from '../../../platform/types';
import { GomokuConfig, normalizeGomokuConfig } from '../config';
import {
  GomokuEngine,
  GomokuMoveAction,
  buildPlayersFromUniversalSlots,
} from './GomokuEngine';

export function createEngineFromSave(
  save: UniversalSaveRecord<GomokuMoveAction, GomokuConfig>
): GomokuEngine {
  const players = buildPlayersFromUniversalSlots(save.playersConfig);
  const cfg = normalizeGomokuConfig(save.gameConfig);
  return new GomokuEngine(players, cfg, save.startingPlayerIndex ?? 0);
}

export function verifyAndReconstructGomokuSession(
  save: UniversalSaveRecord<GomokuMoveAction, GomokuConfig>
): { valid: boolean; engine: GomokuEngine | null; error?: string } {
  try {
    const engine = createEngineFromSave(save);
    for (let i = 0; i < save.moveHistory.length; i++) {
      const recorded = save.moveHistory[i];
      if (recorded.playerId !== engine.getCurrentPlayer().id) {
        return {
          valid: false,
          engine: null,
          error: `Move #${i + 1} player mismatch.`,
        };
      }
      const res = engine.applyMove(recorded.action);
      if (!res.ok) {
        return {
          valid: false,
          engine: null,
          error: res.error || `Illegal move #${i + 1}`,
        };
      }
      if (recorded.stateHash && engine.computeStateHash() !== recorded.stateHash) {
        return {
          valid: false,
          engine: null,
          error: `State hash mismatch at move #${i + 1}.`,
        };
      }
    }
    return { valid: true, engine };
  } catch (err) {
    return {
      valid: false,
      engine: null,
      error: err instanceof Error ? err.message : 'Failed to reconstruct Gomoku session',
    };
  }
}

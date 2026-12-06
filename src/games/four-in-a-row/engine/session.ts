import { UniversalSaveRecord } from '../../../platform/types';
import { FourInARowConfig, normalizeFourInARowConfig } from '../config';
import {
  FourInARowEngine,
  FourInARowMoveAction,
  buildPlayersFromUniversalSlots,
} from './FourInARowEngine';

export function createEngineFromSave(
  save: UniversalSaveRecord<FourInARowMoveAction, FourInARowConfig>
): FourInARowEngine {
  const players = buildPlayersFromUniversalSlots(save.playersConfig);
  const cfg = normalizeFourInARowConfig(save.gameConfig);
  return new FourInARowEngine(players, cfg, save.startingPlayerIndex ?? 0);
}

export function verifyAndReconstructFourInARowSession(
  save: UniversalSaveRecord<FourInARowMoveAction, FourInARowConfig>
): { valid: boolean; engine: FourInARowEngine | null; error?: string } {
  try {
    const engine = createEngineFromSave(save);
    for (let i = 0; i < save.moveHistory.length; i++) {
      const recorded = save.moveHistory[i];
      if (recorded.playerId !== engine.getCurrentPlayer().id) {
        return {
          valid: false,
          engine: null,
          error: `Move #${i + 1} player mismatch (expected ${engine.getCurrentPlayer().id}, got ${recorded.playerId}).`,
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
      if (recorded.stateHash) {
        const localHash = engine.computeStateHash();
        if (localHash !== recorded.stateHash) {
          return {
            valid: false,
            engine: null,
            error: `State hash mismatch at move #${i + 1}.`,
          };
        }
      }
    }
    return { valid: true, engine };
  } catch (err) {
    return {
      valid: false,
      engine: null,
      error: err instanceof Error ? err.message : 'Failed to reconstruct Four-in-a-Row session',
    };
  }
}

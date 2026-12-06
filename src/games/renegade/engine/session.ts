import { UniversalSaveRecord } from '../../../platform/types';
import { RenegadeConfig, normalizeRenegadeConfig } from '../config';
import {
  RenegadeEngine,
  RenegadeMoveAction,
  buildPlayersFromUniversalSlots,
} from './RenegadeEngine';

export function createEngineFromSave(
  save: UniversalSaveRecord<RenegadeMoveAction, RenegadeConfig>
): RenegadeEngine {
  const players = buildPlayersFromUniversalSlots(save.playersConfig);
  const cfg = normalizeRenegadeConfig(save.gameConfig);
  return new RenegadeEngine(players, cfg, save.startingPlayerIndex ?? 0);
}

export function verifyAndReconstructRenegadeSession(
  save: UniversalSaveRecord<RenegadeMoveAction, RenegadeConfig>
): { valid: boolean; engine: RenegadeEngine | null; error?: string } {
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
      error: err instanceof Error ? err.message : 'Failed to reconstruct Renegade session',
    };
  }
}

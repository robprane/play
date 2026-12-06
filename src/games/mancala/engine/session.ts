import { UniversalSaveRecord } from '../../../platform/types';
import { MancalaConfig, normalizeMancalaConfig } from '../config';
import {
  MancalaEngine,
  MancalaMoveAction,
  buildPlayersFromUniversalSlots,
} from './MancalaEngine';

export function createEngineFromSave(
  save: UniversalSaveRecord<MancalaMoveAction, MancalaConfig>
): MancalaEngine {
  const players = buildPlayersFromUniversalSlots(save.playersConfig);
  const cfg = normalizeMancalaConfig(save.gameConfig);
  return new MancalaEngine(players, cfg, save.startingPlayerIndex ?? 0);
}

export function verifyAndReconstructMancalaSession(
  save: UniversalSaveRecord<MancalaMoveAction, MancalaConfig>
): { valid: boolean; engine: MancalaEngine | null; error?: string } {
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
      error: err instanceof Error ? err.message : 'Failed to reconstruct Mancala session',
    };
  }
}

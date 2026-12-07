import { UniversalSaveRecord } from '../../../platform/types';
import { NineMensMorrisConfig, normalizeNineMensMorrisConfig } from '../config';
import {
  NineMensMorrisEngine,
  NineMensMorrisMoveAction,
  buildPlayersFromUniversalSlots,
} from './NineMensMorrisEngine';

export function createEngineFromSave(
  save: UniversalSaveRecord<NineMensMorrisMoveAction, NineMensMorrisConfig>
): NineMensMorrisEngine {
  const players = buildPlayersFromUniversalSlots(save.playersConfig);
  const cfg = normalizeNineMensMorrisConfig(save.gameConfig);
  return new NineMensMorrisEngine(players, cfg, save.startingPlayerIndex ?? 0);
}

export function verifyAndReconstructNineMensMorrisSession(
  save: UniversalSaveRecord<NineMensMorrisMoveAction, NineMensMorrisConfig>
): { valid: boolean; engine: NineMensMorrisEngine | null; error?: string } {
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
      error:
        err instanceof Error ? err.message : "Failed to reconstruct Nine Men's Morris session",
    };
  }
}

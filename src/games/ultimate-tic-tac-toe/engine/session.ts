import { UniversalSaveRecord } from '../../../platform/types';
import { UltimateTTTConfig, normalizeUltimateTTTConfig } from '../config';
import {
  UltimateTTTEngine,
  UltimateTTTMoveAction,
  buildPlayersFromUniversalSlots,
} from './UltimateTTTEngine';

export function createEngineFromSave(
  save: UniversalSaveRecord<UltimateTTTMoveAction, UltimateTTTConfig>
): UltimateTTTEngine {
  const players = buildPlayersFromUniversalSlots(save.playersConfig);
  const cfg = normalizeUltimateTTTConfig(save.gameConfig);
  return new UltimateTTTEngine(players, cfg, save.startingPlayerIndex ?? 0);
}

export function verifyAndReconstructUltimateTTTSession(
  save: UniversalSaveRecord<UltimateTTTMoveAction, UltimateTTTConfig>
): { valid: boolean; engine: UltimateTTTEngine | null; error?: string } {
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
      error: err instanceof Error ? err.message : 'Failed to reconstruct Ultimate Tic-Tac-Toe session',
    };
  }
}

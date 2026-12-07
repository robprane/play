import { GameModule } from './moduleTypes';
import { CARCASSONNE_MODULE } from './carcassonne/module';
import { FOUR_IN_A_ROW_MODULE } from './four-in-a-row/module';
import { GOMOKU_MODULE } from './gomoku/module';
import { HEX_MODULE } from './hex/module';
import { MANCALA_MODULE } from './mancala/module';
import { NINE_MENS_MORRIS_MODULE } from './nine-mens-morris/module';
import { RENEGADE_MODULE } from './renegade/module';
import { ULTIMATE_TTT_MODULE } from './ultimate-tic-tac-toe/module';
import {
  ACTIVE_GAME_MANIFESTS,
  ALL_GAME_MANIFESTS,
  getGameManifest,
} from './manifests';

export { ACTIVE_GAME_MANIFESTS, ALL_GAME_MANIFESTS, getGameManifest };
export type { GameModule, GameSetupOptionsProps, UniversalGameViewProps } from './moduleTypes';

export const GAME_MODULES: GameModule[] = [
  CARCASSONNE_MODULE as GameModule<unknown, unknown>,
  FOUR_IN_A_ROW_MODULE as GameModule<unknown, unknown>,
  RENEGADE_MODULE as GameModule<unknown, unknown>,
  MANCALA_MODULE as GameModule<unknown, unknown>,
  ULTIMATE_TTT_MODULE as GameModule<unknown, unknown>,
  GOMOKU_MODULE as GameModule<unknown, unknown>,
  HEX_MODULE as GameModule<unknown, unknown>,
  NINE_MENS_MORRIS_MODULE as GameModule<unknown, unknown>,
];

export function getGameModule(gameId: string): GameModule | undefined {
  return GAME_MODULES.find((mod) => mod.manifest.id === gameId);
}

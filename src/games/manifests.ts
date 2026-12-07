import { GameManifest } from '../platform/types';
import { CARCASSONNE_MANIFEST } from './carcassonne/config';
import { FOUR_IN_A_ROW_MANIFEST } from './four-in-a-row/config';
import { GOMOKU_MANIFEST } from './gomoku/config';
import { HEX_MANIFEST } from './hex/config';
import { MANCALA_MANIFEST } from './mancala/config';
import { NINE_MENS_MORRIS_MANIFEST } from './nine-mens-morris/config';
import { RENEGADE_MANIFEST } from './renegade/config';
import { ULTIMATE_TTT_MANIFEST } from './ultimate-tic-tac-toe/config';

export const ALL_GAME_MANIFESTS: GameManifest<unknown>[] = [
  CARCASSONNE_MANIFEST as GameManifest<unknown>,
  FOUR_IN_A_ROW_MANIFEST as GameManifest<unknown>,
  RENEGADE_MANIFEST as GameManifest<unknown>,
  MANCALA_MANIFEST as GameManifest<unknown>,
  ULTIMATE_TTT_MANIFEST as GameManifest<unknown>,
  GOMOKU_MANIFEST as GameManifest<unknown>,
  HEX_MANIFEST as GameManifest<unknown>,
  NINE_MENS_MORRIS_MANIFEST as GameManifest<unknown>,
];

export const ACTIVE_GAME_MANIFESTS: GameManifest<unknown>[] = ALL_GAME_MANIFESTS.filter(
  (g) => g.enabled && g.status === 'playable'
);

export function getGameManifest(gameId: string): GameManifest<unknown> | undefined {
  return ALL_GAME_MANIFESTS.find((g) => g.id === gameId);
}

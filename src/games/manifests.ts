import { GameManifest } from '../platform/types';
import { CARCASSONNE_MANIFEST } from './carcassonne/config';

const STANDARD_2P_MODES = [
  {
    id: 'solo-ai' as const,
    label: 'Solo vs AI',
    description: 'Easy, Medium & Master AI',
    enabled: true,
    transport: 'local' as const,
  },
  {
    id: 'local' as const,
    label: 'Pass & Play',
    description: 'Duel on one device',
    enabled: true,
    transport: 'local' as const,
  },
  {
    id: 'online-room' as const,
    label: 'Online Room',
    description: '2 players + spectators',
    enabled: true,
    transport: 'webrtc' as const,
  },
  {
    id: 'ranked' as const,
    label: 'Ranked',
    description: 'Server rating league',
    enabled: false,
    transport: 'server' as const,
    ranked: true,
  },
];

export const MANCALA_MANIFEST: GameManifest<{ stonesPerPit: 3 | 4 | 5 }> = {
  id: 'mancala',
  title: 'Mancala',
  subtitle: 'Pit & Capture Strategy',
  shortDescription: 'Sow stones across pits for extra turns and captures.',
  enabled: false,
  status: 'coming-soon',
  releaseStage: 2,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#f59e0b',
  themeClass: 'game-theme-mancala',
  defaultConfig: { stonesPerPit: 4 },
  modes: STANDARD_2P_MODES,
};

export const FOUR_IN_A_ROW_MANIFEST: GameManifest<{ width: 7; height: 6 }> = {
  id: 'four-in-a-row',
  title: 'Four-in-a-Row',
  subtitle: '7×6 Vertical Duel',
  shortDescription: 'Drop discs into columns and align four before your opponent.',
  enabled: false,
  status: 'coming-soon',
  releaseStage: 2,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#38bdf8',
  themeClass: 'game-theme-four-in-a-row',
  defaultConfig: { width: 7, height: 6 },
  modes: STANDARD_2P_MODES,
};

export const RENEGADE_MANIFEST: GameManifest<{ boardSize: 8 }> = {
  id: 'renegade',
  title: 'Renegade',
  subtitle: '8×8 Flip & Capture',
  shortDescription: 'Flank opponent discs on an 8×8 board to flip entire lines.',
  enabled: false,
  status: 'coming-soon',
  releaseStage: 2,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#22c55e',
  themeClass: 'game-theme-renegade',
  defaultConfig: { boardSize: 8 },
  modes: STANDARD_2P_MODES,
};

export const NINE_MENS_MORRIS_MANIFEST: GameManifest<{ allowFlying: boolean }> = {
  id: 'nine-mens-morris',
  title: "Nine Men's Morris",
  subtitle: 'Three-Phase Mill Strategy',
  shortDescription: 'Form mills to remove rival pieces across three tactical phases.',
  enabled: false,
  status: 'coming-soon',
  releaseStage: 3,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#a78bfa',
  themeClass: 'game-theme-nine-mens-morris',
  defaultConfig: { allowFlying: true },
  modes: STANDARD_2P_MODES,
};

export const GOMOKU_MANIFEST: GameManifest<{ boardSize: 15 | 19; exactFive: boolean }> = {
  id: 'gomoku',
  title: 'Gomoku',
  subtitle: 'Five in a Row',
  shortDescription: 'Connect five stones in an unbroken line on a 15×15 grid.',
  enabled: false,
  status: 'coming-soon',
  releaseStage: 3,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#f43f5e',
  themeClass: 'game-theme-gomoku',
  defaultConfig: { boardSize: 15, exactFive: false },
  modes: STANDARD_2P_MODES,
};

export const HEX_MANIFEST: GameManifest<{ boardSize: 7 | 9 | 11; swapRule: boolean }> = {
  id: 'hex',
  title: 'Hex',
  subtitle: 'Connection Strategy',
  shortDescription: 'Link opposite board edges first across a hex diamond.',
  enabled: false,
  status: 'coming-soon',
  releaseStage: 3,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#06b6d4',
  themeClass: 'game-theme-hex',
  defaultConfig: { boardSize: 11, swapRule: true },
  modes: STANDARD_2P_MODES,
};

export const ALL_GAME_MANIFESTS: GameManifest<unknown>[] = [
  CARCASSONNE_MANIFEST as GameManifest<unknown>,
  FOUR_IN_A_ROW_MANIFEST as GameManifest<unknown>,
  RENEGADE_MANIFEST as GameManifest<unknown>,
  MANCALA_MANIFEST as GameManifest<unknown>,
  NINE_MENS_MORRIS_MANIFEST as GameManifest<unknown>,
  GOMOKU_MANIFEST as GameManifest<unknown>,
  HEX_MANIFEST as GameManifest<unknown>,
];

export const ACTIVE_GAME_MANIFESTS: GameManifest<unknown>[] = ALL_GAME_MANIFESTS.filter(
  (g) => g.enabled && g.status === 'playable'
);

export function getGameManifest(gameId: string): GameManifest<unknown> | undefined {
  return ALL_GAME_MANIFESTS.find((g) => g.id === gameId);
}

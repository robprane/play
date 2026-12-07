import { GameManifest } from '../platform/types';
import { CARCASSONNE_MANIFEST } from './carcassonne/config';
import { FOUR_IN_A_ROW_MANIFEST } from './four-in-a-row/config';
import { MANCALA_MANIFEST } from './mancala/config';
import { RENEGADE_MANIFEST } from './renegade/config';

const STANDARD_2P_MODES = [
  {
    id: 'solo-ai' as const,
    label: { en: 'Solo vs AI', ru: 'Против ИИ' },
    description: { en: 'Easy, Medium & Master AI', ru: 'ИИ: Лёгкий, Средний и Мастер' },
    enabled: true,
    transport: 'local' as const,
  },
  {
    id: 'local' as const,
    label: { en: 'Pass & Play', ru: 'На одном экране' },
    description: { en: 'Duel on one device', ru: 'Дуэль на одном устройстве' },
    enabled: true,
    transport: 'local' as const,
  },
  {
    id: 'online-room' as const,
    label: { en: 'Online Room', ru: 'Онлайн-комната' },
    description: { en: '2 players + spectators', ru: '2 игрока + зрители' },
    enabled: true,
    transport: 'webrtc' as const,
  },
  {
    id: 'ranked' as const,
    label: { en: 'Ranked', ru: 'Рейтинг' },
    description: { en: 'Server rating league', ru: 'Рейтинговая лига' },
    enabled: false,
    transport: 'server' as const,
    ranked: true,
  },
];

export const NINE_MENS_MORRIS_MANIFEST: GameManifest<{ allowFlying: boolean }> = {
  id: 'nine-mens-morris',
  title: { en: "Nine Men's Morris", ru: 'Мельница' },
  subtitle: { en: 'Three-Phase Mill Strategy', ru: 'Стратегия трёх фаз' },
  shortDescription: {
    en: 'Form mills to remove rival pieces across three tactical phases.',
    ru: 'Выстраивайте мельницы и снимайте фишки соперника в трёх фазах игры.',
  },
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
  title: { en: 'Gomoku', ru: 'Гомоку' },
  subtitle: { en: 'Five in a Row', ru: 'Пять в ряд' },
  shortDescription: {
    en: 'Connect five stones in an unbroken line on a 15×15 grid.',
    ru: 'Выстройте пять камней в непрерывную линию на сетке 15×15.',
  },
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
  title: { en: 'Hex', ru: 'Гекс' },
  subtitle: { en: 'Connection Strategy', ru: 'Соединение сторон' },
  shortDescription: {
    en: 'Link opposite board edges first across a hex diamond.',
    ru: 'Соедините противоположные края гексагонального ромба первым.',
  },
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

export const ULTIMATE_TIC_TAC_TOE_MANIFEST: GameManifest<{ allowFreeChoiceOnWon: boolean }> = {
  id: 'ultimate-tic-tac-toe',
  title: { en: 'Ultimate Tic-Tac-Toe', ru: 'Мега крестики-нолики' },
  subtitle: { en: 'Meta 9-Board Strategy', ru: 'Стратегия на 9 полях' },
  shortDescription: {
    en: 'Win three 3×3 sub-boards in a row while each move dictates where your opponent plays next.',
    ru: 'Выиграйте три мини-поля 3×3 в ряд — каждый ход задаёт поле для следующего хода соперника.',
  },
  enabled: false,
  status: 'coming-soon',
  releaseStage: 3,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#8b5cf6',
  themeClass: 'game-theme-ultimate-tic-tac-toe',
  defaultConfig: { allowFreeChoiceOnWon: true },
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
  ULTIMATE_TIC_TAC_TOE_MANIFEST as GameManifest<unknown>,
];

export const ACTIVE_GAME_MANIFESTS: GameManifest<unknown>[] = ALL_GAME_MANIFESTS.filter(
  (g) => g.enabled && g.status === 'playable'
);

export function getGameManifest(gameId: string): GameManifest<unknown> | undefined {
  return ALL_GAME_MANIFESTS.find((g) => g.id === gameId);
}

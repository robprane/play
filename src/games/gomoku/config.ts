import { GameManifest } from '../../platform/types';

export type GomokuBoardSize = 11 | 15 | 19;

export interface GomokuConfig {
  boardSize: GomokuBoardSize;
  exactFive: boolean;
}

export const DEFAULT_GOMOKU_CONFIG: GomokuConfig = {
  boardSize: 15,
  exactFive: false,
};

export function normalizeGomokuConfig(
  raw: Partial<GomokuConfig> | null | undefined
): GomokuConfig {
  const boardSize: GomokuBoardSize =
    raw?.boardSize === 11 || raw?.boardSize === 19 ? raw.boardSize : 15;
  return {
    boardSize,
    exactFive: Boolean(raw?.exactFive),
  };
}

export const GOMOKU_MANIFEST: GameManifest<GomokuConfig> = {
  id: 'gomoku',
  title: { en: 'Gomoku', ru: 'Гомоку' },
  subtitle: { en: 'Five in a Row', ru: 'Пять в ряд' },
  shortDescription: {
    en: 'Connect five stones in an unbroken line on a traditional goban.',
    ru: 'Выстройте пять камней в непрерывный ряд на доске гобан.',
  },
  enabled: true,
  status: 'playable',
  releaseStage: 3,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#f43f5e',
  themeClass: 'game-theme-gomoku',
  shellThemeClass: 'game-theme-gomoku-shell',
  backdropClass: 'game-backdrop-gomoku',
  musicUrl: 'synth:zen',
  defaultConfig: DEFAULT_GOMOKU_CONFIG,
  modes: [
    {
      id: 'solo-ai',
      label: { en: 'Solo vs AI', ru: 'Против ИИ' },
      description: { en: 'Easy, Medium & Master AI', ru: 'ИИ: Лёгкий, Средний и Мастер' },
      enabled: true,
      transport: 'local',
    },
    {
      id: 'local',
      label: { en: 'Pass & Play', ru: 'На одном экране' },
      description: { en: 'Duel on one device', ru: 'Дуэль на одном устройстве' },
      enabled: true,
      transport: 'local',
    },
    {
      id: 'online-room',
      label: { en: 'Online Room', ru: 'Онлайн-комната' },
      description: { en: '2 players + spectators', ru: '2 игрока + зрители' },
      enabled: true,
      transport: 'webrtc',
    },
    {
      id: 'ranked',
      label: { en: 'Ranked', ru: 'Рейтинг' },
      description: { en: 'Server rating league', ru: 'Рейтинговая лига' },
      enabled: false,
      transport: 'server',
      ranked: true,
    },
  ],
};

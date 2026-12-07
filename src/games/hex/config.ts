import { GameManifest } from '../../platform/types';

export type HexBoardSize = 7 | 9 | 11;

export interface HexConfig {
  boardSize: HexBoardSize;
  swapRule: boolean;
}

export const DEFAULT_HEX_CONFIG: HexConfig = {
  boardSize: 11,
  swapRule: true,
};

export function normalizeHexConfig(raw: Partial<HexConfig> | null | undefined): HexConfig {
  const boardSize: HexBoardSize =
    raw?.boardSize === 7 || raw?.boardSize === 9 ? raw.boardSize : 11;
  return {
    boardSize,
    swapRule: raw?.swapRule === false ? false : true,
  };
}

export const HEX_MANIFEST: GameManifest<HexConfig> = {
  id: 'hex',
  title: { en: 'Hex', ru: 'Гекс' },
  subtitle: { en: 'Connection Strategy', ru: 'Соединение сторон' },
  shortDescription: {
    en: 'Link opposite board edges first across a hex diamond.',
    ru: 'Соедините противоположные края гексагонального ромба первым.',
  },
  enabled: true,
  status: 'playable',
  releaseStage: 3,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#06b6d4',
  themeClass: 'game-theme-hex',
  shellThemeClass: 'game-theme-hex-shell',
  backdropClass: 'game-backdrop-hex',
  musicUrl: 'synth:prism',
  defaultConfig: DEFAULT_HEX_CONFIG,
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

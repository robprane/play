import { GameManifest } from '../../platform/types';

export type RenegadeBoardSize = 6 | 8 | 10;
export type RenegadeOpeningLayout = 'cross' | 'parallel';

export interface RenegadeConfig {
  boardSize: RenegadeBoardSize;
  openingLayout: RenegadeOpeningLayout;
  misere: boolean;
}

export const DEFAULT_RENEGADE_CONFIG: RenegadeConfig = {
  boardSize: 8,
  openingLayout: 'cross',
  misere: false,
};

export function normalizeRenegadeConfig(
  raw: Partial<RenegadeConfig> | null | undefined
): RenegadeConfig {
  const boardSize: RenegadeBoardSize =
    raw?.boardSize === 6 || raw?.boardSize === 10 ? raw.boardSize : 8;
  const openingLayout: RenegadeOpeningLayout =
    raw?.openingLayout === 'parallel' ? 'parallel' : 'cross';
  const misere = Boolean(raw?.misere);
  return {
    boardSize,
    openingLayout,
    misere,
  };
}

export const RENEGADE_MANIFEST: GameManifest<RenegadeConfig> = {
  id: 'renegade',
  title: { en: 'Renegade', ru: 'Реверси' },
  subtitle: { en: 'Flip & Capture Strategy', ru: 'Захват линий' },
  shortDescription: {
    en: 'Flank opponent discs on the board to flip entire lines.',
    ru: 'Окружайте фишки соперника на доске, чтобы переворачивать целые линии.',
  },
  enabled: true,
  status: 'playable',
  releaseStage: 2,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#22c55e',
  themeClass: 'game-theme-renegade',
  shellThemeClass: 'game-theme-renegade-shell',
  backdropClass: 'game-backdrop-renegade',
  musicUrl: 'synth:emerald',
  defaultConfig: DEFAULT_RENEGADE_CONFIG,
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

import { GameManifest } from '../../platform/types';

export interface FourInARowConfig {
  width: 7 | 8 | 9;
  height: 6 | 7;
  connectLength: 4 | 5;
  popOut: boolean;
}

export const DEFAULT_FOUR_IN_A_ROW_CONFIG: FourInARowConfig = {
  width: 7,
  height: 6,
  connectLength: 4,
  popOut: false,
};

export function normalizeFourInARowConfig(
  raw: Partial<FourInARowConfig> | null | undefined
): FourInARowConfig {
  const w = raw?.width === 8 || raw?.width === 9 ? raw.width : 7;
  const h = raw?.height === 7 ? 7 : 6;
  const connectLength = raw?.connectLength === 5 ? 5 : 4;
  const popOut = Boolean(raw?.popOut);
  return {
    width: w,
    height: h,
    connectLength,
    popOut,
  };
}

export const FOUR_IN_A_ROW_MANIFEST: GameManifest<FourInARowConfig> = {
  id: 'four-in-a-row',
  title: { en: 'Four-in-a-Row', ru: 'Четыре в ряд' },
  subtitle: { en: 'Vertical Connection Duel', ru: 'Вертикальная дуэль' },
  shortDescription: {
    en: 'Drop discs into columns and align four before your opponent.',
    ru: 'Бросайте фишки в столбцы и соберите линию раньше соперника.',
  },
  enabled: true,
  status: 'playable',
  releaseStage: 2,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#38bdf8',
  themeClass: 'game-theme-four-in-a-row',
  shellThemeClass: 'game-theme-four-in-a-row-shell',
  backdropClass: 'game-backdrop-four-in-a-row',
  musicUrl: 'synth:coastal',
  defaultConfig: DEFAULT_FOUR_IN_A_ROW_CONFIG,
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

import { GameManifest } from '../../platform/types';

export interface NineMensMorrisConfig {
  allowFlying: boolean;
  allowDiagonals: boolean;
}

export const DEFAULT_NINE_MENS_MORRIS_CONFIG: NineMensMorrisConfig = {
  allowFlying: true,
  allowDiagonals: false,
};

export function normalizeNineMensMorrisConfig(
  raw: Partial<NineMensMorrisConfig> | null | undefined
): NineMensMorrisConfig {
  return {
    allowFlying: raw?.allowFlying === false ? false : true,
    allowDiagonals: Boolean(raw?.allowDiagonals),
  };
}

export const NINE_MENS_MORRIS_MANIFEST: GameManifest<NineMensMorrisConfig> = {
  id: 'nine-mens-morris',
  title: { en: "Nine Men's Morris", ru: 'Мельница' },
  subtitle: { en: 'Three-Phase Mill Strategy', ru: 'Стратегия трёх фаз' },
  shortDescription: {
    en: 'Form mills to remove rival pieces across placing, sliding, and flying phases.',
    ru: 'Выстраивайте мельницы и снимайте фишки соперника в трёх фазах игры.',
  },
  enabled: true,
  status: 'playable',
  releaseStage: 3,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#a78bfa',
  themeClass: 'game-theme-nine-mens-morris',
  shellThemeClass: 'game-theme-nine-mens-morris-shell',
  backdropClass: 'game-backdrop-nine-mens-morris',
  musicUrl: 'synth:velvet',
  defaultConfig: DEFAULT_NINE_MENS_MORRIS_CONFIG,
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

import { GameManifest } from '../../platform/types';

export interface UltimateTTTConfig {
  allowFreeChoiceOnWon: boolean;
  tiebreakBySubBoards: boolean;
}

export const DEFAULT_ULTIMATE_TTT_CONFIG: UltimateTTTConfig = {
  allowFreeChoiceOnWon: true,
  tiebreakBySubBoards: false,
};

export function normalizeUltimateTTTConfig(
  raw: Partial<UltimateTTTConfig> | null | undefined
): UltimateTTTConfig {
  return {
    allowFreeChoiceOnWon: raw?.allowFreeChoiceOnWon === false ? false : true,
    tiebreakBySubBoards: Boolean(raw?.tiebreakBySubBoards),
  };
}

export const ULTIMATE_TTT_MANIFEST: GameManifest<UltimateTTTConfig> = {
  id: 'ultimate-tic-tac-toe',
  title: { en: 'Ultimate Tic-Tac-Toe', ru: 'Мега крестики-нолики' },
  subtitle: { en: 'Meta 9-Board Strategy', ru: 'Стратегия на 9 полях' },
  shortDescription: {
    en: 'Win three 3×3 sub-boards in a row while each move dictates where your opponent plays next.',
    ru: 'Выиграйте три мини-поля 3×3 в ряд — каждый ход задаёт поле для следующего хода соперника.',
  },
  enabled: true,
  status: 'playable',
  releaseStage: 3,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#8b5cf6',
  themeClass: 'game-theme-ultimate-tic-tac-toe',
  shellThemeClass: 'game-theme-ultimate-tic-tac-toe-shell',
  backdropClass: 'game-backdrop-ultimate-tic-tac-toe',
  musicUrl: 'synth:indigo',
  defaultConfig: DEFAULT_ULTIMATE_TTT_CONFIG,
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

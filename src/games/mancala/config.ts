import { GameManifest } from '../../platform/types';

export type MancalaStonesPerPit = 3 | 4 | 5;
export type MancalaRuleVariant = 'capture' | 'avalanche';

export interface MancalaConfig {
  stonesPerPit: MancalaStonesPerPit;
  ruleVariant: MancalaRuleVariant;
  extraTurn: boolean;
}

export const DEFAULT_MANCALA_CONFIG: MancalaConfig = {
  stonesPerPit: 4,
  ruleVariant: 'capture',
  extraTurn: true,
};

export function normalizeMancalaConfig(
  raw: Partial<MancalaConfig> | null | undefined
): MancalaConfig {
  const stonesPerPit: MancalaStonesPerPit =
    raw?.stonesPerPit === 3 || raw?.stonesPerPit === 5 ? raw.stonesPerPit : 4;
  const ruleVariant: MancalaRuleVariant =
    raw?.ruleVariant === 'avalanche' ? 'avalanche' : 'capture';
  const extraTurn = raw?.extraTurn === undefined ? true : Boolean(raw.extraTurn);
  return {
    stonesPerPit,
    ruleVariant,
    extraTurn,
  };
}

export const MANCALA_MANIFEST: GameManifest<MancalaConfig> = {
  id: 'mancala',
  title: { en: 'Mancala', ru: 'Манкала' },
  subtitle: { en: 'Pit & Capture Strategy', ru: 'Лунки и захваты' },
  shortDescription: {
    en: 'Sow stones across pits for extra turns and captures.',
    ru: 'Раскладывайте камни по лункам ради доп. ходов и захватов.',
  },
  enabled: true,
  status: 'playable',
  releaseStage: 2,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#f59e0b',
  themeClass: 'game-theme-mancala',
  shellThemeClass: 'game-theme-mancala-shell',
  backdropClass: 'game-backdrop-mancala',
  musicUrl: 'synth:oasis',
  defaultConfig: DEFAULT_MANCALA_CONFIG,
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

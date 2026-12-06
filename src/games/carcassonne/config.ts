import { GameManifest } from '../../platform/types';
import { CARCASSONNE_MUSIC_URL } from './audio';

export enum DeckName {
  Basic = 'Basic',
  DoubleBasic = 'DoubleBasic',
  River = 'River',
  TavernsAndCathedrals = 'TavernsAndCathedrals',
  TradersAndBuilders = 'TradersAndBuilders',
  CropCircles = 'CropCircles',
  Festival = 'Festival',
}

export interface DeckFollowerSettings {
  [DeckName.Basic]: number | null;
  [DeckName.TavernsAndCathedrals]: number | null;
  [DeckName.TradersAndBuilders]: number | null;
}

export interface CarcassonneGameConfig {
  enabledDecks: DeckName[];
  followerSettings: DeckFollowerSettings;
}

export const DEFAULT_CARCASSONNE_CONFIG: CarcassonneGameConfig = {
  enabledDecks: [DeckName.Basic],
  followerSettings: {
    [DeckName.Basic]: null,
    [DeckName.TavernsAndCathedrals]: null,
    [DeckName.TradersAndBuilders]: null,
  },
};

export const CARCASSONNE_MANIFEST: GameManifest<CarcassonneGameConfig> = {
  id: 'carcassonne',
  title: { en: 'Carcassonne', ru: 'Каркассон' },
  subtitle: { en: 'Base + 5 Expansions', ru: 'База + 5 дополнений' },
  shortDescription: {
    en: 'Tile-laying territory strategy with cities, roads, fields, and expansions.',
    ru: 'Тактическая игра с тайлами: города, дороги, поля, монастыри и дополнения.',
  },
  enabled: true,
  status: 'playable',
  releaseStage: 1,
  minPlayers: 2,
  maxPlayers: 6,
  ratingSupported: false,
  boardCoordSpace: 'world',
  coverImage: '/game-assets/carcassonne/Content/Images/cards_xl/cards_xpak/03.png',
  accentHex: '#f59e0b',
  themeClass: 'game-theme-carcassonne',
  shellThemeClass: 'game-theme-carcassonne-shell',
  backdropClass: 'game-backdrop-carcassonne',
  musicUrl: CARCASSONNE_MUSIC_URL,
  defaultConfig: DEFAULT_CARCASSONNE_CONFIG,
  modes: [
    {
      id: 'solo-ai',
      label: { en: 'Solo vs AI', ru: 'Против ИИ' },
      description: { en: '1–5 AI opponents', ru: '1–5 соперников ИИ' },
      enabled: true,
      transport: 'local',
    },
    {
      id: 'local',
      label: { en: 'Pass & Play', ru: 'На одном экране' },
      description: { en: '2–6 players on one screen', ru: '2–6 игроков на одном экране' },
      enabled: true,
      transport: 'local',
    },
    {
      id: 'online-room',
      label: { en: 'Online Room', ru: 'Онлайн-комната' },
      description: { en: '2–6 players via invite link', ru: '2–6 игроков по ссылке' },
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

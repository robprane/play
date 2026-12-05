import { GameManifest } from '../../platform/types';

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
  titleRu: 'Каркассон',
  subtitleEn: 'Carcassonne + 5 Expansions',
  shortDescriptionRu:
    'Классическая настольная стратегия с городами, дорогами, полями, Рекой II, Тавернами и соборами, Купцами, Праздником и Кругами на полях.',
  status: 'playable',
  releaseStage: 1,
  minPlayers: 2,
  maxPlayers: 6,
  ratingSupported: false,
  boardCoordSpace: 'world',
  coverImage: '/assets/Content/Images/cards_xl/cards_xpak/03.png',
  accentHex: '#f59e0b',
  themeClass: 'game-theme-carcassonne',
  defaultConfig: DEFAULT_CARCASSONNE_CONFIG,
  modes: [
    {
      id: 'solo-ai',
      labelRu: 'С ИИ',
      descriptionRu: 'Одиночная партия против 1–5 ботов с разными характерами и уровнем сложности',
      enabled: true,
      transport: 'local',
    },
    {
      id: 'local',
      labelRu: 'Локально',
      descriptionRu: 'На одном экране (Pass & Play) до 6 участников',
      enabled: true,
      transport: 'local',
    },
    {
      id: 'online-room',
      labelRu: 'Онлайн',
      descriptionRu: 'По приглашению в комнату через WebRTC P2P до 6 игроков',
      enabled: true,
      transport: 'webrtc',
    },
    {
      id: 'ranked',
      labelRu: 'Рейтинг',
      descriptionRu: 'Серверная рейтинговая лига (будет доступна после подключения бэкенда)',
      enabled: false,
      transport: 'server',
      ranked: true,
    },
  ],
};

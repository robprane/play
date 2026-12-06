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
  title: 'Carcassonne',
  subtitle: 'Base + 5 Expansions',
  shortDescription: 'Tile-laying territory strategy with cities, roads, fields, and expansions.',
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
      label: 'Solo vs AI',
      description: '1–5 AI opponents',
      enabled: true,
      transport: 'local',
    },
    {
      id: 'local',
      label: 'Pass & Play',
      description: '2–6 players on one screen',
      enabled: true,
      transport: 'local',
    },
    {
      id: 'online-room',
      label: 'Online Room',
      description: '2–6 players via invite link',
      enabled: true,
      transport: 'webrtc',
    },
    {
      id: 'ranked',
      label: 'Ranked',
      description: 'Server rating league',
      enabled: false,
      transport: 'server',
      ranked: true,
    },
  ],
};

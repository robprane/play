import { GameManifest } from '../platform/types';
import { CARCASSONNE_MANIFEST } from './carcassonne/config';

const STANDARD_2P_MODES = [
  {
    id: 'solo-ai' as const,
    labelRu: 'Против ИИ',
    descriptionRu: 'Лёгкий, Средний и Мастер ИИ',
    enabled: true,
    transport: 'local' as const,
  },
  {
    id: 'local' as const,
    labelRu: 'На одном экране',
    descriptionRu: 'Дуэль на одном устройстве',
    enabled: true,
    transport: 'local' as const,
  },
  {
    id: 'online-room' as const,
    labelRu: 'В комнате (P2P)',
    descriptionRu: 'Партия на двоих + режим зрителей для остальных участников комнаты',
    enabled: true,
    transport: 'webrtc' as const,
  },
  {
    id: 'ranked' as const,
    labelRu: 'Рейтинг',
    descriptionRu: 'Серверный рейтинг (в разработке)',
    enabled: false,
    transport: 'server' as const,
    ranked: true,
  },
];

export const MANCALA_MANIFEST: GameManifest<{ stonesPerPit: 3 | 4 | 5 }> = {
  id: 'mancala',
  titleRu: 'Манкала',
  subtitleEn: 'Mancala (Clubhouse Classics)',
  shortDescriptionRu:
    'Древняя тактическая игра с пересыпанием камней по лункам, дополнительными ходами в калах и захватом.',
  status: 'coming-soon',
  releaseStage: 2,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#d97706',
  themeClass: 'game-theme-mancala',
  defaultConfig: { stonesPerPit: 4 },
  modes: STANDARD_2P_MODES,
};

export const FOUR_IN_A_ROW_MANIFEST: GameManifest<{ width: 7; height: 6 }> = {
  id: 'four-in-a-row',
  titleRu: 'Четыре в ряд',
  subtitleEn: 'Four-in-a-Row (Connect 4)',
  shortDescriptionRu:
    'Вертикальная дуэль 7×6: бросайте красные и жёлтые диски и соберите линию из четырёх быстрее соперника.',
  status: 'coming-soon',
  releaseStage: 2,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#38bdf8',
  themeClass: 'game-theme-four-in-a-row',
  defaultConfig: { width: 7, height: 6 },
  modes: STANDARD_2P_MODES,
};

export const RENEGADE_MANIFEST: GameManifest<{ boardSize: 8 }> = {
  id: 'renegade',
  titleRu: 'Ренегат (Реверси)',
  subtitleEn: 'Renegade / Reversi',
  shortDescriptionRu:
    'Захватывайте фишки соперника на зелёном сукне 8×8, окружая их с двух сторон и переворачивая целые линии.',
  status: 'coming-soon',
  releaseStage: 2,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#22c55e',
  themeClass: 'game-theme-renegade',
  defaultConfig: { boardSize: 8 },
  modes: STANDARD_2P_MODES,
};

export const NINE_MENS_MORRIS_MANIFEST: GameManifest<{ allowFlying: boolean }> = {
  id: 'nine-mens-morris',
  titleRu: 'Девять пляшущих человечков',
  subtitleEn: "Nine Men's Morris",
  shortDescriptionRu:
    'Классическая «Мельница» в 3 фазах: выставление, передвижение по узлам и свободный полёт последних фишек.',
  status: 'coming-soon',
  releaseStage: 3,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#a78bfa',
  themeClass: 'game-theme-nine-mens-morris',
  defaultConfig: { allowFlying: true },
  modes: STANDARD_2P_MODES,
};

export const GOMOKU_MANIFEST: GameManifest<{ boardSize: 15 | 19; exactFive: boolean }> = {
  id: 'gomoku',
  titleRu: 'Гомоку',
  subtitleEn: 'Gomoku (Пять в ряд)',
  shortDescriptionRu:
    'Соберите ровно пять чёрных или белых камней подряд по горизонтали, вертикали или диагонали на перекрёстках.',
  status: 'coming-soon',
  releaseStage: 3,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#f43f5e',
  themeClass: 'game-theme-gomoku',
  defaultConfig: { boardSize: 15, exactFive: false },
  modes: STANDARD_2P_MODES,
};

export const HEX_MANIFEST: GameManifest<{ boardSize: 7 | 9 | 11; swapRule: boolean }> = {
  id: 'hex',
  titleRu: 'Гекс',
  subtitleEn: 'Hex',
  shortDescriptionRu:
    'Соедините две противоположные стороны ромбовидной гексагональной доски раньше соперника — ничьих не бывает.',
  status: 'coming-soon',
  releaseStage: 3,
  minPlayers: 2,
  maxPlayers: 2,
  ratingSupported: true,
  boardCoordSpace: 'normalized',
  accentHex: '#06b6d4',
  themeClass: 'game-theme-hex',
  defaultConfig: { boardSize: 11, swapRule: true },
  modes: STANDARD_2P_MODES,
};

export const ALL_GAME_MANIFESTS: GameManifest<unknown>[] = [
  CARCASSONNE_MANIFEST as GameManifest<unknown>,
  FOUR_IN_A_ROW_MANIFEST as GameManifest<unknown>,
  RENEGADE_MANIFEST as GameManifest<unknown>,
  MANCALA_MANIFEST as GameManifest<unknown>,
  NINE_MENS_MORRIS_MANIFEST as GameManifest<unknown>,
  GOMOKU_MANIFEST as GameManifest<unknown>,
  HEX_MANIFEST as GameManifest<unknown>,
];

export function getGameManifest(gameId: string): GameManifest<unknown> | undefined {
  return ALL_GAME_MANIFESTS.find((g) => g.id === gameId);
}

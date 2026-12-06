import { FollowerKind, SegmentType, UIGameColor, UIPlayerDifficulty } from './types';

export function getTileSpriteUrl(tileId: string): string {
  const num = parseInt(tileId, 10);
  if (num >= 0 && num < 100) {
    return `/game-assets/carcassonne/Content/Images/cards_xl/cards_xpak/${tileId.padStart(2, '0')}.png`;
  }
  if (num >= 100 && num < 200) {
    const sub = (num - 100).toString().padStart(2, '0');
    return `/game-assets/carcassonne/Content/Images/cards_xl/cardsriver_xpak/${sub}.png`;
  }
  if (num >= 200 && num < 300) {
    const sub = (num - 200).toString().padStart(2, '0');
    return `/game-assets/carcassonne/Content/Images/cards_xl/cardsext1_xpak/${sub}.png`;
  }
  if (num >= 300 && num < 400) {
    const sub = (num - 300).toString().padStart(2, '0');
    return `/game-assets/carcassonne/Content/Images/cards_xl/cardsext2_xpak/${sub}.png`;
  }
  if (num >= 400 && num < 500) {
    const sub = (num - 400).toString().padStart(2, '0');
    return `/game-assets/carcassonne/Content/Images/cards_xl/cardsext3_xpak/${sub}.png`;
  }
  if (num >= 500 && num < 600) {
    const sub = (num - 500).toString().padStart(2, '0');
    return `/game-assets/carcassonne/Content/Images/cards_xl/cardsext4_xpak/${sub}.png`;
  }
  return `/game-assets/carcassonne/Content/Images/cards_xl/cards_xpak/03.png`;
}

export const COLOR_NAMES_EN: Record<UIGameColor, string> = {
  [UIGameColor.Red]: 'Red',
  [UIGameColor.Green]: 'Green',
  [UIGameColor.Blue]: 'Blue',
  [UIGameColor.Purple]: 'Purple',
  [UIGameColor.Cyan]: 'Cyan',
  [UIGameColor.Yellow]: 'Yellow',
  [UIGameColor.Black]: 'Black',
};

export interface PlayerColorMeta {
  id: UIGameColor;
  name: string;
  hex: string;
  lightHex: string;
  darkHex: string;
  borderSprite: string;
}

export function getPlayerColorMeta(color: number): PlayerColorMeta {
  return (PLAYER_COLORS as Record<number, PlayerColorMeta>)[color] ?? PLAYER_COLORS[UIGameColor.Red];
}

export const PLAYER_COLORS: Record<UIGameColor, PlayerColorMeta> = {
  [UIGameColor.Red]: {
    id: UIGameColor.Red,
    name: 'Red',
    hex: '#dc2626',
    lightHex: '#fca5a5',
    darkHex: '#7f1d1d',
    borderSprite: '/game-assets/carcassonne/Content/Images/cards_xl/cardsoutline_xpak/00_border.png',
  },
  [UIGameColor.Green]: {
    id: UIGameColor.Green,
    name: 'Green',
    hex: '#16a34a',
    lightHex: '#86efac',
    darkHex: '#14532d',
    borderSprite: '/game-assets/carcassonne/Content/Images/cards_xl/cardsoutline_xpak/01_border.png',
  },
  [UIGameColor.Blue]: {
    id: UIGameColor.Blue,
    name: 'Blue',
    hex: '#2563eb',
    lightHex: '#93c5fd',
    darkHex: '#1e3a8a',
    borderSprite: '/game-assets/carcassonne/Content/Images/cards_xl/cardsoutline_xpak/02_border.png',
  },
  [UIGameColor.Purple]: {
    id: UIGameColor.Purple,
    name: 'Purple',
    hex: '#9333ea',
    lightHex: '#d8b4fe',
    darkHex: '#581c87',
    borderSprite: '/game-assets/carcassonne/Content/Images/cards_xl/cardsoutline_xpak/03_border.png',
  },
  [UIGameColor.Cyan]: {
    id: UIGameColor.Cyan,
    name: 'Cyan',
    hex: '#06b6d4',
    lightHex: '#67e8f9',
    darkHex: '#164e63',
    borderSprite: '/game-assets/carcassonne/Content/Images/cards_xl/cardsoutline_xpak/04_border.png',
  },
  [UIGameColor.Yellow]: {
    id: UIGameColor.Yellow,
    name: 'Yellow',
    hex: '#eab308',
    lightHex: '#fde047',
    darkHex: '#713f12',
    borderSprite: '/game-assets/carcassonne/Content/Images/cards_xl/cardsoutline_xpak/05_border.png',
  },
  [UIGameColor.Black]: {
    id: UIGameColor.Black,
    name: 'Black',
    hex: '#334155',
    lightHex: '#cbd5e1',
    darkHex: '#0f172a',
    borderSprite: '/game-assets/carcassonne/Content/Images/cards_xl/cardsoutline_xpak/06_border.png',
  },
};

export function getFollowerSpriteUrl(
  color: UIGameColor,
  kind: FollowerKind,
  segmentType: SegmentType
): string {
  const colorName = COLOR_NAMES_EN[color] || 'Red';
  const suffix = segmentType === SegmentType.FIELD ? '04' : '01';
  if (kind === 'builder') {
    return `/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/Builder${colorName}.png`;
  }
  if (kind === 'pig') {
    return `/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/Trader${colorName}.png`;
  }
  if (kind === 'big') {
    return `/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/followerBig${colorName}${suffix}.png`;
  }
  return `/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/Follower${colorName}${suffix}.png`;
}

export function getFollowerOutlineUrl(kind: FollowerKind, segmentType: SegmentType): string {
  const isField = segmentType === SegmentType.FIELD;
  if (kind === 'builder') {
    return `/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/BuilderOutline01.png`;
  }
  if (kind === 'pig') {
    return `/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/TraderOutline01.png`;
  }
  if (kind === 'big') {
    return isField
      ? `/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/FollowerBigLyingOutline01.png`
      : `/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/FollowerBigOutline01.png`;
  }
  return isField
    ? `/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/FollowerLyingOutline01.png`
    : `/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/FollowerOutline01.png`;
}

export interface AIPersonality {
  id: number;
  key: string;
  name: string;
  title: string;
  description: string;
  difficulty: UIPlayerDifficulty;
  aggro: number;
  portraitLarge: string;
  portraitSmall: string;
  defaultColor: UIGameColor;
  factors: {
    cityFactor: number;
    roadFactor: number;
    cloisterFactor: number;
    fieldFactor: number;
    stealFactor: number;
    helpToleranceFactor: number;
  };
}

export const AI_PERSONALITIES: AIPersonality[] = [
  {
    id: 0,
    key: 'Gregor',
    name: 'Gregor',
    title: 'Gregor the Mild (Easy)',
    description: 'Devout monk favoring quiet cloisters and peaceful tiles.',
    difficulty: UIPlayerDifficulty.LOW,
    aggro: 1,
    portraitLarge: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/gregor.png',
    portraitSmall: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/gregor.png',
    defaultColor: UIGameColor.Yellow,
    factors: { cityFactor: 0.9, roadFactor: 0.9, cloisterFactor: 1.5, fieldFactor: 0.7, stealFactor: 1, helpToleranceFactor: -1 },
  },
  {
    id: 1,
    key: 'Nathalie',
    name: 'Nathalie',
    title: 'Sister Nathalie (Medium)',
    description: 'Ambitious abbess focusing on cloisters and long roads.',
    difficulty: UIPlayerDifficulty.MEDIUM,
    aggro: 1,
    portraitLarge: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/nathalie.png',
    portraitSmall: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/nathalie.png',
    defaultColor: UIGameColor.Cyan,
    factors: { cityFactor: 0.9, roadFactor: 1.1, cloisterFactor: 1.5, fieldFactor: 0.7, stealFactor: 1, helpToleranceFactor: -1 },
  },
  {
    id: 2,
    key: 'Tiburtius',
    name: 'Tiburtius',
    title: 'Abbot Tiburtius (Master)',
    description: 'Calculating strategist mastering cloisters and high-value cities.',
    difficulty: UIPlayerDifficulty.HIGH,
    aggro: 1,
    portraitLarge: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/tiburtius.png',
    portraitSmall: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/tiburtius.png',
    defaultColor: UIGameColor.Purple,
    factors: { cityFactor: 1.1, roadFactor: 0.9, cloisterFactor: 1.5, fieldFactor: 0.7, stealFactor: 1, helpToleranceFactor: -1 },
  },
  {
    id: 3,
    key: 'Markwart',
    name: 'Markwart',
    title: 'Duke Markwart (Easy)',
    description: 'Noble builder eager to fortify sprawling castles.',
    difficulty: UIPlayerDifficulty.LOW,
    aggro: 2,
    portraitLarge: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/markwart.png',
    portraitSmall: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/markwart.png',
    defaultColor: UIGameColor.Blue,
    factors: { cityFactor: 1.5, roadFactor: 0.9, cloisterFactor: 0.9, fieldFactor: 0.7, stealFactor: 1.25, helpToleranceFactor: -1.5 },
  },
  {
    id: 4,
    key: 'Habakuk',
    name: 'Harald',
    title: 'Sir Harald (Medium)',
    description: 'Shrewd knight contesting key cities and trade routes.',
    difficulty: UIPlayerDifficulty.MEDIUM,
    aggro: 2,
    portraitLarge: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/habakuk.png',
    portraitSmall: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/habakuk.png',
    defaultColor: UIGameColor.Red,
    factors: { cityFactor: 1.5, roadFactor: 0.9, cloisterFactor: 1.1, fieldFactor: 0.7, stealFactor: 1.25, helpToleranceFactor: -1.5 },
  },
  {
    id: 5,
    key: 'Ilona',
    name: 'Ilona',
    title: 'Baroness Ilona (Master)',
    description: 'Ruthless tactician fighting relentlessly for mega-cities.',
    difficulty: UIPlayerDifficulty.HIGH,
    aggro: 2,
    portraitLarge: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/ilona.png',
    portraitSmall: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/ilona.png',
    defaultColor: UIGameColor.Blue,
    factors: { cityFactor: 1.5, roadFactor: 1.1, cloisterFactor: 0.9, fieldFactor: 0.7, stealFactor: 1.25, helpToleranceFactor: -1.5 },
  },
  {
    id: 6,
    key: 'Caro',
    name: 'Caroline',
    title: 'Highwaywoman Caroline (Easy)',
    description: 'Bold outlaw staking claims on winding roads.',
    difficulty: UIPlayerDifficulty.LOW,
    aggro: 3,
    portraitLarge: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/caro.png',
    portraitSmall: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/caro.png',
    defaultColor: UIGameColor.Red,
    factors: { cityFactor: 0.9, roadFactor: 1.5, cloisterFactor: 0.9, fieldFactor: 0.7, stealFactor: 1.5, helpToleranceFactor: -2 },
  },
  {
    id: 7,
    key: 'DerGraf',
    name: 'Count Mark',
    title: 'Count Mark (Medium)',
    description: 'Battle-hardened raider hijacking rival roads and cities.',
    difficulty: UIPlayerDifficulty.MEDIUM,
    aggro: 3,
    portraitLarge: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/dergraf.png',
    portraitSmall: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/dergraf.png',
    defaultColor: UIGameColor.Black,
    factors: { cityFactor: 0.9, roadFactor: 1.5, cloisterFactor: 1.1, fieldFactor: 0.7, stealFactor: 1.5, helpToleranceFactor: -2 },
  },
  {
    id: 8,
    key: 'Hildegard',
    name: 'Hildegard',
    title: 'Countess Hildegard (Master)',
    description: 'Fierce brigand leader poaching territories across the map.',
    difficulty: UIPlayerDifficulty.HIGH,
    aggro: 3,
    portraitLarge: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/hildegard.png',
    portraitSmall: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/hildegard.png',
    defaultColor: UIGameColor.Black,
    factors: { cityFactor: 1.1, roadFactor: 1.5, cloisterFactor: 0.9, fieldFactor: 0.7, stealFactor: 1.5, helpToleranceFactor: -2 },
  },
  {
    id: 9,
    key: 'Margot',
    name: 'Margot',
    title: 'Shepherdess Margot (Easy)',
    description: 'Peaceful farmer claiming fertile pastures around cities.',
    difficulty: UIPlayerDifficulty.LOW,
    aggro: 0,
    portraitLarge: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/margot.png',
    portraitSmall: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/margot.png',
    defaultColor: UIGameColor.Green,
    factors: { cityFactor: 0.9, roadFactor: 0.9, cloisterFactor: 0.9, fieldFactor: 1.25, stealFactor: 0.75, helpToleranceFactor: -0.5 },
  },
  {
    id: 10,
    key: 'Lisel',
    name: 'Lisel',
    title: 'Lisel (Medium)',
    description: 'Patient landowner locking down high-value farm networks.',
    difficulty: UIPlayerDifficulty.MEDIUM,
    aggro: 0,
    portraitLarge: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/liesel.png',
    portraitSmall: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/liesel.png',
    defaultColor: UIGameColor.Green,
    factors: { cityFactor: 0.9, roadFactor: 1.1, cloisterFactor: 0.9, fieldFactor: 1.25, stealFactor: 0.75, helpToleranceFactor: -0.5 },
  },
  {
    id: 11,
    key: 'Gottfried',
    name: 'Gottfried',
    title: 'Gottfried the Silent (Master)',
    description: 'Deceptively quiet mastermind dominating late-game fields.',
    difficulty: UIPlayerDifficulty.HIGH,
    aggro: 0,
    portraitLarge: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/gottfried.png',
    portraitSmall: '/game-assets/carcassonne/Content/Images/Outgame/Players_Images/gottfried.png',
    defaultColor: UIGameColor.Yellow,
    factors: { cityFactor: 1.1, roadFactor: 0.9, cloisterFactor: 0.9, fieldFactor: 1.25, stealFactor: 0.75, helpToleranceFactor: -0.5 },
  },
];


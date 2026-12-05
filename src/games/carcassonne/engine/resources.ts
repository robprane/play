import { FollowerKind, SegmentType, UIGameColor, UIPlayerDifficulty } from './types';

export function getTileSpriteUrl(tileId: string): string {
  const num = parseInt(tileId, 10);
  if (num >= 0 && num < 100) {
    return `/assets/Content/Images/cards_xl/cards_xpak/${tileId.padStart(2, '0')}.png`;
  }
  if (num >= 100 && num < 200) {
    const sub = (num - 100).toString().padStart(2, '0');
    return `/assets/Content/Images/cards_xl/cardsriver_xpak/${sub}.png`;
  }
  if (num >= 200 && num < 300) {
    const sub = (num - 200).toString().padStart(2, '0');
    return `/assets/Content/Images/cards_xl/cardsext1_xpak/${sub}.png`;
  }
  if (num >= 300 && num < 400) {
    const sub = (num - 300).toString().padStart(2, '0');
    return `/assets/Content/Images/cards_xl/cardsext2_xpak/${sub}.png`;
  }
  if (num >= 400 && num < 500) {
    const sub = (num - 400).toString().padStart(2, '0');
    return `/assets/Content/Images/cards_xl/cardsext3_xpak/${sub}.png`;
  }
  if (num >= 500 && num < 600) {
    const sub = (num - 500).toString().padStart(2, '0');
    return `/assets/Content/Images/cards_xl/cardsext4_xpak/${sub}.png`;
  }
  return `/assets/Content/Images/cards_xl/cards_xpak/03.png`;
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
  nameRu: string;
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
    nameRu: 'Красный',
    hex: '#dc2626',
    lightHex: '#fca5a5',
    darkHex: '#7f1d1d',
    borderSprite: '/assets/Content/Images/cards_xl/cardsoutline_xpak/00_border.png',
  },
  [UIGameColor.Green]: {
    id: UIGameColor.Green,
    nameRu: 'Зелёный',
    hex: '#16a34a',
    lightHex: '#86efac',
    darkHex: '#14532d',
    borderSprite: '/assets/Content/Images/cards_xl/cardsoutline_xpak/01_border.png',
  },
  [UIGameColor.Blue]: {
    id: UIGameColor.Blue,
    nameRu: 'Синий',
    hex: '#2563eb',
    lightHex: '#93c5fd',
    darkHex: '#1e3a8a',
    borderSprite: '/assets/Content/Images/cards_xl/cardsoutline_xpak/02_border.png',
  },
  [UIGameColor.Purple]: {
    id: UIGameColor.Purple,
    nameRu: 'Фиолетовый',
    hex: '#9333ea',
    lightHex: '#d8b4fe',
    darkHex: '#581c87',
    borderSprite: '/assets/Content/Images/cards_xl/cardsoutline_xpak/03_border.png',
  },
  [UIGameColor.Cyan]: {
    id: UIGameColor.Cyan,
    nameRu: 'Бирюзовый',
    hex: '#06b6d4',
    lightHex: '#67e8f9',
    darkHex: '#164e63',
    borderSprite: '/assets/Content/Images/cards_xl/cardsoutline_xpak/04_border.png',
  },
  [UIGameColor.Yellow]: {
    id: UIGameColor.Yellow,
    nameRu: 'Жёлтый',
    hex: '#eab308',
    lightHex: '#fde047',
    darkHex: '#713f12',
    borderSprite: '/assets/Content/Images/cards_xl/cardsoutline_xpak/05_border.png',
  },
  [UIGameColor.Black]: {
    id: UIGameColor.Black,
    nameRu: 'Чёрный',
    hex: '#334155',
    lightHex: '#cbd5e1',
    darkHex: '#0f172a',
    borderSprite: '/assets/Content/Images/cards_xl/cardsoutline_xpak/06_border.png',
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
    return `/assets/Content/Images/cards_xl/followers_animated_xpak/Builder${colorName}.png`;
  }
  if (kind === 'pig') {
    return `/assets/Content/Images/cards_xl/followers_animated_xpak/Trader${colorName}.png`;
  }
  if (kind === 'big') {
    return `/assets/Content/Images/cards_xl/followers_animated_xpak/followerBig${colorName}${suffix}.png`;
  }
  return `/assets/Content/Images/cards_xl/followers_animated_xpak/Follower${colorName}${suffix}.png`;
}

export function getFollowerOutlineUrl(kind: FollowerKind, segmentType: SegmentType): string {
  const isField = segmentType === SegmentType.FIELD;
  if (kind === 'builder') {
    return `/assets/Content/Images/cards_xl/followers_animated_xpak/BuilderOutline01.png`;
  }
  if (kind === 'pig') {
    return `/assets/Content/Images/cards_xl/followers_animated_xpak/TraderOutline01.png`;
  }
  if (kind === 'big') {
    return isField
      ? `/assets/Content/Images/cards_xl/followers_animated_xpak/FollowerBigLyingOutline01.png`
      : `/assets/Content/Images/cards_xl/followers_animated_xpak/FollowerBigOutline01.png`;
  }
  return isField
    ? `/assets/Content/Images/cards_xl/followers_animated_xpak/FollowerLyingOutline01.png`
    : `/assets/Content/Images/cards_xl/followers_animated_xpak/FollowerOutline01.png`;
}

export interface AIPersonality {
  id: number;
  key: string;
  nameRu: string;
  titleRu: string;
  descriptionRu: string;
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
    nameRu: 'Грегор',
    titleRu: 'Грегор Добрый',
    descriptionRu: 'Богобоязненный, хотя и несколько простодушный монах. Предпочитает монастыри и мирную застройку.',
    difficulty: UIPlayerDifficulty.LOW,
    aggro: 1,
    portraitLarge: '/assets/Content/Images/Outgame/Players_Images/gregor.png',
    portraitSmall: '/assets/Content/Images/Outgame/Players_Images/gregor.png',
    defaultColor: UIGameColor.Yellow,
    factors: { cityFactor: 0.9, roadFactor: 0.9, cloisterFactor: 1.5, fieldFactor: 0.7, stealFactor: 1, helpToleranceFactor: -1 },
  },
  {
    id: 1,
    key: 'Nathalie',
    nameRu: 'Натали',
    titleRu: 'Монахиня Натали',
    descriptionRu: 'Сестра Натали мечтает стать настоятельницей монастыря. Обожает монастыри и дороги.',
    difficulty: UIPlayerDifficulty.MEDIUM,
    aggro: 1,
    portraitLarge: '/assets/Content/Images/Outgame/Players_Images/nathalie.png',
    portraitSmall: '/assets/Content/Images/Outgame/Players_Images/nathalie.png',
    defaultColor: UIGameColor.Cyan,
    factors: { cityFactor: 0.9, roadFactor: 1.1, cloisterFactor: 1.5, fieldFactor: 0.7, stealFactor: 1, helpToleranceFactor: -1 },
  },
  {
    id: 2,
    key: 'Tiburtius',
    nameRu: 'Тибуртиус',
    titleRu: 'Преподобный Тибуртиус',
    descriptionRu: 'Расчётливый и умный священник, крепко держащий свою паству в руках. Мастер монастырей и городов.',
    difficulty: UIPlayerDifficulty.HIGH,
    aggro: 1,
    portraitLarge: '/assets/Content/Images/Outgame/Players_Images/tiburtius.png',
    portraitSmall: '/assets/Content/Images/Outgame/Players_Images/tiburtius.png',
    defaultColor: UIGameColor.Purple,
    factors: { cityFactor: 1.1, roadFactor: 0.9, cloisterFactor: 1.5, fieldFactor: 0.7, stealFactor: 1, helpToleranceFactor: -1 },
  },
  {
    id: 3,
    key: 'Markwart',
    nameRu: 'Марквардт',
    titleRu: 'Герцог Марквардт',
    descriptionRu: 'Третий сын обедневшего аристократа. Любит строить замки и города.',
    difficulty: UIPlayerDifficulty.LOW,
    aggro: 2,
    portraitLarge: '/assets/Content/Images/Outgame/Players_Images/markwart.png',
    portraitSmall: '/assets/Content/Images/Outgame/Players_Images/markwart.png',
    defaultColor: UIGameColor.Blue,
    factors: { cityFactor: 1.5, roadFactor: 0.9, cloisterFactor: 0.9, fieldFactor: 0.7, stealFactor: 1.25, helpToleranceFactor: -1.5 },
  },
  {
    id: 4,
    key: 'Habakuk',
    nameRu: 'Харальд',
    titleRu: 'Рыцарь Харальд',
    descriptionRu: 'Коварный и опасный соперник — как на дороге, так и в борьбе за города.',
    difficulty: UIPlayerDifficulty.MEDIUM,
    aggro: 2,
    portraitLarge: '/assets/Content/Images/Outgame/Players_Images/habakuk.png',
    portraitSmall: '/assets/Content/Images/Outgame/Players_Images/habakuk.png',
    defaultColor: UIGameColor.Red,
    factors: { cityFactor: 1.5, roadFactor: 0.9, cloisterFactor: 1.1, fieldFactor: 0.7, stealFactor: 1.25, helpToleranceFactor: -1.5 },
  },
  {
    id: 5,
    key: 'Ilona',
    nameRu: 'Илона',
    titleRu: 'Баронесса Илона',
    descriptionRu: 'Опытная воительница, выбивающая рыцарей из седла. Беспощадно борется за крупные города.',
    difficulty: UIPlayerDifficulty.HIGH,
    aggro: 2,
    portraitLarge: '/assets/Content/Images/Outgame/Players_Images/ilona.png',
    portraitSmall: '/assets/Content/Images/Outgame/Players_Images/ilona.png',
    defaultColor: UIGameColor.Blue,
    factors: { cityFactor: 1.5, roadFactor: 1.1, cloisterFactor: 0.9, fieldFactor: 0.7, stealFactor: 1.25, helpToleranceFactor: -1.5 },
  },
  {
    id: 6,
    key: 'Caro',
    nameRu: 'Каролина',
    titleRu: 'Разбойница Каролина',
    descriptionRu: 'Юная искательница приключений, выдающая себя за барона-разбойника. Контролирует дороги.',
    difficulty: UIPlayerDifficulty.LOW,
    aggro: 3,
    portraitLarge: '/assets/Content/Images/Outgame/Players_Images/caro.png',
    portraitSmall: '/assets/Content/Images/Outgame/Players_Images/caro.png',
    defaultColor: UIGameColor.Red,
    factors: { cityFactor: 0.9, roadFactor: 1.5, cloisterFactor: 0.9, fieldFactor: 0.7, stealFactor: 1.5, helpToleranceFactor: -2 },
  },
  {
    id: 7,
    key: 'DerGraf',
    nameRu: 'Граф Марк',
    titleRu: 'Граф Марк Лесной',
    descriptionRu: 'Закалённый вояка, промышляющий на трактах и захватывающий чужие владения.',
    difficulty: UIPlayerDifficulty.MEDIUM,
    aggro: 3,
    portraitLarge: '/assets/Content/Images/Outgame/Players_Images/dergraf.png',
    portraitSmall: '/assets/Content/Images/Outgame/Players_Images/dergraf.png',
    defaultColor: UIGameColor.Black,
    factors: { cityFactor: 0.9, roadFactor: 1.5, cloisterFactor: 1.1, fieldFactor: 0.7, stealFactor: 1.5, helpToleranceFactor: -2 },
  },
  {
    id: 8,
    key: 'Hildegard',
    nameRu: 'Хильдегарда',
    titleRu: 'Графиня Хильдегарда',
    descriptionRu: 'Знаменитая предводительница разбойников. Агрессивно перехватывает дороги и города соперников.',
    difficulty: UIPlayerDifficulty.HIGH,
    aggro: 3,
    portraitLarge: '/assets/Content/Images/Outgame/Players_Images/hildegard.png',
    portraitSmall: '/assets/Content/Images/Outgame/Players_Images/hildegard.png',
    defaultColor: UIGameColor.Black,
    factors: { cityFactor: 1.1, roadFactor: 1.5, cloisterFactor: 0.9, fieldFactor: 0.7, stealFactor: 1.5, helpToleranceFactor: -2 },
  },
  {
    id: 9,
    key: 'Margot',
    nameRu: 'Марго',
    titleRu: 'Пастушка Марго',
    descriptionRu: 'Милая и миролюбивая пастушка. Обожает бескрайние зелёные поля вокруг городов.',
    difficulty: UIPlayerDifficulty.LOW,
    aggro: 0,
    portraitLarge: '/assets/Content/Images/Outgame/Players_Images/margot.png',
    portraitSmall: '/assets/Content/Images/Outgame/Players_Images/margot.png',
    defaultColor: UIGameColor.Green,
    factors: { cityFactor: 0.9, roadFactor: 0.9, cloisterFactor: 0.9, fieldFactor: 1.25, stealFactor: 0.75, helpToleranceFactor: -0.5 },
  },
  {
    id: 10,
    key: 'Lisel',
    nameRu: 'Лизель',
    titleRu: 'Красавица Лизель',
    descriptionRu: 'Пася овец на лугах, Лизель незаметно занимает лучшие поля на карте.',
    difficulty: UIPlayerDifficulty.MEDIUM,
    aggro: 0,
    portraitLarge: '/assets/Content/Images/Outgame/Players_Images/liesel.png',
    portraitSmall: '/assets/Content/Images/Outgame/Players_Images/liesel.png',
    defaultColor: UIGameColor.Green,
    factors: { cityFactor: 0.9, roadFactor: 1.1, cloisterFactor: 0.9, fieldFactor: 1.25, stealFactor: 0.75, helpToleranceFactor: -0.5 },
  },
  {
    id: 11,
    key: 'Gottfried',
    nameRu: 'Готфрид',
    titleRu: 'Готфрид Молчаливый',
    descriptionRu: 'Кажущийся простаком на первый взгляд, Готфрид — самый расчётливый фермер под солнцем.',
    difficulty: UIPlayerDifficulty.HIGH,
    aggro: 0,
    portraitLarge: '/assets/Content/Images/Outgame/Players_Images/gottfried.png',
    portraitSmall: '/assets/Content/Images/Outgame/Players_Images/gottfried.png',
    defaultColor: UIGameColor.Yellow,
    factors: { cityFactor: 1.1, roadFactor: 0.9, cloisterFactor: 0.9, fieldFactor: 1.25, stealFactor: 0.75, helpToleranceFactor: -0.5 },
  },
];


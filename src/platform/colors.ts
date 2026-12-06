import { Locale } from './i18n';

export interface PlatformColorMeta {
  id: number;
  name: string;
  nameRu: string;
  hex: string;
  lightHex: string;
  darkHex: string;
}

export const PLATFORM_ALL_COLORS = [2, 0, 1, 5, 3, 4, 6]; // Blue, Red, Green, Yellow, Purple, Cyan, Black

export const PLATFORM_PLAYER_COLORS: Record<number, PlatformColorMeta> = {
  0: { id: 0, name: 'Red', nameRu: 'Красный', hex: '#ef4444', lightHex: '#fca5a5', darkHex: '#7f1d1d' },
  1: { id: 1, name: 'Green', nameRu: 'Зелёный', hex: '#22c55e', lightHex: '#86efac', darkHex: '#14532d' },
  2: { id: 2, name: 'Blue', nameRu: 'Синий', hex: '#3b82f6', lightHex: '#93c5fd', darkHex: '#1e3a8a' },
  3: { id: 3, name: 'Purple', nameRu: 'Фиолетовый', hex: '#a855f7', lightHex: '#d8b4fe', darkHex: '#581c87' },
  4: { id: 4, name: 'Cyan', nameRu: 'Голубой', hex: '#06b6d4', lightHex: '#a5f3fc', darkHex: '#164e63' },
  5: { id: 5, name: 'Yellow', nameRu: 'Жёлтый', hex: '#eab308', lightHex: '#fde047', darkHex: '#713f12' },
  6: { id: 6, name: 'Charcoal', nameRu: 'Графитовый', hex: '#64748b', lightHex: '#cbd5e1', darkHex: '#1e293b' },
};

export function getPlatformColorMeta(color: number): PlatformColorMeta {
  return PLATFORM_PLAYER_COLORS[color] ?? PLATFORM_PLAYER_COLORS[2];
}

export function getPlatformColorLabel(color: number, locale: Locale): string {
  const meta = getPlatformColorMeta(color);
  return locale === 'ru' ? meta.nameRu : meta.name;
}

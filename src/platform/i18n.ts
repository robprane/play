import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type Locale = 'en' | 'ru';

export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_STORAGE_KEY = 'play_oreki_locale_v1';

export const SUPPORTED_LOCALES: readonly { id: Locale; nativeLabel: string }[] = [
  { id: 'en', nativeLabel: 'English' },
  { id: 'ru', nativeLabel: 'Русский' },
];

export type LocalizedText = string | ({ en: string } & Partial<Record<Locale, string>>);

export function matchSupportedLocale(tag: string | null | undefined): Locale | null {
  const normalized = String(tag || '').trim().toLowerCase().replace(/_/g, '-');
  if (!normalized) return null;
  const base = normalized.split('-')[0];
  const found = SUPPORTED_LOCALES.find((item) => item.id === base);
  return found ? found.id : null;
}

export function detectBrowserLocale(): Locale {
  if (typeof navigator === 'undefined') return DEFAULT_LOCALE;
  const candidates: string[] = [];
  if (Array.isArray(navigator.languages)) {
    candidates.push(...navigator.languages);
  }
  if (navigator.language) {
    candidates.push(navigator.language);
  }
  for (const candidate of candidates) {
    const matched = matchSupportedLocale(candidate);
    if (matched) return matched;
  }
  return DEFAULT_LOCALE;
}

export function getManualStoredLocale(): Locale | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return matchSupportedLocale(raw);
  } catch {
    // ignore storage restrictions
    return null;
  }
}

export function getStoredLocale(): Locale {
  return getManualStoredLocale() ?? detectBrowserLocale();
}

export function applyLocaleToDocument(locale: Locale): Locale {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
  }
  return locale;
}

export function resolveLocalizedText(
  value: LocalizedText | undefined,
  locale: Locale
): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value[locale] ?? value.en;
}

export function interpolate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
    params[key] !== undefined ? String(params[key]) : `{{${key}}}`
  );
}

const PLATFORM_MESSAGES_EN = {
  // Navigation & Top Bar
  'nav.home': 'Home',
  'nav.back': 'Back',
  'nav.close': 'Close',
  'nav.save': 'Save',
  'nav.editName': 'Edit player name',
  'nav.quickSettings': 'Quick Settings',
  'nav.menu': 'Menu',

  // Quick Settings Modal
  'settings.title': 'Quick Settings',
  'settings.gameTitle': 'Quick Settings — {{title}}',
  'settings.appearance': 'Appearance',
  'settings.themeSystem': 'System',
  'settings.themeLight': 'Light',
  'settings.themeDark': 'Dark',
  'settings.language': 'Language',
  'settings.audio': 'Audio',
  'settings.sfxOn': 'SFX: On',
  'settings.sfxOff': 'SFX: Off',
  'settings.musicOn': 'Music: On',
  'settings.musicOff': 'Music: Off',
  'settings.pauseUnfocusedOn': 'Pause music when unfocused: On',
  'settings.pauseUnfocusedOff': 'Pause music when unfocused: Off',
  'settings.installApp': 'Install App',
  'settings.savedGamesCount': 'Saved Games ({{count}})',

  // Identity Step
  'identity.joinTitle': 'Join {{code}}',
  'identity.defaultTitle': "Who's playing?",
  'identity.subtitle': 'Choose a nickname visible to other players',
  'identity.placeholder': 'Your nickname',
  'identity.enterRoom': 'Enter {{code}}',
  'identity.continue': 'Continue',

  // Mode Step
  'mode.title': 'Choose Mode',
  'mode.localTitle': 'Local Play',
  'mode.localDesc': 'Solo vs AI or pass-and-play on one device',
  'mode.onlineTitle': 'Online Room',
  'mode.onlineDesc': 'Create or join a live lobby with friends',
  'mode.resumeRecent': 'Resume Recent',
  'mode.allSaves': 'All Saves ({{count}})',
  'mode.savedGames': 'Saved Games ({{count}})',
  'mode.resume': 'Resume',
  'mode.joinRoom': 'Join Room',
  'mode.delete': 'Delete',
  'mode.movesShort': '{{count}}m',

  // Room Entry Step
  'roomEntry.title': 'Online Room',
  'roomEntry.create': 'Create New Room',
  'roomEntry.orJoin': 'or join by code',
  'roomEntry.join': 'Join',
  'roomEntry.recent': 'Recent Rooms',
  'roomEntry.remove': 'Remove',

  // Game Picker Step
  'gamePicker.title': 'Select a Game',
  'gamePicker.waitingHost': 'Waiting for the room host to pick a game…',
  'gamePicker.playersExact': '{{count}} Players',
  'gamePicker.playersRange': '{{min}}–{{max}} Players',
  'gamePicker.play': 'Play',

  // Game Options Step
  'options.title': '{{title}} — Rules & Expansions',
  'options.playersBtn': 'Players',
  'options.hostConfiguring': 'Host configuring…',
  'options.standardRules': 'Standard game rules apply.',
  'options.loading': 'Loading options…',

  // Players Step
  'players.title': '{{title}} — Players ({{count}}/{{max}})',
  'players.resume': 'Resume ({{count}})',
  'players.startMatch': 'Start Match',
  'players.waitingHost': 'Waiting for Host…',
  'players.quickPresets': 'Quick Presets',
  'players.preset1v1': '1 vs AI',
  'players.preset1v3': '1 + 3 AI',
  'players.preset2p': '2 Players',
  'players.aiBot': 'AI Bot',
  'players.human': 'Human',
  'players.diffLow': 'Easy',
  'players.diffMedium': 'Medium',
  'players.diffHigh': 'Master',
  'players.you': 'You',
  'players.playerFallback': 'Player {{num}}',
  'players.seatFallback': 'Seat {{num}}',
  'players.youSuffix': ' (You)',
  'players.openSeat': 'Open Seat',
  'players.removePlayer': 'Remove player',
  'players.addHuman': 'Add Human',
  'players.addBot': 'Add AI Bot',
  'players.spectators': 'Spectators:',
  'players.openSeatWarning':
    'Assign connected players to all open seats, switch them to AI Bot, or remove extra seats to start.',
  'players.spectate': 'Spectate',
  'players.joinSeat': 'Join Seat',
  'players.colorTaken': '{{color}} (taken)',

  // Room Banner
  'room.copyLink': 'Copy Link',
  'room.copied': 'Copied!',
  'room.makeHost': 'Make Host',
  'room.react': 'React',
  'room.reactTitle': 'Place a reaction bubble anywhere (or right-click / long-press)',
  'room.cancel': 'Cancel',
  'room.leave': 'Leave',

  // Save Manager Modal
  'saves.title': 'Saved Games',
  'saves.all': 'All',
  'saves.empty': 'No saved games yet.',
  'saves.autosaves': 'Autosaves ({{count}})',
  'saves.manuals': 'Manual Saves ({{count}})',
  'saves.online': 'Online',
  'saves.local': 'Local',
  'saves.moves': '{{count}} moves',
  'saves.resume': 'Resume',
  'saves.joinRoom': 'Join Room',
  'saves.playLocal': 'Play Locally',
  'saves.loadHere': 'Load Here',
  'saves.needsSeats': 'Needs {{count}}+ seats',
  'saves.hostOnly': 'Host only',
  'saves.rename': 'Rename',
  'saves.delete': 'Delete',
  'saves.loadError': 'Could not load save into room.',

  // Autosave Conflict Modal
  'conflict.title': 'Active Match In Progress',
  'conflict.moves': '{{count}} moves',
  'conflict.label': 'Save slot name if archiving',
  'conflict.archiveStart': 'Archive & Start New Match',
  'conflict.resumeExisting': 'Resume Existing Match',
  'conflict.overwrite': 'Overwrite Autosave',

  // Board Reactions Overlay
  'reactions.pickHint': 'Click anywhere to place a reaction',
  'reactions.title': 'Quick Reaction',
  'reactions.placeholder': 'Custom message (60 chars)',
  'reactions.trigger': 'React',
  'reactions.triggerTitle': 'Place a reaction bubble (or right-click / long-press)',
  'reactions.cancel': 'Cancel',
  'reactions.phrase.0': 'Nice move!',
  'reactions.phrase.1': 'Wait…',
  'reactions.phrase.2': 'Whoa!',
  'reactions.phrase.3': 'Right here!',
  'reactions.phrase.4': 'Good luck!',
  'reactions.phrase.5': 'GG!',
  'reactions.context.rules': 'In Rules',
  'reactions.jumpTo': 'Go to reaction',

  // App Misc & Loading
  'app.loadingGame': 'Loading {{title}}…',
  'app.defaultPlayer': 'Player',
  'app.localSuffix': 'Local',
} as const;

export type PlatformMessageKey = keyof typeof PLATFORM_MESSAGES_EN;

const PLATFORM_MESSAGES_RU: Record<PlatformMessageKey, string> = {
  // Navigation & Top Bar
  'nav.home': 'На главную',
  'nav.back': 'Назад',
  'nav.close': 'Закрыть',
  'nav.save': 'Сохранить',
  'nav.editName': 'Изменить имя игрока',
  'nav.quickSettings': 'Быстрые настройки',
  'nav.menu': 'Меню',

  // Quick Settings Modal
  'settings.title': 'Быстрые настройки',
  'settings.gameTitle': 'Настройки — {{title}}',
  'settings.appearance': 'Тема',
  'settings.themeSystem': 'Система',
  'settings.themeLight': 'Светлая',
  'settings.themeDark': 'Тёмная',
  'settings.language': 'Язык',
  'settings.audio': 'Звук',
  'settings.sfxOn': 'Эффекты: Вкл',
  'settings.sfxOff': 'Эффекты: Выкл',
  'settings.musicOn': 'Музыка: Вкл',
  'settings.musicOff': 'Музыка: Выкл',
  'settings.pauseUnfocusedOn': 'Пауза музыки без фокуса: Вкл',
  'settings.pauseUnfocusedOff': 'Пауза музыки без фокуса: Выкл',
  'settings.installApp': 'Установить приложение',
  'settings.savedGamesCount': 'Сохранения ({{count}})',

  // Identity Step
  'identity.joinTitle': 'Войти в {{code}}',
  'identity.defaultTitle': 'Как вас зовут?',
  'identity.subtitle': 'Выберите имя, которое увидят другие игроки',
  'identity.placeholder': 'Ваш никнейм',
  'identity.enterRoom': 'Войти в {{code}}',
  'identity.continue': 'Продолжить',

  // Mode Step
  'mode.title': 'Режим игры',
  'mode.localTitle': 'Локальная игра',
  'mode.localDesc': 'Против ИИ или на одном экране',
  'mode.onlineTitle': 'Онлайн-комната',
  'mode.onlineDesc': 'Создайте комнату или зайдите по ссылке',
  'mode.resumeRecent': 'Недавние партии',
  'mode.allSaves': 'Все ({{count}})',
  'mode.savedGames': 'Сохранения ({{count}})',
  'mode.resume': 'Продолжить',
  'mode.joinRoom': 'Войти в комнату',
  'mode.delete': 'Удалить',
  'mode.movesShort': '{{count}} х.',

  // Room Entry Step
  'roomEntry.title': 'Онлайн-комната',
  'roomEntry.create': 'Создать комнату',
  'roomEntry.orJoin': 'или войти по коду',
  'roomEntry.join': 'Войти',
  'roomEntry.recent': 'Недавние комнаты',
  'roomEntry.remove': 'Убрать',

  // Game Picker Step
  'gamePicker.title': 'Выберите игру',
  'gamePicker.waitingHost': 'Ожидание выбора игры от хоста…',
  'gamePicker.playersExact': '{{count}} игрока',
  'gamePicker.playersRange': '{{min}}–{{max}} игроков',
  'gamePicker.play': 'Играть',

  // Game Options Step
  'options.title': '{{title}} — Правила и дополнения',
  'options.playersBtn': 'Игроки',
  'options.hostConfiguring': 'Настраивает хост…',
  'options.standardRules': 'Действуют стандартные правила.',
  'options.loading': 'Загрузка настроек…',

  // Players Step
  'players.title': '{{title}} — Игроки ({{count}}/{{max}})',
  'players.resume': 'Продолжить ({{count}})',
  'players.startMatch': 'Начать игру',
  'players.waitingHost': 'Ожидание хоста…',
  'players.quickPresets': 'Быстрые составы',
  'players.preset1v1': '1 на 1 ИИ',
  'players.preset1v3': '1 + 3 ИИ',
  'players.preset2p': '2 игрока',
  'players.aiBot': 'ИИ-бот',
  'players.human': 'Игрок',
  'players.diffLow': 'Лёгкий',
  'players.diffMedium': 'Средний',
  'players.diffHigh': 'Мастер',
  'players.you': 'Вы',
  'players.playerFallback': 'Игрок {{num}}',
  'players.seatFallback': 'Место {{num}}',
  'players.youSuffix': ' (Вы)',
  'players.openSeat': 'Свободное место',
  'players.removePlayer': 'Убрать игрока',
  'players.addHuman': 'Добавить игрока',
  'players.addBot': 'Добавить бота',
  'players.spectators': 'Зрители:',
  'players.openSeatWarning':
    'Займите все свободные места игроками, переключите их на ИИ-бота или уберите лишние слоты, чтобы начать.',
  'players.spectate': 'В зрители',
  'players.joinSeat': 'Зайти в игру',
  'players.colorTaken': '{{color}} (занят)',

  // Room Banner
  'room.copyLink': 'Ссылка',
  'room.copied': 'Скопировано!',
  'room.makeHost': 'Сделать хостом',
  'room.react': 'Реакция',
  'room.reactTitle': 'Поставить реакцию в любой точке (или ПКМ / удержание)',
  'room.cancel': 'Отмена',
  'room.leave': 'Выйти',

  // Save Manager Modal
  'saves.title': 'Сохранения',
  'saves.all': 'Все',
  'saves.empty': 'Сохранённых игр пока нет.',
  'saves.autosaves': 'Автосохранения ({{count}})',
  'saves.manuals': 'Ручные сохранения ({{count}})',
  'saves.online': 'Онлайн',
  'saves.local': 'Локально',
  'saves.moves': '{{count}} х.',
  'saves.resume': 'Продолжить',
  'saves.joinRoom': 'В комнату',
  'saves.playLocal': 'Локально',
  'saves.loadHere': 'Загрузить',
  'saves.needsSeats': 'Нужно мест: {{count}}+',
  'saves.hostOnly': 'Только хост',
  'saves.rename': 'Переименовать',
  'saves.delete': 'Удалить',
  'saves.loadError': 'Не удалось загрузить сохранение в комнату.',

  // Autosave Conflict Modal
  'conflict.title': 'Есть незавершённая партия',
  'conflict.moves': '{{count}} х.',
  'conflict.label': 'Название слота при архивации',
  'conflict.archiveStart': 'Сохранить и начать новую',
  'conflict.resumeExisting': 'Продолжить текущую',
  'conflict.overwrite': 'Перезаписать автосейв',

  // Board Reactions Overlay
  'reactions.pickHint': 'Нажмите в любое место для реакции',
  'reactions.title': 'Быстрая реакция',
  'reactions.placeholder': 'Своё сообщение (до 60 симв.)',
  'reactions.trigger': 'Реакция',
  'reactions.triggerTitle': 'Поставить реакцию (или ПКМ / долгое удержание)',
  'reactions.cancel': 'Отмена',
  'reactions.phrase.0': 'Хороший ход!',
  'reactions.phrase.1': 'Погоди…',
  'reactions.phrase.2': 'Ого!',
  'reactions.phrase.3': 'Вот сюда!',
  'reactions.phrase.4': 'Удачи!',
  'reactions.phrase.5': 'GG!',
  'reactions.context.rules': 'В правилах',
  'reactions.jumpTo': 'Перейти к реакции',

  // App Misc & Loading
  'app.loadingGame': 'Загрузка {{title}}…',
  'app.defaultPlayer': 'Игрок',
  'app.localSuffix': 'Локально',
};

export const PLATFORM_MESSAGES: Record<Locale, Record<PlatformMessageKey, string>> = {
  en: PLATFORM_MESSAGES_EN,
  ru: PLATFORM_MESSAGES_RU,
};

export interface PlatformI18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
}

export const PlatformI18nContext = createContext<PlatformI18nContextValue>({
  locale: DEFAULT_LOCALE,
  setLocale: () => {},
});

export function usePlatformLocaleState(): PlatformI18nContextValue {
  const [locale, setLocaleState] = useState<Locale>(() => applyLocaleToDocument(getStoredLocale()));

  const setLocale = useCallback((next: Locale) => {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
    setLocaleState(applyLocaleToDocument(next));
  }, []);

  useEffect(() => {
    applyLocaleToDocument(locale);
  }, [locale]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleLanguageChange = () => {
      if (getManualStoredLocale() === null) {
        setLocaleState(applyLocaleToDocument(detectBrowserLocale()));
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === LOCALE_STORAGE_KEY) {
        setLocaleState(applyLocaleToDocument(getStoredLocale()));
      }
    };
    window.addEventListener('languagechange', handleLanguageChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('languagechange', handleLanguageChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return { locale, setLocale };
}

export function useI18n() {
  const { locale, setLocale } = useContext(PlatformI18nContext);

  const t = useCallback(
    (key: PlatformMessageKey, params?: Record<string, string | number>): string => {
      const dict = PLATFORM_MESSAGES[locale] ?? PLATFORM_MESSAGES.en;
      const template = dict[key] ?? PLATFORM_MESSAGES.en[key] ?? key;
      return interpolate(template, params);
    },
    [locale]
  );

  const localize = useCallback(
    (value: LocalizedText | undefined): string => resolveLocalizedText(value, locale),
    [locale]
  );

  const formatDateTime = useCallback(
    (timestamp: number): string => {
      try {
        return new Date(timestamp).toLocaleDateString(locale === 'ru' ? 'ru-RU' : 'en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      } catch {
        return '';
      }
    },
    [locale]
  );

  return { locale, setLocale, t, localize, formatDateTime };
}

/**
 * Factory for self-contained game-module translation hooks.
 * Keeps game dictionaries cleanly isolated inside each game module folder.
 */
export function createGameTranslator<TDict extends Record<string, string>>(
  messages: Record<Locale, TDict>
) {
  return function useGameTranslation() {
    const { locale } = useContext(PlatformI18nContext);

    const t = useCallback(
      (key: keyof TDict, params?: Record<string, string | number>): string => {
        const dict = messages[locale] ?? messages.en;
        const template = dict[key] ?? messages.en[key] ?? String(key);
        return interpolate(template, params);
      },
      [locale]
    );

    return { locale, t };
  };
}

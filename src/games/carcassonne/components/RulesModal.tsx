import React, { useEffect } from 'react';
import { BookOpen, CheckCircle2, MinusCircle, X } from 'lucide-react';
import { LocalizedText, resolveLocalizedText } from '../../../platform/i18n';
import {
  DECK_TILE_COUNTS,
  DeckCounts,
  SelectableDeckName,
  normalizeDeckCounts,
} from '../engine/DeckLoader';
import { DeckName } from '../engine/types';
import { useCarcassonneT } from '../i18n';

interface RulesModalProps {
  onClose: () => void;
  enabledDecks?: DeckName[];
  inGameMode?: boolean;
}

interface IllustratedItem {
  img: string;
  label: LocalizedText;
  sublabel?: LocalizedText;
  isMeeple?: boolean;
}

interface ExpansionGuide {
  deck: Exclude<SelectableDeckName, DeckName.Basic>;
  title: LocalizedText;
  tilesPerSet: number;
  summary: LocalizedText;
  items: IllustratedItem[];
  bullets: { title: LocalizedText; text: LocalizedText }[];
}

const BASE_ITEMS: IllustratedItem[] = [
  {
    img: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/FollowerBlue01.png',
    label: { en: 'Meeple', ru: 'Мипл' },
    sublabel: { en: 'Knight / Highwayman / Monk', ru: 'Рыцарь / Разбойник / Монах' },
    isMeeple: true,
  },
  {
    img: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/FollowerBlue04.png',
    label: { en: 'Farmer', ru: 'Крестьянин' },
    sublabel: { en: 'Lies on a field until game end', ru: 'Лежит на поле до конца игры' },
    isMeeple: true,
  },
  {
    img: '/game-assets/carcassonne/Content/Images/cards_xl/cards_xpak/02.png',
    label: { en: 'City with Pennant', ru: 'Город со щитом' },
    sublabel: { en: '2 pts per tile and pennant', ru: '2 очка за тайл и щит' },
  },
  {
    img: '/game-assets/carcassonne/Content/Images/cards_xl/cards_xpak/20.png',
    label: { en: 'Road', ru: 'Дорога' },
    sublabel: { en: '1 pt per tile', ru: '1 очко за тайл' },
  },
  {
    img: '/game-assets/carcassonne/Content/Images/cards_xl/cards_xpak/01.png',
    label: { en: 'Cloister', ru: 'Монастырь' },
    sublabel: { en: '9 pts when surrounded', ru: '9 очков при окружении' },
  },
  {
    img: '/game-assets/carcassonne/Content/Images/cards_xl/cards_xpak/03.png',
    label: { en: 'Field, Road & City', ru: 'Поле, дорога и город' },
    sublabel: { en: '3 pts per adjacent completed city', ru: '3 очка за каждый закрытый город' },
  },
];

const EXPANSION_GUIDES: ExpansionGuide[] = [
  {
    deck: DeckName.TavernsAndCathedrals,
    title: { en: 'Inns & Cathedrals', ru: 'Таверны и соборы' },
    tilesPerSet: DECK_TILE_COUNTS[DeckName.TavernsAndCathedrals],
    summary: {
      en: 'Raises the stakes for major cities and roads and gives each player a double-strength Large Follower.',
      ru: 'Повышает цену крупных городов и дорог и даёт каждому игроку Большого мипла двойной силы.',
    },
    items: [
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/followerBigBlue01.png',
        label: { en: 'Large Follower (×2)', ru: 'Большой мипл (×2)' },
        sublabel: { en: 'Counts as 2 meeples', ru: 'Считается за 2 миплов' },
        isMeeple: true,
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext1_xpak/09.png',
        label: { en: 'Cathedral', ru: 'Собор' },
        sublabel: { en: '3 pts/city tile or 0', ru: '3 очка/тайл или 0' },
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext1_xpak/10.png',
        label: { en: 'Inn by the Lake', ru: 'Таверна у озера' },
        sublabel: { en: '2 pts/road tile or 0', ru: '2 очка/тайл или 0' },
      },
    ],
    bullets: [
      {
        title: { en: 'Large Follower:', ru: 'Большой мипл:' },
        text: {
          en: 'Placed using normal follower rules, but counts with strength 2 when deciding majority in a city, road, or field.',
          ru: 'Выставляется по обычным правилам, но даёт силу 2 при подсчёте большинства в городе, на дороге или на поле.',
        },
      },
      {
        title: { en: 'Cathedral:', ru: 'Собор:' },
        text: {
          en: 'A completed city containing a cathedral scores 3 points per tile and pennant instead of 2, but scores 0 if left incomplete.',
          ru: 'Завершённый город с собором приносит 3 очка за тайл и щит вместо 2, но 0 очков, если остался незавершённым.',
        },
      },
      {
        title: { en: 'Inn:', ru: 'Таверна:' },
        text: {
          en: 'A completed road adjacent to an inn scores 2 points per tile instead of 1, but scores 0 if left incomplete.',
          ru: 'Завершённая дорога у таверны приносит 2 очка за тайл вместо 1, но 0 очков, если не завершена к концу игры.',
        },
      },
    ],
  },
  {
    deck: DeckName.River,
    title: { en: 'The River II', ru: 'Река II' },
    tilesPerSet: DECK_TILE_COUNTS[DeckName.River],
    summary: {
      en: 'Opens the match by building a branching river before drawing from the standard tile stack.',
      ru: 'Открывает партию выкладыванием разветвлённой реки перед основной колодой тайлов.',
    },
    items: [
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsriver_xpak/00.png',
        label: { en: 'River Spring', ru: 'Исток реки' },
        sublabel: { en: 'Starting tile', ru: 'Стартовый тайл' },
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsriver_xpak/01.png',
        label: { en: 'Fork', ru: 'Развилка' },
        sublabel: { en: 'Splits the river into 2 branches', ru: 'Делит реку на 2 русла' },
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsriver_xpak/04.png',
        label: { en: 'Pig Herd', ru: 'Стадо свиней' },
        sublabel: { en: '+1 pt per city on that field', ru: '+1 очко за город на поле' },
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsriver_xpak/11.png',
        label: { en: 'Volcano / Lake', ru: 'Вулкан / озеро' },
        sublabel: { en: 'Ends a river branch', ru: 'Завершает русло реки' },
      },
    ],
    bullets: [
      {
        title: { en: 'River Opening:', ru: 'Начало с реки:' },
        text: {
          en: 'River tiles are placed first before main tiles. Each tile must extend the river without creating immediate U-turns.',
          ru: 'Сначала выкладываются тайлы реки. Каждый тайл должен продолжать реку без немедленных разворотов назад.',
        },
      },
      {
        title: { en: 'Special River Tiles:', ru: 'Особые тайлы реки:' },
        text: {
          en: 'Includes a cloister, an inn by a road, and a pig-herd farm (grants +1 pt per completed city to controlling farmers). Followers cannot be placed directly on the river itself.',
          ru: 'Содержит монастырь, таверну у дороги и свиноферму (+1 очко за город крестьянам на этом поле). На саму реку фишки ставить нельзя.',
        },
      },
      {
        title: { en: 'Multiple Sets:', ru: 'Несколько наборов:' },
        text: {
          en: 'Adding ×2 or more river sets creates extra forks and lakes before the main deck begins.',
          ru: 'Добавление ×2 или больше наборов реки создаёт дополнительные развилки и озёра до старта основной колоды.',
        },
      },
    ],
  },
  {
    deck: DeckName.TradersAndBuilders,
    title: { en: 'Traders & Builders', ru: 'Купцы и строители' },
    tilesPerSet: DECK_TILE_COUNTS[DeckName.TradersAndBuilders],
    summary: {
      en: 'Introduces trade goods in cities along with the Builder (extra turn) and Pig (boosts fields).',
      ru: 'Добавляет товары в городах, Строителя (доп. ход) и Свинью (усиление полей).',
    },
    items: [
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/BuilderBlue.png',
        label: { en: 'Builder', ru: 'Строитель' },
        sublabel: { en: 'Double turn on expansion', ru: 'Доп. ход при расширении' },
        isMeeple: true,
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/TraderRed.png',
        label: { en: 'Pig', ru: 'Свинья' },
        sublabel: { en: '+1 pt per completed city', ru: '+1 очко за каждый город' },
        isMeeple: true,
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext2_xpak/00.png',
        label: { en: 'Wine', ru: 'Вино' },
        sublabel: { en: 'Goods token (+10 majority)', ru: 'Жетон товара (+10 за лидерство)' },
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext2_xpak/02.png',
        label: { en: 'Grain', ru: 'Зерно' },
        sublabel: { en: 'Goods token (+10 majority)', ru: 'Жетон товара (+10 за лидерство)' },
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext2_xpak/08.png',
        label: { en: 'Cloth', ru: 'Ткань' },
        sublabel: { en: 'Goods token (+10 majority)', ru: 'Жетон товара (+10 за лидерство)' },
      },
    ],
    bullets: [
      {
        title: { en: 'Trade Goods (Wine, Grain, Cloth):', ru: 'Товары (Вино, Зерно, Ткань):' },
        text: {
          en: 'Whoever completes a city collects all goods symbols inside it, regardless of who owns knights there. Most tokens of each type earns +10 pts at game end.',
          ru: 'Игрок, закрывший город, забирает все символы товаров в нём, независимо от рыцарей внутри. Лидер по каждому типу получает +10 очков в конце игры.',
        },
      },
      {
        title: { en: 'Builder:', ru: 'Строитель:' },
        text: {
          en: 'Placed on a road or city where you already have a follower. Extending that feature grants one bonus turn immediately (once per turn). Adds no majority strength.',
          ru: 'Ставится на дорогу или город, где уже есть ваш мипл. Расширение этого объекта даёт один дополнительный ход (раз за ход). Силы в большинстве не даёт.',
        },
      },
      {
        title: { en: 'Pig:', ru: 'Свинья:' },
        text: {
          en: 'Placed on a field where you already have a farmer. If you control or share control of that field at game end, each completed city pays +1 extra point.',
          ru: 'Ставится на поле, где уже есть ваш крестьянин. Если к концу игры вы лидируете на этом поле, каждый закрытый город даёт на +1 очко больше.',
        },
      },
    ],
  },
  {
    deck: DeckName.Festival,
    title: { en: 'The Festival', ru: 'Фестиваль' },
    tilesPerSet: DECK_TILE_COUNTS[DeckName.Festival],
    summary: {
      en: '10 anniversary tiles that allow reclaiming a stranded follower from anywhere on the board.',
      ru: '10 юбилейных тайлов, позволяющих забрать своего мипла из любой точки поля.',
    },
    items: [
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext4_xpak/00.png',
        label: { en: 'Festival Tile', ru: 'Тайл фестиваля' },
        sublabel: { en: 'Fireworks emblem', ru: 'Символ фейерверка' },
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext4_xpak/02.png',
        label: { en: 'Reclaim Follower (🎪)', ru: 'Возврат фишки (🎪)' },
        sublabel: { en: 'Return any own figure', ru: 'Верните любую свою фигурку' },
      },
    ],
    bullets: [
      {
        title: { en: 'Festival Action:', ru: 'Действие фестиваля:' },
        text: {
          en: 'After placing a Festival tile, instead of deploying a new figure you may click 🎪 to pull any of your followers, Builders, or Pigs back to your supply.',
          ru: 'После выкладки тайла фестиваля вместо выставления новой фишки можно нажать 🎪 и вернуть любого своего мипла, строителя или свинью в запас.',
        },
      },
      {
        title: { en: 'Tactical Rescue:', ru: 'Тактическое спасение:' },
        text: {
          en: 'Ideal for freeing knights trapped in stalled cities or redeploying your Large Follower.',
          ru: 'Удобно для освобождения рыцарей из застрявших городов или возврата Большого мипла.',
        },
      },
    ],
  },
  {
    deck: DeckName.CropCircles,
    title: { en: 'Crop Circles', ru: 'Круги на полях' },
    tilesPerSet: DECK_TILE_COUNTS[DeckName.CropCircles],
    summary: {
      en: '6 mysterious tiles triggering a simultaneous board-wide action on farms, cities, or roads.',
      ru: '6 особых тайлов, запускающих общее действие для всех игроков на полях, в городах или на дорогах.',
    },
    items: [
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext3_xpak/00.png',
        label: { en: 'Pitchfork — Fields', ru: 'Вилы — Поля' },
        sublabel: { en: 'Affects farmers', ru: 'Действует на крестьян' },
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext3_xpak/02.png',
        label: { en: 'Shield — Cities', ru: 'Щит — Города' },
        sublabel: { en: 'Affects knights', ru: 'Действует на рыцарей' },
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext3_xpak/04.png',
        label: { en: 'Club — Roads', ru: 'Палица — Дороги' },
        sublabel: { en: 'Affects highwaymen', ru: 'Действует на разбойников' },
      },
    ],
    bullets: [
      {
        title: { en: 'Choose Global Effect:', ru: 'Выбор общего эффекта:' },
        text: {
          en: 'After normal scoring on a Crop Circle tile, the active player chooses one action for every player in turn order:',
          ru: 'После обычного подсчёта очков на тайле с кругом активный игрок выбирает одно действие для всех игроков по очереди:',
        },
      },
      {
        title: { en: '+1 Follower:', ru: '+1 фишка:' },
        text: {
          en: 'Each player may place a second follower next to one of their existing followers on that feature type.',
          ru: 'Каждый игрок может выставить второго мипла рядом со своей уже стоящей фишкой на таком же типе объекта.',
        },
      },
      {
        title: { en: '−1 Follower:', ru: '−1 фишка:' },
        text: {
          en: 'Each player must remove one of their followers from the matching feature type back to their supply.',
          ru: 'Каждый игрок обязан убрать одну свою фишку с подходящего объекта обратно в запас.',
        },
      },
    ],
  },
];

export const RulesModal: React.FC<RulesModalProps> = ({
  onClose,
  enabledDecks,
  inGameMode = false,
}) => {
  const { locale, t } = useCarcassonneT();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const counts: DeckCounts | null = enabledDecks
    ? normalizeDeckCounts(enabledDecks)
    : null;

  const activeGuides =
    inGameMode && counts
      ? EXPANSION_GUIDES.filter((g) => counts[g.deck] > 0)
      : EXPANSION_GUIDES;

  const disabledGuides =
    inGameMode && counts
      ? EXPANSION_GUIDES.filter((g) => counts[g.deck] === 0)
      : [];

  const basicCount = counts ? counts[DeckName.Basic] : 1;

  const renderIllustrationStrip = (items: IllustratedItem[], muted = false) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 my-3.5">
      {items.map((item, idx) => {
        const label = resolveLocalizedText(item.label, locale);
        const sublabel = resolveLocalizedText(item.sublabel, locale);
        return (
          <div
            key={idx}
            className={`flex items-center gap-3 p-2.5 rounded-xl border ${
              muted ? 'game-surface opacity-80' : 'game-surface'
            }`}
          >
            <div
              className={`w-12 h-12 rounded-lg shrink-0 flex items-center justify-center overflow-hidden border ${
                item.isMeeple
                  ? 'game-input p-1.5'
                  : 'game-input border-amber-500/40'
              }`}
            >
              <img
                src={item.img}
                alt={label}
                draggable={false}
                className={`w-full h-full ${
                  item.isMeeple ? 'object-contain' : 'object-cover'
                } ${muted ? 'grayscale-[55%] opacity-75' : ''}`}
              />
            </div>
            <div className="min-w-0">
              <div
                className={`text-sm font-medium leading-snug ${
                  muted ? 'game-text-secondary' : 'game-text'
                }`}
              >
                {label}
              </div>
              {sublabel && (
                <div className="text-sm game-text-muted leading-snug mt-0.5">
                  {sublabel}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderExpansionCard = (guide: ExpansionGuide, isDisabledSection: boolean) => {
    const count = counts ? counts[guide.deck] : 0;
    const isActive = count > 0;

    return (
      <section
        key={guide.deck}
        className={`rounded-2xl border p-4 sm:p-5 transition ${
          isDisabledSection
            ? 'game-surface opacity-75'
            : inGameMode && isActive
              ? 'game-accent-card shadow-lg'
              : 'game-surface'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b game-divider">
          <h4
            className={`text-lg font-medium ${
              isDisabledSection ? 'game-text-secondary' : 'game-accent-text'
            }`}
          >
            {resolveLocalizedText(guide.title, locale)}
          </h4>

          <div className="flex items-center gap-2">
            <span className="text-sm game-text-muted">
              {t('rules.tilesPerSet', { count: guide.tilesPerSet })}
            </span>
            {inGameMode ? (
              isDisabledSection ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full game-control game-text-muted text-sm font-medium uppercase tracking-wide">
                  <MinusCircle className="w-3.5 h-3.5" />
                  {t('rules.off')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/18 dark:bg-emerald-950/90 border border-emerald-500/60 text-emerald-700 dark:text-emerald-300 text-sm font-medium uppercase tracking-wide">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t('rules.active')}
                  {count > 1 ? ` ×${count}` : ''}
                </span>
              )
            ) : (
              counts &&
              isActive && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full game-accent-badge text-sm font-medium">
                  {t('rules.selected', { count })}
                </span>
              )
            )}
          </div>
        </div>

        <p
          className={`text-base mt-3 leading-relaxed ${
            isDisabledSection ? 'game-text-muted' : 'game-text-primary'
          }`}
        >
          {resolveLocalizedText(guide.summary, locale)}
        </p>

        {renderIllustrationStrip(guide.items, isDisabledSection)}

        <ul
          className={`space-y-2 text-base leading-relaxed ${
            isDisabledSection ? 'game-text-muted' : 'game-text-secondary'
          }`}
        >
          {guide.bullets.map((b, i) => (
            <li key={i} className="flex gap-2">
              <span
                className={
                  isDisabledSection ? 'game-text-muted shrink-0' : 'game-accent-text shrink-0'
                }
              >
                •
              </span>
              <span>
                <strong className={isDisabledSection ? 'game-text-secondary' : 'game-text'}>
                  {resolveLocalizedText(b.title, locale)}
                </strong>{' '}
                {resolveLocalizedText(b.text, locale)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center game-modal-backdrop play-modal-backdrop-enter p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="game-modal play-modal-enter rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 game-modal-header flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-6 h-6 game-accent-text shrink-0" />
            <div className="min-w-0">
              <h3 className="text-lg sm:text-xl font-medium game-text truncate">
                {t('rules.modalTitle')}
              </h3>
              {inGameMode && (
                <p className="text-sm game-accent-text truncate">
                  {t('rules.activeFirst')}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[6.5rem] px-3 h-9 rounded-lg game-control text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4" />
            <span>{t('nav.back' as never) ? (locale === 'ru' ? 'Закрыть' : 'Close') : 'Close'}</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
          <section
            className={`rounded-2xl border p-4 sm:p-5 ${
              inGameMode ? 'game-accent-card shadow-lg' : 'game-surface'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b game-divider">
              <h4 className="text-lg font-medium game-accent-text">{t('rules.baseTitle')}</h4>
              <div className="flex items-center gap-2">
                <span className="text-sm game-text-muted">
                  {t('rules.tilesPerSet', { count: 72 })}
                </span>
                {counts && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/18 dark:bg-emerald-950/90 border border-emerald-500/60 text-emerald-700 dark:text-emerald-300 text-sm font-medium uppercase tracking-wide">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t('rules.active')}
                    {basicCount > 1 ? ` ×${basicCount}` : ''}
                  </span>
                )}
              </div>
            </div>

            <p className="text-base game-text-primary mt-3 leading-relaxed">
              {t('rules.baseIntroPrefix')} <strong>{t('rules.baseIntroBold')}</strong>.
            </p>

            {renderIllustrationStrip(BASE_ITEMS, false)}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-base game-text-secondary leading-relaxed">
              <div className="game-control rounded-xl p-3.5 space-y-2">
                <div className="text-base font-medium game-accent-text">
                  {t('rules.midGameTitle')}
                </div>
                <p>
                  <strong className="game-text">{t('rules.midCityTitle')}</strong>{' '}
                  {t('rules.midCityText')}
                </p>
                <p>
                  <strong className="game-text">{t('rules.midRoadTitle')}</strong>{' '}
                  {t('rules.midRoadText')}
                </p>
                <p>
                  <strong className="game-text">{t('rules.midCloisterTitle')}</strong>{' '}
                  {t('rules.midCloisterText')}
                </p>
              </div>

              <div className="game-control rounded-xl p-3.5 space-y-2">
                <div className="text-base font-medium game-accent-text">
                  {t('rules.finalTitle')}
                </div>
                <p>
                  <strong className="game-text">{t('rules.finalFieldsTitle')}</strong>{' '}
                  {t('rules.finalFieldsText')}
                </p>
                <p>
                  <strong className="game-text">{t('rules.finalIncompleteTitle')}</strong>{' '}
                  {t('rules.finalIncompleteText')}
                </p>
                <p>
                  <strong className="game-text">{t('rules.finalTiesTitle')}</strong>{' '}
                  {t('rules.finalTiesText')}
                </p>
              </div>
            </div>
          </section>

          {activeGuides.length > 0 && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-medium uppercase tracking-wider game-accent-text px-1">
                <span>
                  {inGameMode
                    ? t('rules.activeExpansions', { count: activeGuides.length })
                    : t('rules.allExpansions')}
                </span>
                <div className="flex-1 h-px game-divider border-t" />
              </div>
              {activeGuides.map((guide) => renderExpansionCard(guide, false))}
            </div>
          )}

          {inGameMode && disabledGuides.length > 0 && (
            <div className="space-y-3.5 pt-1">
              <div className="flex items-center gap-2 text-sm font-medium uppercase tracking-wider game-text-muted px-1">
                <span>{t('rules.inactiveExpansions', { count: disabledGuides.length })}</span>
                <div className="flex-1 h-px game-divider border-t" />
              </div>
              {disabledGuides.map((guide) => renderExpansionCard(guide, true))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};


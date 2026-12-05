import React, { useEffect } from 'react';
import { BookOpen, CheckCircle2, MinusCircle, X } from 'lucide-react';
import {
  DECK_TILE_COUNTS,
  DeckCounts,
  SelectableDeckName,
  normalizeDeckCounts,
} from '../engine/DeckLoader';
import { DeckName } from '../engine/types';

interface RulesModalProps {
  onClose: () => void;
  /** Optional list of decks currently active (in-game) or selected (in setup). */
  enabledDecks?: DeckName[];
  /**
   * When true (opened from an active game), active expansions are sorted above
   * inactive ones, and inactive expansions are clearly marked as disabled while
   * remaining easy to read.
   */
  inGameMode?: boolean;
}

interface IllustratedItem {
  img: string;
  label: string;
  sublabel?: string;
  isMeeple?: boolean;
}

interface ExpansionGuide {
  deck: Exclude<SelectableDeckName, DeckName.Basic>;
  titleRu: string;
  subtitleEn: string;
  tilesPerSet: number;
  summary: string;
  items: IllustratedItem[];
  bullets: { title: string; text: string }[];
}

const BASE_ITEMS: IllustratedItem[] = [
  {
    img: '/assets/Content/Images/cards_xl/followers_animated_xpak/FollowerBlue01.png',
    label: 'Обычный мипл',
    sublabel: 'Рыцарь / Разбойник / Монах',
    isMeeple: true,
  },
  {
    img: '/assets/Content/Images/cards_xl/followers_animated_xpak/FollowerBlue04.png',
    label: 'Крестьянин',
    sublabel: 'Лежит на поле до конца игры',
    isMeeple: true,
  },
  {
    img: '/assets/Content/Images/cards_xl/cards_xpak/02.png',
    label: 'Город со щитом',
    sublabel: '2 очка за плитку и щит',
  },
  {
    img: '/assets/Content/Images/cards_xl/cards_xpak/20.png',
    label: 'Дорога',
    sublabel: '1 очко за плитку',
  },
  {
    img: '/assets/Content/Images/cards_xl/cards_xpak/01.png',
    label: 'Монастырь',
    sublabel: '9 очков при окружении',
  },
  {
    img: '/assets/Content/Images/cards_xl/cards_xpak/03.png',
    label: 'Поле, дорога, город',
    sublabel: '3 очка крестьянину за город',
  },
];

const EXPANSION_GUIDES: ExpansionGuide[] = [
  {
    deck: DeckName.TavernsAndCathedrals,
    titleRu: 'Таверны и соборы',
    subtitleEn: 'Inns & Cathedrals',
    tilesPerSet: DECK_TILE_COUNTS[DeckName.TavernsAndCathedrals],
    summary:
      'Повышает ставки в борьбе за крупные города и длинные дороги и выдаёт каждому игроку сильного двойного мипла.',
    items: [
      {
        img: '/assets/Content/Images/cards_xl/followers_animated_xpak/followerBigBlue01.png',
        label: 'Двойной мипл (×2)',
        sublabel: 'Сила = 2 обычных мипла',
        isMeeple: true,
      },
      {
        img: '/assets/Content/Images/cards_xl/cardsext1_xpak/09.png',
        label: 'Собор',
        sublabel: '3 очка за плитку/щит или 0',
      },
      {
        img: '/assets/Content/Images/cards_xl/cardsext1_xpak/10.png',
        label: 'Таверна у озера',
        sublabel: '2 очка за плитку или 0',
      },
    ],
    bullets: [
      {
        title: 'Большой (двойной) мипл:',
        text: 'У каждого игрока есть 1 двойной мипл. Он выставляется по тем же правилам, что и обычный, но при подсчёте превосходства на объекте (город, дорога, поле) считается за двух миплов.',
      },
      {
        title: 'Собор в городе:',
        text: 'Завершённый город с собором приносит по 3 очка за каждую плитку и каждый щит (вместо 2). Однако если город с собором остался незавершённым к концу партии — он приносит 0 очков.',
      },
      {
        title: 'Таверна у дороги:',
        text: 'Завершённая дорога, рядом с которой есть таверна у озера, приносит по 2 очка за каждую плитку (вместо 1). Незавершённая дорога с таверной в конце игры приносит 0 очков.',
      },
    ],
  },
  {
    deck: DeckName.River,
    titleRu: 'Река II',
    subtitleEn: 'The River II',
    tilesPerSet: DECK_TILE_COUNTS[DeckName.River],
    summary:
      'Меняет начало партии: вместо одной стартовой плитки игроки сначала прокладывают извилистую разветвлённую реку.',
    items: [
      {
        img: '/assets/Content/Images/cards_xl/cardsriver_xpak/00.png',
        label: 'Исток реки',
        sublabel: 'Стартовая плитка',
      },
      {
        img: '/assets/Content/Images/cards_xl/cardsriver_xpak/01.png',
        label: 'Развилка',
        sublabel: 'Делит реку на 2 русла',
      },
      {
        img: '/assets/Content/Images/cards_xl/cardsriver_xpak/04.png',
        label: 'Свинарник',
        sublabel: '+1 очко за город на поле',
      },
      {
        img: '/assets/Content/Images/cards_xl/cardsriver_xpak/11.png',
        label: 'Вулкан / Озеро',
        sublabel: 'Завершает ветвь реки',
      },
    ],
    bullets: [
      {
        title: 'Речной старт:',
        text: 'Все речные плитки разыгрываются в самом начале игры, до основной стопки. Каждая речная плитка обязана продолжать открытое русло реки, причём река не может делать мгновенный разворот на 180°.',
      },
      {
        title: 'Особые речные плитки:',
        text: 'На плитках реки встречаются монастырь, таверна у дороги и свинарник (даёт крестьянам на этом поле +1 очко за каждый завершённый город, как Свинья). На саму реку миплов ставить нельзя.',
      },
      {
        title: 'Несколько наборов «Река II»:',
        text: 'При выборе ×2 и более река получает дополнительные развилки и озёра, образуя большую разветвлённую дельту перед началом основной колоды.',
      },
    ],
  },
  {
    deck: DeckName.TradersAndBuilders,
    titleRu: 'Купцы и строители',
    subtitleEn: 'Traders & Builders',
    tilesPerSet: DECK_TILE_COUNTS[DeckName.TradersAndBuilders],
    summary:
      'Добавляет ценные товары в городах, а также две особые фигурки: Строителя для двойных ходов и Свинью для усиления полей.',
    items: [
      {
        img: '/assets/Content/Images/cards_xl/followers_animated_xpak/BuilderBlue.png',
        label: 'Строитель',
        sublabel: 'Доп. ход при расширении',
        isMeeple: true,
      },
      {
        img: '/assets/Content/Images/cards_xl/followers_animated_xpak/TraderRed.png',
        label: 'Свинья',
        sublabel: '+1 очко за город на поле',
        isMeeple: true,
      },
      {
        img: '/assets/Content/Images/cards_xl/cardsext2_xpak/00.png',
        label: 'Вино',
        sublabel: 'Товар в городе (+10 лидеру)',
      },
      {
        img: '/assets/Content/Images/cards_xl/cardsext2_xpak/02.png',
        label: 'Зерно',
        sublabel: 'Товар в городе (+10 лидеру)',
      },
      {
        img: '/assets/Content/Images/cards_xl/cardsext2_xpak/08.png',
        label: 'Ткань',
        sublabel: 'Товар в городе (+10 лидеру)',
      },
    ],
    bullets: [
      {
        title: 'Жетоны товаров (Вино, Зерно, Ткань):',
        text: 'Когда город с символами товаров завершается, все жетоны товаров из него забирает тот игрок, который выложил закрывающую плитку (даже если в городе нет его миплов!). В конце игры игрок с наибольшим числом жетонов каждого вида получает +10 очков.',
      },
      {
        title: 'Строитель:',
        text: 'Ставится на незавершённый город или дорогу, где уже есть ваш обычный или двойной мипл. Каждый раз, когда вы выкладываете плитку, расширяющую этот объект, вы сразу получаете 1 дополнительный ход (не более одного бонусного хода подряд). Строитель не даёт силы при дележе очков и возвращается вместе с миплами при завершении объекта.',
      },
      {
        title: 'Свинья:',
        text: 'Ставится на поле, где уже лежит ваш крестьянин. Свинья не добавляет силы в борьбе за поле, но если в конце партии вы владеете (или делите контроль) над этим полем, каждый завершённый город принесёт вам по 4 очка вместо 3 (и по 5 вместе со Свинарником из «Реки II»).',
      },
    ],
  },
  {
    deck: DeckName.Festival,
    titleRu: 'Праздник',
    subtitleEn: 'The Festival',
    tilesPerSet: DECK_TILE_COUNTS[DeckName.Festival],
    summary:
      '10 юбилейных плиток, позволяющих спасать застрявших на поле миплов и возвращать их обратно в запас.',
    items: [
      {
        img: '/assets/Content/Images/cards_xl/cardsext4_xpak/00.png',
        label: 'Плитка Праздника',
        sublabel: 'Символ «10» с фейерверком',
      },
      {
        img: '/assets/Content/Images/cards_xl/cardsext4_xpak/02.png',
        label: 'Возврат фишки (🎪)',
        sublabel: 'Заберите своего мипла с поля',
      },
    ],
    bullets: [
      {
        title: 'Действие Праздника:',
        text: 'Выложив плитку с юбилейным символом «10», вы можете либо выставить фишку на эту плитку как обычно, либо нажать кнопку 🎪 под плиткой и забрать любую свою фишку (мипла, большого мипла, строителя или свинью) с любого участка карты обратно в руку.',
      },
      {
        title: 'Тактическая польза:',
        text: 'Позволяет освободить мипла из безнадёжного недостроенного города, снять лишнего крестьянина с проигранного поля или вернуть двойного мипла для важной борьбы.',
      },
    ],
  },
  {
    deck: DeckName.CropCircles,
    titleRu: 'Круги на полях',
    subtitleEn: 'Crop Circles',
    tilesPerSet: DECK_TILE_COUNTS[DeckName.CropCircles],
    summary:
      '6 мистических плиток, меняющих расстановку сил на всём поле одновременно для всех игроков.',
    items: [
      {
        img: '/assets/Content/Images/cards_xl/cardsext3_xpak/00.png',
        label: 'Вилы — Поля',
        sublabel: 'Действует на крестьян',
      },
      {
        img: '/assets/Content/Images/cards_xl/cardsext3_xpak/02.png',
        label: 'Щит — Города',
        sublabel: 'Действует на рыцарей',
      },
      {
        img: '/assets/Content/Images/cards_xl/cardsext3_xpak/04.png',
        label: 'Дубина — Дороги',
        sublabel: 'Действует на разбойников',
      },
    ],
    bullets: [
      {
        title: 'Выбор действия:',
        text: 'После того как игрок завершил обычный ход на плитке с кругом на полях (и произошёл подсчёт закрытых объектов), он выбирает одно из двух обязательных действий для всех игроков:',
      },
      {
        title: '+ Добавить фишку:',
        text: 'Каждый игрок по кругу может выставить второго мипла из запаса рядом со своим уже стоящим миплом на объекте указанного типа (поле для Вил, город для Щита, дорога для Дубины), усиливая контроль над объектом.',
      },
      {
        title: '− Забрать фишку:',
        text: 'Каждый игрок по кругу обязан снять одного своего мипла с объекта указанного типа (если такой мипл у него есть на поле) и вернуть его в запас.',
      },
    ],
  },
];

export const RulesModal: React.FC<RulesModalProps> = ({
  onClose,
  enabledDecks,
  inGameMode = false,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const counts: DeckCounts | null = enabledDecks
    ? normalizeDeckCounts(enabledDecks)
    : null;

  const activeGuides = inGameMode && counts
    ? EXPANSION_GUIDES.filter((g) => counts[g.deck] > 0)
    : EXPANSION_GUIDES;

  const disabledGuides = inGameMode && counts
    ? EXPANSION_GUIDES.filter((g) => counts[g.deck] === 0)
    : [];

  const basicCount = counts ? counts[DeckName.Basic] : 1;

  const renderIllustrationStrip = (items: IllustratedItem[], muted = false) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 my-3.5">
      {items.map((item, idx) => (
        <div
          key={idx}
          className={`flex items-center gap-3 p-2.5 rounded-xl border ${
            muted
              ? 'bg-stone-950/60 border-stone-800/80'
              : 'bg-stone-950/90 border-stone-800'
          }`}
        >
          <div
            className={`w-12 h-12 rounded-lg shrink-0 flex items-center justify-center overflow-hidden border ${
              item.isMeeple
                ? 'bg-stone-900 border-stone-700 p-1.5'
                : 'bg-stone-900 border-amber-700/40'
            }`}
          >
            <img
              src={item.img}
              alt={item.label}
              draggable={false}
              className={`w-full h-full ${
                item.isMeeple ? 'object-contain' : 'object-cover'
              } ${muted ? 'grayscale-[55%] opacity-75' : ''}`}
            />
          </div>
          <div className="min-w-0">
            <div
              className={`text-sm font-medium leading-snug ${
                muted ? 'text-stone-300' : 'text-amber-100'
              }`}
            >
              {item.label}
            </div>
            {item.sublabel && (
              <div className="text-sm text-stone-400 leading-snug mt-0.5">
                {item.sublabel}
              </div>
            )}
          </div>
        </div>
      ))}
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
            ? 'bg-stone-950/55 border-stone-800/80'
            : inGameMode && isActive
              ? 'bg-amber-950/25 border-amber-500/60 shadow-lg'
              : 'bg-stone-950/75 border-stone-800'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-stone-800/80">
          <div>
            <h4
              className={`text-lg font-medium flex flex-wrap items-baseline gap-2 ${
                isDisabledSection ? 'text-stone-300' : 'text-amber-200'
              }`}
            >
              <span>{guide.titleRu}</span>
              <span className="text-sm font-normal text-stone-400">
                ({guide.subtitleEn})
              </span>
            </h4>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-stone-400">
              {guide.tilesPerSet} пл. / набор
            </span>
            {inGameMode ? (
              isDisabledSection ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-stone-900 border border-stone-700 text-stone-400 text-sm font-medium uppercase tracking-wide">
                  <MinusCircle className="w-3.5 h-3.5" />
                  Отключено
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-500/60 text-emerald-300 text-sm font-medium uppercase tracking-wide">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Активно{count > 1 ? ` ×${count}` : ''}
                </span>
              )
            ) : (
              counts &&
              isActive && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/50 text-amber-300 text-sm font-medium">
                  Выбрано ×{count}
                </span>
              )
            )}
          </div>
        </div>

        <p
          className={`text-base mt-3 leading-relaxed ${
            isDisabledSection ? 'text-stone-400' : 'text-stone-200'
          }`}
        >
          {guide.summary}
        </p>

        {renderIllustrationStrip(guide.items, isDisabledSection)}

        <ul
          className={`space-y-2 text-base leading-relaxed ${
            isDisabledSection ? 'text-stone-400' : 'text-stone-300'
          }`}
        >
          {guide.bullets.map((b, i) => (
            <li key={i} className="flex gap-2">
              <span
                className={
                  isDisabledSection ? 'text-stone-500 shrink-0' : 'text-amber-400 shrink-0'
                }
              >
                •
              </span>
              <span>
                <strong className={isDisabledSection ? 'text-stone-300' : 'text-amber-100'}>
                  {b.title}
                </strong>{' '}
                {b.text}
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-stone-900 border-2 border-amber-600/80 rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden text-stone-100"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-stone-950 via-amber-950/40 to-stone-950 border-b border-stone-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-6 h-6 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-lg sm:text-xl font-medium text-amber-100 truncate">
                Справочник правил и дополнений
              </h3>
              {inGameMode && (
                <p className="text-sm text-amber-300/80 truncate">
                  Сверху показаны правила и дополнения, активные в текущей партии
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 hover:border-amber-500/60 text-stone-300 hover:text-amber-100 text-sm font-medium shrink-0 transition"
          >
            <X className="w-4 h-4" />
            <span>Закрыть</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
          {/* 1. Base Game Rules (always active) */}
          <section
            className={`rounded-2xl border p-4 sm:p-5 ${
              inGameMode
                ? 'bg-amber-950/25 border-amber-500/60 shadow-lg'
                : 'bg-stone-950/75 border-amber-700/40'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-stone-800/80">
              <h4 className="text-lg font-medium text-amber-200">
                Базовый набор — Основные правила
              </h4>
              <div className="flex items-center gap-2">
                <span className="text-sm text-stone-400">72 пл. / набор</span>
                {counts && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-500/60 text-emerald-300 text-sm font-medium uppercase tracking-wide">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Активно{basicCount > 1 ? ` ×${basicCount}` : ''}
                  </span>
                )}
              </div>
            </div>

            <p className="text-base text-stone-200 mt-3 leading-relaxed">
              В свой ход игрок выкладывает верхнюю плитку местности к уже лежащим так, чтобы
              дороги, города, поля и реки совпадали, а затем может поставить одного своего
              мипла на свободный объект <strong>этой же плитки</strong>.
            </p>

            {renderIllustrationStrip(BASE_ITEMS, false)}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-base text-stone-300 leading-relaxed">
              <div className="bg-stone-900/70 border border-stone-800 rounded-xl p-3.5 space-y-2">
                <div className="text-base font-medium text-amber-300">Подсчёт в ходе партии</div>
                <p>
                  <strong className="text-amber-100">Город:</strong> 2 очка за каждую плитку и
                  каждый щит, как только город полностью закрыт стенами.
                </p>
                <p>
                  <strong className="text-amber-100">Дорога:</strong> 1 очко за каждую плитку,
                  когда оба конца дороги закрыты (перекрёсток, город, монастырь или кольцо).
                </p>
                <p>
                  <strong className="text-amber-100">Монастырь:</strong> 9 очков, как только
                  окружён всеми 8 соседними плитками. После подсчёта фишки возвращаются в запас.
                </p>
              </div>

              <div className="bg-stone-900/70 border border-stone-800 rounded-xl p-3.5 space-y-2">
                <div className="text-base font-medium text-amber-300">
                  Финальный подсчёт и спорные объекты
                </div>
                <p>
                  <strong className="text-amber-100">Поля (Крестьяне):</strong> не возвращаются
                  до конца партии; приносят по 3 очка за каждый <em>завершённый</em> город,
                  граничащий с этим полем.
                </p>
                <p>
                  <strong className="text-amber-100">Незавершённые объекты:</strong> в конце
                  игры приносят по 1 очку за плитку/щит (монастырь — по 1 очку за себя и каждую
                  соседнюю плитку).
                </p>
                <p>
                  <strong className="text-amber-100">Борьба за объект:</strong> если на одном
                  объекте встретились миплы разных игроков, очки получают только лидеры по
                  суммарной силе (при равенстве — все лидеры получают полные очки).
                </p>
              </div>
            </div>
          </section>

          {/* 2. Active Expansions (or all expansions when not inGameMode) */}
          {activeGuides.length > 0 && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-medium uppercase tracking-wider text-amber-400 px-1">
                <span>
                  {inGameMode
                    ? `Активные дополнения (${activeGuides.length})`
                    : 'Дополнения'}
                </span>
                <div className="flex-1 h-px bg-amber-700/40" />
              </div>
              {activeGuides.map((guide) => renderExpansionCard(guide, false))}
            </div>
          )}

          {/* 3. Disabled Expansions (only shown in separate muted section when inGameMode) */}
          {inGameMode && disabledGuides.length > 0 && (
            <div className="space-y-3.5 pt-1">
              <div className="flex items-center gap-2 text-sm font-medium uppercase tracking-wider text-stone-400 px-1">
                <span>Отключённые в этой партии ({disabledGuides.length})</span>
                <div className="flex-1 h-px bg-stone-800" />
              </div>
              {disabledGuides.map((guide) => renderExpansionCard(guide, true))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

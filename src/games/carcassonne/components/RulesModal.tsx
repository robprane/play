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
  enabledDecks?: DeckName[];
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
  title: string;
  tilesPerSet: number;
  summary: string;
  items: IllustratedItem[];
  bullets: { title: string; text: string }[];
}

const BASE_ITEMS: IllustratedItem[] = [
  {
    img: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/FollowerBlue01.png',
    label: 'Meeple',
    sublabel: 'Knight / Highwayman / Monk',
    isMeeple: true,
  },
  {
    img: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/FollowerBlue04.png',
    label: 'Farmer',
    sublabel: 'Lies on a field until game end',
    isMeeple: true,
  },
  {
    img: '/game-assets/carcassonne/Content/Images/cards_xl/cards_xpak/02.png',
    label: 'City with Pennant',
    sublabel: '2 pts per tile and pennant',
  },
  {
    img: '/game-assets/carcassonne/Content/Images/cards_xl/cards_xpak/20.png',
    label: 'Road',
    sublabel: '1 pt per tile',
  },
  {
    img: '/game-assets/carcassonne/Content/Images/cards_xl/cards_xpak/01.png',
    label: 'Cloister',
    sublabel: '9 pts when surrounded',
  },
  {
    img: '/game-assets/carcassonne/Content/Images/cards_xl/cards_xpak/03.png',
    label: 'Field, Road & City',
    sublabel: '3 pts per adjacent completed city',
  },
];

const EXPANSION_GUIDES: ExpansionGuide[] = [
  {
    deck: DeckName.TavernsAndCathedrals,
    title: 'Inns & Cathedrals',
    tilesPerSet: DECK_TILE_COUNTS[DeckName.TavernsAndCathedrals],
    summary:
      'Raises the stakes for major cities and roads and gives each player a double-strength Large Follower.',
    items: [
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/followerBigBlue01.png',
        label: 'Large Follower (×2)',
        sublabel: 'Counts as 2 meeples',
        isMeeple: true,
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext1_xpak/09.png',
        label: 'Cathedral',
        sublabel: '3 pts/city tile or 0',
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext1_xpak/10.png',
        label: 'Inn by the Lake',
        sublabel: '2 pts/road tile or 0',
      },
    ],
    bullets: [
      {
        title: 'Large Follower:',
        text: 'Placed using normal follower rules, but counts with strength 2 when deciding majority in a city, road, or field.',
      },
      {
        title: 'Cathedral:',
        text: 'A completed city containing a cathedral scores 3 points per tile and pennant instead of 2, but scores 0 if left incomplete.',
      },
      {
        title: 'Inn:',
        text: 'A completed road adjacent to an inn scores 2 points per tile instead of 1, but scores 0 if left incomplete.',
      },
    ],
  },
  {
    deck: DeckName.River,
    title: 'The River II',
    tilesPerSet: DECK_TILE_COUNTS[DeckName.River],
    summary:
      'Opens the match by building a branching river before drawing from the standard tile stack.',
    items: [
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsriver_xpak/00.png',
        label: 'River Spring',
        sublabel: 'Starting tile',
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsriver_xpak/01.png',
        label: 'Fork',
        sublabel: 'Splits the river into 2 branches',
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsriver_xpak/04.png',
        label: 'Pig Herd',
        sublabel: '+1 pt per city on that field',
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsriver_xpak/11.png',
        label: 'Volcano / Lake',
        sublabel: 'Ends a river branch',
      },
    ],
    bullets: [
      {
        title: 'River Opening:',
        text: 'River tiles are placed first before main tiles. Each tile must extend the river without creating immediate U-turns.',
      },
      {
        title: 'Special River Tiles:',
        text: 'Includes a cloister, an inn by a road, and a pig-herd farm (grants +1 pt per completed city to controlling farmers). Followers cannot be placed directly on the river itself.',
      },
      {
        title: 'Multiple Sets:',
        text: 'Adding ×2 or more river sets creates extra forks and lakes before the main deck begins.',
      },
    ],
  },
  {
    deck: DeckName.TradersAndBuilders,
    title: 'Traders & Builders',
    tilesPerSet: DECK_TILE_COUNTS[DeckName.TradersAndBuilders],
    summary:
      'Introduces trade goods in cities along with the Builder (extra turn) and Pig (boosts fields).',
    items: [
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/BuilderBlue.png',
        label: 'Builder',
        sublabel: 'Double turn on expansion',
        isMeeple: true,
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/TraderRed.png',
        label: 'Pig',
        sublabel: '+1 pt per completed city',
        isMeeple: true,
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext2_xpak/00.png',
        label: 'Wine',
        sublabel: 'Goods token (+10 majority)',
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext2_xpak/02.png',
        label: 'Grain',
        sublabel: 'Goods token (+10 majority)',
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext2_xpak/08.png',
        label: 'Cloth',
        sublabel: 'Goods token (+10 majority)',
      },
    ],
    bullets: [
      {
        title: 'Trade Goods (Wine, Grain, Cloth):',
        text: 'Whoever completes a city collects all goods symbols inside it, regardless of who owns knights there. Most tokens of each type earns +10 pts at game end.',
      },
      {
        title: 'Builder:',
        text: 'Placed on a road or city where you already have a follower. Extending that feature grants one bonus turn immediately (once per turn). Adds no majority strength.',
      },
      {
        title: 'Pig:',
        text: 'Placed on a field where you already have a farmer. If you control or share control of that field at game end, each completed city pays +1 extra point.',
      },
    ],
  },
  {
    deck: DeckName.Festival,
    title: 'The Festival',
    tilesPerSet: DECK_TILE_COUNTS[DeckName.Festival],
    summary:
      '10 anniversary tiles that allow reclaiming a stranded follower from anywhere on the board.',
    items: [
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext4_xpak/00.png',
        label: 'Festival Tile',
        sublabel: 'Fireworks emblem',
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext4_xpak/02.png',
        label: 'Reclaim Follower (🎪)',
        sublabel: 'Return any own figure',
      },
    ],
    bullets: [
      {
        title: 'Festival Action:',
        text: 'After placing a Festival tile, instead of deploying a new figure you may click 🎪 to pull any of your followers, Builders, or Pigs back to your supply.',
      },
      {
        title: 'Tactical Rescue:',
        text: 'Ideal for freeing knights trapped in stalled cities or redeploying your Large Follower.',
      },
    ],
  },
  {
    deck: DeckName.CropCircles,
    title: 'Crop Circles',
    tilesPerSet: DECK_TILE_COUNTS[DeckName.CropCircles],
    summary:
      '6 mysterious tiles triggering a simultaneous board-wide action on farms, cities, or roads.',
    items: [
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext3_xpak/00.png',
        label: 'Pitchfork — Fields',
        sublabel: 'Affects farmers',
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext3_xpak/02.png',
        label: 'Shield — Cities',
        sublabel: 'Affects knights',
      },
      {
        img: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext3_xpak/04.png',
        label: 'Club — Roads',
        sublabel: 'Affects highwaymen',
      },
    ],
    bullets: [
      {
        title: 'Choose Global Effect:',
        text: 'After normal scoring on a Crop Circle tile, the active player chooses one action for every player in turn order:',
      },
      {
        title: '+1 Follower:',
        text: 'Each player may place a second follower next to one of their existing followers on that feature type.',
      },
      {
        title: '−1 Follower:',
        text: 'Each player must remove one of their followers from the matching feature type back to their supply.',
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
      {items.map((item, idx) => (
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
                muted ? 'game-text-secondary' : 'game-text'
              }`}
            >
              {item.label}
            </div>
            {item.sublabel && (
              <div className="text-sm game-text-muted leading-snug mt-0.5">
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
            {guide.title}
          </h4>

          <div className="flex items-center gap-2">
            <span className="text-sm game-text-muted">{guide.tilesPerSet} tiles / set</span>
            {inGameMode ? (
              isDisabledSection ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full game-control game-text-muted text-sm font-medium uppercase tracking-wide">
                  <MinusCircle className="w-3.5 h-3.5" />
                  Off
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/18 dark:bg-emerald-950/90 border border-emerald-500/60 text-emerald-700 dark:text-emerald-300 text-sm font-medium uppercase tracking-wide">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Active{count > 1 ? ` ×${count}` : ''}
                </span>
              )
            ) : (
              counts &&
              isActive && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full game-accent-badge text-sm font-medium">
                  Selected ×{count}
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
          {guide.summary}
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
                Carcassonne Rules & Expansions
              </h3>
              {inGameMode && (
                <p className="text-sm game-accent-text truncate">
                  Active expansions for this match appear first
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-24 h-9 rounded-lg game-control text-sm font-medium inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
          <section
            className={`rounded-2xl border p-4 sm:p-5 ${
              inGameMode ? 'game-accent-card shadow-lg' : 'game-surface'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b game-divider">
              <h4 className="text-lg font-medium game-accent-text">Base Game Rules</h4>
              <div className="flex items-center gap-2">
                <span className="text-sm game-text-muted">72 tiles / set</span>
                {counts && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/18 dark:bg-emerald-950/90 border border-emerald-500/60 text-emerald-700 dark:text-emerald-300 text-sm font-medium uppercase tracking-wide">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Active{basicCount > 1 ? ` ×${basicCount}` : ''}
                  </span>
                )}
              </div>
            </div>

            <p className="text-base game-text-primary mt-3 leading-relaxed">
              On your turn, place the drawn terrain tile matching all touching roads, cities,
              fields, and rivers, then optionally deploy one follower onto a free feature on{' '}
              <strong>that tile</strong>.
            </p>

            {renderIllustrationStrip(BASE_ITEMS, false)}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-base game-text-secondary leading-relaxed">
              <div className="game-control rounded-xl p-3.5 space-y-2">
                <div className="text-base font-medium game-accent-text">Mid-Game Scoring</div>
                <p>
                  <strong className="game-text">City:</strong> 2 pts per tile and pennant once
                  fully enclosed by walls.
                </p>
                <p>
                  <strong className="game-text">Road:</strong> 1 pt per tile when both ends
                  are closed.
                </p>
                <p>
                  <strong className="game-text">Cloister:</strong> 9 pts once surrounded by
                  all 8 neighboring tiles. Scored followers return to supply.
                </p>
              </div>

              <div className="game-control rounded-xl p-3.5 space-y-2">
                <div className="text-base font-medium game-accent-text">
                  Final Scoring & Majorities
                </div>
                <p>
                  <strong className="game-text">Fields (Farmers):</strong> Remain until end of
                  game; score 3 pts per adjacent <em>completed</em> city.
                </p>
                <p>
                  <strong className="game-text">Incomplete Features:</strong> Score 1 pt per
                  tile/pennant (1 pt per tile for cloisters).
                </p>
                <p>
                  <strong className="game-text">Ties:</strong> If multiple players share a
                  feature, highest total meeple strength scores full points (ties share equally).
                </p>
              </div>
            </div>
          </section>

          {activeGuides.length > 0 && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-medium uppercase tracking-wider game-accent-text px-1">
                <span>
                  {inGameMode ? `Active Expansions (${activeGuides.length})` : 'Expansions'}
                </span>
                <div className="flex-1 h-px game-divider border-t" />
              </div>
              {activeGuides.map((guide) => renderExpansionCard(guide, false))}
            </div>
          )}

          {inGameMode && disabledGuides.length > 0 && (
            <div className="space-y-3.5 pt-1">
              <div className="flex items-center gap-2 text-sm font-medium uppercase tracking-wider game-text-muted px-1">
                <span>Inactive in This Match ({disabledGuides.length})</span>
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

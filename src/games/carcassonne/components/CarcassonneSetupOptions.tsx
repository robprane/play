import React, { useMemo, useState } from 'react';
import { BookOpen, Minus, Plus, Sparkles } from 'lucide-react';
import {
  DECK_FOLLOWER_LIMITS,
  DECK_TILE_COUNTS,
  DeckCounts,
  FollowerDeckName,
  MAX_DECK_COUNT,
  SelectableDeckName,
  computeAutoDeckFollowers,
  computeTotalTilesCount,
  deckCountsToEnabledDecks,
  normalizeDeckCounts,
  normalizeDeckFollowerSettings,
  resolveStartingFollowers,
} from '../engine/DeckLoader';
import {
  CarcassonneGameConfig,
  DEFAULT_CARCASSONNE_CONFIG,
  DeckFollowerSettings,
  DeckName,
} from '../config';
import '../style.css';
import { CarcassonneMessageKey, useCarcassonneT } from '../i18n';
import { RulesModal } from './RulesModal';

interface DeckFollowerMeta {
  deck: FollowerDeckName;
  labelKey: CarcassonneMessageKey;
  autoHintKey: CarcassonneMessageKey;
  sprites: { src: string; alt: string }[];
}

interface DeckCardMeta {
  deck: SelectableDeckName;
  titleKey: CarcassonneMessageKey;
  tileCount: number;
  minCount: number;
  sampleTileImg: string;
  descKey: CarcassonneMessageKey;
  followerMeta?: DeckFollowerMeta;
}

const DECKS_META: DeckCardMeta[] = [
  {
    deck: DeckName.Basic,
    titleKey: 'deck.Basic.title',
    tileCount: DECK_TILE_COUNTS[DeckName.Basic],
    minCount: 1,
    sampleTileImg: '/game-assets/carcassonne/Content/Images/cards_xl/cards_xpak/03.png',
    descKey: 'deck.Basic.desc',
    followerMeta: {
      deck: DeckName.Basic,
      labelKey: 'deck.Basic.followerLabel',
      autoHintKey: 'deck.Basic.followerHint',
      sprites: [
        {
          src: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/FollowerBlue01.png',
          alt: 'Meeple',
        },
      ],
    },
  },
  {
    deck: DeckName.TavernsAndCathedrals,
    titleKey: 'deck.TavernsAndCathedrals.title',
    tileCount: DECK_TILE_COUNTS[DeckName.TavernsAndCathedrals],
    minCount: 0,
    sampleTileImg: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext1_xpak/09.png',
    descKey: 'deck.TavernsAndCathedrals.desc',
    followerMeta: {
      deck: DeckName.TavernsAndCathedrals,
      labelKey: 'deck.TavernsAndCathedrals.followerLabel',
      autoHintKey: 'deck.TavernsAndCathedrals.followerHint',
      sprites: [
        {
          src: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/followerBigBlue01.png',
          alt: 'Large Meeple',
        },
      ],
    },
  },
  {
    deck: DeckName.River,
    titleKey: 'deck.River.title',
    tileCount: DECK_TILE_COUNTS[DeckName.River],
    minCount: 0,
    sampleTileImg: '/game-assets/carcassonne/Content/Images/cards_xl/cardsriver_xpak/01.png',
    descKey: 'deck.River.desc',
  },
  {
    deck: DeckName.TradersAndBuilders,
    titleKey: 'deck.TradersAndBuilders.title',
    tileCount: DECK_TILE_COUNTS[DeckName.TradersAndBuilders],
    minCount: 0,
    sampleTileImg: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext2_xpak/00.png',
    descKey: 'deck.TradersAndBuilders.desc',
    followerMeta: {
      deck: DeckName.TradersAndBuilders,
      labelKey: 'deck.TradersAndBuilders.followerLabel',
      autoHintKey: 'deck.TradersAndBuilders.followerHint',
      sprites: [
        {
          src: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/BuilderBlue.png',
          alt: 'Builder',
        },
        {
          src: '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/TraderRed.png',
          alt: 'Pig',
        },
      ],
    },
  },
  {
    deck: DeckName.Festival,
    titleKey: 'deck.Festival.title',
    tileCount: DECK_TILE_COUNTS[DeckName.Festival],
    minCount: 0,
    sampleTileImg: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext4_xpak/02.png',
    descKey: 'deck.Festival.desc',
  },
  {
    deck: DeckName.CropCircles,
    titleKey: 'deck.CropCircles.title',
    tileCount: DECK_TILE_COUNTS[DeckName.CropCircles],
    minCount: 0,
    sampleTileImg: '/game-assets/carcassonne/Content/Images/cards_xl/cardsext3_xpak/00.png',
    descKey: 'deck.CropCircles.desc',
  },
];

interface DeckFollowerRowProps {
  meta: DeckFollowerMeta;
  deckCount: number;
  manualValue: number | null;
  readOnly: boolean;
  onSetManual: (val: number | null) => void;
  onAdjust: (delta: number) => void;
}

const DeckFollowerRow: React.FC<DeckFollowerRowProps> = ({
  meta,
  deckCount,
  manualValue,
  readOnly,
  onSetManual,
  onAdjust,
}) => {
  const { t } = useCarcassonneT();
  const limits = DECK_FOLLOWER_LIMITS[meta.deck];
  const isEnabled = deckCount > 0;
  const autoValue = computeAutoDeckFollowers(meta.deck, deckCount);
  const isAuto = manualValue === null;
  const effectiveValue = isEnabled ? (isAuto ? autoValue : manualValue) : 0;
  const [draft, setDraft] = useState<string | null>(null);

  if (!isEnabled) {
    if (manualValue === null) return null;
    return (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-2 pt-2 border-t game-divider flex items-center justify-between gap-2 text-sm game-text-muted"
        >
          <span className="truncate">
            {t('setup.customCount')}{' '}
            <span className="game-text-primary font-medium">{manualValue}</span>
          </span>
          {!readOnly && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSetManual(null);
              }}
              className="w-24 h-7 rounded-lg game-control hover:border-emerald-500/60 hover:text-emerald-700 dark:hover:text-emerald-200 text-sm font-medium inline-flex items-center justify-center whitespace-nowrap shrink-0"
            >
              {t('setup.resetAuto')}
            </button>
          )}
        </div>
    );
  }

  const commitDraft = () => {
    if (draft === null) return;
    const trimmed = draft.trim();
    setDraft(null);
    if (!trimmed) return;
    const parsed = parseInt(trimmed, 10);
    if (!Number.isNaN(parsed)) {
      onSetManual(parsed);
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="mt-2 pt-2 border-t game-divider flex flex-wrap items-center justify-between gap-2"
    >
      <div className="flex items-center gap-1.5 min-w-0" title={t(meta.autoHintKey)}>
        <div className="flex items-center -space-x-1 shrink-0">
          {meta.sprites.map((sp) => (
            <img
              key={sp.alt}
              src={sp.src}
              alt={sp.alt}
              width={20}
              height={20}
              className="w-5 h-5 shrink-0 object-contain"
            />
          ))}
        </div>
        <span className="text-sm font-medium game-text-primary truncate">{t(meta.labelKey)}</span>
      </div>

      {!readOnly ? (
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-1 game-input rounded-lg p-0.5">
            <button
              type="button"
              disabled={effectiveValue <= limits.min}
              onClick={(e) => {
                e.stopPropagation();
                setDraft(null);
                onAdjust(-1);
              }}
              className="w-7 h-7 rounded-md flex items-center justify-center game-control disabled:opacity-35"
            >
              <Minus className="w-4 h-4" />
            </button>
            <input
              type="text"
              inputMode="numeric"
              data-spatial-nav="ignore"
              value={draft !== null ? draft : String(effectiveValue)}
              onFocus={(e) => {
                setDraft(String(effectiveValue));
                e.currentTarget.select();
              }}
              onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, '').slice(0, 2))}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
                else if (e.key === 'Escape') {
                  setDraft(null);
                  e.currentTarget.blur();
                }
              }}
              className={`w-10 text-center bg-transparent text-sm font-medium tabular-nums focus:outline-none rounded ${
                isAuto
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'game-accent-text'
              }`}
            />
            <button
              type="button"
              disabled={effectiveValue >= limits.max}
              onClick={(e) => {
                e.stopPropagation();
                setDraft(null);
                onAdjust(1);
              }}
              className="w-7 h-7 rounded-md flex items-center justify-center game-control hover:bg-amber-500 hover:text-stone-950 game-accent-text disabled:opacity-35"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDraft(null);
              if (!isAuto) onSetManual(null);
            }}
            className={`w-24 h-8 rounded-lg text-sm font-medium border inline-flex items-center justify-center whitespace-nowrap tabular-nums shrink-0 ${
              isAuto
                ? 'bg-emerald-500/18 dark:bg-emerald-950/80 border-emerald-500/60 text-emerald-700 dark:text-emerald-300 cursor-default'
                : 'game-control hover:border-emerald-500/60'
            }`}
          >
            {isAuto ? t('setup.auto') : t('setup.autoValue', { count: autoValue })}
          </button>
        </div>
      ) : (
        <span className="px-2.5 h-8 rounded-lg game-surface text-sm font-medium game-accent-text inline-flex items-center tabular-nums">
          {isAuto
            ? t('setup.autoTag', { count: effectiveValue })
            : t('setup.customTag', { count: effectiveValue })}
        </span>
      )}
    </div>
  );
};

interface CarcassonneSetupOptionsProps {
  config: CarcassonneGameConfig;
  onChangeConfig: (next: CarcassonneGameConfig) => void;
  readOnly: boolean;
}

export const CarcassonneSetupOptions: React.FC<CarcassonneSetupOptionsProps> = ({
  config,
  onChangeConfig,
  readOnly,
}) => {
  const { t } = useCarcassonneT();
  const [showRulesModal, setShowRulesModal] = useState(false);

  const safeCfg = config || DEFAULT_CARCASSONNE_CONFIG;
  const deckCounts = useMemo(
    () => normalizeDeckCounts(safeCfg.enabledDecks),
    [safeCfg.enabledDecks]
  );
  const followerSettings = useMemo(
    () => normalizeDeckFollowerSettings(safeCfg.followerSettings),
    [safeCfg.followerSettings]
  );
  const enabledDecks = useMemo(() => deckCountsToEnabledDecks(deckCounts), [deckCounts]);
  const totalTilesCount = computeTotalTilesCount(deckCounts);
  const startingFollowers = useMemo(
    () => resolveStartingFollowers(enabledDecks, followerSettings),
    [enabledDecks, followerSettings]
  );

  const setDeckCount = (deck: SelectableDeckName, raw: number) => {
    if (readOnly) return;
    const min = deck === DeckName.Basic ? 1 : 0;
    const clamped = Math.max(min, Math.min(MAX_DECK_COUNT, Math.floor(raw)));
    const nextCounts: DeckCounts = { ...deckCounts, [deck]: clamped };
    onChangeConfig({
      enabledDecks: deckCountsToEnabledDecks(nextCounts),
      followerSettings,
    });
  };

  const setFollowerOverride = (deck: FollowerDeckName, rawVal: number | null) => {
    if (readOnly) return;
    let sanitized: number | null = null;
    if (rawVal !== null) {
      const { min, max } = DECK_FOLLOWER_LIMITS[deck];
      sanitized = Math.max(min, Math.min(max, Math.floor(rawVal)));
    }
    const nextSettings: DeckFollowerSettings = {
      ...followerSettings,
      [deck]: sanitized,
    };
    onChangeConfig({
      enabledDecks,
      followerSettings: nextSettings,
    });
  };

  const adjustFollowerCount = (deck: FollowerDeckName, delta: number) => {
    const dc = deckCounts[deck] ?? (deck === DeckName.Basic ? 1 : 0);
    const curr =
      followerSettings[deck] !== null
        ? followerSettings[deck]!
        : computeAutoDeckFollowers(deck, dc);
    setFollowerOverride(deck, curr + delta);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b game-divider">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 game-accent-text" />
          <h3 className="text-lg font-medium game-text">{t('setup.expansions')}</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            data-reaction-target="rules-btn"
            type="button"
            onClick={() => setShowRulesModal(true)}
            className="h-9 px-3 rounded-lg game-control game-accent-text text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 game-accent-text" />
            <span>{t('setup.rules')}</span>
          </button>
          <span
            data-reaction-target="carc-tiles-badge"
            className="h-9 px-3 rounded-lg game-accent-badge text-sm font-medium inline-flex items-center tabular-nums whitespace-nowrap"
          >
            {t('setup.tilesTotal', { count: totalTilesCount })}
          </span>
        </div>
      </div>

      {/* Per-player starting figures summary */}
      <div
        data-reaction-target="carc-figures"
        className="px-3 py-2 rounded-xl game-surface flex flex-wrap items-center justify-between gap-2 text-sm"
      >
        <span className="game-text-muted font-medium">{t('setup.figuresPerPlayer')}</span>
        <div className="flex flex-wrap items-center gap-2.5 game-text-primary font-medium tabular-nums">
          <span className="inline-flex items-center gap-1">
            <img
              src="/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/FollowerBlue01.png"
              alt="Meeples"
              width={18}
              height={18}
              className="w-4.5 h-4.5 shrink-0 object-contain"
            />
            <span>×{startingFollowers.normal}</span>
          </span>
          {startingFollowers.big > 0 && (
            <span className="inline-flex items-center gap-1 game-accent-text">
              <img
                src="/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/followerBigBlue01.png"
                alt="Large Meeple"
                width={18}
                height={18}
                className="w-4.5 h-4.5 shrink-0 object-contain"
              />
              <span>×{startingFollowers.big}</span>
            </span>
          )}
          {startingFollowers.builder > 0 && (
            <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
              <img
                src="/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/BuilderBlue.png"
                alt="Builder"
                width={18}
                height={18}
                className="w-4.5 h-4.5 shrink-0 object-contain"
              />
              <span>×{startingFollowers.builder}</span>
            </span>
          )}
          {startingFollowers.pig > 0 && (
            <span className="inline-flex items-center gap-1 text-pink-700 dark:text-pink-300">
              <img
                src="/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/TraderRed.png"
                alt="Pig"
                width={18}
                height={18}
                className="w-4.5 h-4.5 shrink-0 object-contain"
              />
              <span>×{startingFollowers.pig}</span>
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {DECKS_META.map((exp) => {
          const count = deckCounts[exp.deck] ?? exp.minCount;
          const isSelected = count > 0;
          const canToggle = !readOnly && exp.minCount === 0;

          return (
            <div
              key={exp.deck}
              data-reaction-target={`carc-deck:${exp.deck}`}
              role={canToggle ? 'button' : undefined}
              tabIndex={canToggle ? 0 : undefined}
              aria-pressed={canToggle ? isSelected : undefined}
              onClick={() => {
                if (canToggle) setDeckCount(exp.deck, count > 0 ? 0 : 1);
              }}
              onKeyDown={(e) => {
                if (!canToggle) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setDeckCount(exp.deck, count > 0 ? 0 : 1);
                }
              }}
              className={`${
                canToggle ? 'cursor-pointer' : 'cursor-default'
              } p-3.5 rounded-xl border transition flex flex-col justify-between ${
                isSelected
                  ? 'game-accent-card shadow'
                  : 'game-surface-interactive opacity-85 hover:opacity-100'
              }`}
            >
              <div className="flex items-start gap-3">
                <img
                  src={exp.sampleTileImg}
                  alt={t(exp.titleKey)}
                  className={`w-11 h-11 rounded-lg object-cover border border-stone-400/50 dark:border-stone-600 shrink-0 ${
                    !isSelected ? 'grayscale-[45%]' : ''
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-medium text-base game-text block truncate">
                        {t(exp.titleKey)}
                      </span>
                      <span className="text-sm font-medium game-accent-text tabular-nums">
                        {count > 0
                          ? count > 1
                            ? t('setup.tilesCountMulti', {
                                total: exp.tileCount * count,
                                perSet: exp.tileCount,
                                sets: count,
                              })
                            : t('setup.tilesCount', { count: exp.tileCount * count })
                          : t('setup.moreTiles', { count: exp.tileCount })}
                      </span>
                    </div>

                    {!readOnly ? (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-1 game-input rounded-lg p-0.5 shrink-0"
                      >
                        <button
                          type="button"
                          disabled={count <= exp.minCount}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeckCount(exp.deck, count - 1);
                          }}
                          className="w-7 h-7 rounded-md flex items-center justify-center game-control disabled:opacity-35"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span
                          className={`min-w-[2.25rem] text-center text-sm font-medium tabular-nums ${
                            count > 0 ? 'game-accent-text' : 'game-text-muted'
                          }`}
                        >
                          ×{count}
                        </span>
                        <button
                          type="button"
                          disabled={count >= MAX_DECK_COUNT}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeckCount(exp.deck, count + 1);
                          }}
                          className="w-7 h-7 rounded-md flex items-center justify-center game-control hover:bg-amber-500 hover:text-stone-950 game-accent-text disabled:opacity-35"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-lg text-sm font-medium game-surface game-accent-text shrink-0 tabular-nums">
                        ×{count}
                      </span>
                    )}
                  </div>
                  <p className="text-sm game-text-secondary mt-1 leading-relaxed">
                    {t(exp.descKey)}
                  </p>
                </div>
              </div>

              {exp.followerMeta && (
                <DeckFollowerRow
                  meta={exp.followerMeta}
                  deckCount={count}
                  manualValue={followerSettings[exp.followerMeta.deck]}
                  readOnly={readOnly}
                  onSetManual={(v) => setFollowerOverride(exp.followerMeta!.deck, v)}
                  onAdjust={(d) => adjustFollowerCount(exp.followerMeta!.deck, d)}
                />
              )}
            </div>
          );
        })}
      </div>

      {showRulesModal && (
        <RulesModal
          enabledDecks={enabledDecks}
          inGameMode={false}
          onClose={() => setShowRulesModal(false)}
        />
      )}
    </div>
  );
};

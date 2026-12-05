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
import { RulesModal } from './RulesModal';

interface DeckFollowerMeta {
  deck: FollowerDeckName;
  label: string;
  autoHint: string;
  sprites: { src: string; alt: string }[];
}

interface DeckCardMeta {
  deck: SelectableDeckName;
  title: string;
  tileCount: number;
  minCount: number;
  sampleTileImg: string;
  description: string;
  followerMeta?: DeckFollowerMeta;
}

const DECKS_META: DeckCardMeta[] = [
  {
    deck: DeckName.Basic,
    title: 'Base Game',
    tileCount: DECK_TILE_COUNTS[DeckName.Basic],
    minCount: 1,
    sampleTileImg: '/assets/Content/Images/cards_xl/cards_xpak/03.png',
    description: 'Classic 72 Carcassonne tiles (1–10 sets).',
    followerMeta: {
      deck: DeckName.Basic,
      label: 'Meeples',
      autoHint: 'Auto: 7 meeples per 2 deck sets (1–2 → 7, 3–4 → 14, …)',
      sprites: [
        {
          src: '/assets/Content/Images/cards_xl/followers_animated_xpak/FollowerBlue01.png',
          alt: 'Meeple',
        },
      ],
    },
  },
  {
    deck: DeckName.TavernsAndCathedrals,
    title: 'Inns & Cathedrals',
    tileCount: DECK_TILE_COUNTS[DeckName.TavernsAndCathedrals],
    minCount: 0,
    sampleTileImg: '/assets/Content/Images/cards_xl/cardsext1_xpak/09.png',
    description:
      'Large Follower (2× strength), Cathedrals (3 pts/tile or 0), and Inns (2 pts/road tile or 0).',
    followerMeta: {
      deck: DeckName.TavernsAndCathedrals,
      label: 'Large Meeple',
      autoHint: 'Auto: 1 large meeple per 2 deck sets',
      sprites: [
        {
          src: '/assets/Content/Images/cards_xl/followers_animated_xpak/followerBigBlue01.png',
          alt: 'Large Meeple',
        },
      ],
    },
  },
  {
    deck: DeckName.River,
    title: 'The River II',
    tileCount: DECK_TILE_COUNTS[DeckName.River],
    minCount: 0,
    sampleTileImg: '/assets/Content/Images/cards_xl/cardsriver_xpak/01.png',
    description:
      'Start the game by building a branching river with an inn, cloister, and pig farm.',
  },
  {
    deck: DeckName.TradersAndBuilders,
    title: 'Traders & Builders',
    tileCount: DECK_TILE_COUNTS[DeckName.TradersAndBuilders],
    minCount: 0,
    sampleTileImg: '/assets/Content/Images/cards_xl/cardsext2_xpak/00.png',
    description:
      'Trade Goods (+10 bonus), Builder (double turn), and Pig (+1 pt per completed city).',
    followerMeta: {
      deck: DeckName.TradersAndBuilders,
      label: 'Builder & Pig',
      autoHint: 'Auto: 1 Builder and 1 Pig per 2 deck sets',
      sprites: [
        {
          src: '/assets/Content/Images/cards_xl/followers_animated_xpak/BuilderBlue.png',
          alt: 'Builder',
        },
        {
          src: '/assets/Content/Images/cards_xl/followers_animated_xpak/TraderRed.png',
          alt: 'Pig',
        },
      ],
    },
  },
  {
    deck: DeckName.Festival,
    title: 'The Festival',
    tileCount: DECK_TILE_COUNTS[DeckName.Festival],
    minCount: 0,
    sampleTileImg: '/assets/Content/Images/cards_xl/cardsext4_xpak/02.png',
    description: 'Return any of your placed followers instead of placing a new one.',
  },
  {
    deck: DeckName.CropCircles,
    title: 'Crop Circles',
    tileCount: DECK_TILE_COUNTS[DeckName.CropCircles],
    minCount: 0,
    sampleTileImg: '/assets/Content/Images/cards_xl/cardsext3_xpak/00.png',
    description:
      'Special tiles that allow players to add or remove a follower from matching features.',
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
        className="mt-2 pt-2 border-t border-stone-800/80 flex items-center justify-between gap-2 text-sm text-stone-400"
      >
        <span className="truncate">
          Custom count: <span className="text-stone-200 font-medium">{manualValue}</span>
        </span>
        {!readOnly && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSetManual(null);
            }}
            className="w-24 h-7 rounded-lg bg-stone-800 hover:bg-emerald-950 text-stone-300 hover:text-emerald-200 border border-stone-700 text-sm font-medium inline-flex items-center justify-center whitespace-nowrap shrink-0"
          >
            Reset Auto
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
      className="mt-2 pt-2 border-t border-amber-800/40 flex flex-wrap items-center justify-between gap-2"
    >
      <div className="flex items-center gap-1.5 min-w-0" title={meta.autoHint}>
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
        <span className="text-sm font-medium text-stone-200 truncate">{meta.label}</span>
      </div>

      {!readOnly ? (
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-1 bg-stone-950/90 border border-stone-700 rounded-lg p-0.5">
            <button
              type="button"
              disabled={effectiveValue <= limits.min}
              onClick={(e) => {
                e.stopPropagation();
                setDraft(null);
                onAdjust(-1);
              }}
              className="w-7 h-7 rounded-md flex items-center justify-center bg-stone-800 hover:bg-stone-700 text-stone-200 disabled:opacity-35"
            >
              <Minus className="w-4 h-4" />
            </button>
            <input
              type="text"
              inputMode="numeric"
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
              className={`w-10 text-center bg-transparent text-sm font-medium tabular-nums focus:outline-none focus:bg-stone-800 rounded ${
                isAuto ? 'text-emerald-300' : 'text-amber-300'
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
              className="w-7 h-7 rounded-md flex items-center justify-center bg-stone-800 hover:bg-amber-500 hover:text-stone-950 text-amber-300 disabled:opacity-35"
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
                ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300 cursor-default'
                : 'bg-stone-800 hover:bg-emerald-950/80 border-stone-600 text-stone-200 hover:text-emerald-200'
            }`}
          >
            {isAuto ? 'Auto' : `Auto (${autoValue})`}
          </button>
        </div>
      ) : (
        <span className="px-2.5 h-8 rounded-lg bg-stone-950/80 border border-stone-700 text-sm font-medium text-amber-200 inline-flex items-center tabular-nums">
          {effectiveValue} {isAuto ? '(auto)' : '(custom)'}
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
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-800">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <h3 className="text-lg font-medium text-amber-100">Expansions</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            className="h-9 px-3 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 hover:border-amber-500/60 text-amber-200 text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 text-amber-400" />
            <span>Rules</span>
          </button>
          <span className="h-9 px-3 rounded-lg bg-amber-950/70 border border-amber-700/50 text-sm font-medium text-amber-300 inline-flex items-center tabular-nums whitespace-nowrap">
            {totalTilesCount} tiles
          </span>
        </div>
      </div>

      {/* Per-player starting figures summary */}
      <div className="px-3 py-2 rounded-xl bg-stone-950/80 border border-stone-800 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-stone-400 font-medium">Figures per player:</span>
        <div className="flex flex-wrap items-center gap-2.5 text-stone-200 font-medium tabular-nums">
          <span className="inline-flex items-center gap-1">
            <img
              src="/assets/Content/Images/cards_xl/followers_animated_xpak/FollowerBlue01.png"
              alt="Meeples"
              width={18}
              height={18}
              className="w-4.5 h-4.5 shrink-0 object-contain"
            />
            <span>×{startingFollowers.normal}</span>
          </span>
          {startingFollowers.big > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-300">
              <img
                src="/assets/Content/Images/cards_xl/followers_animated_xpak/followerBigBlue01.png"
                alt="Large Meeple"
                width={18}
                height={18}
                className="w-4.5 h-4.5 shrink-0 object-contain"
              />
              <span>×{startingFollowers.big}</span>
            </span>
          )}
          {startingFollowers.builder > 0 && (
            <span className="inline-flex items-center gap-1 text-sky-300">
              <img
                src="/assets/Content/Images/cards_xl/followers_animated_xpak/BuilderBlue.png"
                alt="Builder"
                width={18}
                height={18}
                className="w-4.5 h-4.5 shrink-0 object-contain"
              />
              <span>×{startingFollowers.builder}</span>
            </span>
          )}
          {startingFollowers.pig > 0 && (
            <span className="inline-flex items-center gap-1 text-pink-300">
              <img
                src="/assets/Content/Images/cards_xl/followers_animated_xpak/TraderRed.png"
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
              role={canToggle ? 'button' : undefined}
              onClick={() => {
                if (canToggle) setDeckCount(exp.deck, count > 0 ? 0 : 1);
              }}
              className={`${
                canToggle ? 'cursor-pointer' : 'cursor-default'
              } p-3.5 rounded-xl border transition flex flex-col justify-between ${
                isSelected
                  ? 'bg-amber-950/45 hover:bg-amber-950/60 border-amber-500 shadow'
                  : 'bg-stone-950/60 hover:bg-stone-900/80 border-stone-800 opacity-80 hover:opacity-100'
              }`}
            >
              <div className="flex items-start gap-3">
                <img
                  src={exp.sampleTileImg}
                  alt={exp.title}
                  className={`w-11 h-11 rounded-lg object-cover border border-stone-600 shrink-0 ${
                    !isSelected ? 'grayscale-[45%]' : ''
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-medium text-base text-amber-100 block truncate">
                        {exp.title}
                      </span>
                      <span className="text-sm font-medium text-amber-300/85 tabular-nums">
                        {count > 0
                          ? `${exp.tileCount * count} tiles${count > 1 ? ` (${exp.tileCount} × ${count})` : ''}`
                          : `+${exp.tileCount} tiles`}
                      </span>
                    </div>

                    {!readOnly ? (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-1 bg-stone-950/90 border border-stone-700 rounded-lg p-0.5 shrink-0"
                      >
                        <button
                          type="button"
                          disabled={count <= exp.minCount}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeckCount(exp.deck, count - 1);
                          }}
                          className="w-7 h-7 rounded-md flex items-center justify-center bg-stone-800 hover:bg-stone-700 text-stone-200 disabled:opacity-35"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span
                          className={`min-w-[2.25rem] text-center text-sm font-medium tabular-nums ${
                            count > 0 ? 'text-amber-300' : 'text-stone-500'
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
                          className="w-7 h-7 rounded-md flex items-center justify-center bg-stone-800 hover:bg-amber-500 hover:text-stone-950 text-amber-300 disabled:opacity-35"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-lg text-sm font-medium border border-stone-700 bg-stone-900 text-amber-300 shrink-0 tabular-nums">
                        ×{count}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-stone-300 mt-1 leading-relaxed">
                    {exp.description}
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

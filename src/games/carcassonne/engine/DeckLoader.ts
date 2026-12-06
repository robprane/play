import {
  AreaSpec,
  DeckFollowerSettings,
  DeckName,
  SegmentType,
  SpecialType,
  StartingFollowers,
  TileSpec,
} from './types';
import { SeededRNG } from '../../../platform/SeededRNG';

class XmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: XmlNode[] = [];
  textContent = '';

  constructor(tag: string, attrs: Record<string, string>) {
    this.tag = tag;
    this.attrs = attrs;
  }

  getAttribute(name: string): string | null {
    return this.attrs[name] ?? null;
  }

  querySelectorAll(tagName: string): XmlNode[] {
    const out: XmlNode[] = [];
    const walk = (node: XmlNode) => {
      for (const ch of node.children) {
        if (ch.tag === tagName) out.push(ch);
        walk(ch);
      }
    };
    walk(this);
    return out;
  }

  querySelector(tagName: string): XmlNode | null {
    const walk = (node: XmlNode): XmlNode | null => {
      for (const ch of node.children) {
        if (ch.tag === tagName) return ch;
        const found = walk(ch);
        if (found) return found;
      }
      return null;
    };
    return walk(this);
  }
}

/**
 * Pure isomorphic XML parser (zero DOMParser dependency) so DeckLoader runs in both Browser & Node.js.
 */
function parseSimpleXml(xml: string): XmlNode {
  const root = new XmlNode('ROOT', {});
  const stack: XmlNode[] = [root];
  const tokenRe =
    /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<\/([A-Za-z0-9_:-]+)\s*>|<([A-Za-z0-9_:-]+)([^>]*?)(\/?)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(xml)) !== null) {
    if (m[1]) {
      if (stack.length > 1) stack.pop();
    } else if (m[2]) {
      const attrs: Record<string, string> = {};
      const attrRe = /([A-Za-z0-9_:-]+)\s*=\s*"([^"]*)"/g;
      let am: RegExpExecArray | null;
      while ((am = attrRe.exec(m[3] || '')) !== null) {
        attrs[am[1]] = am[2];
      }
      const el = new XmlNode(m[2], attrs);
      stack[stack.length - 1].children.push(el);
      if (!m[4]) stack.push(el);
    } else if (m[5]) {
      stack[stack.length - 1].textContent += m[5];
    }
  }
  return root;
}

export interface ParsedDeckData {
  tileSpecs: Map<string, TileSpec>;
  stacks: Map<string, string[]>;
}

let cachedDeckData: ParsedDeckData | null = null;

function parseSegmentType(str: string): SegmentType {
  switch (str.trim().toUpperCase()) {
    case 'ROAD':
      return SegmentType.ROAD;
    case 'CITY':
      return SegmentType.CITY;
    case 'FIELD':
      return SegmentType.FIELD;
    case 'CLOISTER':
      return SegmentType.CLOISTER;
    case 'CROSSROADS':
      return SegmentType.CROSSROADS;
    case 'RIVER':
      return SegmentType.RIVER;
    case 'GARDEN':
      return SegmentType.GARDEN;
    default:
      return SegmentType.UNSPECIFIED;
  }
}

function parseSpecialType(str: string, cropCircleOpt: string): SpecialType {
  switch (str.trim().toUpperCase()) {
    case 'PENNANT':
      return SpecialType.PENNANT;
    case 'CATHEDRAL':
      return SpecialType.CATHEDRAL;
    case 'TAVERN':
      return SpecialType.TAVERN;
    case 'WINE':
      return SpecialType.WINE;
    case 'CROP':
      return SpecialType.CROP;
    case 'CLOTH':
      return SpecialType.CLOTH;
    case 'PIG':
      return SpecialType.PIG;
    case 'PITCHFORK':
      return SpecialType.PITCHFORK;
    case 'CLUB':
      return SpecialType.CLUB;
    case 'SHIELD':
      return SpecialType.SHIELD;
    case 'CROPCIRCLE': {
      const opt = cropCircleOpt.trim().toUpperCase();
      if (opt === 'FIELD') return SpecialType.PITCHFORK;
      if (opt === 'ROAD') return SpecialType.CLUB;
      if (opt === 'CITY') return SpecialType.SHIELD;
      return SpecialType.PITCHFORK;
    }
    case 'FESTIVAL':
      return SpecialType.FESTIVAL;
    default:
      return SpecialType.UNSPECIFIED;
  }
}

/**
 * Helper matching `LandTile.GetNeighbourConnector(connectorIndex, cycleDirection)` in LandTile.cs (lines 206-238):
 * Walks around perimeter connectors 0..11 in `cycleDirection` (-1 or +1) until finding a non-UNSPECIFIED connector.
 */
function findNeighborPerimeterConnector(
  connectorTypes: SegmentType[],
  startIdx: number,
  cycleDir: -1 | 1
): number {
  for (let step = 1; step < 12; step++) {
    const idx = (startIdx + cycleDir * step + 12) % 12;
    if (connectorTypes[idx] !== SegmentType.UNSPECIFIED) {
      return idx;
    }
  }
  return -1;
}

export async function loadDeckSpecifications(): Promise<ParsedDeckData> {
  if (cachedDeckData) {
    return cachedDeckData;
  }
  const resp = await fetch('/game-assets/carcassonne/xml/DeckSpecifications.xml');
  const xmlText = await resp.text();
  return parseDeckSpecificationsXml(xmlText);
}

export function parseDeckSpecificationsXml(xmlText: string): ParsedDeckData {
  const doc = parseSimpleXml(xmlText);

  const tileSpecs = new Map<string, TileSpec>();
  const stacks = new Map<string, string[]>();

  // 1. Parse <Stack name="..."> -> <TileSpecId>...</TileSpecId>
  const stackEls = doc.querySelectorAll('Stack');
  stackEls.forEach((stackEl) => {
    const stackName = stackEl.getAttribute('name') || '';
    const ids: string[] = [];
    stackEl.querySelectorAll('TileSpecId').forEach((idEl) => {
      const rawId = (idEl.textContent || '').trim();
      if (rawId) {
        ids.push(rawId.padStart(2, '0'));
      }
    });
    stacks.set(stackName, ids);
  });

  // 2. Parse <TileSpec id="..." cropCicleOption="...">
  const specEls = doc.querySelectorAll('TileSpec');
  specEls.forEach((specEl) => {
    const rawId = (specEl.getAttribute('id') || '').trim();
    const id = rawId.padStart(2, '0');
    const cropCircleOpt = specEl.getAttribute('cropCicleOption') || '';
    const rotEl = specEl.querySelector('RotationCount');
    const rotationCount = parseInt(rotEl?.textContent || '4', 10);

    // 13 connectors (0..12)
    const connectorTypes: SegmentType[] = new Array(13).fill(SegmentType.UNSPECIFIED);
    specEl.querySelectorAll('Connector').forEach((connEl) => {
      const idx = parseInt(connEl.getAttribute('index') || '-1', 10);
      const t = parseSegmentType(connEl.getAttribute('type') || 'NONE');
      if (idx >= 0 && idx <= 12) {
        connectorTypes[idx] = t;
      }
    });

    const areas: AreaSpec[] = [];
    let areaIdx = 0;
    specEl.querySelectorAll('AreaDefinition').forEach((areaEl) => {
      const connectors: number[] = [];
      areaEl.querySelectorAll('ConnectorIndex').forEach((ciEl) => {
        const cIdx = parseInt((ciEl.textContent || '').trim(), 10);
        if (!isNaN(cIdx)) {
          connectors.push(cIdx);
        }
      });

      const firstConn = connectors[0] ?? 0;
      const type = connectorTypes[firstConn] ?? SegmentType.UNSPECIFIED;

      let followerPos: { x: number; y: number } | null = null;
      const fpEl = areaEl.querySelector('FollowerPosition');
      if (fpEl) {
        const px = parseFloat(
          (fpEl.getAttribute('x') || fpEl.getAttribute('PosX') || '0.5').replace(',', '.')
        );
        const py = parseFloat(
          (fpEl.getAttribute('y') || fpEl.getAttribute('PosY') || '0.5').replace(',', '.')
        );
        followerPos = { x: px, y: py };
      }

      const specials: SpecialType[] = [];
      areaEl.querySelectorAll('Special').forEach((sEl) => {
        const sp = parseSpecialType(sEl.textContent || '', cropCircleOpt);
        if (sp !== SpecialType.UNSPECIFIED) {
          specials.push(sp);
        }
      });

      // Compute adjacent CITY connectors for FIELD areas (exact match to GameAnalyzer.cs lines 555-585)
      const adjCitySet = new Set<number>();
      areaEl.querySelectorAll('AdditionalConnectorOfInterest').forEach((acEl) => {
        const acIdx = parseInt((acEl.textContent || acEl.getAttribute('Index') || '-1').trim(), 10);
        if (acIdx >= 0 && acIdx <= 12 && connectorTypes[acIdx] === SegmentType.CITY) {
          adjCitySet.add(acIdx);
        }
      });

      if (type === SegmentType.FIELD) {
        for (const cIdx of connectors) {
          if (cIdx === 12) {
            for (const cardinal of [1, 4, 7, 10]) {
              if (connectorTypes[cardinal] === SegmentType.CITY) {
                adjCitySet.add(cardinal);
              }
            }
          } else if (cIdx >= 0 && cIdx < 12) {
            const prevConn = findNeighborPerimeterConnector(connectorTypes, cIdx, -1);
            if (prevConn !== -1 && connectorTypes[prevConn] === SegmentType.CITY) {
              adjCitySet.add(prevConn);
            }
            const nextConn = findNeighborPerimeterConnector(connectorTypes, cIdx, 1);
            if (nextConn !== -1 && connectorTypes[nextConn] === SegmentType.CITY) {
              adjCitySet.add(nextConn);
            }
          }
        }
      }

      areas.push({
        index: areaIdx++,
        type,
        connectors,
        additionalConnectors: Array.from(adjCitySet),
        followerPos,
        specials,
      });
    });

    tileSpecs.set(id, {
      id,
      rotationCount,
      connectorTypes,
      areas,
    });
  });

  cachedDeckData = { tileSpecs, stacks };
  return cachedDeckData;
}

export type SelectableDeckName =
  | DeckName.Basic
  | DeckName.TavernsAndCathedrals
  | DeckName.River
  | DeckName.TradersAndBuilders
  | DeckName.Festival
  | DeckName.CropCircles;

export type DeckCounts = Record<SelectableDeckName, number>;

export const MAX_DECK_COUNT = 10;

export const SELECTABLE_DECK_ORDER: SelectableDeckName[] = [
  DeckName.Basic,
  DeckName.TavernsAndCathedrals,
  DeckName.River,
  DeckName.TradersAndBuilders,
  DeckName.Festival,
  DeckName.CropCircles,
];

export const DEFAULT_DECK_COUNTS: DeckCounts = {
  [DeckName.Basic]: 1,
  [DeckName.TavernsAndCathedrals]: 1,
  [DeckName.River]: 0,
  [DeckName.TradersAndBuilders]: 0,
  [DeckName.Festival]: 0,
  [DeckName.CropCircles]: 0,
};

export const DECK_TILE_COUNTS: Record<SelectableDeckName, number> = {
  [DeckName.Basic]: 72,
  [DeckName.TavernsAndCathedrals]: 18,
  [DeckName.River]: 12,
  [DeckName.TradersAndBuilders]: 24,
  [DeckName.Festival]: 10,
  [DeckName.CropCircles]: 6,
};

function clampDeckCount(val: number, min: number, max = MAX_DECK_COUNT): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

/**
 * Converts an `enabledDecks: DeckName[]` array (supporting both repeated entries for multipliers
 * and legacy formats where `Basic` was implicit or `DoubleBasic` represented 2x Basic)
 * into a normalized `DeckCounts` map (`Basic`: 1..10, expansions: 0..10).
 */
export function normalizeDeckCounts(enabledDecks: DeckName[] | undefined | null): DeckCounts {
  const counts: DeckCounts = {
    [DeckName.Basic]: 0,
    [DeckName.TavernsAndCathedrals]: 0,
    [DeckName.River]: 0,
    [DeckName.TradersAndBuilders]: 0,
    [DeckName.Festival]: 0,
    [DeckName.CropCircles]: 0,
  };

  if (!Array.isArray(enabledDecks)) {
    return { ...DEFAULT_DECK_COUNTS };
  }

  let legacyDoubleBasic = 0;
  for (const d of enabledDecks) {
    if (d === DeckName.DoubleBasic) {
      legacyDoubleBasic++;
    } else if (d in counts) {
      counts[d as SelectableDeckName]++;
    }
  }

  if (counts[DeckName.Basic] === 0) {
    counts[DeckName.Basic] = 1 + legacyDoubleBasic;
  } else {
    counts[DeckName.Basic] += legacyDoubleBasic;
  }

  counts[DeckName.Basic] = clampDeckCount(counts[DeckName.Basic], 1, MAX_DECK_COUNT);
  counts[DeckName.TavernsAndCathedrals] = clampDeckCount(
    counts[DeckName.TavernsAndCathedrals],
    0,
    MAX_DECK_COUNT
  );
  counts[DeckName.River] = clampDeckCount(counts[DeckName.River], 0, MAX_DECK_COUNT);
  counts[DeckName.TradersAndBuilders] = clampDeckCount(
    counts[DeckName.TradersAndBuilders],
    0,
    MAX_DECK_COUNT
  );
  counts[DeckName.Festival] = clampDeckCount(counts[DeckName.Festival], 0, MAX_DECK_COUNT);
  counts[DeckName.CropCircles] = clampDeckCount(counts[DeckName.CropCircles], 0, MAX_DECK_COUNT);

  return counts;
}

/**
 * Converts a `DeckCounts` map into a canonical `DeckName[]` multiset where each deck appears
 * `count` times (so existing `.includes(DeckName.X)` checks work unchanged while preserving counts).
 */
export function deckCountsToEnabledDecks(counts: Partial<DeckCounts>): DeckName[] {
  const out: DeckName[] = [];
  for (const deck of SELECTABLE_DECK_ORDER) {
    const min = deck === DeckName.Basic ? 1 : 0;
    const c = clampDeckCount(counts[deck] ?? min, min, MAX_DECK_COUNT);
    for (let i = 0; i < c; i++) {
      out.push(deck);
    }
  }
  return out;
}

/**
 * Computes the exact number of tiles generated by `generateDeckTileIds` for the given counts.
 */
export function computeTotalTilesCount(counts: DeckCounts): number {
  const basicCount = clampDeckCount(counts[DeckName.Basic], 1);
  const riverCount = clampDeckCount(counts[DeckName.River], 0);
  const basicTiles = basicCount * DECK_TILE_COUNTS[DeckName.Basic] - (riverCount > 0 ? 1 : 0);
  const riverTiles = riverCount * DECK_TILE_COUNTS[DeckName.River];
  const innsTiles =
    clampDeckCount(counts[DeckName.TavernsAndCathedrals], 0) *
    DECK_TILE_COUNTS[DeckName.TavernsAndCathedrals];
  const tradersTiles =
    clampDeckCount(counts[DeckName.TradersAndBuilders], 0) *
    DECK_TILE_COUNTS[DeckName.TradersAndBuilders];
  const festivalTiles =
    clampDeckCount(counts[DeckName.Festival], 0) * DECK_TILE_COUNTS[DeckName.Festival];
  const cropTiles =
    clampDeckCount(counts[DeckName.CropCircles], 0) * DECK_TILE_COUNTS[DeckName.CropCircles];

  return basicTiles + riverTiles + innsTiles + tradersTiles + festivalTiles + cropTiles;
}

export type FollowerDeckName =
  | DeckName.Basic
  | DeckName.TavernsAndCathedrals
  | DeckName.TradersAndBuilders;

export const DEFAULT_DECK_FOLLOWER_SETTINGS: DeckFollowerSettings = {
  [DeckName.Basic]: null,
  [DeckName.TavernsAndCathedrals]: null,
  [DeckName.TradersAndBuilders]: null,
};

export const DECK_FOLLOWER_LIMITS: Record<
  FollowerDeckName,
  { min: number; max: number; perTwoSets: number }
> = {
  [DeckName.Basic]: { min: 1, max: 70, perTwoSets: 7 },
  [DeckName.TavernsAndCathedrals]: { min: 0, max: 10, perTwoSets: 1 },
  [DeckName.TradersAndBuilders]: { min: 0, max: 10, perTwoSets: 1 },
};

/**
 * Computes the automatic starting figure count for a deck based on its multiplicity:
 * - Basic: 7 per 1-2 sets, 14 per 3-4 sets, 21 per 5-6 sets, ... (`Math.ceil(n / 2) * 7`)
 * - Taverns & Cathedrals / Traders & Builders: 0 when disabled, 1 per 1-2 sets, 2 per 3-4 sets, ... (`Math.ceil(n / 2)`)
 */
export function computeAutoDeckFollowers(deck: FollowerDeckName, deckCount: number): number {
  const { perTwoSets } = DECK_FOLLOWER_LIMITS[deck];
  if (deck === DeckName.Basic) {
    const c = clampDeckCount(deckCount, 1, MAX_DECK_COUNT);
    return Math.ceil(c / 2) * perTwoSets;
  }
  const c = clampDeckCount(deckCount, 0, MAX_DECK_COUNT);
  return c > 0 ? Math.ceil(c / 2) * perTwoSets : 0;
}

export function normalizeDeckFollowerSettings(
  raw: Partial<DeckFollowerSettings> | undefined | null
): DeckFollowerSettings {
  const sanitize = (deck: FollowerDeckName): number | null => {
    const val = raw?.[deck];
    if (typeof val !== 'number' || !Number.isFinite(val)) return null;
    const { min, max } = DECK_FOLLOWER_LIMITS[deck];
    return Math.max(min, Math.min(max, Math.floor(val)));
  };

  return {
    [DeckName.Basic]: sanitize(DeckName.Basic),
    [DeckName.TavernsAndCathedrals]: sanitize(DeckName.TavernsAndCathedrals),
    [DeckName.TradersAndBuilders]: sanitize(DeckName.TradersAndBuilders),
  };
}

/**
 * Resolves the concrete starting figure counts for each player given `enabledDecks`
 * and optional per-deck manual/auto overrides (`null` = auto).
 */
export function resolveStartingFollowers(
  enabledDecks: DeckName[],
  settings?: Partial<DeckFollowerSettings> | null
): StartingFollowers {
  const counts = normalizeDeckCounts(enabledDecks);
  const norm = normalizeDeckFollowerSettings(settings);

  const normal =
    norm[DeckName.Basic] !== null
      ? norm[DeckName.Basic]
      : computeAutoDeckFollowers(DeckName.Basic, counts[DeckName.Basic]);

  const innsCount = counts[DeckName.TavernsAndCathedrals];
  const big =
    innsCount > 0
      ? norm[DeckName.TavernsAndCathedrals] !== null
        ? norm[DeckName.TavernsAndCathedrals]
        : computeAutoDeckFollowers(DeckName.TavernsAndCathedrals, innsCount)
      : 0;

  const tradersCount = counts[DeckName.TradersAndBuilders];
  const tradersFigs =
    tradersCount > 0
      ? norm[DeckName.TradersAndBuilders] !== null
        ? norm[DeckName.TradersAndBuilders]
        : computeAutoDeckFollowers(DeckName.TradersAndBuilders, tradersCount)
      : 0;

  return {
    normal,
    big,
    builder: tradersFigs,
    pig: tradersFigs,
  };
}

function getStack(stacks: Map<string, string[]>, stackName: string): string[] {
  return [...(stacks.get(stackName) || [])];
}

/**
 * Builds a valid branching River sequence for `riverCount` copies of River II (1..10):
 * - When `riverCount === 1`, reproduces the exact original Exozet order (`River_start`, shuffled `River_cards`, `River_end`).
 * - When `riverCount >= 2`, combines 12 * riverCount river tiles such that open river branches
 *   stay >= 1 throughout placement and all branches close cleanly with zero dead-end tiles.
 */
function buildRiverStartPart(
  stacks: Map<string, string[]>,
  riverCount: number,
  rng: SeededRNG
): string[] {
  const riverStart = getStack(stacks, 'River_start'); // ['100', '101']
  const riverCards = getStack(stacks, 'River_cards'); // 8 two-edge tiles + '107' (1-edge lake)
  const riverEnd = getStack(stacks, 'River_end'); // ['111'] (1-edge volcano lake)

  if (riverCount <= 1) {
    return [...riverStart, ...rng.shuffle(riverCards), ...riverEnd];
  }

  const springId = riverStart[0] ?? '100';
  const forkId = riverStart[1] ?? '101';
  const finalEndId = riverEnd[0] ?? '111';
  const twoEdgeCards = riverCards.filter((id) => id !== '107');
  const midLakeId = riverCards.includes('107') ? '107' : finalEndId;

  // Total 12 * riverCount tiles:
  // - Initial: spring (100, +1 open) + first fork (101, +1 -> 2 open) [2 tiles]
  // - Middle pool: 2*(r-1) extra forks (+1 each), 8*r two-edge tiles (0 net),
  //   r mid-lakes 107 (-1 each), (r-1) volcano lakes 111 (-1 each) [12*r - 3 tiles]
  // - Final cap: 111 (-1 -> 0 open) [1 tile]
  const middlePool: string[] = [];
  for (let i = 0; i < 2 * (riverCount - 1); i++) {
    middlePool.push(forkId);
  }
  for (let i = 0; i < riverCount; i++) {
    middlePool.push(...twoEdgeCards);
    middlePool.push(midLakeId);
    if (i > 0) {
      middlePool.push(finalEndId);
    }
  }

  const shuffledMiddle = rng.shuffle(middlePool);

  // Guarantee openEnds never drops to 0 before the very last cap tile
  let openEnds = 2;
  for (let i = 0; i < shuffledMiddle.length; i++) {
    const id = shuffledMiddle[i];
    const isCap = id === midLakeId || id === finalEndId;
    if (isCap && openEnds <= 1) {
      const forkIdx = shuffledMiddle.indexOf(forkId, i + 1);
      if (forkIdx !== -1) {
        shuffledMiddle[i] = shuffledMiddle[forkIdx];
        shuffledMiddle[forkIdx] = id;
      }
    }
    const curr = shuffledMiddle[i];
    if (curr === forkId) {
      openEnds += 1;
    } else if (curr === midLakeId || curr === finalEndId) {
      openEnds -= 1;
    }
  }

  return [springId, forkId, ...shuffledMiddle, finalEndId];
}

/**
 * Generates the ordered list of tile IDs matching DeckCollection.cs (lines 190-250),
 * supporting 1..10x Basic and 0..10x of each expansion, shuffled deterministically
 * using `SeededRNG(combinedSeed)`.
 */
export function generateDeckTileIds(
  data: ParsedDeckData,
  enabledDecks: DeckName[],
  combinedSeed = 'default_carcassonne_seed'
): string[] {
  const rng = new SeededRNG(`${combinedSeed}:deck`);
  const counts = normalizeDeckCounts(enabledDecks);

  const basicCount = counts[DeckName.Basic];
  const riverCount = counts[DeckName.River];
  const innsCount = counts[DeckName.TavernsAndCathedrals];
  const tradersCount = counts[DeckName.TradersAndBuilders];
  const cropCirclesCount = counts[DeckName.CropCircles];
  const festivalCount = counts[DeckName.Festival];

  const startPart: string[] = [];
  if (riverCount > 0) {
    startPart.push(...buildRiverStartPart(data.stacks, riverCount, rng));
  } else {
    startPart.push(...getStack(data.stacks, 'Basic_start'));
  }

  const mainPool: string[] = [];
  mainPool.push(...getStack(data.stacks, 'Basic_cards'));

  for (let i = 1; i < basicCount; i++) {
    mainPool.push(...getStack(data.stacks, 'Basic_cards'));
    mainPool.push(...getStack(data.stacks, 'Basic_start'));
  }

  for (let i = 0; i < innsCount; i++) {
    mainPool.push(...getStack(data.stacks, 'TavernsAndCathedrals_basic'));
  }

  for (let i = 0; i < tradersCount; i++) {
    mainPool.push(...getStack(data.stacks, 'TradersAndBuilders_basic'));
  }

  for (let i = 0; i < cropCirclesCount; i++) {
    mainPool.push(...getStack(data.stacks, 'CropCircles_basic'));
  }

  for (let i = 0; i < festivalCount; i++) {
    mainPool.push(...getStack(data.stacks, 'Festival_basic'));
  }

  return [...startPart, ...rng.shuffle(mainPool)];
}

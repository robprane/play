import {
  CarcassonneEngine,
  SegmentAnalysis,
  TurnPhase,
  getUnrotatedConnectorIndex,
} from './GameEngine';
import { AI_PERSONALITIES, AIPersonality } from './resources';
import { SeededRNG } from '../../../platform/SeededRNG';
import {
  DeckName,
  Direction,
  FollowerKind,
  Place,
  PlayerState,
  SegmentType,
  SpecialType,
  TileSpec,
  UIPlayerDifficulty,
  getAdjacentPlaces,
  getOppositeDirection,
  getPlaceInDirection,
  getSurroundingPlaces,
  parsePlaceKey,
  placeKey,
} from './types';

export interface AIDecision {
  place: Place;
  rotation: Direction;
  followerAction:
    | { type: 'NONE' }
    | { type: 'PLACE'; connectorIndex: number; kind: FollowerKind }
    | { type: 'FESTIVAL_RETURN'; followerId: string };
  score: number;
}

interface UniqueDeckSpecEntry {
  spec: TileSpec;
  count: number;
  edgeCodes: [number, number, number, number];
  hasRiver: boolean;
}

interface RemainingDeckIndex {
  totalTiles: number;
  nonRiverTiles: number;
  uniqueSpecs: UniqueDeckSpecEntry[];
  matchCountCache: Map<string, number>;
}

interface SegmentClosureInfo {
  openCellCount: number;
  deadOpenCells: number;
  minMatchingTiles: number;
  avgMatchingTiles: number;
  expectedFillableCells: number;
  closureProb: number; // [0..1], 0 = mathematically impossible to complete with remaining deck
}

export function getAIPersonalityForPlayer(personalityId: number): AIPersonality {
  return AI_PERSONALITIES.find((p) => p.id === personalityId) || AI_PERSONALITIES[0];
}

function encodeEdge(t0: SegmentType, t1: SegmentType, t2: SegmentType): number {
  return ((t0 & 7) << 6) | ((t1 & 7) << 3) | (t2 & 7);
}

function edgeCodeContainsRiver(edgeCode: number): boolean {
  if (edgeCode < 0) return false;
  const t0 = (edgeCode >> 6) & 7;
  const t1 = (edgeCode >> 3) & 7;
  const t2 = edgeCode & 7;
  return t0 === SegmentType.RIVER || t1 === SegmentType.RIVER || t2 === SegmentType.RIVER;
}

/**
 * Builds a compact, deduplicated index of all tiles remaining in `engine.deck`
 * with pre-encoded 4-edge bitmasks so exact cell-compatibility queries run in microseconds.
 */
function buildRemainingDeckIndex(engine: CarcassonneEngine): RemainingDeckIndex {
  const countsById = new Map<string, number>();
  for (const tileId of engine.deck) {
    countsById.set(tileId, (countsById.get(tileId) || 0) + 1);
  }

  const uniqueSpecs: UniqueDeckSpecEntry[] = [];
  let nonRiverTiles = 0;

  for (const [tileId, count] of countsById.entries()) {
    const spec = engine.tileSpecs.get(tileId);
    if (!spec) continue;
    const edgeCodes: [number, number, number, number] = [0, 0, 0, 0];
    for (let side = 0; side < 4; side++) {
      const c0 = spec.connectorTypes[side * 3] ?? SegmentType.UNSPECIFIED;
      const c1 = spec.connectorTypes[side * 3 + 1] ?? SegmentType.UNSPECIFIED;
      const c2 = spec.connectorTypes[side * 3 + 2] ?? SegmentType.UNSPECIFIED;
      edgeCodes[side] = encodeEdge(c0, c1, c2);
    }
    const hasRiver = spec.areas.some((a) => a.type === SegmentType.RIVER);
    if (!hasRiver) {
      nonRiverTiles += count;
    }
    uniqueSpecs.push({ spec, count, edgeCodes, hasRiver });
  }

  return {
    totalTiles: engine.deck.length,
    nonRiverTiles,
    uniqueSpecs,
    matchCountCache: new Map<string, number>(),
  };
}

/**
 * Counts how many concrete tiles currently remaining in `engine.deck` can legally fit
 * into the empty board cell `place` in at least one rotation.
 * Results are memoized by the 4-side neighbor edge signature (invariant across simulations).
 */
function countMatchingRemainingTiles(
  deckIndex: RemainingDeckIndex,
  engine: CarcassonneEngine,
  place: Place
): number {
  if (deckIndex.totalTiles === 0) return 0;

  let req0 = -1;
  let req1 = -1;
  let req2 = -1;
  let req3 = -1;

  for (let dir = 0; dir < 4; dir++) {
    const neighbor = engine.getPlacedTile(getPlaceInDirection(place, dir as Direction));
    if (!neighbor) continue;
    const oppDir = getOppositeDirection(dir as Direction);
    const t0 =
      neighbor.spec.connectorTypes[getUnrotatedConnectorIndex(oppDir, 2, neighbor.rotation)] ??
      SegmentType.UNSPECIFIED;
    const t1 =
      neighbor.spec.connectorTypes[getUnrotatedConnectorIndex(oppDir, 1, neighbor.rotation)] ??
      SegmentType.UNSPECIFIED;
    const t2 =
      neighbor.spec.connectorTypes[getUnrotatedConnectorIndex(oppDir, 0, neighbor.rotation)] ??
      SegmentType.UNSPECIFIED;
    const code = encodeEdge(t0, t1, t2);
    if (dir === 0) req0 = code;
    else if (dir === 1) req1 = code;
    else if (dir === 2) req2 = code;
    else req3 = code;
  }

  // Completely unconstrained empty cell (e.g., diagonal corner of a cloister with no placed orthogonal neighbors yet)
  if (req0 < 0 && req1 < 0 && req2 < 0 && req3 < 0) {
    return deckIndex.nonRiverTiles;
  }

  const cacheKey = `${req0},${req1},${req2},${req3}`;
  const cached = deckIndex.matchCountCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const reqHasRiver =
    edgeCodeContainsRiver(req0) ||
    edgeCodeContainsRiver(req1) ||
    edgeCodeContainsRiver(req2) ||
    edgeCodeContainsRiver(req3);

  let matchingTotal = 0;
  for (const entry of deckIndex.uniqueSpecs) {
    if (entry.hasRiver && !reqHasRiver) continue;
    const e = entry.edgeCodes;
    // Rotation rot (0..3 CW) maps world dir d to unrotated side (d - rot + 4) & 3
    let fits = false;
    for (let rot = 0; rot < 4; rot++) {
      if (
        (req0 < 0 || e[(4 - rot) & 3] === req0) &&
        (req1 < 0 || e[(5 - rot) & 3] === req1) &&
        (req2 < 0 || e[(6 - rot) & 3] === req2) &&
        (req3 < 0 || e[(7 - rot) & 3] === req3)
      ) {
        fits = true;
        break;
      }
    }
    if (fits) {
      matchingTotal += entry.count;
    }
  }

  deckIndex.matchCountCache.set(cacheKey, matchingTotal);
  return matchingTotal;
}

function cellEaseFromMatchCount(matchCount: number): number {
  if (matchCount <= 0) return 0;
  return 1 - Math.exp(-matchCount / 4.0);
}

/**
 * Evaluates the probability and ease of completing `seg` given the exact remaining deck composition.
 */
function evaluateSegmentClosure(
  deckIndex: RemainingDeckIndex,
  engine: CarcassonneEngine,
  seg: SegmentAnalysis
): SegmentClosureInfo {
  if (seg.isComplete) {
    return {
      openCellCount: 0,
      deadOpenCells: 0,
      minMatchingTiles: deckIndex.totalTiles,
      avgMatchingTiles: deckIndex.totalTiles,
      expectedFillableCells: 0,
      closureProb: 1,
    };
  }

  const openCellCount = seg.openPlaces.size;
  if (openCellCount === 0) {
    return {
      openCellCount: 0,
      deadOpenCells: 0,
      minMatchingTiles: 0,
      avgMatchingTiles: 0,
      expectedFillableCells: 0,
      closureProb: seg.type === SegmentType.FIELD ? 0 : 1,
    };
  }

  let deadOpenCells = 0;
  let minMatchingTiles = Infinity;
  let sumMatching = 0;
  let minEase = Infinity;
  let sumEase = 0;

  for (const key of seg.openPlaces) {
    const p = parsePlaceKey(key);
    const m = countMatchingRemainingTiles(deckIndex, engine, p);
    if (m === 0) {
      deadOpenCells++;
    }
    if (m < minMatchingTiles) minMatchingTiles = m;
    sumMatching += m;
    const ease = cellEaseFromMatchCount(m);
    if (ease < minEase) minEase = ease;
    sumEase += ease;
  }

  const avgMatchingTiles = sumMatching / openCellCount;
  const avgEase = sumEase / openCellCount;
  const fillableCells = openCellCount - deadOpenCells;
  const expectedFillableCells = Math.min(fillableCells, deckIndex.totalTiles) * avgEase;

  // Impossible to complete if any required cell has 0 matching tiles or fewer tiles remain than open cells
  if (deadOpenCells > 0 || openCellCount > deckIndex.totalTiles) {
    return {
      openCellCount,
      deadOpenCells,
      minMatchingTiles: minMatchingTiles === Infinity ? 0 : minMatchingTiles,
      avgMatchingTiles,
      expectedFillableCells,
      closureProb: 0,
    };
  }

  // Time factor: needing k cells with many tiles remaining is much easier than needing k cells at the very end
  const deckTimeFactor = Math.min(1, deckIndex.totalTiles / (openCellCount * 3.5 + 2));
  const pocketFactor = minEase * 0.65 + avgEase * 0.35;
  const closureProb = Math.max(0, Math.min(1, pocketFactor * deckTimeFactor));

  return {
    openCellCount,
    deadOpenCells,
    minMatchingTiles: minMatchingTiles === Infinity ? 0 : minMatchingTiles,
    avgMatchingTiles,
    expectedFillableCells,
    closureProb,
  };
}

/**
 * Evaluates board building density for placing a tile at `slotPlace`,
 * rewarding placements surrounded by more existing tiles ONLY insofar as the
 * remaining adjacent empty cells stay closable with the remaining deck.
 */
function evaluateDensityScore(
  deckIndex: RemainingDeckIndex,
  engine: CarcassonneEngine,
  orthoNeighbors: number,
  diagNeighbors: number,
  emptyOrthoBefore: { place: Place; beforeMatches: number }[]
): number {
  // Progressive density reward for filling 2-, 3-, and 4-sided pockets + diagonal core neighbors
  const orthoBonus =
    orthoNeighbors >= 4
      ? 4.2
      : orthoNeighbors === 3
        ? 2.8
        : orthoNeighbors === 2
          ? 1.5
          : 0.4;
  const rawDensity = orthoBonus + diagNeighbors * 0.35;

  // Sealing a 4-sided hole leaves no adjacent empty cells to worry about!
  if (emptyOrthoBefore.length === 0) {
    return rawDensity;
  }

  // On the very last tile of the game, no future tiles can close neighbors anyway
  if (deckIndex.totalTiles === 0) {
    return rawDensity * 0.25;
  }

  let newlyBrokenCount = 0;
  let tightenedCount = 0;
  let closableChecked = 0;
  let sumEase = 0;
  let minEase = Infinity;

  for (const { place: adjPlace, beforeMatches } of emptyOrthoBefore) {
    const afterMatches = countMatchingRemainingTiles(deckIndex, engine, adjPlace);

    if (beforeMatches > 0 && afterMatches === 0) {
      newlyBrokenCount++;
      minEase = 0;
      closableChecked++;
    } else if (beforeMatches === 0) {
      // Cell was already unclosable before this move; don't blame this tile for an older hole
      continue;
    } else {
      const ease = cellEaseFromMatchCount(afterMatches);
      sumEase += ease;
      if (ease < minEase) minEase = ease;
      closableChecked++;

      // Notice when placing this tile severely pinches a previously open neighbor down to 1-2 rare tiles
      if (beforeMatches >= 4 && afterMatches <= 2) {
        tightenedCount++;
      }
    }
  }

  const closabilityMultiplier =
    newlyBrokenCount > 0
      ? 0
      : closableChecked === 0
        ? 0.5
        : minEase * 0.5 + (sumEase / closableChecked) * 0.5;

  return rawDensity * closabilityMultiplier - newlyBrokenCount * 2.1 - tightenedCount * 0.55;
}

/**
 * Computes the best move (tile placement + follower action) for the current AI player,
 * using the original personality factors from AIMoveContainer.cs enhanced with:
 * 1. Exact remaining-deck closure feasibility analysis,
 * 2. Closability-aware board density scoring,
 * 3. Total claim-capable meeple scarcity (normal + big meeples) & endgame spend-down.
 */
export function computeBestAIMove(engine: CarcassonneEngine): AIDecision | null {
  if (!engine.currentTile || engine.turnPhase !== 'PLACE_TILE') return null;

  const aiPlayer = engine.getCurrentPlayer();
  const personality = getAIPersonalityForPlayer(aiPlayer.aiPersonalityId);
  const {
    cityFactor,
    roadFactor,
    cloisterFactor,
    fieldFactor,
    stealFactor,
    helpToleranceFactor,
  } = personality.factors;

  const slots = engine.getBorderSlots().filter((s) => s.validRotations.length > 0);
  if (slots.length === 0) return null;

  const deckIndex = buildRemainingDeckIndex(engine);
  const candidates: AIDecision[] = [];
  const tileSpec = engine.currentTile;
  const remainingTilesCount = deckIndex.totalTiles;
  const totalClaimMeeples = aiPlayer.followersLeft + aiPlayer.bigFollowersLeft;

  for (const slot of slots) {
    // Precompute neighbor geometry and pre-move closability of empty orthogonal neighbors once per slot
    let orthoNeighbors = 0;
    const emptyOrthoBefore: { place: Place; beforeMatches: number }[] = [];
    for (const { place: adjPlace } of getAdjacentPlaces(slot.place)) {
      if (engine.placedTiles.has(placeKey(adjPlace))) {
        orthoNeighbors++;
      } else {
        emptyOrthoBefore.push({
          place: adjPlace,
          beforeMatches: countMatchingRemainingTiles(deckIndex, engine, adjPlace),
        });
      }
    }
    const surroundingPlaced = getSurroundingPlaces(slot.place).filter((sp) =>
      engine.placedTiles.has(placeKey(sp))
    ).length;
    const diagNeighbors = Math.max(0, surroundingPlaced - orthoNeighbors);

    for (const rot of slot.validRotations) {
      // Simulate placing the tile at (slot.place, rot)
      const pKey = placeKey(slot.place);
      const tempTile = {
        id: `sim_${tileSpec.id}`,
        spec: tileSpec,
        place: slot.place,
        rotation: rot,
        placedByPlayerId: aiPlayer.id,
        turnNumber: engine.turnNumber,
      };

      engine.placedTiles.set(pKey, tempTile);
      const prevLastPlaced = engine.lastPlacedTile;
      const prevPhase: TurnPhase = engine.turnPhase;
      engine.lastPlacedTile = tempTile;
      engine.turnPhase = 'PLACE_FOLLOWER';

      try {
        // 1. Evaluate density (scaled by neighbor closability) + impact on existing segments & cloisters
        let baseTileScore = evaluateDensityScore(
          deckIndex,
          engine,
          orthoNeighbors,
          diagNeighbors,
          emptyOrthoBefore
        );

        const seenConnectors = new Set<string>();
        const segClosureCache = new Map<string, SegmentClosureInfo>();
        const getSegClosure = (segKey: string, seg: SegmentAnalysis): SegmentClosureInfo => {
          let info = segClosureCache.get(segKey);
          if (!info) {
            info = evaluateSegmentClosure(deckIndex, engine, seg);
            segClosureCache.set(segKey, info);
          }
          return info;
        };

        for (const area of tileSpec.areas) {
          if (area.connectors.length === 0) continue;
          const repConn = area.connectors[0];
          const cKey = `${pKey}:${repConn}`;
          if (seenConnectors.has(cKey)) continue;

          const seg = engine.analyzeSegment(slot.place, repConn);
          if (!seg) continue;
          for (const c of seg.connectors) {
            seenConnectors.add(`${placeKey(c.place)}:${c.connectorIndex}`);
          }

          const closure =
            seg.type === SegmentType.FIELD ? null : getSegClosure(cKey, seg);

          // Check if this segment already has followers on it (from earlier turns)
          if (seg.followers.length > 0) {
            const winners = engine.getSegmentMajorityWinners(seg);
            const iAmWinner = winners.includes(aiPlayer.id);
            const oppWinners = winners.filter((id) => id !== aiPlayer.id);

            const segPoints = estimateSegmentValue(engine, seg, closure);
            const typeFactor = getTypeFactor(
              seg.type,
              cityFactor,
              roadFactor,
              cloisterFactor,
              fieldFactor
            );
            const hasInns = engine.enabledDecks.includes(DeckName.TavernsAndCathedrals);
            const hasCathedral = hasInns && (seg.specials.get(SpecialType.CATHEDRAL) || 0) > 0;
            const hasTavern = hasInns && (seg.specials.get(SpecialType.TAVERN) || 0) > 0;

            if (iAmWinner) {
              const myMeeplesOnSeg = seg.followers.filter((f) => f.playerId === aiPlayer.id).length;
              if (seg.isComplete) {
                // Completing our own feature & getting our meeple(s) back!
                baseTileScore += segPoints * typeFactor * 2.0 + myMeeplesOnSeg * 4.5;
              } else if (closure && closure.closureProb === 0) {
                // This placement leaves our own feature mathematically impossible to finish!
                if (hasCathedral || hasTavern) {
                  const lostPts =
                    seg.type === SegmentType.CITY
                      ? (seg.tiles.length + (seg.specials.get(SpecialType.PENNANT) || 0)) * 3
                      : seg.tiles.length * 2;
                  baseTileScore -= lostPts * typeFactor * 1.4 + myMeeplesOnSeg * 5.5;
                } else {
                  baseTileScore -= myMeeplesOnSeg * 4.0 + (seg.type === SegmentType.CITY ? seg.tiles.length * 0.7 : 0);
                }
              } else {
                const prob = closure ? closure.closureProb : 0.75;
                baseTileScore += Math.min(segPoints, 14) * typeFactor * (0.4 + 0.45 * prob);
                // Penalize risky Cathedral/Tavern when real remaining-deck closure probability is low
                if ((hasCathedral || hasTavern) && prob < 0.35) {
                  baseTileScore -= (1 - prob) * 11.0;
                }
              }

              // Check if this tile triggers a Builder extra turn for us!
              if (
                !engine.isBuilderBonusTurn &&
                seg.builders.some((b) => b.playerId === aiPlayer.id)
              ) {
                baseTileScore += 9.0;
              }
            }

            if (oppWinners.length > 0 && !iAmWinner) {
              // Impact on an opponent's feature
              if (seg.isComplete) {
                baseTileScore += segPoints * helpToleranceFactor * 1.2;
              } else if (closure && closure.closureProb === 0) {
                // Trapping an opponent's feature into an unclosable pocket!
                if (hasCathedral || hasTavern) {
                  baseTileScore += (seg.tiles.length * 1.8 + 4.0) * stealFactor;
                } else {
                  baseTileScore += 2.5 * stealFactor;
                }
              } else {
                // Did we just place a Cathedral or Tavern onto an opponent's hard-to-close segment? (Sabotage!)
                const tileHasCathedral = area.specials.includes(SpecialType.CATHEDRAL);
                const tileHasTavern = area.specials.includes(SpecialType.TAVERN);
                const prob = closure ? closure.closureProb : 0.7;
                if ((tileHasCathedral || tileHasTavern) && (seg.openPlaces.size >= 2 || prob < 0.5)) {
                  baseTileScore += (4.5 + (1 - prob) * 5.5) * stealFactor;
                } else {
                  baseTileScore += Math.min(segPoints, 10) * helpToleranceFactor * (0.3 + 0.35 * prob);
                }
              }
            } else if (oppWinners.length > 0 && iAmWinner) {
              // We merged our segment into an opponent's segment to share or steal it!
              const prob = closure ? closure.closureProb : 0.8;
              baseTileScore += segPoints * stealFactor * (1.1 + 0.5 * prob);
            }
          }

          // Traders & Builders: If we complete ANY city (even an opponent's or empty one) that has Goods tokens,
          // WE get the goods tokens!
          if (
            seg.type === SegmentType.CITY &&
            seg.isComplete &&
            engine.enabledDecks.includes(DeckName.TradersAndBuilders)
          ) {
            const goodsCount =
              (seg.specials.get(SpecialType.WINE) || 0) +
              (seg.specials.get(SpecialType.CROP) || 0) +
              (seg.specials.get(SpecialType.CLOTH) || 0);
            if (goodsCount > 0) {
              baseTileScore += goodsCount * 5.5;
            }
          }
        }

        // Check surrounding Cloisters (helping our own cloisters vs opponents' cloisters)
        for (const sp of getSurroundingPlaces(slot.place)) {
          const st = engine.getPlacedTile(sp);
          if (!st) continue;
          for (const area of st.spec.areas) {
            if (area.type === SegmentType.CLOISTER) {
              const cloisterFollowers = engine.followers.filter(
                (f) =>
                  f.place.x === sp.x &&
                  f.place.y === sp.y &&
                  f.connectorIndex === area.connectors[0]
              );
              if (cloisterFollowers.length === 0) continue;

              const cloisterNeighborsNow = getSurroundingPlaces(sp).filter((np) =>
                engine.placedTiles.has(placeKey(np))
              ).length;
              const completesCloister = cloisterNeighborsNow === 8;

              for (const cf of cloisterFollowers) {
                if (cf.playerId === aiPlayer.id) {
                  baseTileScore += (completesCloister ? 6.5 : 2.2) * cloisterFactor;
                } else {
                  baseTileScore += (completesCloister ? 2.5 : 1.2) * helpToleranceFactor;
                }
              }
            }
          }
        }

        // 2. Option A: Place no follower
        candidates.push({
          place: slot.place,
          rotation: rot,
          followerAction: { type: 'NONE' },
          score: baseTileScore,
        });

        // 3. Option B: Place a follower on one of the valid options
        const followerOptions = engine.getFollowerPlacementOptions();
        for (const opt of followerOptions) {
          const seg = engine.analyzeSegment(slot.place, opt.connectorIndex);
          if (!seg) continue;

          const closure =
            seg.type === SegmentType.FIELD
              ? null
              : getSegClosure(`${pKey}:${opt.connectorIndex}`, seg);

          for (const kind of opt.allowedKinds) {
            const fScore = evaluateFollowerPlacement(
              engine,
              seg,
              closure,
              kind,
              aiPlayer,
              remainingTilesCount,
              personality
            );
            if (fScore > 0.5) {
              candidates.push({
                place: slot.place,
                rotation: rot,
                followerAction: {
                  type: 'PLACE',
                  connectorIndex: opt.connectorIndex,
                  kind,
                },
                score: baseTileScore + fScore,
              });
            }
          }
        }

        // 4. Option C: Festival follower return (rescue trapped or low-reserve followers using exact deck closure check)
        if (engine.canReturnFollowerOnFestival()) {
          const myFollowers = engine.getPlayerFollowersOnBoard(aiPlayer.id);
          for (const mf of myFollowers) {
            const mfSeg = engine.analyzeSegment(mf.place, mf.connectorIndex);
            if (!mfSeg) continue;
            const mfClosure =
              mfSeg.type === SegmentType.FIELD
                ? null
                : evaluateSegmentClosure(deckIndex, engine, mfSeg);

            const hasCathedral = (mfSeg.specials.get(SpecialType.CATHEDRAL) || 0) > 0;
            const hasTavern = (mfSeg.specials.get(SpecialType.TAVERN) || 0) > 0;
            const isDoomed = mfClosure !== null && mfClosure.closureProb === 0;
            const isDoomedZero = isDoomed && (hasCathedral || hasTavern);
            const isVeryRiskyZero =
              (hasCathedral || hasTavern) && mfClosure !== null && mfClosure.closureProb < 0.25;

            if (
              totalClaimMeeples === 0 ||
              isDoomedZero ||
              isVeryRiskyZero ||
              (isDoomed && mfSeg.type !== SegmentType.CLOISTER && remainingTilesCount > 10)
            ) {
              const rescueBonus = isDoomedZero ? 9.0 : isDoomed ? 6.5 : 5.0;
              candidates.push({
                place: slot.place,
                rotation: rot,
                followerAction: { type: 'FESTIVAL_RETURN', followerId: mf.id },
                score: baseTileScore + rescueBonus,
              });
            }
          }
        }
      } finally {
        engine.placedTiles.delete(pKey);
        engine.lastPlacedTile = prevLastPlaced;
        engine.turnPhase = prevPhase;
      }
    }
  }

  if (candidates.length === 0) return null;

  // Sort descending by score with deterministic tie-breaking
  candidates.sort((a, b) => {
    const diff = b.score - a.score;
    if (Math.abs(diff) > 1e-6) return diff;
    if (a.place.x !== b.place.x) return a.place.x - b.place.x;
    if (a.place.y !== b.place.y) return a.place.y - b.place.y;
    return a.rotation - b.rotation;
  });

  // Deterministic PRNG derived from the session's combinedSeed and current board turn state
  const aiRng = new SeededRNG(
    `${engine.combinedSeed}:ai:${engine.turnNumber}:${engine.placedTiles.size}:${aiPlayer.id}`
  );

  // Apply difficulty selection deterministically
  if (aiPlayer.difficulty === UIPlayerDifficulty.HIGH) {
    return candidates[0];
  } else if (aiPlayer.difficulty === UIPlayerDifficulty.MEDIUM) {
    const topPool = candidates.slice(0, Math.min(3, candidates.length));
    return topPool[aiRng.nextInt(topPool.length)];
  } else {
    const topPool = candidates.slice(0, Math.min(6, candidates.length));
    return topPool[aiRng.nextInt(topPool.length)];
  }
}

function getTypeFactor(
  type: SegmentType,
  cityFactor: number,
  roadFactor: number,
  cloisterFactor: number,
  fieldFactor: number
): number {
  switch (type) {
    case SegmentType.CITY:
      return cityFactor;
    case SegmentType.ROAD:
      return roadFactor;
    case SegmentType.CLOISTER:
      return cloisterFactor;
    case SegmentType.FIELD:
      return fieldFactor;
    default:
      return 1.0;
  }
}

function estimateSegmentValue(
  engine: CarcassonneEngine,
  seg: SegmentAnalysis,
  closure: SegmentClosureInfo | null
): number {
  const hasInns = engine.enabledDecks.includes(DeckName.TavernsAndCathedrals);
  const prob = closure ? closure.closureProb : 0.7;

  if (seg.type === SegmentType.CITY) {
    const pennants = seg.specials.get(SpecialType.PENNANT) || 0;
    const hasCathedral = hasInns && (seg.specials.get(SpecialType.CATHEDRAL) || 0) > 0;
    const base = seg.tiles.length + pennants;
    if (seg.isComplete) {
      return base * (hasCathedral ? 3 : 2);
    }
    if (hasCathedral) {
      // Unfinished Cathedral city scores 0 at game over -> expected value directly tracks closure probability
      return base * 3 * prob;
    }
    // Incomplete normal city still scores 1 pt per tile+pennant at end of game, 2 pts if completed
    return base * (1.0 + 1.0 * prob);
  }

  if (seg.type === SegmentType.ROAD) {
    const hasTavern = hasInns && (seg.specials.get(SpecialType.TAVERN) || 0) > 0;
    if (seg.isComplete) {
      return seg.tiles.length * (hasTavern ? 2 : 1);
    }
    if (hasTavern) {
      // Unfinished Tavern road scores 0 at game over
      return seg.tiles.length * 2 * prob;
    }
    return seg.tiles.length;
  }

  if (seg.type === SegmentType.CLOISTER) {
    if (seg.isComplete) return 9;
    return seg.tiles.length + (closure ? closure.expectedFillableCells * 0.7 : 0);
  }

  if (seg.type === SegmentType.FIELD) {
    return engine.countCompletedAdjacentCitiesForField(seg) * 3;
  }

  return 0;
}

function evaluateFollowerPlacement(
  engine: CarcassonneEngine,
  seg: SegmentAnalysis,
  closure: SegmentClosureInfo | null,
  kind: FollowerKind,
  aiPlayer: PlayerState,
  remainingTilesCount: number,
  personality: AIPersonality
): number {
  const { cityFactor, roadFactor, cloisterFactor, fieldFactor } = personality.factors;

  if (kind === 'builder') {
    if (closure && closure.closureProb === 0) {
      // Cannot expand or complete this segment with remaining deck -> don't waste a Builder!
      return -10.0;
    }
    if (remainingTilesCount < 4) return -2.0;
    const prob = closure ? closure.closureProb : 0.7;
    if (seg.openPlaces.size <= 2 && remainingTilesCount >= 6) {
      return 3.5 + 4.5 * prob;
    }
    return 1.5 + 2.5 * prob;
  }

  if (kind === 'pig') {
    const cities = engine.countCompletedAdjacentCitiesForField(seg);
    if (cities >= 2) {
      return cities * 2.8 * fieldFactor;
    }
    return 1.5;
  }

  // Normal or Big follower:
  // Account for ALL claim-capable reserve figures (both normal AND big meeples),
  // and relax hoarding near the end of the game so the AI spends its remaining figures!
  const totalClaimMeeples = aiPlayer.followersLeft + aiPlayer.bigFollowersLeft;
  const endgameScale = remainingTilesCount <= 12 ? Math.max(0.15, remainingTilesCount / 12) : 1.0;

  const baseScarcity =
    seg.isComplete
      ? 0
      : totalClaimMeeples <= 1
        ? 8.5
        : totalClaimMeeples === 2
          ? 3.8
          : totalClaimMeeples === 3
            ? 1.4
            : 0;
  const scarcityPenalty = baseScarcity * endgameScale;

  // Extra nuance when deciding whether to spend a Big meeple vs a normal meeple:
  // If we have 2+ big meeples (e.g., 3-4× Inns & Cathedrals), feel freer to deploy them;
  // if we only have 1 big meeple and plenty of normal meeples mid-game, save the big one for key features.
  const bigSupplyAdjust =
    kind !== 'big'
      ? 0
      : aiPlayer.bigFollowersLeft >= 2
        ? 0.9
        : aiPlayer.followersLeft >= 2 && remainingTilesCount > 15
          ? -1.2
          : 0;

  let val = 0;
  const prob = closure ? closure.closureProb : 0.75;
  const hasInns = engine.enabledDecks.includes(DeckName.TavernsAndCathedrals);
  const hasCathedral = hasInns && (seg.specials.get(SpecialType.CATHEDRAL) || 0) > 0;
  const hasTavern = hasInns && (seg.specials.get(SpecialType.TAVERN) || 0) > 0;

  if (seg.type === SegmentType.CLOISTER) {
    const expectedTiles = seg.isComplete
      ? 9
      : seg.tiles.length + (closure ? closure.expectedFillableCells : 0);
    const canComplete = seg.isComplete || (closure ? closure.deadOpenCells === 0 && closure.openCellCount <= remainingTilesCount : true);

    val = (2.2 + expectedTiles * 1.15) * cloisterFactor;
    if (seg.isComplete) {
      val += 8.0;
    } else if (!canComplete) {
      // At least one surrounding cell is unclosable -> monk will stay trapped until game end
      val -= 2.5 + (totalClaimMeeples <= 2 ? 2.5 : 0);
    }
    // Prefer normal follower over Big follower on a Cloister (Cloisters cannot be contested)
    if (kind === 'big') val -= 3.5;
  } else if (seg.type === SegmentType.CITY) {
    const pts = estimateSegmentValue(engine, seg, closure);
    if (seg.isComplete) {
      // Immediate completion gives points and returns the follower immediately!
      val = pts * cityFactor * 2.2 + 3.0;
      if (kind === 'big' && aiPlayer.followersLeft > 0) val -= 0.5;
    } else if (closure && closure.closureProb === 0) {
      if (hasCathedral) return -15.0; // Guaranteed 0 points!
      // Permanent meeple trap on an unclosable city
      val = pts * cityFactor * 0.65 - 5.5;
      if (kind === 'big') val -= 3.5;
    } else {
      const rarePocketPenalty =
        closure && closure.minMatchingTiles === 1
          ? 2.2
          : closure && closure.minMatchingTiles === 2
            ? 0.9
            : 0;
      val =
        (pts + 1.8) * cityFactor * (0.45 + 0.55 * prob) -
        seg.openPlaces.size * 0.75 -
        rarePocketPenalty;
      if (kind === 'big') {
        val += pts >= 3 && prob >= 0.45 ? 1.8 : -2.0;
      }
    }
  } else if (seg.type === SegmentType.ROAD) {
    const pts = estimateSegmentValue(engine, seg, closure);
    if (seg.isComplete) {
      val = pts * roadFactor * 2.0 + 2.5;
      if (kind === 'big' && aiPlayer.followersLeft > 0) val -= 0.5;
    } else if (closure && closure.closureProb === 0) {
      if (hasTavern) return -15.0; // Guaranteed 0 points!
      val = pts * roadFactor * 0.6 - 5.0;
      if (kind === 'big') val -= 3.5;
    } else {
      const rarePocketPenalty =
        closure && closure.minMatchingTiles === 1
          ? 1.8
          : closure && closure.minMatchingTiles === 2
            ? 0.7
            : 0;
      val =
        (pts + 1.1) * roadFactor * (0.45 + 0.55 * prob) -
        seg.openPlaces.size * 0.5 -
        rarePocketPenalty;
      if (kind === 'big') {
        val += hasTavern && pts >= 3 && prob >= 0.45 ? 1.2 : -2.5;
      }
    }
  } else if (seg.type === SegmentType.FIELD) {
    const completedCities = engine.countCompletedAdjacentCitiesForField(seg);
    // Avoid tying up followers on small fields early in the game
    if (completedCities === 0) {
      return -5.0;
    }
    if (remainingTilesCount > 45 && completedCities < 2) {
      return -2.0;
    }
    const pts = completedCities * 3;
    val = pts * fieldFactor * (remainingTilesCount < 20 ? 1.35 : 0.85);
    if (kind === 'big') {
      val += completedCities >= 3 ? 2.0 : -1.5;
    }
  }

  return val + bigSupplyAdjust - scarcityPenalty;
}

/**
 * Computes AI decision for Crop Circles phase and returns the applied action for move history recording.
 */
export function computeAICropCircleDecision(engine: CarcassonneEngine): {
  modeChosen?: 'ADD_FOLLOWER' | 'REMOVE_FOLLOWER';
  actionApplied?: boolean;
  targetFollowerId?: string | null;
} {
  if (engine.turnPhase !== 'CROP_CIRCLE' || !engine.cropCircleState.active) {
    return {};
  }

  if (engine.cropCircleState.mode === 'DECIDE') {
    const activePlayer = engine.getCurrentPlayer();
    const targetType = engine.cropCircleState.targetSegmentType;
    const myCount = engine.followers.filter((f) => {
      if (f.playerId !== activePlayer.id) return false;
      const t = engine.getPlacedTile(f.place);
      if (!t) return false;
      return t.spec.areas.some(
        (a) => a.connectors.includes(f.connectorIndex) && a.type === targetType
      );
    }).length;
    const oppCount = engine.followers.filter((f) => {
      if (f.playerId === activePlayer.id) return false;
      const t = engine.getPlacedTile(f.place);
      if (!t) return false;
      return t.spec.areas.some(
        (a) => a.connectors.includes(f.connectorIndex) && a.type === targetType
      );
    }).length;

    const chosenMode: 'ADD_FOLLOWER' | 'REMOVE_FOLLOWER' =
      myCount > 0 && activePlayer.followersLeft > 1 && myCount >= oppCount
        ? 'ADD_FOLLOWER'
        : 'REMOVE_FOLLOWER';
    engine.setCropCircleMode(chosenMode);
    return { modeChosen: chosenMode };
  }

  const targets = engine.getCropCircleTargetsForActivePlayer();
  if (targets.length === 0) {
    engine.applyCropCircleAction(null);
    return { actionApplied: true, targetFollowerId: null };
  }

  // Pick the first valid target
  const targetId = targets[0].id;
  engine.applyCropCircleAction(targetId);
  return { actionApplied: true, targetFollowerId: targetId };
}

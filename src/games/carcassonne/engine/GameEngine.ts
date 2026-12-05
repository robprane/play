import {
  AreaSpec,
  CropCircleState,
  DeckFollowerSettings,
  DeckName,
  Direction,
  Follower,
  FollowerKind,
  FollowerPlacementOption,
  Place,
  PlacedTile,
  PlayerState,
  ScoreEvent,
  SegmentType,
  SpecialType,
  StartingFollowers,
  TileSpec,
  UIGameColor,
  UIPlayerDifficulty,
  getAdjacentPlaces,
  getOppositeDirection,
  getPlaceInDirection,
  getSurroundingPlaces,
  parsePlaceKey,
  placeKey,
  placesEqual,
} from './types';
import { resolveStartingFollowers } from './DeckLoader';

export interface SegmentAnalysis {
  type: SegmentType;
  isComplete: boolean;
  tiles: PlacedTile[];
  connectors: { place: Place; connectorIndex: number; areaIndex: number }[];
  followers: Follower[]; // normal and big followers
  builders: Follower[];
  pigs: Follower[];
  specials: Map<SpecialType, number>;
  additionalCityConnectors: { place: Place; connectorIndex: number }[];
  openPlaces: Set<string>;
}

export interface BorderSlot {
  place: Place;
  validRotations: Direction[];
  isBroken: boolean;
}

export type TurnPhase = 'PLACE_TILE' | 'PLACE_FOLLOWER' | 'CROP_CIRCLE' | 'GAME_OVER';

/**
 * Given a world direction (0=N, 1=E, 2=S, 3=W), sub-index along that edge (0..2 clockwise),
 * and tile rotation (0..3), returns the unrotated connector index (0..11) on the tile.
 */
export function getUnrotatedConnectorIndex(
  worldDir: Direction,
  subIndex: number,
  tileRotation: Direction
): number {
  return (3 * worldDir + subIndex + (4 - tileRotation) * 3) % 12;
}

/**
 * Given an unrotated connector index (0..11) on a tile and its rotation (0..3),
 * returns the world direction (0..3) and the clockwise sub-index (0..2) on that world edge.
 */
export function getWorldEdgeForConnector(
  unrotatedConnectorIndex: number,
  tileRotation: Direction
): { worldDir: Direction; subIndex: number } {
  const rotated = (unrotatedConnectorIndex + tileRotation * 3) % 12;
  const worldDir = Math.floor(rotated / 3) as Direction;
  const subIndex = rotated % 3;
  return { worldDir, subIndex };
}

/**
 * Rotates a normalized [0..1, 0..1] FollowerPosition according to Follower.cs (lines 21-35).
 * Note: in DeckSpecifications.xml, PosY=0 is bottom or top?
 * Let's check DeckSpecifications.xml:
 * Tile 00: Area 1 FIELD (top half, connectors 0,1,2,3,11) has PosX=0.5, PosY=0.85
 * Area 2 ROAD (horizontal, connectors 4,10) has PosX=0.14, PosY=0.5
 * Area 3 ROAD (bottom, connector 7) has PosX=0.5, PosY=0.14
 * Look! In DeckSpecifications.xml, PosY=0.85 is NORTH (top) and PosY=0.14 is SOUTH (bottom)!
 * In standard HTML Canvas, y=0 is top and y=1 is bottom, so canvasY = 1 - PosY before rotating,
 * OR let's transform in Unity space (y up) first using Follower.cs and then convert y -> 1 - y for screen space!
 */
export function getRotatedFollowerScreenPosition(
  pos: { x: number; y: number },
  rotation: Direction
): { x: number; y: number } {
  const sx0 = pos.x;
  const sy0 = pos.y;
  switch (rotation) {
    case Direction.NORTH:
      return { x: sx0, y: sy0 };
    case Direction.EAST:
      return { x: 1 - sy0, y: sx0 };
    case Direction.SOUTH:
      return { x: 1 - sx0, y: 1 - sy0 };
    case Direction.WEST:
      return { x: sy0, y: 1 - sx0 };
    default:
      return { x: sx0, y: sy0 };
  }
}

export function getAreaForConnector(spec: TileSpec, connectorIndex: number): AreaSpec | null {
  for (const area of spec.areas) {
    if (area.connectors.includes(connectorIndex)) {
      return area;
    }
  }
  return null;
}

export function hasTileSpecial(spec: TileSpec, special: SpecialType): boolean {
  for (const area of spec.areas) {
    if (area.specials.includes(special)) {
      return true;
    }
  }
  return false;
}

export class CarcassonneEngine {
  public tileSpecs: Map<string, TileSpec>;
  public enabledDecks: DeckName[];
  public startingFollowers: StartingFollowers;
  public combinedSeed: string;
  public deck: string[] = [];
  public placedTiles: Map<string, PlacedTile> = new Map();
  public followers: Follower[] = [];
  public players: PlayerState[] = [];
  public currentPlayerIndex = 0;
  public currentTile: TileSpec | null = null;
  public lastPlacedTile: PlacedTile | null = null;
  public turnPhase: TurnPhase = 'PLACE_TILE';
  public turnNumber = 1;
  public isBuilderBonusTurn = false;
  public builderBonusTriggered = false;
  public scoreEvents: ScoreEvent[] = [];
  private deterministicCounter = 1;
  public cropCircleState: CropCircleState = {
    active: false,
    specialType: SpecialType.UNSPECIFIED,
    targetSegmentType: SegmentType.UNSPECIFIED,
    mode: null,
    startingPlayerIdx: 0,
    currentPlayerOffset: 0,
  };

  private borderSlotsCache: { key: string; slots: BorderSlot[] } | null = null;

  constructor(
    tileSpecs: Map<string, TileSpec>,
    deckIds: string[],
    playersConfig: {
      name: string;
      isAI: boolean;
      ownerPeerId?: string;
      aiPersonalityId: number;
      difficulty: UIPlayerDifficulty;
      aggro: number;
      color: UIGameColor;
      portraitId: number;
    }[],
    enabledDecks: DeckName[],
    combinedSeed = 'default_carcassonne_seed',
    followerSettings?: Partial<DeckFollowerSettings> | null,
    startingPlayerIndex = 0
  ) {
    this.tileSpecs = tileSpecs;
    this.enabledDecks = [...enabledDecks];
    this.startingFollowers = resolveStartingFollowers(enabledDecks, followerSettings);
    this.combinedSeed = combinedSeed;
    this.deck = [...deckIds];

    this.players = playersConfig.map((cfg, idx) => ({
      id: idx,
      name: cfg.name,
      isAI: cfg.isAI,
      ownerPeerId: cfg.ownerPeerId,
      aiPersonalityId: cfg.aiPersonalityId,
      difficulty: cfg.difficulty,
      aggro: cfg.aggro,
      color: cfg.color,
      portraitId: cfg.portraitId,
      score: 0,
      followersLeft: this.startingFollowers.normal,
      bigFollowersLeft: this.startingFollowers.big,
      buildersLeft: this.startingFollowers.builder,
      pigsLeft: this.startingFollowers.pig,
      goods: { wine: 0, crop: 0, cloth: 0 },
      summary: {
        closedCities: 0,
        closedRoads: 0,
        closedCloisters: 0,
        fields: 0,
        openCities: 0,
        openRoads: 0,
        openCloisters: 0,
        goodsBonus: 0,
      },
    }));

    this.currentPlayerIndex =
      this.players.length > 0
        ? ((Math.floor(startingPlayerIndex) % this.players.length) + this.players.length) %
          this.players.length
        : 0;

    this.initializeStartTile();
  }

  private initializeStartTile(): void {
    if (this.deck.length === 0) return;
    const firstTileId = this.deck.shift()!;
    const firstSpec = this.tileSpecs.get(firstTileId)!;
    const startPlace: Place = { x: 0, y: 0 };
    const startTile: PlacedTile = {
      id: `${firstTileId}_0`,
      spec: firstSpec,
      place: startPlace,
      rotation: Direction.NORTH,
      placedByPlayerId: -1,
      turnNumber: 0,
    };
    this.placedTiles.set(placeKey(startPlace), startTile);
    this.lastPlacedTile = startTile;

    // In Exozet Carcassonne, if River is enabled, River_start has TWO tiles ("100" and "101"),
    // or "100" is placed at (0,0) and the first player places "101"!
    // Let's check: in DeckCollection.cs, River_start has 100 and 101. The very first tile (0,0) is placed automatically,
    // and then players draw from the remaining stack starting with 101!
    this.drawNextPlayableTile();
  }

  public getCurrentPlayer(): PlayerState {
    return this.players[this.currentPlayerIndex];
  }

  public getPlacedTile(place: Place): PlacedTile | undefined {
    return this.placedTiles.get(placeKey(place));
  }

  /**
   * Checks if placing `spec` at `place` with `rotation` is valid according to BorderTilePlace.DoConnectorsMatch
   */
  public canPlaceTileAt(spec: TileSpec, place: Place, rotation: Direction): boolean {
    if (this.placedTiles.has(placeKey(place))) {
      return false;
    }

    const adj = getAdjacentPlaces(place);
    let hasAtLeastOneNeighbor = false;
    const tileHasRiver = this.tileHasSegmentType(spec, SegmentType.RIVER);
    let riverConnected = false;

    for (const { dir, place: neighborPlace } of adj) {
      const neighbor = this.getPlacedTile(neighborPlace);
      if (!neighbor) continue;
      hasAtLeastOneNeighbor = true;

      const oppDir = getOppositeDirection(dir);
      for (let sub = 0; sub < 3; sub++) {
        const myConnIdx = getUnrotatedConnectorIndex(dir, sub, rotation);
        const theirConnIdx = getUnrotatedConnectorIndex(oppDir, 2 - sub, neighbor.rotation);
        const myType = spec.connectorTypes[myConnIdx] ?? SegmentType.UNSPECIFIED;
        const theirType = neighbor.spec.connectorTypes[theirConnIdx] ?? SegmentType.UNSPECIFIED;
        if (myType !== theirType) {
          return false;
        }
        if (myType === SegmentType.RIVER) {
          riverConnected = true;
        }
      }
    }

    if (!hasAtLeastOneNeighbor) return false;

    // If this tile has a RIVER segment, it MUST connect to an open RIVER end
    if (tileHasRiver && !riverConnected) {
      return false;
    }

    // River U-Turn check (BorderTilePlace.cs lines 95-145):
    if (tileHasRiver && this.lastPlacedTile && this.tileHasSegmentType(this.lastPlacedTile.spec, SegmentType.RIVER)) {
      const riverDirs = this.getWorldRiverDirections(spec, rotation);
      const prevRiverDirs = this.getWorldRiverDirections(
        this.lastPlacedTile.spec,
        this.lastPlacedTile.rotation
      );
      // If both tiles are river bends (2 river directions that are not opposite)
      if (riverDirs.length === 2 && prevRiverDirs.length === 2) {
        const isMyBend = getOppositeDirection(riverDirs[0]) !== riverDirs[1];
        const isPrevBend = getOppositeDirection(prevRiverDirs[0]) !== prevRiverDirs[1];
        if (isMyBend && isPrevBend) {
          // Find the direction from lastPlacedTile to this place
          let connectionDir: Direction = Direction.NONE;
          for (const d of [Direction.NORTH, Direction.EAST, Direction.SOUTH, Direction.WEST]) {
            if (placesEqual(getPlaceInDirection(this.lastPlacedTile.place, d), place)) {
              connectionDir = d;
              break;
            }
          }
          if (connectionDir !== Direction.NONE) {
            const prevEntryDir = prevRiverDirs.find((d) => d !== connectionDir) ?? Direction.NONE;
            const myExitDir =
              riverDirs.find((d) => d !== getOppositeDirection(connectionDir)) ?? Direction.NONE;
            // Immediate U-turn happens if myExitDir === prevEntryDir!
            if (prevEntryDir !== Direction.NONE && myExitDir === prevEntryDir) {
              return false;
            }
          }
        }
      }
    }

    return true;
  }

  private tileHasSegmentType(spec: TileSpec, type: SegmentType): boolean {
    return spec.areas.some((a) => a.type === type);
  }

  private getWorldRiverDirections(spec: TileSpec, rotation: Direction): Direction[] {
    const dirs: Direction[] = [];
    for (const d of [Direction.NORTH, Direction.EAST, Direction.SOUTH, Direction.WEST]) {
      const midConn = getUnrotatedConnectorIndex(d, 1, rotation);
      const area = getAreaForConnector(spec, midConn);
      if (area && area.type === SegmentType.RIVER) {
        dirs.push(d);
      }
    }
    return dirs;
  }

  /**
   * Computes all candidate border places adjacent to placed tiles,
   * along with valid rotations for `currentTile` and whether the spot is broken.
   * Memoized per board/turn state so rendering & pointer handlers do not recompute on every frame.
   */
  public getBorderSlots(): BorderSlot[] {
    const cacheKey = `${this.placedTiles.size}_${this.turnNumber}_${this.currentTile?.id ?? 'none'}_${this.lastPlacedTile?.id ?? 'none'}_${this.deck.length}`;
    if (this.borderSlotsCache && this.borderSlotsCache.key === cacheKey) {
      return this.borderSlotsCache.slots;
    }

    const candidateKeys = new Set<string>();
    for (const tile of this.placedTiles.values()) {
      for (const { place: adjPlace } of getAdjacentPlaces(tile.place)) {
        const k = placeKey(adjPlace);
        if (!this.placedTiles.has(k)) {
          candidateKeys.add(k);
        }
      }
    }

    let uniqueRemainingSpecs: TileSpec[] | null = null;

    const slots: BorderSlot[] = [];
    for (const k of candidateKeys) {
      const place = parsePlaceKey(k);
      const validRotations: Direction[] = [];
      if (this.currentTile) {
        for (const rot of [Direction.NORTH, Direction.EAST, Direction.SOUTH, Direction.WEST]) {
          if (this.canPlaceTileAt(this.currentTile, place, rot)) {
            validRotations.push(rot);
          }
        }
      }

      // Check if spot has >= 2 neighbors and no remaining tile in deck can ever fit there
      let isBroken = false;
      const neighborCount = getAdjacentPlaces(place).filter(({ place: np }) =>
        this.placedTiles.has(placeKey(np))
      ).length;
      if (neighborCount >= 2 && validRotations.length === 0) {
        if (!uniqueRemainingSpecs) {
          const uniqueIds = new Set<string>(this.deck);
          if (this.currentTile) uniqueIds.add(this.currentTile.id);
          uniqueRemainingSpecs = [];
          for (const tid of uniqueIds) {
            const sp = this.tileSpecs.get(tid);
            if (sp) uniqueRemainingSpecs.push(sp);
          }
        }
        let anyFits = false;
        for (const sp of uniqueRemainingSpecs) {
          for (const rot of [Direction.NORTH, Direction.EAST, Direction.SOUTH, Direction.WEST]) {
            if (this.canPlaceTileAt(sp, place, rot)) {
              anyFits = true;
              break;
            }
          }
          if (anyFits) break;
        }
        if (!anyFits) {
          isBroken = true;
        }
      }

      slots.push({ place, validRotations, isBroken });
    }

    this.borderSlotsCache = { key: cacheKey, slots };
    return slots;
  }

  /**
   * Draws the next tile from the deck that has at least one valid placement on the board.
   */
  private drawNextPlayableTile(): void {
    while (this.deck.length > 0) {
      const nextId = this.deck.shift()!;
      const spec = this.tileSpecs.get(nextId);
      if (!spec) continue;
      this.currentTile = spec;
      const slots = this.getBorderSlots();
      if (slots.some((s) => s.validRotations.length > 0)) {
        return;
      }
      // Tile has no valid placement anywhere on the board; discard/skip it just like GameController.cs
    }
    this.currentTile = null;
  }

  /**
   * Analyzes the connected segment starting from `(place, connectorIndex)`.
   * Exact port of `GameAnalyzer.EvaluateConnectorForCurrentSegment` (lines 600-750).
   */
  public analyzeSegment(startPlace: Place, startConnectorIndex: number): SegmentAnalysis | null {
    const startTile = this.getPlacedTile(startPlace);
    if (!startTile) return null;
    const startArea = getAreaForConnector(startTile.spec, startConnectorIndex);
    if (!startArea) return null;

    const segmentType = startArea.type;

    // Special case for CLOISTER / GARDEN (center connector 12)
    if (segmentType === SegmentType.CLOISTER || segmentType === SegmentType.GARDEN) {
      const surrounding = getSurroundingPlaces(startPlace);
      const tiles: PlacedTile[] = [startTile];
      const openPlaces = new Set<string>();
      for (const sp of surrounding) {
        const st = this.getPlacedTile(sp);
        if (st) {
          tiles.push(st);
        } else {
          openPlaces.add(placeKey(sp));
        }
      }
      const isComplete = tiles.length === 9;
      const followers = this.followers.filter(
        (f) =>
          placesEqual(f.place, startPlace) &&
          f.connectorIndex === startConnectorIndex &&
          (f.kind === 'normal' || f.kind === 'big')
      );
      const specials = new Map<SpecialType, number>();
      for (const sp of startArea.specials) {
        specials.set(sp, (specials.get(sp) || 0) + 1);
      }
      return {
        type: segmentType,
        isComplete,
        tiles,
        connectors: [{ place: startPlace, connectorIndex: startConnectorIndex, areaIndex: startArea.index }],
        followers,
        builders: [],
        pigs: [],
        specials,
        additionalCityConnectors: [],
        openPlaces,
      };
    }

    const visitedConnectors = new Set<string>();
    const visitedAreas = new Set<string>();
    const tilesMap = new Map<string, PlacedTile>();
    const connectorsList: { place: Place; connectorIndex: number; areaIndex: number }[] = [];
    const followersList: Follower[] = [];
    const buildersList: Follower[] = [];
    const pigsList: Follower[] = [];
    const specials = new Map<SpecialType, number>();
    const additionalCityConnectors: { place: Place; connectorIndex: number }[] = [];
    const openPlaces = new Set<string>();
    let isComplete = true;

    const queue: { place: Place; connectorIndex: number }[] = [
      { place: startPlace, connectorIndex: startConnectorIndex },
    ];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const pKey = placeKey(curr.place);
      const cKey = `${pKey}:${curr.connectorIndex}`;
      if (visitedConnectors.has(cKey)) continue;

      const tile = this.placedTiles.get(pKey);
      if (!tile) continue;
      const area = getAreaForConnector(tile.spec, curr.connectorIndex);
      if (!area || area.type !== segmentType) continue;

      tilesMap.set(pKey, tile);

      const areaKey = `${pKey}#${area.index}`;
      if (!visitedAreas.has(areaKey)) {
        visitedAreas.add(areaKey);
        for (const sp of area.specials) {
          specials.set(sp, (specials.get(sp) || 0) + 1);
        }
        for (const addConn of area.additionalConnectors) {
          additionalCityConnectors.push({ place: tile.place, connectorIndex: addConn });
        }
      }

      // Add all connectors of this same AreaSpec on `tile`
      for (const connIdx of area.connectors) {
        const subKey = `${pKey}:${connIdx}`;
        if (!visitedConnectors.has(subKey)) {
          visitedConnectors.add(subKey);
          connectorsList.push({ place: tile.place, connectorIndex: connIdx, areaIndex: area.index });

          // Check followers at (tile.place, connIdx)
          for (const f of this.followers) {
            if (placesEqual(f.place, tile.place) && f.connectorIndex === connIdx) {
              if (f.kind === 'normal' || f.kind === 'big') {
                followersList.push(f);
              } else if (f.kind === 'builder') {
                buildersList.push(f);
              } else if (f.kind === 'pig') {
                pigsList.push(f);
              }
            }
          }

          // If edge connector (0..11), step across the tile boundary to neighbor
          if (connIdx >= 0 && connIdx < 12) {
            const { worldDir, subIndex } = getWorldEdgeForConnector(connIdx, tile.rotation);
            const neighborPlace = getPlaceInDirection(tile.place, worldDir);
            const neighborTile = this.getPlacedTile(neighborPlace);
            if (!neighborTile) {
              isComplete = false;
              openPlaces.add(placeKey(neighborPlace));
            } else {
              const oppDir = getOppositeDirection(worldDir);
              const neighborConnIdx = getUnrotatedConnectorIndex(
                oppDir,
                2 - subIndex,
                neighborTile.rotation
              );
              const nKey = `${placeKey(neighborPlace)}:${neighborConnIdx}`;
              if (!visitedConnectors.has(nKey)) {
                queue.push({ place: neighborPlace, connectorIndex: neighborConnIdx });
              }
            }
          }
        }
      }
    }

    if (segmentType === SegmentType.FIELD) {
      isComplete = false; // Fields are never "completed" mid-game
    }

    return {
      type: segmentType,
      isComplete,
      tiles: Array.from(tilesMap.values()),
      connectors: connectorsList,
      followers: followersList,
      builders: buildersList,
      pigs: pigsList,
      specials,
      additionalCityConnectors,
      openPlaces,
    };
  }

  /**
   * Places the current tile at `place` with `rotation`.
   * Checks for Builder extra turn trigger and transitions to `PLACE_FOLLOWER` (or scores immediately if no follower actions are possible).
   */
  public placeCurrentTile(place: Place, rotation: Direction): boolean {
    if (this.turnPhase !== 'PLACE_TILE' || !this.currentTile) return false;
    if (!this.canPlaceTileAt(this.currentTile, place, rotation)) return false;

    const player = this.getCurrentPlayer();
    const placed: PlacedTile = {
      id: `${this.currentTile.id}_${this.turnNumber}`,
      spec: this.currentTile,
      place,
      rotation,
      placedByPlayerId: player.id,
      turnNumber: this.turnNumber,
    };

    this.placedTiles.set(placeKey(place), placed);
    this.lastPlacedTile = placed;

    // Check if the current player extended a ROAD or CITY that already has their Builder on it!
    // (Game.cs: only triggers if this is NOT already a builder bonus turn)
    this.builderBonusTriggered = false;
    if (!this.isBuilderBonusTurn && this.enabledDecks.includes(DeckName.TradersAndBuilders)) {
      for (const area of placed.spec.areas) {
        if (area.type === SegmentType.CITY || area.type === SegmentType.ROAD) {
          const seg = this.analyzeSegment(place, area.connectors[0]);
          if (seg && seg.builders.some((b) => b.playerId === player.id)) {
            this.builderBonusTriggered = true;
            break;
          }
        }
      }
    }

    this.turnPhase = 'PLACE_FOLLOWER';
    return true;
  }

  /**
   * Undoes the tile placement made in the current turn (while in PLACE_FOLLOWER phase),
   * returning to PLACE_TILE phase with the same currentTile.
   */
  public undoTilePlacement(): { place: Place; rotation: Direction } | null {
    if (this.turnPhase !== 'PLACE_FOLLOWER' || !this.lastPlacedTile) return null;
    if (this.lastPlacedTile.turnNumber !== this.turnNumber) return null;

    const undonePlace = { ...this.lastPlacedTile.place };
    const undoneRotation = this.lastPlacedTile.rotation;

    this.placedTiles.delete(placeKey(undonePlace));
    this.builderBonusTriggered = false;

    // Restore lastPlacedTile to the most recent tile remaining on the board
    let prevLatest: PlacedTile | null = null;
    for (const t of this.placedTiles.values()) {
      if (!prevLatest || t.turnNumber >= prevLatest.turnNumber) {
        prevLatest = t;
      }
    }
    this.lastPlacedTile = prevLatest;
    this.turnPhase = 'PLACE_TILE';

    return { place: undonePlace, rotation: undoneRotation };
  }

  /**
   * Returns all valid follower placement options on `lastPlacedTile` for the current player.
   */
  public getFollowerPlacementOptions(): FollowerPlacementOption[] {
    if (this.turnPhase !== 'PLACE_FOLLOWER' || !this.lastPlacedTile) return [];

    const player = this.getCurrentPlayer();
    const tile = this.lastPlacedTile;
    const options: FollowerPlacementOption[] = [];

    for (const area of tile.spec.areas) {
      if (
        area.type !== SegmentType.CITY &&
        area.type !== SegmentType.ROAD &&
        area.type !== SegmentType.CLOISTER &&
        area.type !== SegmentType.FIELD
      ) {
        continue;
      }
      if (!area.followerPos || area.connectors.length === 0) continue;

      const repConn = area.connectors[0];
      const seg = this.analyzeSegment(tile.place, repConn);
      if (!seg) continue;

      const allowedKinds: FollowerKind[] = [];

      // Normal & Big follower: segment must have NO normal/big followers from ANY player
      if (seg.followers.length === 0) {
        if (player.followersLeft > 0) {
          allowedKinds.push('normal');
        }
        if (player.bigFollowersLeft > 0) {
          allowedKinds.push('big');
        }
      } else {
        // Segment already has followers; check Builder / Pig rules (Traders & Builders):
        // Player must already have at least one normal/big follower on this segment,
        // must not already have their own Builder/Pig on this same segment,
        // and cannot place a Builder/Pig if the segment was JUST completed by this tile!
        const playerHasMeepleOnSeg = seg.followers.some((f) => f.playerId === player.id);
        if (playerHasMeepleOnSeg && !seg.isComplete) {
          if (
            (area.type === SegmentType.CITY || area.type === SegmentType.ROAD) &&
            player.buildersLeft > 0 &&
            !seg.builders.some((b) => b.playerId === player.id)
          ) {
            allowedKinds.push('builder');
          }
          if (
            area.type === SegmentType.FIELD &&
            player.pigsLeft > 0 &&
            !seg.pigs.some((p) => p.playerId === player.id)
          ) {
            allowedKinds.push('pig');
          }
        }
      }

      if (allowedKinds.length > 0) {
        options.push({
          connectorIndex: repConn,
          areaIndex: area.index,
          segmentType: area.type,
          position: getRotatedFollowerScreenPosition(area.followerPos, tile.rotation),
          allowedKinds,
        });
      }
    }

    return options;
  }

  /**
   * Checks if the last placed tile is a Festival tile and the current player has at least one follower on the board to return.
   */
  public canReturnFollowerOnFestival(): boolean {
    if (this.turnPhase !== 'PLACE_FOLLOWER' || !this.lastPlacedTile) return false;
    if (!this.enabledDecks.includes(DeckName.Festival)) return false;
    if (!hasTileSpecial(this.lastPlacedTile.spec, SpecialType.FESTIVAL)) return false;

    const player = this.getCurrentPlayer();
    return this.followers.some((f) => f.playerId === player.id);
  }

  public getPlayerFollowersOnBoard(playerId: number): Follower[] {
    return this.followers.filter((f) => f.playerId === playerId);
  }

  /**
   * Places a follower on `lastPlacedTile` at `connectorIndex` with `kind`, then proceeds to score completed segments.
   */
  public placeFollower(connectorIndex: number, kind: FollowerKind): boolean {
    if (this.turnPhase !== 'PLACE_FOLLOWER' || !this.lastPlacedTile) return false;
    const options = this.getFollowerPlacementOptions();
    const opt = options.find((o) => o.connectorIndex === connectorIndex);
    if (!opt || !opt.allowedKinds.includes(kind)) return false;

    const player = this.getCurrentPlayer();
    let weight = 1;
    if (kind === 'normal') {
      player.followersLeft--;
      weight = 1;
    } else if (kind === 'big') {
      player.bigFollowersLeft--;
      weight = 2;
    } else if (kind === 'builder') {
      player.buildersLeft--;
      weight = 0;
    } else if (kind === 'pig') {
      player.pigsLeft--;
      weight = 0;
    }

    this.followers.push({
      id: `f_${this.turnNumber}_${player.id}_${connectorIndex}`,
      playerId: player.id,
      kind,
      weight,
      place: { ...this.lastPlacedTile.place },
      connectorIndex,
    });

    this.finishFollowerPhase();
    return true;
  }

  /**
   * Returns one of the current player's own followers from the board (Festival expansion action).
   */
  public returnOwnFollowerForFestival(followerId: string): boolean {
    if (!this.canReturnFollowerOnFestival()) return false;
    const player = this.getCurrentPlayer();
    const idx = this.followers.findIndex((f) => f.id === followerId && f.playerId === player.id);
    if (idx === -1) return false;

    const [removed] = this.followers.splice(idx, 1);
    this.restoreFollowerToPlayer(removed);
    this.finishFollowerPhase();
    return true;
  }

  /**
   * Skips placing a follower on the current turn.
   */
  public skipFollower(): boolean {
    if (this.turnPhase !== 'PLACE_FOLLOWER') return false;
    this.finishFollowerPhase();
    return true;
  }

  private restoreFollowerToPlayer(f: Follower): void {
    const p = this.players.find((pl) => pl.id === f.playerId);
    if (!p) return;
    if (f.kind === 'normal') p.followersLeft++;
    else if (f.kind === 'big') p.bigFollowersLeft++;
    else if (f.kind === 'builder') p.buildersLeft++;
    else if (f.kind === 'pig') p.pigsLeft++;
  }

  private finishFollowerPhase(): void {
    if (!this.lastPlacedTile) return;

    // 1. Score all completed segments from the newly placed tile (and surrounding Cloisters)
    this.scoreCompletedSegmentsFromTile(this.lastPlacedTile);

    // 2. Check if the placed tile triggers a Crop Circle (Pitchfork=FIELD, Club=ROAD, Shield=CITY)
    if (this.enabledDecks.includes(DeckName.CropCircles)) {
      const cropSpecial = this.getCropCircleSpecial(this.lastPlacedTile.spec);
      if (cropSpecial !== SpecialType.UNSPECIFIED) {
        const targetType =
          cropSpecial === SpecialType.PITCHFORK
            ? SegmentType.FIELD
            : cropSpecial === SpecialType.CLUB
            ? SegmentType.ROAD
            : SegmentType.CITY;
        this.cropCircleState = {
          active: true,
          specialType: cropSpecial,
          targetSegmentType: targetType,
          mode: 'DECIDE',
          startingPlayerIdx: this.currentPlayerIndex,
          currentPlayerOffset: 0,
        };
        this.turnPhase = 'CROP_CIRCLE';
        return;
      }
    }

    this.advanceTurn();
  }

  private getCropCircleSpecial(spec: TileSpec): SpecialType {
    for (const sp of [SpecialType.PITCHFORK, SpecialType.CLUB, SpecialType.SHIELD]) {
      if (hasTileSpecial(spec, sp)) return sp;
    }
    return SpecialType.UNSPECIFIED;
  }

  /**
   * Chooses 'ADD_FOLLOWER' or 'REMOVE_FOLLOWER' for the active Crop Circle.
   */
  public setCropCircleMode(mode: 'ADD_FOLLOWER' | 'REMOVE_FOLLOWER'): void {
    if (this.turnPhase !== 'CROP_CIRCLE' || this.cropCircleState.mode !== 'DECIDE') return;
    this.cropCircleState.mode = mode;
    this.cropCircleState.currentPlayerOffset = 0;
    this.advanceCropCircleIfNoTargets();
  }

  public getActiveCropCirclePlayer(): PlayerState {
    const idx =
      (this.cropCircleState.startingPlayerIdx + this.cropCircleState.currentPlayerOffset) %
      this.players.length;
    return this.players[idx];
  }

  /**
   * Returns valid target followers on the board for the active Crop Circle player.
   * - If mode === 'REMOVE_FOLLOWER': any normal/big follower of the active player on `targetSegmentType`.
   * - If mode === 'ADD_FOLLOWER': if the active player has `followersLeft > 0` (or `bigFollowerAvailable`),
   *   any existing normal/big follower of the active player on `targetSegmentType` where another free connector/area exists,
   *   or we can place an additional normal follower on a tile/area of that same segment!
   */
  public getCropCircleTargetsForActivePlayer(): Follower[] {
    if (this.turnPhase !== 'CROP_CIRCLE' || !this.cropCircleState.active) return [];
    const activePlayer = this.getActiveCropCirclePlayer();
    const targetType = this.cropCircleState.targetSegmentType;

    if (this.cropCircleState.mode === 'ADD_FOLLOWER' && activePlayer.followersLeft <= 0) {
      return [];
    }

    return this.followers.filter((f) => {
      if (f.playerId !== activePlayer.id) return false;
      if (f.kind !== 'normal' && f.kind !== 'big') return false;
      const tile = this.getPlacedTile(f.place);
      if (!tile) return false;
      const area = getAreaForConnector(tile.spec, f.connectorIndex);
      return area?.type === targetType;
    });
  }

  public applyCropCircleAction(targetFollowerId: string | null): void {
    if (this.turnPhase !== 'CROP_CIRCLE' || !this.cropCircleState.active) return;
    const activePlayer = this.getActiveCropCirclePlayer();
    const targets = this.getCropCircleTargetsForActivePlayer();

    if (targetFollowerId && targets.some((t) => t.id === targetFollowerId)) {
      const target = targets.find((t) => t.id === targetFollowerId)!;
      if (this.cropCircleState.mode === 'REMOVE_FOLLOWER') {
        const idx = this.followers.findIndex((f) => f.id === target.id);
        if (idx !== -1) {
          const [rem] = this.followers.splice(idx, 1);
          this.restoreFollowerToPlayer(rem);
        }
      } else if (this.cropCircleState.mode === 'ADD_FOLLOWER' && activePlayer.followersLeft > 0) {
        activePlayer.followersLeft--;
        this.followers.push({
          id: `f_cc_${this.turnNumber}_${activePlayer.id}_${this.deterministicCounter++}`,
          playerId: activePlayer.id,
          kind: 'normal',
          weight: 1,
          place: { ...target.place },
          connectorIndex: target.connectorIndex,
        });
      }
    }

    this.cropCircleState.currentPlayerOffset++;
    this.advanceCropCircleIfNoTargets();
  }

  private advanceCropCircleIfNoTargets(): void {
    while (this.cropCircleState.currentPlayerOffset < this.players.length) {
      const targets = this.getCropCircleTargetsForActivePlayer();
      if (targets.length > 0) {
        return; // Wait for this player (or AI) to pick a target
      }
      this.cropCircleState.currentPlayerOffset++;
    }
    // Done with all players
    this.cropCircleState.active = false;
    this.advanceTurn();
  }

  /**
   * Scores any completed CITY, ROAD, or CLOISTER segments after `placedTile` is placed.
   * Exact port of `GameAnalyzer.ScoreCompletesFromLandTile` (lines 110-210).
   */
  private scoreCompletedSegmentsFromTile(placedTile: PlacedTile): void {
    const scoredSegmentConnectorKeys = new Set<string>();
    const currentTurnPlayer = this.getCurrentPlayer();

    for (const area of placedTile.spec.areas) {
      if (area.type !== SegmentType.CITY && area.type !== SegmentType.ROAD) continue;
      const repConn = area.connectors[0];
      const cKey = `${placeKey(placedTile.place)}:${repConn}`;
      if (scoredSegmentConnectorKeys.has(cKey)) continue;

      const seg = this.analyzeSegment(placedTile.place, repConn);
      if (!seg || !seg.isComplete) continue;

      for (const c of seg.connectors) {
        scoredSegmentConnectorKeys.add(`${placeKey(c.place)}:${c.connectorIndex}`);
      }

      // Traders & Builders: When a CITY with goods (WINE, CROP, CLOTH) is completed,
      // the player WHO COMPLETED the city receives the goods tokens, EVEN IF they have no follower in the city!
      // (Game.cs lines 296-303)
      const goodsEarned = { wine: 0, crop: 0, cloth: 0 };
      if (
        seg.type === SegmentType.CITY &&
        this.enabledDecks.includes(DeckName.TradersAndBuilders)
      ) {
        const wineCount = seg.specials.get(SpecialType.WINE) || 0;
        const cropCount = seg.specials.get(SpecialType.CROP) || 0;
        const clothCount = seg.specials.get(SpecialType.CLOTH) || 0;
        currentTurnPlayer.goods.wine += wineCount;
        currentTurnPlayer.goods.crop += cropCount;
        currentTurnPlayer.goods.cloth += clothCount;
        goodsEarned.wine = wineCount;
        goodsEarned.crop = cropCount;
        goodsEarned.cloth = clothCount;
      }

      if (seg.followers.length > 0 || seg.builders.length > 0) {
        const { winners, points } = this.calculateCompletedSegmentPoints(seg);
        if (winners.length > 0 && points > 0) {
          for (const pid of winners) {
            const pl = this.players.find((p) => p.id === pid);
            if (pl) {
              pl.score += points;
              if (seg.type === SegmentType.CITY) pl.summary.closedCities += points;
              else if (seg.type === SegmentType.ROAD) pl.summary.closedRoads += points;
            }
          }
          this.scoreEvents.push({
            id: `score_${this.turnNumber}_${this.deterministicCounter++}`,
            turnNumber: this.turnNumber,
            playerIds: winners,
            points,
            segmentType: seg.type,
            places: seg.tiles.map((t) => t.place),
            hasCathedral: (seg.specials.get(SpecialType.CATHEDRAL) || 0) > 0,
            hasTavern: (seg.specials.get(SpecialType.TAVERN) || 0) > 0,
            goodsEarned:
              goodsEarned.wine + goodsEarned.crop + goodsEarned.cloth > 0 ? goodsEarned : undefined,
            description:
              seg.type === SegmentType.CITY ? 'City Completed' : 'Road Completed',
          });
        }

        // Return all followers and builders on this completed segment to their owners
        const toReturn = [...seg.followers, ...seg.builders];
        for (const f of toReturn) {
          const idx = this.followers.findIndex((fl) => fl.id === f.id);
          if (idx !== -1) {
            const [rem] = this.followers.splice(idx, 1);
            // Note: If the current player's builder was on a completed segment, they still get their builder bonus turn
            this.restoreFollowerToPlayer(rem);
          }
        }
      }
    }

    // Check Cloisters on `placedTile` and all 8 surrounding tiles!
    const cloisterCandidatePlaces = [placedTile.place, ...getSurroundingPlaces(placedTile.place)];
    for (const cp of cloisterCandidatePlaces) {
      const tile = this.getPlacedTile(cp);
      if (!tile) continue;
      for (const area of tile.spec.areas) {
        if (area.type === SegmentType.CLOISTER) {
          const seg = this.analyzeSegment(tile.place, area.connectors[0]);
          if (seg && seg.isComplete && seg.followers.length > 0) {
            const points = 9;
            const winners = this.getSegmentMajorityWinners(seg);
            for (const pid of winners) {
              const pl = this.players.find((p) => p.id === pid);
              if (pl) {
                pl.score += points;
                pl.summary.closedCloisters += points;
              }
            }
            this.scoreEvents.push({
              id: `score_cloister_${this.turnNumber}_${placeKey(cp)}`,
              turnNumber: this.turnNumber,
              playerIds: winners,
              points,
              segmentType: SegmentType.CLOISTER,
              places: seg.tiles.map((t) => t.place),
              description: 'Cloister Completed',
            });
            for (const f of seg.followers) {
              const idx = this.followers.findIndex((fl) => fl.id === f.id);
              if (idx !== -1) {
                const [rem] = this.followers.splice(idx, 1);
                this.restoreFollowerToPlayer(rem);
              }
            }
          }
        }
      }
    }
  }

  public getSegmentMajorityWinners(seg: SegmentAnalysis): number[] {
    const weights = new Map<number, number>();
    let maxWeight = 0;
    for (const f of seg.followers) {
      const w = (weights.get(f.playerId) || 0) + f.weight;
      weights.set(f.playerId, w);
      if (w > maxWeight) maxWeight = w;
    }
    if (maxWeight === 0) return [];
    const winners: number[] = [];
    for (const [pid, w] of weights.entries()) {
      if (w === maxWeight) winners.push(pid);
    }
    return winners;
  }

  public calculateCompletedSegmentPoints(seg: SegmentAnalysis): {
    winners: number[];
    points: number;
  } {
    const winners = this.getSegmentMajorityWinners(seg);
    if (winners.length === 0) return { winners: [], points: 0 };

    const tileCount = seg.tiles.length;
    const hasInns = this.enabledDecks.includes(DeckName.TavernsAndCathedrals);
    let points = tileCount;

    if (seg.type === SegmentType.ROAD) {
      const hasTavern = hasInns && (seg.specials.get(SpecialType.TAVERN) || 0) > 0;
      points = hasTavern ? tileCount * 2 : tileCount;
    } else if (seg.type === SegmentType.CITY) {
      const pennants = seg.specials.get(SpecialType.PENNANT) || 0;
      const baseUnits = tileCount + pennants;
      const hasCathedral = hasInns && (seg.specials.get(SpecialType.CATHEDRAL) || 0) > 0;
      points = hasCathedral ? baseUnits * 3 : baseUnits * 2;
    } else if (seg.type === SegmentType.CLOISTER) {
      points = 9;
    }

    return { winners, points };
  }

  private advanceTurn(): void {
    this.turnNumber++;

    if (this.builderBonusTriggered && !this.isBuilderBonusTurn) {
      this.isBuilderBonusTurn = true;
      this.builderBonusTriggered = false;
      // Same player gets an extra turn!
    } else {
      this.isBuilderBonusTurn = false;
      this.builderBonusTriggered = false;
      this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
    }

    this.drawNextPlayableTile();

    if (!this.currentTile) {
      this.turnPhase = 'GAME_OVER';
      this.scoreEndOfGame();
    } else {
      this.turnPhase = 'PLACE_TILE';
    }
  }

  /**
   * End-of-game scoring for all remaining followers (Open Cities, Open Roads, Open Cloisters, Fields, and Goods Bonus).
   * Exact port of `GameAnalyzer.ScoreAllRemainingFollowers` & `ScoreFields` & `Game.ScoreGoods`.
   */
  private scoreEndOfGame(): void {
    const processedConnectorKeys = new Set<string>();
    const hasInns = this.enabledDecks.includes(DeckName.TavernsAndCathedrals);
    const hasTraders = this.enabledDecks.includes(DeckName.TradersAndBuilders);
    const endGameFeatureEvents: ScoreEvent[] = [];

    // 1. Score all remaining followers on CITY, ROAD, CLOISTER, and FIELD
    for (const f of [...this.followers]) {
      if (f.kind !== 'normal' && f.kind !== 'big') continue;
      const cKey = `${placeKey(f.place)}:${f.connectorIndex}`;
      if (processedConnectorKeys.has(cKey)) continue;

      const seg = this.analyzeSegment(f.place, f.connectorIndex);
      if (!seg) continue;

      for (const c of seg.connectors) {
        processedConnectorKeys.add(`${placeKey(c.place)}:${c.connectorIndex}`);
      }

      const winners = this.getSegmentMajorityWinners(seg);
      if (winners.length === 0) continue;

      if (seg.type === SegmentType.ROAD) {
        const hasTavern = hasInns && (seg.specials.get(SpecialType.TAVERN) || 0) > 0;
        const points = hasTavern ? 0 : seg.tiles.length;
        if (points > 0) {
          for (const pid of winners) {
            const pl = this.players.find((p) => p.id === pid);
            if (pl) {
              pl.score += points;
              pl.summary.openRoads += points;
            }
          }
          endGameFeatureEvents.push({
            id: `end_road_${cKey}`,
            turnNumber: this.turnNumber,
            playerIds: winners,
            points,
            segmentType: SegmentType.ROAD,
            places: seg.tiles.map((t) => t.place),
            hasTavern,
            isEndOfGame: true,
            description: 'Incomplete Road',
          });
        }
      } else if (seg.type === SegmentType.CITY) {
        const hasCathedral = hasInns && (seg.specials.get(SpecialType.CATHEDRAL) || 0) > 0;
        const pennants = seg.specials.get(SpecialType.PENNANT) || 0;
        const points = hasCathedral ? 0 : seg.tiles.length + pennants;
        if (points > 0) {
          for (const pid of winners) {
            const pl = this.players.find((p) => p.id === pid);
            if (pl) {
              pl.score += points;
              pl.summary.openCities += points;
            }
          }
          endGameFeatureEvents.push({
            id: `end_city_${cKey}`,
            turnNumber: this.turnNumber,
            playerIds: winners,
            points,
            segmentType: SegmentType.CITY,
            places: seg.tiles.map((t) => t.place),
            hasCathedral,
            isEndOfGame: true,
            description: 'Incomplete City',
          });
        }
      } else if (seg.type === SegmentType.CLOISTER) {
        const points = seg.tiles.length; // 1 + surrounding tiles
        for (const pid of winners) {
          const pl = this.players.find((p) => p.id === pid);
          if (pl) {
            pl.score += points;
            pl.summary.openCloisters += points;
          }
        }
        endGameFeatureEvents.push({
          id: `end_cloister_${cKey}`,
          turnNumber: this.turnNumber,
          playerIds: winners,
          points,
          segmentType: SegmentType.CLOISTER,
          places: seg.tiles.map((t) => t.place),
          isEndOfGame: true,
          description: 'Incomplete Cloister',
        });
      } else if (seg.type === SegmentType.FIELD) {
        const completedCitiesCount = this.countCompletedAdjacentCitiesForField(seg);
        if (completedCitiesCount > 0) {
          const hasPigherd = hasTraders && (seg.specials.get(SpecialType.PIG) || 0) > 0;
          const basePerCity = hasPigherd ? 4 : 3;

          for (const pid of winners) {
            const pl = this.players.find((p) => p.id === pid);
            if (!pl) continue;
            const playerHasPig = seg.pigs.some((pig) => pig.playerId === pid);
            const pts = completedCitiesCount * (basePerCity + (playerHasPig ? 1 : 0));
            pl.score += pts;
            pl.summary.fields += pts;

            endGameFeatureEvents.push({
              id: `end_field_${cKey}_${pid}`,
              turnNumber: this.turnNumber,
              playerIds: [pid],
              points: pts,
              segmentType: SegmentType.FIELD,
              places: seg.tiles.map((t) => t.place),
              hasPig: playerHasPig || hasPigherd,
              isEndOfGame: true,
              description: `Field (${completedCitiesCount} ${completedCitiesCount === 1 ? 'city' : 'cities'})`,
            });
          }
        }
      }
    }

    // Present end-of-game board objects (incomplete cloisters/roads/cities and fields) in ascending order of points
    endGameFeatureEvents.sort((a, b) => a.points - b.points);
    this.scoreEvents.push(...endGameFeatureEvents);

    // 2. Traders & Builders Goods Bonus (10 points for most Wine, 10 for most Crop, 10 for most Cloth)
    if (hasTraders) {
      const categories: ('wine' | 'crop' | 'cloth')[] = ['wine', 'crop', 'cloth'];
      for (const cat of categories) {
        let maxCount = 0;
        for (const pl of this.players) {
          if (pl.goods[cat] > maxCount) {
            maxCount = pl.goods[cat];
          }
        }
        if (maxCount > 0) {
          const winners = this.players.filter((pl) => pl.goods[cat] === maxCount);
          for (const w of winners) {
            w.score += 10;
            w.summary.goodsBonus += 10;
          }
          const catNameEn =
            cat === 'wine' ? 'Wine' : cat === 'crop' ? 'Grain' : 'Cloth';
          this.scoreEvents.push({
            id: `end_goods_${cat}`,
            turnNumber: this.turnNumber,
            playerIds: winners.map((w) => w.id),
            points: 10,
            segmentType: SegmentType.CITY,
            places: [],
            isEndOfGame: true,
            description: `Trade Goods Bonus (${catNameEn})`,
          });
        }
      }
    }
  }

  /**
   * Counts unique completed CITY segments touching the given FIELD segment.
   * Uses `additionalCityConnectors` defined in `DeckSpecifications.xml` (exact match to `GameAnalyzer.ScoreFields`).
   */
  public countCompletedAdjacentCitiesForField(fieldSeg: SegmentAnalysis): number {
    const seenCityKeys = new Set<string>();
    let completedCount = 0;

    for (const ac of fieldSeg.additionalCityConnectors) {
      const k = `${placeKey(ac.place)}:${ac.connectorIndex}`;
      if (seenCityKeys.has(k)) continue;

      const citySeg = this.analyzeSegment(ac.place, ac.connectorIndex);
      if (!citySeg || citySeg.type !== SegmentType.CITY) continue;

      for (const c of citySeg.connectors) {
        seenCityKeys.add(`${placeKey(c.place)}:${c.connectorIndex}`);
      }

      if (citySeg.isComplete) {
        completedCount++;
      }
    }

    return completedCount;
  }
}


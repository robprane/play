export enum Direction {
  NONE = -1,
  NORTH = 0,
  EAST = 1,
  SOUTH = 2,
  WEST = 3,
}

export enum SegmentType {
  UNSPECIFIED = -1,
  ROAD = 0,
  CITY = 1,
  FIELD = 2,
  CLOISTER = 3,
  CROSSROADS = 4,
  RIVER = 5,
  GARDEN = 6,
}

export enum SpecialType {
  UNSPECIFIED = -1,
  PENNANT = 0,
  CATHEDRAL = 1,
  TAVERN = 2,
  WINE = 3,
  CROP = 4,
  CLOTH = 5,
  PIG = 6,
  PITCHFORK = 7,
  CLUB = 8,
  SHIELD = 9,
  FESTIVAL = 10,
}

import { DeckName, DeckFollowerSettings } from '../config';
export { DeckName };
export type { DeckFollowerSettings };

export enum UIGameColor {
  Red = 0,
  Green = 1,
  Blue = 2,
  Purple = 3,
  Cyan = 4,
  Yellow = 5,
  Black = 6,
}

export enum UIPlayerDifficulty {
  LOW = 0,
  MEDIUM = 1,
  HIGH = 2,
}

export interface Place {
  x: number;
  y: number;
}

export function placeKey(p: Place): string {
  return `${p.x},${p.y}`;
}

export function parsePlaceKey(key: string): Place {
  const [x, y] = key.split(',').map(Number);
  return { x, y };
}

export function placesEqual(a: Place | null | undefined, b: Place | null | undefined): boolean {
  if (!a || !b) return false;
  return a.x === b.x && a.y === b.y;
}

export function getPlaceInDirection(p: Place, dir: Direction): Place {
  switch (dir) {
    case Direction.NORTH:
      return { x: p.x, y: p.y - 1 };
    case Direction.EAST:
      return { x: p.x + 1, y: p.y };
    case Direction.SOUTH:
      return { x: p.x, y: p.y + 1 };
    case Direction.WEST:
      return { x: p.x - 1, y: p.y };
    default:
      return { x: p.x, y: p.y };
  }
}

export function getOppositeDirection(dir: Direction): Direction {
  return ((dir + 2) % 4) as Direction;
}

export function getAdjacentPlaces(p: Place): { dir: Direction; place: Place }[] {
  return [
    { dir: Direction.NORTH, place: getPlaceInDirection(p, Direction.NORTH) },
    { dir: Direction.EAST, place: getPlaceInDirection(p, Direction.EAST) },
    { dir: Direction.SOUTH, place: getPlaceInDirection(p, Direction.SOUTH) },
    { dir: Direction.WEST, place: getPlaceInDirection(p, Direction.WEST) },
  ];
}

export function getSurroundingPlaces(p: Place): Place[] {
  const res: Place[] = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      if (dx === 0 && dy === 0) continue;
      res.push({ x: p.x + dx, y: p.y + dy });
    }
  }
  return res;
}

export interface AreaSpec {
  index: number;
  type: SegmentType;
  connectors: number[];
  additionalConnectors: number[]; // adjacent city connectors for FIELD scoring
  followerPos: { x: number; y: number } | null;
  specials: SpecialType[];
}

export interface TileSpec {
  id: string;
  rotationCount: number;
  connectorTypes: SegmentType[]; // length 13 (0..11 perimeter + 12 center)
  areas: AreaSpec[];
}

export type FollowerKind = 'normal' | 'big' | 'builder' | 'pig';

export interface Follower {
  id: string;
  playerId: number;
  kind: FollowerKind;
  weight: number; // 1 for normal, 2 for big, 0 for builder/pig
  place: Place;
  connectorIndex: number; // unrotated connector index on the tile
}

export interface PlayerScoreSummary {
  closedCities: number;
  closedRoads: number;
  closedCloisters: number;
  fields: number;
  openCities: number;
  openRoads: number;
  openCloisters: number;
  goodsBonus: number;
}

export interface StartingFollowers {
  normal: number;
  big: number;
  builder: number;
  pig: number;
}

export interface PlayerState {
  id: number;
  name: string;
  isAI: boolean;
  ownerPeerId?: string;
  aiPersonalityId: number;
  difficulty: UIPlayerDifficulty;
  aggro: number;
  color: UIGameColor;
  portraitId: number;
  score: number;
  followersLeft: number; // Base normal meeples (Auto: 7 per 1-2 sets, 14 per 3-4 sets, etc.)
  bigFollowersLeft: number; // Inns & Cathedrals big meeples (Auto: 1 per 1-2 sets, 2 per 3-4 sets, etc.)
  buildersLeft: number; // Traders & Builders builders (Auto: 1 per 1-2 sets, 2 per 3-4 sets, etc.)
  pigsLeft: number; // Traders & Builders pigs (Auto: 1 per 1-2 sets, 2 per 3-4 sets, etc.)
  goods: {
    wine: number;
    crop: number;
    cloth: number;
  };
  summary: PlayerScoreSummary;
}

export interface PlacedTile {
  id: string;
  spec: TileSpec;
  place: Place;
  rotation: Direction; // 0=NORTH, 1=EAST, 2=SOUTH, 3=WEST
  placedByPlayerId: number;
  turnNumber: number;
}

export interface FollowerPlacementOption {
  connectorIndex: number;
  areaIndex: number;
  segmentType: SegmentType;
  position: { x: number; y: number }; // rotated [0..1, 0..1]
  allowedKinds: FollowerKind[];
}

export interface ScoreEvent {
  id: string;
  turnNumber: number;
  playerIds: number[];
  points: number;
  segmentType: SegmentType;
  places: Place[];
  hasCathedral?: boolean;
  hasTavern?: boolean;
  hasPig?: boolean;
  isEndOfGame?: boolean;
  goodsEarned?: { wine: number; crop: number; cloth: number };
  description: string;
}

export interface CropCircleState {
  active: boolean;
  specialType: SpecialType; // PITCHFORK (FIELD), CLUB (ROAD), SHIELD (CITY)
  targetSegmentType: SegmentType;
  mode: 'DECIDE' | 'ADD_FOLLOWER' | 'REMOVE_FOLLOWER' | null;
  startingPlayerIdx: number;
  currentPlayerOffset: number;
}


import {
  computeCombinedSeed,
  computeStartingPlayerIndex,
  deterministicHashHex,
} from '../../../platform/SeededRNG';
import { UniversalPlayerSlot, UniversalSaveRecord } from '../../../platform/types';
import { CarcassonneGameConfig, DEFAULT_CARCASSONNE_CONFIG } from '../config';
import { ParsedDeckData, generateDeckTileIds } from './DeckLoader';
import { CarcassonneEngine } from './GameEngine';
import {
  DeckName,
  Direction,
  FollowerKind,
  Place,
  UIGameColor,
  UIPlayerDifficulty,
} from './types';

export type CarcassonneMoveAction =
  | { type: 'PLACE_TILE'; place: Place; rotation: Direction }
  | { type: 'PLACE_FOLLOWER'; connectorIndex: number; kind: FollowerKind }
  | { type: 'SKIP_FOLLOWER' }
  | { type: 'FESTIVAL_RETURN'; followerId: string }
  | { type: 'CROP_CIRCLE_MODE'; mode: 'ADD_FOLLOWER' | 'REMOVE_FOLLOWER' }
  | { type: 'CROP_CIRCLE_ACTION'; targetFollowerId: string | null };

export function computeCarcassonneStateHash(engine: CarcassonneEngine): string {
  const parts: string[] = [
    `seed:${engine.combinedSeed}`,
    `turn:${engine.turnNumber}`,
    `pIdx:${engine.currentPlayerIndex}`,
    `phase:${engine.turnPhase}`,
    `curr:${engine.currentTile?.id ?? 'none'}`,
    `deck:${engine.deck.length}`,
  ];

  const sortedTileKeys = Array.from(engine.placedTiles.keys()).sort();
  for (const k of sortedTileKeys) {
    const t = engine.placedTiles.get(k)!;
    parts.push(`T(${k}:${t.spec.id}:${t.rotation})`);
  }

  const sortedFollowers = [...engine.followers].sort((a, b) =>
    `${a.place.x},${a.place.y}:${a.connectorIndex}:${a.playerId}:${a.kind}`.localeCompare(
      `${b.place.x},${b.place.y}:${b.connectorIndex}:${b.playerId}:${b.kind}`
    )
  );
  for (const f of sortedFollowers) {
    parts.push(`F(${f.place.x},${f.place.y}:${f.connectorIndex}:${f.playerId}:${f.kind})`);
  }

  for (const p of engine.players) {
    parts.push(
      `P(${p.id}:${p.score}:${p.followersLeft}:${p.bigFollowersLeft}:${p.buildersLeft}:${p.pigsLeft}:${p.goods.wine},${p.goods.crop},${p.goods.cloth})`
    );
  }

  return deterministicHashHex(parts.join(';')).slice(0, 16);
}

export function applyCarcassonneMoveAction(
  engine: CarcassonneEngine,
  action: CarcassonneMoveAction
): boolean {
  switch (action.type) {
    case 'PLACE_TILE':
      return engine.placeCurrentTile(action.place, action.rotation);
    case 'PLACE_FOLLOWER':
      return engine.placeFollower(action.connectorIndex, action.kind);
    case 'SKIP_FOLLOWER':
      return engine.skipFollower();
    case 'FESTIVAL_RETURN':
      return engine.returnOwnFollowerForFestival(action.followerId);
    case 'CROP_CIRCLE_MODE':
      if (engine.turnPhase !== 'CROP_CIRCLE' || engine.cropCircleState.mode !== 'DECIDE') {
        return false;
      }
      engine.setCropCircleMode(action.mode);
      return true;
    case 'CROP_CIRCLE_ACTION':
      if (engine.turnPhase !== 'CROP_CIRCLE' || !engine.cropCircleState.active) {
        return false;
      }
      engine.applyCropCircleAction(action.targetFollowerId);
      return true;
    default:
      return false;
  }
}

export function universalSlotsToCarcassonnePlayers(slots: UniversalPlayerSlot[]) {
  return slots.map((s) => ({
    name: s.name,
    isAI: s.isAI,
    ownerPeerId: s.ownerPeerId,
    aiPersonalityId: s.aiPersonalityId,
    difficulty:
      s.aiDifficulty === 'low'
        ? UIPlayerDifficulty.LOW
        : s.aiDifficulty === 'high'
          ? UIPlayerDifficulty.HIGH
          : UIPlayerDifficulty.MEDIUM,
    aggro: s.aggro,
    color: s.color as UIGameColor,
    portraitId: s.portraitId,
  }));
}

export interface CarcassonneVerificationResult {
  valid: boolean;
  engine?: CarcassonneEngine;
  error?: string;
}

export function verifyAndReconstructCarcassonneSession(
  deckData: ParsedDeckData,
  save: UniversalSaveRecord<CarcassonneMoveAction, CarcassonneGameConfig>,
  localReferenceSave?: UniversalSaveRecord<CarcassonneMoveAction, CarcassonneGameConfig> | null
): CarcassonneVerificationResult {
  const expectedCombinedSeed = computeCombinedSeed(save.peerSeeds);
  if (expectedCombinedSeed !== save.combinedSeed) {
    return {
      valid: false,
      error: 'Хэш генератора случайных чисел (combinedSeed) не совпадает с подписями участников!',
    };
  }

  if (save.startingPlayerIndex !== undefined) {
    const expectedFirstIdx = computeStartingPlayerIndex(
      save.combinedSeed,
      save.playersConfig.length
    );
    if (save.startingPlayerIndex !== expectedFirstIdx) {
      return {
        valid: false,
        error: 'Индекс первого игрока не совпадает с общим зерном ГПСЧ (combinedSeed)!',
      };
    }
  }

  if (localReferenceSave && localReferenceSave.id === save.id) {
    if (localReferenceSave.combinedSeed !== save.combinedSeed) {
      return {
        valid: false,
        error: 'Конфликт начального зерна ГПСЧ между локальной и удалённой сессией!',
      };
    }
    const commonLen = Math.min(
      localReferenceSave.moveHistory.length,
      save.moveHistory.length
    );
    for (let i = 0; i < commonLen; i++) {
      const locMove = localReferenceSave.moveHistory[i];
      const remMove = save.moveHistory[i];
      if (
        locMove.stateHash !== remMove.stateHash ||
        JSON.stringify(locMove.action) !== JSON.stringify(remMove.action)
      ) {
        return {
          valid: false,
          error: `Расхождение истории ходов на шаге #${i + 1} (ход ${locMove.turnNumber})!`,
        };
      }
    }
  }

  const cfg: CarcassonneGameConfig = save.gameConfig || DEFAULT_CARCASSONNE_CONFIG;
  const enabledDecks: DeckName[] = cfg.enabledDecks?.length
    ? cfg.enabledDecks
    : [DeckName.Basic];

  const deckIds = generateDeckTileIds(deckData, enabledDecks, save.combinedSeed);
  const engine = new CarcassonneEngine(
    deckData.tileSpecs,
    deckIds,
    universalSlotsToCarcassonnePlayers(save.playersConfig),
    enabledDecks,
    save.combinedSeed,
    cfg.followerSettings,
    save.startingPlayerIndex ?? 0
  );

  for (let i = 0; i < save.moveHistory.length; i++) {
    const move = save.moveHistory[i];
    const ok = applyCarcassonneMoveAction(engine, move.action);
    if (!ok) {
      return {
        valid: false,
        error: `Недопустимый ход в истории на шаге #${i + 1} (${move.action.type})!`,
      };
    }
    const currentHash = computeCarcassonneStateHash(engine);
    if (currentHash !== move.stateHash) {
      return {
        valid: false,
        error: `Несовпадение контрольной суммы состояния (stateHash) на шаге #${i + 1}!`,
      };
    }
  }

  return { valid: true, engine };
}

export function computeCarcassonneRollbackTarget(
  save: UniversalSaveRecord<CarcassonneMoveAction, CarcassonneGameConfig>
): number {
  const history = save.moveHistory;
  if (history.length === 0) return 0;

  const humanIds = new Set(
    save.playersConfig
      .map((p, idx) => (!p.isAI ? idx : -1))
      .filter((id) => id !== -1)
  );

  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i];
    if (
      m.action.type === 'PLACE_TILE' &&
      (humanIds.size === 0 || humanIds.has(m.playerId))
    ) {
      return i;
    }
  }

  return Math.max(0, history.length - 1);
}

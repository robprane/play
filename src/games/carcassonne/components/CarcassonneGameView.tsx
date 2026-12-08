import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  FolderOpen,
  Gamepad2,
  Home,
  Layers,
  MessageCircle,
  RotateCcw,
  Settings,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Undo2,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { playCarcassonneSound } from '../audio';
import {
  BoardReactionsOverlay,
  ReactionScreenPoint,
} from '../../../platform/components/BoardReactionsOverlay';
import { QuickSettingsModal } from '../../../platform/components/QuickSettingsModal';
import {
  ActiveGameBridge,
  ReactionAnchor,
  UniversalRecordedMove,
  UniversalSaveRecord,
} from '../../../platform/types';
import { UniversalGameViewProps } from '../../moduleTypes';
import { CarcassonneGameConfig } from '../config';
import { computeAICropCircleDecision, computeBestAIMove } from '../engine/AIPlayer';
import { ParsedDeckData, loadDeckSpecifications } from '../engine/DeckLoader';
import { CarcassonneEngine } from '../engine/GameEngine';
import {
  AI_PERSONALITIES,
  PLAYER_COLORS,
  getFollowerSpriteUrl,
  getTileSpriteUrl,
} from '../engine/resources';
import {
  CarcassonneMoveAction,
  applyCarcassonneMoveAction,
  computeCarcassonneRollbackTarget,
  computeCarcassonneStateHash,
  verifyAndReconstructCarcassonneSession,
} from '../engine/session';
import {
  Direction,
  FollowerKind,
  Place,
  ScoreEvent,
  SegmentType,
} from '../engine/types';
import '../style.css';
import { BoardCanvas } from './BoardCanvas';
import { DeckOverviewModal } from './DeckOverviewModal';
import { GameOverModal } from './GameOverModal';
import { RulesModal } from './RulesModal';
import { translateCarcassonneScoreDescription, useCarcassonneT } from '../i18n';

export type { ActiveGameBridge };
export type CarcassonneGameViewProps = UniversalGameViewProps<
  CarcassonneMoveAction,
  CarcassonneGameConfig
>;

function getEndGameTourEvents(eng: CarcassonneEngine): ScoreEvent[] {
  const boardEvents = eng.scoreEvents
    .filter((ev) => ev.isEndOfGame && ev.places && ev.places.length > 0)
    .sort((a, b) => a.points - b.points);
  const goodsEvents = eng.scoreEvents.filter(
    (ev) => ev.isEndOfGame && (!ev.places || ev.places.length === 0)
  );
  return [...boardEvents, ...goodsEvents];
}

export const CarcassonneGameView: React.FC<CarcassonneGameViewProps> = ({
  save,
  mpManager,
  connectedPeersCount,
  isRoomHost,
  gameBridgeRef,
  onPersistSave,
  onCloneToManualSlot,
  onOpenSaveManager,
  onPlayAgain,
  onReturnToRoom,
  onExitToHome,
  reactions,
  onSendReaction,
  rollbackProposal,
  themePreference,
  resolvedTheme,
  onChangeTheme,
  sfxOn,
  onToggleSfx,
  musicOn,
  onToggleMusic,
  canInstallPwa = false,
  onInstallPwa,
}) => {
  const { t, locale } = useCarcassonneT();
  const tRef = useRef(t);
  tRef.current = t;

  const [deckData, setDeckData] = useState<ParsedDeckData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [engine, setEngine] = useState<CarcassonneEngine | null>(null);
  const [version, setVersion] = useState(0);

  const deckDataRef = useRef<ParsedDeckData | null>(null);
  const engineRef = useRef<CarcassonneEngine | null>(null);
  const activeSaveRef = useRef(save);
  activeSaveRef.current = save;

  const [pendingPlacement, setPendingPlacement] = useState<{
    place: Place;
    rotation: Direction;
  } | null>(null);
  const [focusedFollowerConnectorIndex, setFocusedFollowerConnectorIndex] = useState<
    number | null
  >(null);
  const [selectedFollowerKind, setSelectedFollowerKind] = useState<FollowerKind>('normal');
  const [festivalReturnMode, setFestivalReturnMode] = useState(false);
  const [highlightedPlayerId, setHighlightedPlayerId] = useState<number | null>(null);

  const [endGameStepIndex, setEndGameStepIndex] = useState(0);
  const [endGameSequenceDone, setEndGameSequenceDone] = useState(false);

  const [visibleToasts, setVisibleToasts] = useState<
    { event: ScoreEvent; expiresAt: number }[]
  >([]);
  const [syncNotice, setSyncNotice] = useState<{ text: string; isError?: boolean } | null>(
    null
  );

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showDeckModal, setShowDeckModal] = useState(false);
  const [hideGameOverModal, setHideGameOverModal] = useState(false);
  const [reactionPickMode, setReactionPickMode] = useState(false);
  const modalStateRef = useRef({
    showSettingsModal: false,
    showRulesModal: false,
    showDeckModal: false,
  });
  modalStateRef.current = { showSettingsModal, showRulesModal, showDeckModal };

  const [autoSkipNoFollowers, setAutoSkipNoFollowers] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('carcassonne_auto_skip_no_followers_v1');
      return v === 'false' ? false : true;
    } catch {
      return true;
    }
  });
  const [animationsEnabled, setAnimationsEnabled] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('carcassonne_animations_enabled_v1');
      return v === 'false' ? false : true;
    } catch {
      return true;
    }
  });

  const cameraTransformRef = useRef<{
    worldToScreen: (wx: number, wy: number) => { x: number; y: number } | null;
    screenToWorld: (sx: number, sy: number) => { x: number; y: number } | null;
    panToWorld: (wx: number, wy: number) => void;
  } | null>(null);
  const [externalPickerRequest, setExternalPickerRequest] = useState<{
    anchor: ReactionAnchor;
    screenPos: { x: number; y: number };
    nonce: number;
  } | null>(null);

  const prevScoreEventsLenRef = useRef(0);
  const lastScoreAnimEndTimeRef = useRef(0);
  const pendingAIMoveRef = useRef<{
    turnNumber: number;
    playerId: number;
    move: NonNullable<ReturnType<typeof computeBestAIMove>>;
  } | null>(null);
  const uncommittedTileMoveRef = useRef<{
    playerId: number;
    turnBefore: number;
    action: CarcassonneMoveAction;
    stateHash: string;
  } | null>(null);

  const bumpVersion = useCallback(() => setVersion((v) => v + 1), []);

  const showTemporaryNotice = useCallback((text: string, isError = false) => {
    setSyncNotice({ text, isError });
    window.setTimeout(() => {
      setSyncNotice((curr) => (curr?.text === text ? null : curr));
    }, 4200);
  }, []);

  const pushHistoryGuard = useCallback((tag: string) => {
    try {
      window.history.pushState({ playGuard: tag, t: Date.now() }, '');
    } catch {
      // ignore
    }
  }, []);

  // Load XML specifications once
  useEffect(() => {
    loadDeckSpecifications()
      .then((data) => {
        deckDataRef.current = data;
        setDeckData(data);
      })
      .catch((err) => setLoadError(String(err)));
  }, []);

  // Reconstruct engine whenever save.id or startingPlayerIndex/combinedSeed changes (new game / loaded save)
  const sessionKey = `${save.id}:${save.combinedSeed}:${save.createdAt}`;
  useEffect(() => {
    if (!deckData) return;
    const latestSave = activeSaveRef.current;
    const verification = verifyAndReconstructCarcassonneSession(deckData, latestSave);
    if (!verification.valid || !verification.engine) {
      setLoadError(verification.error || 'Failed to initialize Carcassonne session.');
      return;
    }

    const eng = verification.engine;
    engineRef.current = eng;
    uncommittedTileMoveRef.current = null;
    pendingAIMoveRef.current = null;
    prevScoreEventsLenRef.current = eng.scoreEvents.length;
    lastScoreAnimEndTimeRef.current = 0;
    setVisibleToasts([]);
    setPendingPlacement(null);
    setFestivalReturnMode(false);
    setHighlightedPlayerId(null);
    setHideGameOverModal(false);
    setEndGameStepIndex(0);
    setEndGameSequenceDone(eng.turnPhase === 'GAME_OVER');
    setEngine(eng);
    mpManager.setActiveSessionMeta(latestSave.id, latestSave.moveHistory.length);
    bumpVersion();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckData, sessionKey]);

  useEffect(() => {
    const currEngine = engineRef.current;
    if (!currEngine) return;
    let ownerChanged = false;
    currEngine.players.forEach((p, idx) => {
      const slot = save.playersConfig[idx];
      if (!slot) return;
      if (p.ownerPeerId !== slot.ownerPeerId || (slot.name && p.name !== slot.name)) {
        p.ownerPeerId = slot.ownerPeerId;
        if (slot.name) p.name = slot.name;
        ownerChanged = true;
      }
    });
    if (ownerChanged) {
      bumpVersion();
    }
  }, [save.playersConfig, save.localPlayerIds, bumpVersion]);

  const canLocalUserControlPlayer = useCallback(
    (pl: { id: number; isAI: boolean; ownerPeerId?: string } | undefined | null): boolean => {
      if (!pl || pl.isAI) return false;
      const currSave = activeSaveRef.current;
      if (currSave.mode !== 'webrtc') return true;
      if (pl.ownerPeerId) {
        return pl.ownerPeerId === mpManager.localPeer.peerId;
      }
      return currSave.localPlayerIds.includes(pl.id);
    },
    [mpManager.localPeer.peerId]
  );

  // Register live P2P bridge handlers for remote moves, syncs, and rollbacks
  useEffect(() => {
    gameBridgeRef.current = {
      onMoveReceived: (sessionId, rawMove) => {
        const currEngine = engineRef.current;
        const currSave = activeSaveRef.current;
        if (currSave.mode !== 'webrtc') return;
        if (!currEngine || currSave.id !== sessionId) {
          mpManager.requestSessionSync(sessionId);
          return;
        }
        if (rawMove.seq < currSave.moveHistory.length) return;
        if (rawMove.seq > currSave.moveHistory.length) {
          mpManager.requestSessionSync(sessionId);
          return;
        }
        const action = rawMove.action as CarcassonneMoveAction;
        const ok = applyCarcassonneMoveAction(currEngine, action);
        const newHash = computeCarcassonneStateHash(currEngine);
        if (!ok || newHash !== rawMove.stateHash) {
          mpManager.requestSessionSync(sessionId);
          return;
        }

        const nextSave: UniversalSaveRecord<CarcassonneMoveAction, CarcassonneGameConfig> = {
          ...currSave,
          updatedAt: Date.now(),
          isFinished: currEngine.turnPhase === 'GAME_OVER',
          summaryText: currEngine.players.map((p) => `${p.name}: ${p.score}`).join(', '),
          moveHistory: [
            ...currSave.moveHistory,
            {
              seq: rawMove.seq,
              turnNumber: rawMove.turnNumber,
              playerId: rawMove.playerId,
              action,
              stateHash: rawMove.stateHash,
            },
          ],
        };
        activeSaveRef.current = nextSave;
        onPersistSave(nextSave);
        mpManager.setActiveSessionMeta(nextSave.id, nextSave.moveHistory.length);
        playCarcassonneSound('tile_placed');
        setPendingPlacement(null);
        setFestivalReturnMode(false);
        bumpVersion();
      },
      onSyncRequested: (sessionId) => {
        const currSave = activeSaveRef.current;
        if (currSave.mode === 'webrtc' && (sessionId === '*' || currSave.id === sessionId)) {
          mpManager.sendSyncResponse(currSave);
        }
      },
      onSyncResponseReceived: (remoteRaw) => {
        const currentDeck = deckDataRef.current;
        const currSave = activeSaveRef.current;
        if (currSave.mode !== 'webrtc') return;
        const remoteSave = remoteRaw as UniversalSaveRecord<
          CarcassonneMoveAction,
          CarcassonneGameConfig
        >;
        if (remoteSave.moveHistory.length < currSave.moveHistory.length) return;
        if (!currentDeck) {
          activeSaveRef.current = remoteSave;
          onPersistSave(remoteSave);
          mpManager.setActiveSessionMeta(remoteSave.id, remoteSave.moveHistory.length);
          return;
        }

        const ownersDiffer = remoteSave.playersConfig.some((p, idx) => {
          const curr = currSave.playersConfig[idx];
          return !curr || curr.ownerPeerId !== p.ownerPeerId || curr.name !== p.name;
        });

        if (remoteSave.moveHistory.length === currSave.moveHistory.length) {
          if (!ownersDiffer) return;
          const currEngine = engineRef.current;
          if (currEngine) {
            currEngine.players.forEach((p, idx) => {
              const slot = remoteSave.playersConfig[idx];
              if (slot) {
                p.ownerPeerId = slot.ownerPeerId;
                if (slot.name) p.name = slot.name;
              }
            });
          }
          const mergedSave: UniversalSaveRecord<CarcassonneMoveAction, CarcassonneGameConfig> = {
            ...currSave,
            playersConfig: remoteSave.playersConfig,
            localPlayerIds: remoteSave.localPlayerIds,
            updatedAt: Math.max(currSave.updatedAt, remoteSave.updatedAt),
          };
          activeSaveRef.current = mergedSave;
          onPersistSave(mergedSave);
          bumpVersion();
          return;
        }

        const verification = verifyAndReconstructCarcassonneSession(
          currentDeck,
          remoteSave,
          currSave
        );
        if (!verification.valid || !verification.engine) return;

        const verifiedSave: UniversalSaveRecord<CarcassonneMoveAction, CarcassonneGameConfig> = {
          ...remoteSave,
          isFinished: verification.engine.turnPhase === 'GAME_OVER',
        };
        engineRef.current = verification.engine;
        activeSaveRef.current = verifiedSave;
        onPersistSave(verifiedSave);
        prevScoreEventsLenRef.current = verification.engine.scoreEvents.length;
        setEngine(verification.engine);
        setPendingPlacement(null);
        setFestivalReturnMode(false);
        mpManager.setActiveSessionMeta(verifiedSave.id, verifiedSave.moveHistory.length);
        showTemporaryNotice(tRef.current('game.syncedState', { count: verifiedSave.moveHistory.length }));
        bumpVersion();
      },
      onRollbackExecuted: (targetMoveCount) => {
        const currentDeck = deckDataRef.current;
        const currSave = activeSaveRef.current;
        if (!currentDeck) return;
        const truncated: UniversalSaveRecord<CarcassonneMoveAction, CarcassonneGameConfig> = {
          ...currSave,
          updatedAt: Date.now(),
          isFinished: false,
          moveHistory: currSave.moveHistory.slice(0, targetMoveCount),
        };
        const verification = verifyAndReconstructCarcassonneSession(currentDeck, truncated);
        if (!verification.valid || !verification.engine) {
          showTemporaryNotice(verification.error || tRef.current('game.undoFailed'), true);
          return;
        }
        engineRef.current = verification.engine;
        activeSaveRef.current = truncated;
        uncommittedTileMoveRef.current = null;
        onPersistSave(truncated);
        prevScoreEventsLenRef.current = verification.engine.scoreEvents.length;
        setEngine(verification.engine);
        setPendingPlacement(null);
        setFestivalReturnMode(false);
        setHighlightedPlayerId(null);
        mpManager.setActiveSessionMeta(truncated.id, truncated.moveHistory.length);
        playCarcassonneSound('tile_dropped');
        showTemporaryNotice(tRef.current('game.moveUndone', { turn: verification.engine.turnNumber }));
        bumpVersion();
      },
      handleBackNavigation: () => {
        if (modalStateRef.current.showRulesModal) {
          setShowRulesModal(false);
          return true;
        }
        if (modalStateRef.current.showDeckModal) {
          setShowDeckModal(false);
          return true;
        }
        if (modalStateRef.current.showSettingsModal) {
          setShowSettingsModal(false);
          return true;
        }
        const currEngine = engineRef.current;
        if (
          currEngine &&
          currEngine.turnPhase === 'PLACE_FOLLOWER' &&
          uncommittedTileMoveRef.current
        ) {
          const restored = currEngine.undoTilePlacement();
          if (restored) {
            playCarcassonneSound('tile_dropped');
            uncommittedTileMoveRef.current = null;
            setPendingPlacement(restored);
            setFestivalReturnMode(false);
            bumpVersion();
            return true;
          }
        }
        return false;
      },
    };
    return () => {
      gameBridgeRef.current = null;
    };
  }, [gameBridgeRef, mpManager, onPersistSave, bumpVersion, showTemporaryNotice]);

  // Helper to commit & broadcast a move
  const commitLocalMove = useCallback(
    (
      playerId: number,
      turnBefore: number,
      action: CarcassonneMoveAction,
      precomputedStateHash?: string
    ) => {
      const currEngine = engineRef.current;
      const currSave = activeSaveRef.current;
      if (!currEngine) return;

      const stateHash = precomputedStateHash ?? computeCarcassonneStateHash(currEngine);
      const recorded: UniversalRecordedMove<CarcassonneMoveAction> = {
        seq: currSave.moveHistory.length,
        turnNumber: turnBefore,
        playerId,
        action,
        stateHash,
      };
      const nextSave: UniversalSaveRecord<CarcassonneMoveAction, CarcassonneGameConfig> = {
        ...currSave,
        updatedAt: Date.now(),
        isFinished: currEngine.turnPhase === 'GAME_OVER',
        summaryText: currEngine.players.map((p) => `${p.name}: ${p.score}`).join(', '),
        moveHistory: [...currSave.moveHistory, recorded],
      };
      activeSaveRef.current = nextSave;
      onPersistSave(nextSave);
      mpManager.setActiveSessionMeta(nextSave.id, nextSave.moveHistory.length);
      if (nextSave.mode === 'webrtc') {
        mpManager.broadcastMove(nextSave.id, recorded);
      }
    },
    [mpManager, onPersistSave]
  );

  const commitPendingTileAndFollowerMoves = useCallback(
    (playerId: number, turnBefore: number, followerAction: CarcassonneMoveAction) => {
      const pendingTile = uncommittedTileMoveRef.current;
      uncommittedTileMoveRef.current = null;
      if (pendingTile) {
        commitLocalMove(
          pendingTile.playerId,
          pendingTile.turnBefore,
          pendingTile.action,
          pendingTile.stateHash
        );
      }
      commitLocalMove(playerId, turnBefore, followerAction);
    },
    [commitLocalMove]
  );

  // Score notifications & SFX
  useEffect(() => {
    if (!engine) return;
    const len = engine.scoreEvents.length;
    if (len > prevScoreEventsLenRef.current) {
      const added = engine.scoreEvents.slice(prevScoreEventsLenRef.current);
      prevScoreEventsLenRef.current = len;
      const mid = added.filter((ev) => !ev.isEndOfGame);
      if (mid.length > 0) {
        lastScoreAnimEndTimeRef.current = animationsEnabled
          ? Date.now() + mid.length * 1650 + 550
          : 0;
        const latest = mid[mid.length - 1];
        if (latest.segmentType === SegmentType.CITY) {
          playCarcassonneSound(
            latest.hasCathedral
              ? 'city_with_cathedrale_complete_scored'
              : 'city_complete_scored'
          );
        } else if (latest.segmentType === SegmentType.ROAD) {
          playCarcassonneSound('road_complete_scored');
        } else if (latest.segmentType === SegmentType.CLOISTER) {
          playCarcassonneSound('cloister_complete_scored');
        } else if (latest.segmentType === SegmentType.FIELD) {
          playCarcassonneSound(
            latest.hasPig ? 'field_with_piggery_complete_scored' : 'field_complete_scored'
          );
        }
        const now = Date.now();
        const items = mid.map((ev, i) => ({
          event: ev,
          expiresAt: now + 4000 + i * 4000,
        }));
        setVisibleToasts((prev) => [...items.reverse(), ...prev].slice(0, 5));
      }
    }
  }, [engine, version, animationsEnabled]);

  // Prune expired score toasts
  useEffect(() => {
    if (visibleToasts.length === 0) return undefined;
    const now = Date.now();
    const earliest = Math.min(...visibleToasts.map((t) => t.expiresAt));
    const timer = window.setTimeout(() => {
      const currNow = Date.now();
      setVisibleToasts((prev) => prev.filter((item) => item.expiresAt > currNow));
    }, Math.max(80, earliest - now + 20));
    return () => window.clearTimeout(timer);
  }, [visibleToasts]);

  // Step-by-step End-of-Game progressive scoring tour
  useEffect(() => {
    if (!engine || engine.turnPhase !== 'GAME_OVER' || endGameSequenceDone) {
      return undefined;
    }
    if (!animationsEnabled) {
      setEndGameSequenceDone(true);
      return undefined;
    }
    const tourEvents = getEndGameTourEvents(engine);
    if (tourEvents.length === 0 || endGameStepIndex >= tourEvents.length) {
      setEndGameSequenceDone(true);
      return undefined;
    }

    const currentEv = tourEvents[endGameStepIndex];
    if (currentEv.segmentType === SegmentType.FIELD) {
      playCarcassonneSound(
        currentEv.hasPig ? 'field_with_piggery_complete_scored' : 'field_complete_scored'
      );
    } else if (currentEv.segmentType === SegmentType.CITY) {
      playCarcassonneSound('city_complete_scored');
    } else if (currentEv.segmentType === SegmentType.ROAD) {
      playCarcassonneSound('road_complete_scored');
    } else if (currentEv.segmentType === SegmentType.CLOISTER) {
      playCarcassonneSound('cloister_complete_scored');
    }

    const timer = window.setTimeout(() => {
      if (endGameStepIndex + 1 >= tourEvents.length) {
        setEndGameSequenceDone(true);
      } else {
        setEndGameStepIndex((idx) => idx + 1);
      }
    }, 2200);

    return () => clearTimeout(timer);
  }, [engine, version, endGameStepIndex, endGameSequenceDone, animationsEnabled]);

  // Reset follower kind default on PLACE_FOLLOWER
  useEffect(() => {
    if (!engine || engine.turnPhase !== 'PLACE_FOLLOWER') {
      setFestivalReturnMode(false);
      return;
    }
    const opts = engine.getFollowerPlacementOptions();
    const allowed = new Set<FollowerKind>();
    opts.forEach((o) => o.allowedKinds.forEach((k) => allowed.add(k)));
    if (allowed.has('normal')) setSelectedFollowerKind('normal');
    else if (allowed.has('big')) setSelectedFollowerKind('big');
    else if (allowed.has('builder')) setSelectedFollowerKind('builder');
    else if (allowed.has('pig')) setSelectedFollowerKind('pig');
  }, [engine, version]);

  const handleUndoTilePlacement = useCallback(() => {
    if (!engine || !canLocalUserControlPlayer(engine.getCurrentPlayer())) return;
    const restored = engine.undoTilePlacement();
    if (restored) {
      playCarcassonneSound('tile_dropped');
      uncommittedTileMoveRef.current = null;
      setPendingPlacement(restored);
      setFestivalReturnMode(false);
      bumpVersion();
    }
  }, [engine, bumpVersion, canLocalUserControlPlayer]);

  const handleRequestRollback = () => {
    const currSave = activeSaveRef.current;
    if (currSave.moveHistory.length === 0) return;
    if (engineRef.current && uncommittedTileMoveRef.current) {
      engineRef.current.undoTilePlacement();
      uncommittedTileMoveRef.current = null;
    }
    const targetMoveCount = computeCarcassonneRollbackTarget(currSave);
    const targetTurn =
      targetMoveCount < currSave.moveHistory.length
        ? currSave.moveHistory[targetMoveCount].turnNumber
        : 1;
    if (currSave.mode === 'local') {
      gameBridgeRef.current?.onRollbackExecuted(targetMoveCount);
      return;
    }
    mpManager.proposeRollback(targetMoveCount, targetTurn);
  };

  // AI Turn Execution
  useEffect(() => {
    if (!engine || engine.turnPhase === 'GAME_OVER') return undefined;
    if (save.mode === 'webrtc' && !isRoomHost) return undefined;

    if (engine.turnPhase === 'CROP_CIRCLE') {
      const activeCropPlayer = engine.getActiveCropCirclePlayer();
      if (activeCropPlayer && activeCropPlayer.isAI) {
        const timer = window.setTimeout(() => {
          const turnBefore = engine.turnNumber;
          const decision = computeAICropCircleDecision(engine);
          if (decision.modeChosen) {
            commitLocalMove(activeCropPlayer.id, turnBefore, {
              type: 'CROP_CIRCLE_MODE',
              mode: decision.modeChosen,
            });
          } else if (decision.actionApplied) {
            commitLocalMove(activeCropPlayer.id, turnBefore, {
              type: 'CROP_CIRCLE_ACTION',
              targetFollowerId: decision.targetFollowerId ?? null,
            });
          }
          playCarcassonneSound('crop_circle_action_triggered');
          bumpVersion();
        }, animationsEnabled ? 900 : 0);
        return () => window.clearTimeout(timer);
      }
      return undefined;
    }

    const currentPlayer = engine.getCurrentPlayer();
    if (!currentPlayer || !currentPlayer.isAI) return undefined;

    if (engine.turnPhase === 'PLACE_TILE') {
      const now = Date.now();
      const waitForPrevScore = animationsEnabled
        ? Math.max(0, lastScoreAnimEndTimeRef.current - now)
        : 0;
      const delay = animationsEnabled ? Math.max(1150, waitForPrevScore) : 0;

      const timer = window.setTimeout(() => {
        const move = computeBestAIMove(engine);
        if (!move) return;
        pendingAIMoveRef.current = {
          turnNumber: engine.turnNumber,
          playerId: currentPlayer.id,
          move,
        };
        const turnBefore = engine.turnNumber;
        if (engine.placeCurrentTile(move.place, move.rotation)) {
          uncommittedTileMoveRef.current = {
            playerId: currentPlayer.id,
            turnBefore,
            action: { type: 'PLACE_TILE', place: move.place, rotation: move.rotation },
            stateHash: computeCarcassonneStateHash(engine),
          };
          playCarcassonneSound('tile_placed');
          bumpVersion();
        }
      }, delay);
      return () => window.clearTimeout(timer);
    }

    if (engine.turnPhase === 'PLACE_FOLLOWER') {
      const timer = window.setTimeout(() => {
        const aiId = currentPlayer.id;
        const turnBefore = engine.turnNumber;
        let cachedMove = pendingAIMoveRef.current?.move;
        if (
          !cachedMove ||
          pendingAIMoveRef.current?.turnNumber !== engine.turnNumber ||
          pendingAIMoveRef.current?.playerId !== aiId
        ) {
          cachedMove = undefined;
        }
        pendingAIMoveRef.current = null;

        if (cachedMove && cachedMove.followerAction.type === 'PLACE') {
          if (
            engine.placeFollower(
              cachedMove.followerAction.connectorIndex,
              cachedMove.followerAction.kind
            )
          ) {
            commitPendingTileAndFollowerMoves(aiId, turnBefore, {
              type: 'PLACE_FOLLOWER',
              connectorIndex: cachedMove.followerAction.connectorIndex,
              kind: cachedMove.followerAction.kind,
            });
            playCarcassonneSound(
              cachedMove.followerAction.kind === 'big'
                ? 'big_follower_placed'
                : cachedMove.followerAction.kind === 'builder'
                  ? 'builder_placed'
                  : cachedMove.followerAction.kind === 'pig'
                    ? 'pig_placed'
                    : 'follower_placed'
            );
          } else if (engine.skipFollower()) {
            commitPendingTileAndFollowerMoves(aiId, turnBefore, { type: 'SKIP_FOLLOWER' });
            playCarcassonneSound('turn_finished');
          }
        } else if (cachedMove && cachedMove.followerAction.type === 'FESTIVAL_RETURN') {
          if (engine.returnOwnFollowerForFestival(cachedMove.followerAction.followerId)) {
            commitPendingTileAndFollowerMoves(aiId, turnBefore, {
              type: 'FESTIVAL_RETURN',
              followerId: cachedMove.followerAction.followerId,
            });
            playCarcassonneSound('festival_action_triggered');
          } else if (engine.skipFollower()) {
            commitPendingTileAndFollowerMoves(aiId, turnBefore, { type: 'SKIP_FOLLOWER' });
            playCarcassonneSound('turn_finished');
          }
        } else if (engine.skipFollower()) {
          commitPendingTileAndFollowerMoves(aiId, turnBefore, { type: 'SKIP_FOLLOWER' });
          playCarcassonneSound('turn_finished');
        }
        bumpVersion();
      }, animationsEnabled ? 1100 : 0);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [
    engine,
    version,
    save.mode,
    isRoomHost,
    animationsEnabled,
    bumpVersion,
    commitLocalMove,
    commitPendingTileAndFollowerMoves,
  ]);

  const handleConfirmTilePlacement = (place: Place, rotation: Direction) => {
    if (!engine || !canLocalUserControlPlayer(engine.getCurrentPlayer())) return;
    const currentPl = engine.getCurrentPlayer();
    const playerId = currentPl.id;
    const turnBefore = engine.turnNumber;
    if (engine.placeCurrentTile(place, rotation)) {
      uncommittedTileMoveRef.current = {
        playerId,
        turnBefore,
        action: { type: 'PLACE_TILE', place, rotation },
        stateHash: computeCarcassonneStateHash(engine),
      };

      const shouldAutoSkip =
        autoSkipNoFollowers &&
        engine.getFollowerPlacementOptions().length === 0 &&
        !engine.canReturnFollowerOnFestival();

      if (shouldAutoSkip && engine.skipFollower()) {
        commitPendingTileAndFollowerMoves(playerId, turnBefore, { type: 'SKIP_FOLLOWER' });
        playCarcassonneSound('tile_placed');
        setPendingPlacement(null);
        bumpVersion();
        return;
      }

      pushHistoryGuard('place_tile');
      playCarcassonneSound('tile_placed');
      setPendingPlacement(null);
      bumpVersion();
    }
  };

  useEffect(() => {
    if (!engine || engine.turnPhase !== 'PLACE_FOLLOWER') {
      setFocusedFollowerConnectorIndex(null);
      return;
    }
    const opts = engine.getFollowerPlacementOptions();
    if (opts.length > 0 && document.documentElement.dataset.inputModality !== 'pointer') {
      setFocusedFollowerConnectorIndex((prev) =>
        prev !== null && opts.some((o) => o.connectorIndex === prev)
          ? prev
          : opts[0].connectorIndex
      );
    } else {
      setFocusedFollowerConnectorIndex(null);
    }
  }, [engine, version]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        !engine ||
        showSettingsModal ||
        showDeckModal ||
        showRulesModal ||
        (engine.turnPhase === 'GAME_OVER' && endGameSequenceDone && !hideGameOverModal)
      ) {
        return;
      }
      const target = e.target instanceof Element ? e.target : null;
      if (target && (target.closest('header') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) {
        return;
      }
      if (
        e.key === 'Escape' &&
        highlightedPlayerId !== null &&
        !pendingPlacement &&
        engine.turnPhase !== 'PLACE_FOLLOWER'
      ) {
        e.preventDefault();
        setHighlightedPlayerId(null);
        return;
      }
      const currPl = engine.getCurrentPlayer();
      if (!canLocalUserControlPlayer(currPl)) return;

      if (engine.turnPhase === 'PLACE_TILE') {
        const arrowVecs: Record<string, [number, number] | undefined> = {
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
        };
        const vec = arrowVecs[e.key];
        if (vec) {
          const slots = engine.getBorderSlots().filter((s) => s.validRotations.length > 0);
          if (slots.length > 0) {
            e.preventDefault();
            if (!pendingPlacement) {
              setPendingPlacement({
                place: slots[0].place,
                rotation: slots[0].validRotations[0],
              });
            } else {
              const [dx, dy] = vec;
              let best = pendingPlacement.place;
              let bestSlot = slots[0];
              let bestScore = Infinity;
              let found = false;
              for (const s of slots) {
                const vx = s.place.x - pendingPlacement.place.x;
                const vy = s.place.y - pendingPlacement.place.y;
                if (vx === 0 && vy === 0) continue;
                const proj = vx * dx + vy * dy;
                if (proj <= 0) continue;
                const ortho = Math.abs(dx !== 0 ? vy : vx);
                const score = proj + ortho * 2.1;
                if (score < bestScore) {
                  bestScore = score;
                  best = s.place;
                  bestSlot = s;
                  found = true;
                }
              }
              if (found) {
                const rot = bestSlot.validRotations.includes(pendingPlacement.rotation)
                  ? pendingPlacement.rotation
                  : bestSlot.validRotations[0];
                setPendingPlacement({ place: best, rotation: rot });
              }
            }
          }
          return;
        }
      }

      if (engine.turnPhase === 'PLACE_TILE' && pendingPlacement) {
        if (e.key === 'r' || e.key === 'R' || e.key === ' ') {
          e.preventDefault();
          const slot = engine
            .getBorderSlots()
            .filter((s) => s.validRotations.length > 0)
            .find(
              (s) =>
                s.place.x === pendingPlacement.place.x &&
                s.place.y === pendingPlacement.place.y
            );
          if (slot && slot.validRotations.length > 1) {
            const idx = slot.validRotations.indexOf(pendingPlacement.rotation);
            const nextRot = slot.validRotations[(idx + 1) % slot.validRotations.length];
            setPendingPlacement({ place: pendingPlacement.place, rotation: nextRot });
          }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          handleConfirmTilePlacement(pendingPlacement.place, pendingPlacement.rotation);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setPendingPlacement(null);
        }
      } else if (engine.turnPhase === 'PLACE_FOLLOWER') {
        const opts = engine.getFollowerPlacementOptions();
        if (
          (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'ArrowRight' || e.key === 'ArrowDown') &&
          opts.length > 0
        ) {
          e.preventDefault();
          const cycleList: (number | null)[] = [...opts.map((o) => o.connectorIndex), null];
          const currIdx = cycleList.indexOf(focusedFollowerConnectorIndex);
          const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
          const nextIdx = currIdx === -1 ? 0 : (currIdx + step + cycleList.length) % cycleList.length;
          setFocusedFollowerConnectorIndex(cycleList[nextIdx]);
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          const opt =
            focusedFollowerConnectorIndex !== null
              ? opts.find((o) => o.connectorIndex === focusedFollowerConnectorIndex) ?? null
              : null;
          if (opt) {
            const kindToUse = opt.allowedKinds.includes(selectedFollowerKind)
              ? selectedFollowerKind
              : opt.allowedKinds[0];
            const pid = currPl.id;
            const tb = engine.turnNumber;
            if (engine.placeFollower(opt.connectorIndex, kindToUse)) {
              commitPendingTileAndFollowerMoves(pid, tb, {
                type: 'PLACE_FOLLOWER',
                connectorIndex: opt.connectorIndex,
                kind: kindToUse,
              });
              playCarcassonneSound(
                kindToUse === 'big'
                  ? 'big_follower_placed'
                  : kindToUse === 'builder'
                    ? 'builder_placed'
                    : kindToUse === 'pig'
                      ? 'pig_placed'
                      : 'follower_placed'
              );
              bumpVersion();
            }
          } else {
            const pid = currPl.id;
            const tb = engine.turnNumber;
            if (engine.skipFollower()) {
              commitPendingTileAndFollowerMoves(pid, tb, { type: 'SKIP_FOLLOWER' });
              playCarcassonneSound('turn_finished');
              bumpVersion();
            }
          }
        } else if (e.key === ' ') {
          e.preventDefault();
          const pid = currPl.id;
          const tb = engine.turnNumber;
          if (engine.skipFollower()) {
            commitPendingTileAndFollowerMoves(pid, tb, { type: 'SKIP_FOLLOWER' });
            playCarcassonneSound('turn_finished');
            bumpVersion();
          }
        } else if (e.key === 'Escape' || e.key === 'Backspace') {
          e.preventDefault();
          handleUndoTilePlacement();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (loadError) {
    return (
      <div className="game-theme-carcassonne app-dvh flex flex-col items-center justify-center text-rose-600 dark:text-rose-300 p-6 gap-4 text-center">
        <div className="text-lg font-medium">{t('game.error', { message: loadError })}</div>
        <button
          type="button"
          onClick={onExitToHome}
          className="px-5 py-2.5 rounded-xl bg-amber-500 text-stone-950 font-medium"
        >
          {t('game.backToMenu')}
        </button>
      </div>
    );
  }

  if (!deckData || !engine) {
    return (
      <div className="game-theme-carcassonne app-dvh flex flex-col items-center justify-center game-text gap-3">
        <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-lg font-medium">{t('game.loading')}</p>
      </div>
    );
  }

  const currentPlayer = engine.getCurrentPlayer();
  const isLocalHumanTurn = canLocalUserControlPlayer(currentPlayer);
  const perspectivePlayerId = (() => {
    if (isLocalHumanTurn) return currentPlayer.id;
    const n = engine.players.length;
    for (let offset = 1; offset <= n; offset++) {
      const candidate = engine.players[(engine.currentPlayerIndex + offset) % n];
      if (canLocalUserControlPlayer(candidate)) {
        return candidate.id;
      }
    }
    return currentPlayer.id;
  })();

  const isLocalCropCircleTurn =
    engine.turnPhase === 'CROP_CIRCLE'
      ? engine.cropCircleState.mode === 'DECIDE'
        ? isLocalHumanTurn
        : canLocalUserControlPlayer(engine.getActiveCropCirclePlayer())
      : false;
  const hasTraders = engine.enabledDecks.includes('TradersAndBuilders' as never);
  const hasInns = engine.enabledDecks.includes('TavernsAndCathedrals' as never);

  const remainingTilesCount = engine.deck.length + (engine.currentTile ? 1 : 0);
  const endGameTourEvents =
    engine.turnPhase === 'GAME_OVER' ? getEndGameTourEvents(engine) : [];
  const activeEndGameScoreEvent =
    engine.turnPhase === 'GAME_OVER' &&
    !endGameSequenceDone &&
    endGameStepIndex < endGameTourEvents.length
      ? endGameTourEvents[endGameStepIndex]
      : null;

  const highlightedPlayer =
    highlightedPlayerId !== null
      ? engine.players.find((p) => p.id === highlightedPlayerId) ?? null
      : null;
  const highlightedPlayerBoardCount =
    highlightedPlayer !== null
      ? engine.followers.filter((f) => f.playerId === highlightedPlayer.id).length
      : 0;

  return (
    <div className="game-theme-carcassonne play-game-enter no-touch-select relative w-screen app-dvh overflow-hidden flex flex-col">
      {/* Header */}
      <header className="shrink-0 z-20 game-header px-3 py-1.5 flex items-center justify-between gap-2 shadow-xl">
        <div className="flex items-center gap-2 overflow-x-auto overflow-y-hidden no-scrollbar py-0.5 px-0.5">
          {engine.players.map((pl, idx) => {
            const isCurrent =
              idx === engine.currentPlayerIndex && engine.turnPhase !== 'GAME_OVER';
            const colorMeta = PLAYER_COLORS[pl.color];
            const portrait =
              AI_PERSONALITIES.find((a) => a.id === pl.portraitId) || AI_PERSONALITIES[0];

            const unrevealedEndGamePoints =
              engine.turnPhase === 'GAME_OVER' && !endGameSequenceDone
                ? endGameTourEvents
                    .slice(endGameStepIndex + 1)
                    .reduce(
                      (sum, ev) => sum + (ev.playerIds.includes(pl.id) ? ev.points : 0),
                      0
                    )
                : 0;
            const displayedScore = pl.score - unrevealedEndGamePoints;
            const currentStepDelta =
              activeEndGameScoreEvent && activeEndGameScoreEvent.playerIds.includes(pl.id)
                ? activeEndGameScoreEvent.points
                : 0;
            const isHighlighted = highlightedPlayerId === pl.id;

            return (
              <button
                type="button"
                key={pl.id}
                onClick={() =>
                  setHighlightedPlayerId((prev) => (prev === pl.id ? null : pl.id))
                }
                title={
                  isHighlighted
                    ? t('game.highlightClear', { name: pl.name })
                    : t('game.highlightTitle', { name: pl.name })
                }
                style={
                  isHighlighted
                    ? {
                        borderColor: colorMeta.hex,
                        boxShadow: `0 0 0 2px ${colorMeta.lightHex}`,
                      }
                    : undefined
                }
                className={`cursor-pointer text-left flex items-center gap-2 px-2.5 py-1 rounded-xl border transition shrink-0 ${
                  isHighlighted
                    ? 'game-panel opacity-100 shadow-lg'
                    : isCurrent
                      ? 'game-accent-card ring-1 ring-amber-500/60 shadow-md'
                      : 'game-surface-interactive opacity-85 hover:opacity-100'
                }`}
              >
                <div className="relative">
                  <img
                    src={portrait.portraitSmall}
                    alt={pl.name}
                    className="w-9 h-9 rounded-lg object-cover border-2"
                    style={{ borderColor: colorMeta.hex }}
                  />
                  <span
                    className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full text-sm font-medium text-white shadow leading-tight tabular-nums"
                    style={{ backgroundColor: colorMeta.hex }}
                  >
                    {displayedScore}
                  </span>
                </div>

                <div className="text-sm leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium game-text-primary max-w-[105px] truncate">
                      {pl.name}
                    </span>
                    {save.mode === 'webrtc' &&
                      !pl.isAI &&
                      pl.ownerPeerId === mpManager.localPeer.peerId && (
                        <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                          {t('game.you')}
                        </span>
                      )}
                    {currentStepDelta > 0 && (
                      <span className="text-sm font-medium tabular-nums bg-emerald-500/20 border border-emerald-500/60 text-emerald-800 dark:text-emerald-200 px-1.5 rounded-full">
                        +{currentStepDelta}
                      </span>
                    )}
                    {isCurrent && (
                      <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-amber-400 animate-ping" />
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 mt-0.5 text-sm game-text-secondary">
                    <span className="flex items-center gap-0.5 shrink-0">
                      <img
                        src={getFollowerSpriteUrl(pl.color, 'normal', SegmentType.CITY)}
                        alt="meeple"
                        width={14}
                        height={14}
                        className="w-3.5 h-3.5 min-w-3.5 min-h-3.5 max-w-none shrink-0 object-contain"
                      />
                      <span className="font-medium tabular-nums">×{pl.followersLeft}</span>
                    </span>

                    {hasInns && engine.startingFollowers.big > 0 && (
                      <span
                        className={`flex items-center gap-0.5 px-1 rounded text-sm font-medium shrink-0 tabular-nums ${
                          pl.bigFollowersLeft > 0
                            ? 'game-accent-badge'
                            : 'game-text-muted line-through opacity-50'
                        }`}
                      >
                        <img
                          src={getFollowerSpriteUrl(pl.color, 'big', SegmentType.CITY)}
                          alt="x2"
                          width={16}
                          height={16}
                          className="w-4 h-4 min-w-4 min-h-4 max-w-none shrink-0 object-contain"
                        />
                        <span>×{pl.bigFollowersLeft}</span>
                      </span>
                    )}

                    {hasTraders && (
                      <span className="flex items-center gap-1.5 text-sm">
                        {engine.startingFollowers.builder > 0 && (
                          <span
                            className={`flex items-center gap-0.5 shrink-0 tabular-nums ${
                              pl.buildersLeft > 0
                                ? 'text-sky-700 dark:text-sky-300 font-medium'
                                : 'game-text-muted opacity-50'
                            }`}
                          >
                            <img
                              src={getFollowerSpriteUrl(pl.color, 'builder', SegmentType.CITY)}
                              alt="Builder"
                              width={15}
                              height={15}
                              className="w-3.5 h-3.5 min-w-3.5 min-h-3.5 max-w-none shrink-0 object-contain"
                            />
                            <span>×{pl.buildersLeft}</span>
                          </span>
                        )}
                        {engine.startingFollowers.pig > 0 && (
                          <span
                            className={`flex items-center gap-0.5 shrink-0 tabular-nums ${
                              pl.pigsLeft > 0
                                ? 'text-pink-700 dark:text-pink-300 font-medium'
                                : 'game-text-muted opacity-50'
                            }`}
                          >
                            <img
                              src={getFollowerSpriteUrl(pl.color, 'pig', SegmentType.FIELD)}
                              alt="Pig"
                              width={15}
                              height={15}
                              className="w-3.5 h-3.5 min-w-3.5 min-h-3.5 max-w-none shrink-0 object-contain"
                            />
                            <span>×{pl.pigsLeft}</span>
                          </span>
                        )}
                        <span className="game-text-muted">
                          🍷{pl.goods.wine} 🌾{pl.goods.crop} 🧵{pl.goods.cloth}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {engine.turnPhase !== 'GAME_OVER' &&
            isLocalHumanTurn &&
            (engine.turnPhase === 'PLACE_FOLLOWER' ||
              (engine.turnPhase === 'PLACE_TILE' && pendingPlacement !== null)) && (
              <button
                onClick={() => {
                  if (engine.turnPhase === 'PLACE_FOLLOWER') {
                    handleUndoTilePlacement();
                  } else {
                    setPendingPlacement(null);
                  }
                }}
                className="cursor-pointer flex items-center gap-1.5 px-3 py-2 rounded-xl game-control game-accent-text text-sm font-medium transition"
              >
                <Undo2 className="w-4 h-4" />
                <span className="hidden sm:inline">{t('game.undo')}</span>
              </button>
            )}

          {save.mode === 'webrtc' && (
            <button
              type="button"
              onClick={() => {
                setExternalPickerRequest(null);
                setReactionPickMode((v) => !v);
              }}
              title={t('game.reactTitle')}
              aria-label={reactionPickMode ? t('game.cancelReaction') : t('game.placeReaction')}
              className={`cursor-pointer flex items-center justify-center gap-1.5 px-3 sm:px-0 sm:w-28 py-2 rounded-xl border text-sm font-medium whitespace-nowrap shrink-0 transition ${
                reactionPickMode
                  ? 'bg-amber-400 border-amber-300 text-stone-950'
                  : 'game-control'
              }`}
            >
              {reactionPickMode ? (
                <>
                  <X className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">{t('game.cancel')}</span>
                </>
              ) : (
                <>
                  <MessageCircle className="w-4 h-4 game-accent-text shrink-0" />
                  <span className="hidden sm:inline">{t('game.react')}</span>
                </>
              )}
            </button>
          )}

          <button
            data-reaction-target="menu-btn"
            onClick={() => {
              setShowSettingsModal(true);
            }}
            className="cursor-pointer relative flex items-center gap-1.5 px-3.5 py-2 rounded-xl game-control text-sm font-medium transition"
          >
            <Settings className="w-4 h-4 game-accent-text" />
            <span className="hidden sm:inline">{t('game.menu')}</span>
            {save.mode === 'webrtc' && connectedPeersCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            )}
          </button>
        </div>
      </header>

      {/* Main Board Area */}
      <main
        data-board-anchor="root"
        data-board-interactive={engine.turnPhase === 'GAME_OVER' ? 'false' : 'true'}
        className="relative flex-1 w-full overflow-hidden"
      >
        <BoardCanvas
          engine={engine}
          version={version}
          perspectivePlayerId={perspectivePlayerId}
          canInteract={isLocalHumanTurn}
          canInteractCropCircle={isLocalCropCircleTurn}
          highlightedScoreEvent={
            activeEndGameScoreEvent && activeEndGameScoreEvent.places.length > 0
              ? activeEndGameScoreEvent
              : null
          }
          highlightedPlayerId={highlightedPlayerId}
          selectedFollowerKind={selectedFollowerKind}
          focusedFollowerConnectorIndex={focusedFollowerConnectorIndex}
          festivalReturnMode={festivalReturnMode}
          pendingPlacement={pendingPlacement}
          onSelectSlot={(place, rot) => {
            if (!canLocalUserControlPlayer(engine.getCurrentPlayer())) return;
            setPendingPlacement({ place, rotation: rot });
            playCarcassonneSound('button', 0.25);
          }}
          onConfirmTilePlacement={handleConfirmTilePlacement}
          onUndoTilePlacement={handleUndoTilePlacement}
          onPlaceFollower={(connIdx, kind) => {
            if (!canLocalUserControlPlayer(engine.getCurrentPlayer())) return;
            const pid = engine.getCurrentPlayer().id;
            const tb = engine.turnNumber;
            if (engine.placeFollower(connIdx, kind)) {
              commitPendingTileAndFollowerMoves(pid, tb, {
                type: 'PLACE_FOLLOWER',
                connectorIndex: connIdx,
                kind,
              });
              playCarcassonneSound(
                kind === 'big'
                  ? 'big_follower_placed'
                  : kind === 'builder'
                    ? 'builder_placed'
                    : kind === 'pig'
                      ? 'pig_placed'
                      : 'follower_placed'
              );
              bumpVersion();
            }
          }}
          onSkipFollower={() => {
            if (!canLocalUserControlPlayer(engine.getCurrentPlayer())) return;
            const pid = engine.getCurrentPlayer().id;
            const tb = engine.turnNumber;
            if (engine.skipFollower()) {
              commitPendingTileAndFollowerMoves(pid, tb, { type: 'SKIP_FOLLOWER' });
              playCarcassonneSound('turn_finished');
              bumpVersion();
            }
          }}
          onSelectFollowerKind={(kind) => {
            setFestivalReturnMode(false);
            setSelectedFollowerKind(kind);
          }}
          onToggleFestivalReturn={() => setFestivalReturnMode((v) => !v)}
          onFestivalReturnFollower={(fId) => {
            if (!canLocalUserControlPlayer(engine.getCurrentPlayer())) return;
            const pid = engine.getCurrentPlayer().id;
            const tb = engine.turnNumber;
            if (engine.returnOwnFollowerForFestival(fId)) {
              commitPendingTileAndFollowerMoves(pid, tb, {
                type: 'FESTIVAL_RETURN',
                followerId: fId,
              });
              playCarcassonneSound('festival_action_triggered');
              setFestivalReturnMode(false);
              bumpVersion();
            }
          }}
          onCropCircleSelectFollower={(fId) => {
            const activePl = engine.getActiveCropCirclePlayer();
            if (!canLocalUserControlPlayer(activePl)) return;
            const tb = engine.turnNumber;
            engine.applyCropCircleAction(fId);
            commitLocalMove(activePl.id, tb, {
              type: 'CROP_CIRCLE_ACTION',
              targetFollowerId: fId,
            });
            playCarcassonneSound('follower_placed_finally');
            bumpVersion();
          }}
          showBrokenSlots={true}
          animationsEnabled={animationsEnabled}
          resolvedTheme={resolvedTheme}
          cameraTransformRef={cameraTransformRef}
          onRequestReactionAtWorld={
            save.mode === 'webrtc'
              ? (worldPos, screenPos) => {
                  setExternalPickerRequest({
                    anchor: { scope: 'board-world', x: worldPos.x, y: worldPos.y },
                    screenPos,
                    nonce: Date.now(),
                  });
                }
              : undefined
          }
        />

        {/* World-Anchored Emoji & Message Bubbles Overlay (Online Rooms Only) */}
        {save.mode === 'webrtc' && (
          <BoardReactionsOverlay
            reactions={reactions}
            defaultScope="board-world"
            externalPickerRequest={externalPickerRequest}
            externalPickMode={reactionPickMode}
            onExternalPickModeChange={setReactionPickMode}
            hideTriggerButton
            screenToAnchor={(clientX, clientY, rect) => {
              const sx = clientX - rect.left;
              const sy = clientY - rect.top;
              const worldPt = cameraTransformRef.current?.screenToWorld(sx, sy);
              if (worldPt) {
                return { scope: 'board-world', x: worldPt.x, y: worldPt.y };
              }
              return {
                scope: 'board-normalized',
                x: sx / Math.max(1, rect.width),
                y: sy / Math.max(1, rect.height),
              };
            }}
            resolveAnchorPosition={(anchor, rect): ReactionScreenPoint | null => {
              if (anchor.scope === 'board-world') {
                const scr = cameraTransformRef.current?.worldToScreen(anchor.x, anchor.y);
                if (!scr) return null;
                return { x: scr.x, y: scr.y, visible: true };
              }
              if (anchor.scope === 'board-normalized') {
                return {
                  x: anchor.x * rect.width,
                  y: anchor.y * rect.height,
                  visible: true,
                };
              }
              return null;
            }}
            onSubmitReaction={onSendReaction}
            onNavigateReaction={(reaction) => {
              if (reaction.anchor.scope === 'board-world') {
                setShowRulesModal(false);
                setShowSettingsModal(false);
                setShowDeckModal(false);
                cameraTransformRef.current?.panToWorld(reaction.anchor.x, reaction.anchor.y);
                return true;
              }
              if (
                reaction.anchor.scope === 'lobby-card' &&
                reaction.anchor.contextKey === 'rules'
              ) {
                setShowSettingsModal(false);
                setShowDeckModal(false);
                setShowRulesModal(true);
                return true;
              }
              return false;
            }}
          />
        )}

        {/* Bottom-Left Current Tile & Remaining Count */}
        {engine.turnPhase !== 'GAME_OVER' && (
          <div
            style={{ bottom: 'calc(0.85rem + env(safe-area-inset-bottom, 0px))' }}
            className="absolute left-3 z-20 flex items-end gap-2"
          >
            <button
              type="button"
              onClick={() => {
                setShowDeckModal(true);
              }}
              className="cursor-pointer group relative game-panel hover:border-amber-400 border-2 border-amber-500/70 rounded-2xl p-1.5 transition flex items-center gap-2"
            >
              {engine.currentTile ? (
                <img
                  src={getTileSpriteUrl(engine.currentTile.id)}
                  alt={t('game.tileAlt')}
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl border border-amber-500/40 object-cover ${
                    animationsEnabled ? 'transition-transform duration-200' : ''
                  }`}
                  style={{
                    transform: `rotate(${(pendingPlacement?.rotation ?? 0) * 90}deg)`,
                  }}
                />
              ) : (
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl game-surface flex items-center justify-center">
                  <Layers className="w-6 h-6 game-accent-text" />
                </div>
              )}

              <span className="absolute -top-2 -right-2 px-2 py-0.5 rounded-full bg-amber-500 text-stone-950 text-sm font-medium shadow-md">
                {remainingTilesCount}
              </span>
            </button>
          </div>
        )}

        {/* Opponent / Spectator Status Pill */}
        {!isLocalHumanTurn && engine.turnPhase !== 'GAME_OVER' && (
          <div
            style={{ bottom: 'calc(0.85rem + env(safe-area-inset-bottom, 0px))' }}
            className="pointer-events-none absolute right-3 z-20 flex items-center gap-2 px-4 py-2 rounded-xl game-panel game-accent-text text-sm font-medium"
          >
            <div className="w-4 h-4 border-2 border-amber-500 dark:border-amber-400 border-t-transparent rounded-full animate-spin" />
            <span>
              {currentPlayer
                ? currentPlayer.isAI
                  ? t('game.aiThinking', { name: currentPlayer.name })
                  : t('game.turnOf', { name: currentPlayer.name })
                : ''}
            </span>
          </div>
        )}

        {/* Active Player Highlight Pill */}
        {highlightedPlayer && (
          <div
            className={`absolute left-1/2 -translate-x-1/2 z-30 game-panel rounded-full px-3.5 py-1.5 flex items-center gap-2 text-sm font-medium ${
              syncNotice ? 'top-14' : 'top-3'
            }`}
          >
            <span
              className="w-3 h-3 rounded-full shrink-0 border border-white/60"
              style={{ backgroundColor: PLAYER_COLORS[highlightedPlayer.color].hex }}
            />
            <span className="game-text-primary whitespace-nowrap">
              {t('game.highlight', { name: highlightedPlayer.name })}{' '}
              <span className="game-text-muted">
                {highlightedPlayerBoardCount > 0
                  ? t('game.highlightFollowers', { count: highlightedPlayerBoardCount })
                  : t('game.highlightNoFollowers')}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setHighlightedPlayerId(null)}
              className="cursor-pointer p-1 rounded-full game-control"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* End-of-game progressive scoring banner */}
        {engine.turnPhase === 'GAME_OVER' && !endGameSequenceDone && activeEndGameScoreEvent && (
          <div
            style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
            className="absolute left-1/2 -translate-x-1/2 z-30 game-panel border-2 border-amber-500 rounded-2xl px-4 py-3 max-w-md w-[calc(100%-1.5rem)] flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="text-sm font-medium uppercase tracking-wider game-accent-text">
                {t('game.finalScoring', {
                  step: endGameStepIndex + 1,
                  total: endGameTourEvents.length,
                })}
              </div>
              <div className="text-sm sm:text-base font-medium game-text-primary truncate mt-0.5">
                {translateCarcassonneScoreDescription(activeEndGameScoreEvent.description, locale)} — +
                {activeEndGameScoreEvent.points} {t('game.pts')}
                {activeEndGameScoreEvent.playerIds.length > 0 && (
                  <span className="game-accent-text">
                    {' • '}
                    {activeEndGameScoreEvent.playerIds
                      .map((id) => engine.players.find((p) => p.id === id)?.name)
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEndGameSequenceDone(true)}
              className="w-28 h-9 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-medium text-sm inline-flex items-center justify-center whitespace-nowrap shrink-0 shadow"
            >
              {t('game.resultsNext')}
            </button>
          </div>
        )}

        {engine.turnPhase === 'GAME_OVER' && endGameSequenceDone && hideGameOverModal && (
          <div
            style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
            className="absolute right-4 z-20 flex items-center gap-2"
          >
            {endGameTourEvents.length > 0 && animationsEnabled && (
              <button
                onClick={() => {
                  setEndGameStepIndex(0);
                  setEndGameSequenceDone(false);
                }}
                className="px-4 py-2.5 rounded-xl game-panel game-accent-card font-medium text-sm"
              >
                {t('game.replayScoring')}
              </button>
            )}
            <button
              type="button"
              data-match-results-btn="true"
              data-autofocus="primary"
              onClick={() => setHideGameOverModal(false)}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-medium text-base shadow-2xl"
            >
              {t('game.matchResults')}
            </button>
          </div>
        )}

        {/* Sync Notice */}
        {syncNotice && (
          <div
            className={`absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl border text-sm font-medium shadow-xl flex items-center gap-2 game-panel ${
              syncNotice.isError
                ? 'border-rose-500 text-rose-700 dark:text-rose-200'
                : 'border-emerald-500 text-emerald-700 dark:text-emerald-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{syncNotice.text}</span>
          </div>
        )}

        {/* Rollback Voting Banner */}
        {rollbackProposal && save.mode === 'webrtc' && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 game-panel border-2 border-amber-500 rounded-2xl p-4 max-w-md w-full mx-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-sm font-medium uppercase tracking-wider game-accent-text">
                {t('game.undoVote')}
              </span>
              <span className="text-sm font-mono game-text-secondary">
                {t('game.yesCount', {
                  yes: Object.values(rollbackProposal.votes).filter((v) => v === true).length,
                  total: rollbackProposal.requiredPeerIds.length,
                })}
              </span>
            </div>
            <p className="text-sm sm:text-base game-text-primary">
              <strong className="game-accent-text">{rollbackProposal.proposerName}</strong>{' '}
              {t('game.undoRequestText', {
                step: rollbackProposal.targetMoveCount,
                turn: rollbackProposal.targetTurnNumber,
              })}
            </p>
            {rollbackProposal.status === 'rejected' ? (
              <div className="mt-3 text-sm font-medium text-rose-600 dark:text-rose-400">
                {t('game.undoRejected')}
              </div>
            ) : rollbackProposal.votes[mpManager.localPeer.peerId] === undefined ? (
              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  onClick={() => mpManager.voteRollback(false)}
                  className="w-24 h-9 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-sm font-medium inline-flex items-center justify-center"
                >
                  {t('game.decline')}
                </button>
                <button
                  onClick={() => mpManager.voteRollback(true)}
                  className="w-24 h-9 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-sm font-medium inline-flex items-center justify-center"
                >
                  {t('game.accept')}
                </button>
              </div>
            ) : (
              <div className="mt-2.5 text-sm game-accent-text">{t('game.waitingPlayers')}</div>
            )}
          </div>
        )}

        {/* Builder Bonus Turn Banner */}
        {engine.isBuilderBonusTurn && (
          <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 game-panel border-sky-500/70 text-sky-800 dark:text-sky-100 px-4 py-1.5 rounded-full text-sm font-medium flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-300" />
            <span>{t('game.builderBonusTurn', { name: currentPlayer.name })}</span>
          </div>
        )}

        {/* Score Toasts */}
        {visibleToasts.length > 0 && (
          <div className="absolute top-3 right-3 z-20 space-y-1.5 max-w-xs">
            {visibleToasts.map(({ event: ev }) => {
              const names = ev.playerIds
                .map((id) => engine.players.find((p) => p.id === id)?.name)
                .filter(Boolean)
                .join(', ');
              return (
                <div
                  key={ev.id}
                  onClick={() =>
                    setVisibleToasts((prev) => prev.filter((item) => item.event.id !== ev.id))
                  }
                  className="cursor-pointer game-panel hover:border-amber-400 rounded-xl px-4 py-2.5 text-sm flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-medium game-accent-text">
                      {translateCarcassonneScoreDescription(ev.description, locale)} (+{ev.points})
                    </div>
                    <div className="text-sm game-text-secondary">{names}</div>
                  </div>
                  <span className="text-base font-medium game-accent-text">+{ev.points}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Crop Circle Prompt */}
        {engine.turnPhase === 'CROP_CIRCLE' && isLocalCropCircleTurn && (
          <div className="absolute inset-x-0 top-14 z-30 flex justify-center px-4 pointer-events-none">
            <div className="pointer-events-auto game-panel border-2 border-purple-500/70 rounded-2xl p-4 max-w-md w-full text-center">
              <div className="text-base font-medium text-purple-800 dark:text-purple-200 mb-1">
                {t('game.cropCircles', {
                  target:
                    engine.cropCircleState.targetSegmentType === SegmentType.FIELD
                      ? t('game.cropTargetFields')
                      : engine.cropCircleState.targetSegmentType === SegmentType.ROAD
                        ? t('game.cropTargetRoads')
                        : t('game.cropTargetCities'),
                })}
              </div>
              {engine.cropCircleState.mode === 'DECIDE' ? (
                <>
                  <p className="text-sm game-text-secondary mb-3">
                    {t('game.cropChoose')}
                  </p>
                  <div className="flex gap-2 justify-center">
                    <button
                      onClick={() => {
                        const tb = engine.turnNumber;
                        engine.setCropCircleMode('ADD_FOLLOWER');
                        commitLocalMove(currentPlayer.id, tb, {
                          type: 'CROP_CIRCLE_MODE',
                          mode: 'ADD_FOLLOWER',
                        });
                        playCarcassonneSound('crop_circle_action_triggered');
                        bumpVersion();
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium"
                    >
                      {t('game.cropAdd')}
                    </button>
                    <button
                      onClick={() => {
                        const tb = engine.turnNumber;
                        engine.setCropCircleMode('REMOVE_FOLLOWER');
                        commitLocalMove(currentPlayer.id, tb, {
                          type: 'CROP_CIRCLE_MODE',
                          mode: 'REMOVE_FOLLOWER',
                        });
                        playCarcassonneSound('crop_circle_action_triggered');
                        bumpVersion();
                      }}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium"
                    >
                      {t('game.cropRemove')}
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-sm text-purple-800 dark:text-purple-100">
                  <strong className="game-accent-text">
                    {engine.getActiveCropCirclePlayer().name}
                  </strong>
                  {t('game.cropSelectHint')}
                </p>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      {showDeckModal && (
        <DeckOverviewModal engine={engine} onClose={() => setShowDeckModal(false)} />
      )}

      {showRulesModal && (
        <RulesModal
          enabledDecks={engine.enabledDecks}
          inGameMode={true}
          onClose={() => setShowRulesModal(false)}
        />
      )}

      {/* In-Game Unified Quick Settings Menu Modal */}
      {showSettingsModal && (
        <QuickSettingsModal
          title={t('game.quickSettingsTitle')}
          variant="game"
          themePreference={themePreference}
          onChangeTheme={onChangeTheme}
          sfxOn={sfxOn}
          onToggleSfx={onToggleSfx}
          musicOn={musicOn}
          onToggleMusic={onToggleMusic}
          canInstallPwa={canInstallPwa}
          onInstallPwa={onInstallPwa}
          onClose={() => setShowSettingsModal(false)}
          topSlot={
            <button
              type="button"
              onClick={() => {
                setShowSettingsModal(false);
                setShowRulesModal(true);
              }}
              className="w-full py-3 px-4 rounded-xl game-accent-card text-base font-medium flex items-center justify-center gap-2 shadow"
            >
              <BookOpen className="w-5 h-5 game-accent-text" />
              <span>{t('game.rulesGuide')}</span>
            </button>
          }
        >
          <div className="game-surface rounded-xl p-3.5 space-y-2.5">
            <div className="text-base font-medium game-accent-text">{t('game.gameplay')}</div>

            <button
              type="button"
              aria-pressed={animationsEnabled}
              onClick={() => {
                setAnimationsEnabled((prev) => {
                  const next = !prev;
                  try {
                    localStorage.setItem('carcassonne_animations_enabled_v1', String(next));
                  } catch {
                    // ignore
                  }
                  return next;
                });
              }}
              className={`w-full flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg border text-left ${
                animationsEnabled ? 'game-accent-card' : 'game-control'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Zap className="w-4 h-4 game-accent-text shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-medium">{t('game.animTitle')}</div>
                  <div className="text-sm game-text-muted">{t('game.animDesc')}</div>
                </div>
              </div>
              <span className="w-16 h-7 rounded-md text-sm font-medium game-surface inline-flex items-center justify-center shrink-0">
                {animationsEnabled ? t('game.on') : t('game.off')}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={autoSkipNoFollowers}
              onClick={() => {
                setAutoSkipNoFollowers((prev) => {
                  const next = !prev;
                  try {
                    localStorage.setItem('carcassonne_auto_skip_no_followers_v1', String(next));
                  } catch {
                    // ignore
                  }
                  return next;
                });
              }}
              className={`w-full flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg border text-left ${
                autoSkipNoFollowers ? 'game-accent-card' : 'game-control'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <SkipForward className="w-4 h-4 game-accent-text shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-medium">{t('game.autoSkipTitle')}</div>
                  <div className="text-sm game-text-muted">{t('game.autoSkipDesc')}</div>
                </div>
              </div>
              <span className="w-16 h-7 rounded-md text-sm font-medium game-surface inline-flex items-center justify-center shrink-0">
                {autoSkipNoFollowers ? t('game.on') : t('game.off')}
              </span>
            </button>
          </div>

          {/* Save Slots & History Rollback */}
          <div className="game-surface rounded-xl p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-base font-medium text-emerald-700 dark:text-emerald-300">
                  {t('game.savesHistory', { count: save.moveHistory.length })}
                </div>
                <div className="text-sm game-text-muted">
                  {save.mode === 'webrtc'
                    ? t('game.roomLabel', { code: save.roomCode || '' })
                    : t('game.localMatch')}
                </div>
              </div>
              <button
                disabled={save.moveHistory.length === 0}
                onClick={() => {
                  handleRequestRollback();
                  setShowSettingsModal(false);
                }}
                className="w-36 h-9 rounded-lg game-control game-accent-text border-amber-500/50 disabled:opacity-40 text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>{t('game.undoMove')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={engine.turnPhase === 'GAME_OVER'}
                onClick={() => {
                  onCloneToManualSlot();
                  setShowSettingsModal(false);
                  showTemporaryNotice(t('game.snapshotSaved'));
                }}
                className="h-10 px-3 rounded-lg bg-emerald-500/18 dark:bg-emerald-950/70 hover:bg-emerald-500/28 dark:hover:bg-emerald-900 border border-emerald-500/60 text-emerald-800 dark:text-emerald-200 disabled:opacity-40 text-sm font-medium flex items-center justify-center gap-1.5"
              >
                <Archive className="w-4 h-4 shrink-0" />
                <span>{t('game.saveSnapshot')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSettingsModal(false);
                  onOpenSaveManager();
                }}
                className="h-10 px-3 rounded-lg game-control text-sm font-medium flex items-center justify-center gap-1.5"
              >
                <FolderOpen className="w-4 h-4 game-accent-text shrink-0" />
                <span>{t('game.savedGames')}</span>
              </button>
            </div>
          </div>

          {save.mode === 'webrtc' && (
            <div className="game-surface border-sky-500/50 rounded-xl p-3 flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 text-sky-700 dark:text-sky-300 font-medium">
                <Wifi className="w-4 h-4" />
                {t('game.roomConnected', {
                  code: save.roomCode || '',
                  count: connectedPeersCount,
                })}
              </span>
              {isRoomHost && (
                <button
                  type="button"
                  onClick={() => {
                    setShowSettingsModal(false);
                    onReturnToRoom();
                  }}
                  className="h-9 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Gamepad2 className="w-4 h-4 shrink-0" />
                  <span>{t('game.roomLobby')}</span>
                </button>
              )}
            </div>
          )}

          <button
            onClick={() => {
              setShowSettingsModal(false);
              onExitToHome();
            }}
            className="w-full py-3 px-4 rounded-xl bg-rose-500/18 dark:bg-rose-950/80 hover:bg-rose-500/28 dark:hover:bg-rose-900 text-rose-700 dark:text-rose-200 border border-rose-500/60 dark:border-rose-700/60 text-base font-medium flex items-center justify-center gap-2"
          >
            <Home className="w-5 h-5" />
            <span>{t('game.leaveMatch')}</span>
          </button>
        </QuickSettingsModal>
      )}

      {engine.turnPhase === 'GAME_OVER' && endGameSequenceDone && !hideGameOverModal && (
        <GameOverModal
          engine={engine}
          isRoomGame={save.mode === 'webrtc'}
          canStartRematch={save.mode !== 'webrtc' || isRoomHost}
          onPlayAgain={onPlayAgain}
          onBackToMenu={() => {
            if (save.mode === 'webrtc' && isRoomHost) {
              onReturnToRoom();
            } else {
              onExitToHome();
            }
          }}
          onInspectBoard={() => setHideGameOverModal(true)}
        />
      )}
    </div>
  );
};

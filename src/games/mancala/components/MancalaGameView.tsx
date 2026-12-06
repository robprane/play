import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  Bot,
  Eye,
  FolderOpen,
  Gamepad2,
  Home,
  MessageCircle,
  RotateCcw,
  Settings,
  ShieldCheck,
  Undo2,
  User,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { getPlatformColorMeta } from '../../../platform/colors';
import {
  BoardReactionsOverlay,
  ReactionScreenPoint,
  resolveDomReactionAnchor,
} from '../../../platform/components/BoardReactionsOverlay';
import { QuickSettingsModal } from '../../../platform/components/QuickSettingsModal';
import {
  ActiveGameBridge,
  ReactionAnchor,
  UniversalRecordedMove,
  UniversalSaveRecord,
} from '../../../platform/types';
import { UniversalGameViewProps } from '../../moduleTypes';
import {
  playCaptureSound,
  playDefeatSound,
  playDrawSound,
  playExtraTurnSound,
  playPickupSound,
  playSingleStoneClick,
  playStoneSowSound,
  playUndoSound,
  playVictorySound,
} from '../audio';
import { MancalaConfig } from '../config';
import { computeBestMancalaMove } from '../engine/AIPlayer';
import {
  MancalaAnimStep,
  MancalaEngine,
  MancalaMoveAction,
  MancalaMovePreview,
} from '../engine/MancalaEngine';
import { verifyAndReconstructMancalaSession } from '../engine/session';
import { useMancalaT } from '../i18n';
import '../style.css';
import { GameOverModal } from './GameOverModal';
import { ActiveMancalaAnimFrame, MancalaBoard } from './MancalaBoard';
import { RulesModal } from './RulesModal';

export type { ActiveGameBridge };
export type MancalaGameViewProps = UniversalGameViewProps<MancalaMoveAction, MancalaConfig>;

const ANIMATIONS_STORAGE_KEY = 'mancala_animations_enabled_v1';
const PREVIEW_STORAGE_KEY = 'mancala_preview_enabled_v1';

export const MancalaGameView: React.FC<MancalaGameViewProps> = ({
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
  const { t } = useMancalaT();
  const tRef = useRef(t);
  tRef.current = t;

  const [engine, setEngine] = useState<MancalaEngine>(() => {
    const res = verifyAndReconstructMancalaSession(save);
    return res.engine ?? verifyAndReconstructMancalaSession({ ...save, moveHistory: [] }).engine!;
  });
  const [version, setVersion] = useState(0);
  const bumpVersion = useCallback(() => setVersion((v) => v + 1), []);

  const engineRef = useRef(engine);
  engineRef.current = engine;
  const activeSaveRef = useRef(save);
  activeSaveRef.current = save;

  const [syncNotice, setSyncNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const showTemporaryNotice = useCallback((text: string, isError = false) => {
    setSyncNotice({ text, isError });
    window.setTimeout(() => {
      setSyncNotice((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  }, []);

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [hideGameOverModal, setHideGameOverModal] = useState(false);
  const [hoverPreview, setHoverPreview] = useState<MancalaMovePreview | null>(null);
  const [reactionPickMode, setReactionPickMode] = useState(false);
  const [externalPickerRequest, setExternalPickerRequest] = useState<{
    anchor: ReactionAnchor;
    screenPos: { x: number; y: number };
    clientPos?: { x: number; y: number };
    nonce: number;
  } | null>(null);
  const mainStageRef = useRef<HTMLElement | null>(null);
  const boardSvgRef = useRef<SVGSVGElement | null>(null);
  const isPortraitRef = useRef(false);
  const longPressTimerRef = useRef<number | null>(null);
  const modalStateRef = useRef({ showSettingsModal: false, showRulesModal: false });
  modalStateRef.current = { showSettingsModal, showRulesModal };

  const [animationsEnabled, setAnimationsEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(ANIMATIONS_STORAGE_KEY);
      return saved === null ? true : saved !== 'false';
    } catch {
      return true;
    }
  });
  const animationsEnabledRef = useRef(animationsEnabled);
  animationsEnabledRef.current = animationsEnabled;

  interface QueuedMancalaAnim {
    pitsBefore: number[];
    steps: MancalaAnimStep[];
    playerId: number;
    preview?: MancalaMovePreview;
    isGameOver: boolean;
    winnerId: number | null;
    isDraw: boolean;
  }

  const [animFrame, setAnimFrame] = useState<ActiveMancalaAnimFrame | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const animQueueRef = useRef<QueuedMancalaAnim[]>([]);
  const animRunningRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const cancelAnim = useCallback(() => {
    animQueueRef.current = [];
    animRunningRef.current = false;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAnimFrame(null);
    setIsAnimating(false);
  }, []);

  const [showPreview, setShowPreview] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(PREVIEW_STORAGE_KEY);
      return saved === null ? true : saved !== 'false';
    } catch {
      return true;
    }
  });

  // Reconstruct engine whenever sessionKey changes
  const sessionKey = `${save.id}:${save.combinedSeed}:${save.createdAt}`;
  useEffect(() => {
    cancelAnim();
    const verification = verifyAndReconstructMancalaSession(save);
    const nextEngine =
      verification.engine ??
      verifyAndReconstructMancalaSession({ ...save, moveHistory: [] }).engine!;
    engineRef.current = nextEngine;
    activeSaveRef.current = save;
    setEngine(nextEngine);
    setHideGameOverModal(false);
    setSyncNotice(null);
    setReactionPickMode(false);
    setHoverPreview(null);
    mpManager.setActiveSessionMeta(save.id, save.moveHistory.length);
    bumpVersion();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

  useEffect(() => {
    return () => {
      cancelAnim();
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    };
  }, [cancelAnim]);

  // Synchronize live seat ownership / player names without resetting board
  useEffect(() => {
    const currEngine = engineRef.current;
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
    (player: { id: number; isAI: boolean; ownerPeerId?: string } | null | undefined) => {
      if (!player || player.isAI) return false;
      if (save.mode !== 'webrtc') return true;
      if (player.ownerPeerId) {
        return player.ownerPeerId === mpManager.localPeer.peerId;
      }
      return save.localPlayerIds.includes(player.id);
    },
    [save.mode, save.localPlayerIds, mpManager.localPeer.peerId]
  );

  const buildSummaryText = (eng: MancalaEngine, movesLen: number): string => {
    if (eng.winnerId !== null) {
      const winner = eng.players.find((p) => p.id === eng.winnerId);
      return tRef.current('game.wins', { name: winner?.name || '' });
    }
    if (eng.isDraw) return tRef.current('game.draw');
    return tRef.current('game.movesCount', { count: movesLen });
  };

  const resolveOutcomeForWinner = useCallback(
    (winnerId: number | null): 'win' | 'loss' | 'neutral' => {
      if (winnerId === null) return 'neutral';
      const currSave = activeSaveRef.current;
      const players = engineRef.current.players;
      if (currSave.mode === 'webrtc') {
        const localSeats = players.filter(
          (p) =>
            !p.isAI &&
            (p.ownerPeerId
              ? p.ownerPeerId === mpManager.localPeer.peerId
              : currSave.localPlayerIds.includes(p.id))
        );
        if (localSeats.length === 0) return 'neutral';
        return localSeats.some((p) => p.id === winnerId) ? 'win' : 'loss';
      }
      const humanSeats = players.filter((p) => !p.isAI);
      const aiSeats = players.filter((p) => p.isAI);
      if (humanSeats.length === 1 && aiSeats.length >= 1) {
        return humanSeats[0].id === winnerId ? 'win' : 'loss';
      }
      return 'neutral';
    },
    [mpManager.localPeer.peerId]
  );

  const playEndGameSound = useCallback(
    (winnerId: number | null, isDraw: boolean) => {
      if (isDraw) {
        playDrawSound();
        return;
      }
      if (winnerId !== null) {
        if (resolveOutcomeForWinner(winnerId) === 'loss') {
          playDefeatSound();
        } else {
          playVictorySound();
        }
      }
    },
    [resolveOutcomeForWinner]
  );

  const runNextQueuedAnimation = useCallback(() => {
    if (animRunningRef.current) return;
    const item = animQueueRef.current.shift();
    if (!item) {
      setAnimFrame(null);
      setIsAnimating(false);
      return;
    }

    animRunningRef.current = true;
    setIsAnimating(true);

    const { pitsBefore, steps, playerId, preview, isGameOver, winnerId, isDraw } = item;
    const firstStep = steps[0];
    setAnimFrame({
      displayedPits: pitsBefore,
      flyingStones: [],
      activePit: firstStep && firstStep.type === 'PICKUP' ? firstStep.pit : null,
      activeKind:
        firstStep && firstStep.type === 'PICKUP'
          ? firstStep.relay
            ? 'relay'
            : 'pickup'
          : null,
      handCount: firstStep && firstStep.type === 'PICKUP' ? firstStep.count : null,
    });

    let stepIdx = 0;
    let dropAudioCount = 0;
    let prevPits = pitsBefore;
    let stepStartedAt: number | null = null;
    let landedFired = false;
    let startedPickupFired = false;

    const dropDurationMs = steps.length > 18 ? 115 : steps.length > 10 ? 150 : 185;

    const getStepDuration = (step: MancalaAnimStep): number => {
      switch (step.type) {
        case 'PICKUP':
          return step.relay ? 230 : 160;
        case 'DROP':
          return dropDurationMs;
        case 'CAPTURE':
          return 360;
        case 'SWEEP':
          return 380;
      }
    };

    const tick = (now: number) => {
      if (!animRunningRef.current) return;
      if (stepStartedAt === null) {
        stepStartedAt = now;
      }
      if (stepIdx >= steps.length) {
        const actor = engineRef.current.players.find((p) => p.id === playerId);
        if (preview?.earnedExtraTurn && !isGameOver) {
          playExtraTurnSound();
          if (actor) {
            showTemporaryNotice(tRef.current('game.extraTurnNotice', { name: actor.name }));
          }
        }
        if (isGameOver) {
          window.setTimeout(() => playEndGameSound(winnerId, isDraw), 120);
          setHideGameOverModal(false);
        }
        animRunningRef.current = false;
        runNextQueuedAnimation();
        return;
      }

      const step = steps[stepIdx];
      const dur = getStepDuration(step);
      const progress = Math.min(1, Math.max(0, (now - stepStartedAt) / Math.max(1, dur)));

      if (step.type === 'PICKUP') {
        if (!startedPickupFired) {
          startedPickupFired = true;
          playPickupSound();
        }
        setAnimFrame({
          displayedPits: step.pitsAfter,
          flyingStones: [],
          activePit: step.pit,
          activeKind: step.relay ? 'relay' : 'pickup',
          handCount: step.count,
        });
      } else if (step.type === 'DROP') {
        const hasLanded = progress >= 0.88;
        if (hasLanded && !landedFired) {
          landedFired = true;
          playSingleStoneClick(dropAudioCount++);
        }
        setAnimFrame({
          displayedPits: hasLanded ? step.pitsAfter : prevPits,
          flyingStones: hasLanded
            ? []
            : [
                {
                  fromPit: step.fromPit,
                  toPit: step.toPit,
                  progress: progress / 0.88,
                  targetSlotIndex: prevPits[step.toPit] ?? 0,
                },
              ],
          activePit: step.toPit,
          activeKind: 'drop',
          handCount: hasLanded ? step.remainingInHand : step.remainingInHand + 1,
        });
      } else if (step.type === 'CAPTURE') {
        const hasLanded = progress >= 0.86;
        if (!startedPickupFired) {
          startedPickupFired = true;
          playCaptureSound();
          const actor = engineRef.current.players.find((p) => p.id === playerId);
          if (actor) {
            showTemporaryNotice(
              tRef.current('game.captureNotice', {
                name: actor.name,
                count: step.count,
              })
            );
          }
        }
        const baseStoreCount = prevPits[step.toStore] ?? 0;
        setAnimFrame({
          displayedPits: hasLanded ? step.pitsAfter : prevPits,
          flyingStones: hasLanded
            ? []
            : [
                {
                  fromPit: step.fromPit,
                  toPit: step.toStore,
                  progress: progress / 0.86,
                  targetSlotIndex: baseStoreCount,
                },
                {
                  fromPit: step.oppPit,
                  toPit: step.toStore,
                  progress: progress / 0.86,
                  targetSlotIndex: baseStoreCount + 1,
                },
              ],
          activePit: hasLanded ? step.toStore : step.oppPit,
          activeKind: 'capture',
          handCount: null,
        });
      } else if (step.type === 'SWEEP') {
        setAnimFrame({
          displayedPits: step.pitsAfter,
          flyingStones: [],
          activePit: null,
          activeKind: 'sweep',
          handCount: null,
        });
      }

      if (progress >= 1) {
        prevPits = step.pitsAfter;
        stepIdx += 1;
        stepStartedAt = now;
        landedFired = false;
        startedPickupFired = false;
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [showTemporaryNotice, playEndGameSound]);

  const enqueueMoveAnimation = useCallback(
    (
      eng: MancalaEngine,
      playerId: number,
      pitsBefore: number[] | undefined,
      steps: MancalaAnimStep[] | undefined,
      preview: MancalaMovePreview | undefined
    ) => {
      if (!animationsEnabledRef.current || !pitsBefore || !steps || steps.length === 0) {
        playStoneSowSound(preview?.visitedPits.length ?? 3);
        const actor = eng.players.find((p) => p.id === playerId);
        if (preview && preview.capturedCount > 0) {
          playCaptureSound();
          if (actor) {
            showTemporaryNotice(
              tRef.current('game.captureNotice', {
                name: actor.name,
                count: preview.capturedCount,
              })
            );
          }
        } else if (preview?.earnedExtraTurn && !eng.isGameOver()) {
          playExtraTurnSound();
          if (actor) {
            showTemporaryNotice(tRef.current('game.extraTurnNotice', { name: actor.name }));
          }
        }
        if (eng.isGameOver()) {
          window.setTimeout(() => playEndGameSound(eng.winnerId, eng.isDraw), 220);
          setHideGameOverModal(false);
        }
        return;
      }

      animQueueRef.current.push({
        pitsBefore,
        steps,
        playerId,
        preview,
        isGameOver: eng.isGameOver(),
        winnerId: eng.winnerId,
        isDraw: eng.isDraw,
      });
      runNextQueuedAnimation();
    },
    [showTemporaryNotice, playEndGameSound, runNextQueuedAnimation]
  );

  const commitMoveAction = useCallback(
    (playerId: number, action: MancalaMoveAction) => {
      const eng = engineRef.current;
      const currSave = activeSaveRef.current;
      const turnBefore = eng.turnNumber;
      const res = eng.applyMove(action);
      if (!res.ok) return false;

      enqueueMoveAnimation(eng, playerId, res.pitsBefore, res.steps, res.preview);

      const recorded: UniversalRecordedMove<MancalaMoveAction> = {
        seq: currSave.moveHistory.length + 1,
        turnNumber: turnBefore,
        playerId,
        action,
        stateHash: eng.computeStateHash(),
      };

      const nextHistory = [...currSave.moveHistory, recorded];
      const nextSave: UniversalSaveRecord<MancalaMoveAction, MancalaConfig> = {
        ...currSave,
        updatedAt: Date.now(),
        moveHistory: nextHistory,
        isFinished: eng.isGameOver(),
        summaryText: buildSummaryText(eng, nextHistory.length),
      };

      activeSaveRef.current = nextSave;
      onPersistSave(nextSave);
      mpManager.setActiveSessionMeta(nextSave.id, nextSave.moveHistory.length);
      if (nextSave.mode === 'webrtc') {
        mpManager.broadcastMove(nextSave.id, recorded);
      }
      bumpVersion();
      return true;
    },
    [mpManager, onPersistSave, bumpVersion, enqueueMoveAnimation]
  );

  // Register P2P multiplayer bridge
  useEffect(() => {
    gameBridgeRef.current = {
      onMoveReceived: (sessionId, rawMove) => {
        const eng = engineRef.current;
        const currSave = activeSaveRef.current;
        if (sessionId !== currSave.id) return;

        const move = rawMove as UniversalRecordedMove<MancalaMoveAction>;
        const expectedSeq = currSave.moveHistory.length + 1;
        if (move.seq <= currSave.moveHistory.length) return;
        if (move.seq !== expectedSeq) {
          mpManager.requestSessionSync(sessionId);
          return;
        }
        if (move.playerId !== eng.getCurrentPlayer().id) {
          mpManager.requestSessionSync(sessionId);
          return;
        }

        const res = eng.applyMove(move.action);
        if (!res.ok) {
          mpManager.requestSessionSync(sessionId);
          return;
        }

        if (move.stateHash && eng.computeStateHash() !== move.stateHash) {
          mpManager.requestSessionSync(sessionId);
          return;
        }

        enqueueMoveAnimation(eng, move.playerId, res.pitsBefore, res.steps, res.preview);

        const nextHistory = [...currSave.moveHistory, move];
        const nextSave: UniversalSaveRecord<MancalaMoveAction, MancalaConfig> = {
          ...currSave,
          updatedAt: Date.now(),
          moveHistory: nextHistory,
          isFinished: eng.isGameOver(),
          summaryText: buildSummaryText(eng, nextHistory.length),
        };
        activeSaveRef.current = nextSave;
        onPersistSave(nextSave);
        mpManager.setActiveSessionMeta(nextSave.id, nextSave.moveHistory.length);
        bumpVersion();
      },
      onSyncRequested: (sessionId) => {
        const currSave = activeSaveRef.current;
        if (sessionId === '*' || currSave.id === sessionId) {
          mpManager.sendSyncResponse(currSave);
        }
      },
      onSyncResponseReceived: (remoteRaw) => {
        const remoteSave = remoteRaw as UniversalSaveRecord<MancalaMoveAction, MancalaConfig>;
        const currSave = activeSaveRef.current;
        if (remoteSave.id !== currSave.id) return;
        if (remoteSave.moveHistory.length < currSave.moveHistory.length) return;

        const ownersDiffer = remoteSave.playersConfig.some((p, idx) => {
          const curr = currSave.playersConfig[idx];
          return !curr || curr.ownerPeerId !== p.ownerPeerId || curr.name !== p.name;
        });

        if (remoteSave.moveHistory.length === currSave.moveHistory.length) {
          if (!ownersDiffer) return;
          const eng = engineRef.current;
          eng.players.forEach((p, idx) => {
            const slot = remoteSave.playersConfig[idx];
            if (slot) {
              p.ownerPeerId = slot.ownerPeerId;
              if (slot.name) p.name = slot.name;
            }
          });
          const mergedSave: UniversalSaveRecord<MancalaMoveAction, MancalaConfig> = {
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

        cancelAnim();
        const verification = verifyAndReconstructMancalaSession(remoteSave);
        if (!verification.valid || !verification.engine) return;

        cancelAnim();
    engineRef.current = verification.engine;
        activeSaveRef.current = remoteSave;
        onPersistSave(remoteSave);
        setEngine(verification.engine);
        setHideGameOverModal(false);
        mpManager.setActiveSessionMeta(remoteSave.id, remoteSave.moveHistory.length);
        showTemporaryNotice(
          tRef.current('game.syncedState', { count: remoteSave.moveHistory.length })
        );
        bumpVersion();
      },
      onRollbackExecuted: (targetMoveCount) => {
        cancelAnim();
        const currSave = activeSaveRef.current;
        const truncated: UniversalSaveRecord<MancalaMoveAction, MancalaConfig> = {
          ...currSave,
          updatedAt: Date.now(),
          isFinished: false,
          moveHistory: currSave.moveHistory.slice(0, targetMoveCount),
        };
        const verification = verifyAndReconstructMancalaSession(truncated);
        if (!verification.valid || !verification.engine) {
          showTemporaryNotice(verification.error || tRef.current('game.undoFailed'), true);
          return;
        }
        truncated.summaryText = buildSummaryText(
          verification.engine,
          truncated.moveHistory.length
        );
        cancelAnim();
    engineRef.current = verification.engine;
        activeSaveRef.current = truncated;
        onPersistSave(truncated);
        setEngine(verification.engine);
        setHideGameOverModal(false);
        mpManager.setActiveSessionMeta(truncated.id, truncated.moveHistory.length);
        playUndoSound();
        showTemporaryNotice(
          tRef.current('game.moveUndone', { count: truncated.moveHistory.length })
        );
        bumpVersion();
      },
      handleBackNavigation: () => {
        if (modalStateRef.current.showRulesModal) {
          setShowRulesModal(false);
          return true;
        }
        if (modalStateRef.current.showSettingsModal) {
          setShowSettingsModal(false);
          return true;
        }
        return false;
      },
    };
    return () => {
      gameBridgeRef.current = null;
    };
  }, [gameBridgeRef, mpManager, onPersistSave, bumpVersion, showTemporaryNotice, enqueueMoveAnimation, cancelAnim]);

  // AI Turn Driver (waits for active animation before executing next turn)
  useEffect(() => {
    if (isAnimating) return;
    const eng = engineRef.current;
    if (eng.isGameOver()) return;
    const current = eng.getCurrentPlayer();
    if (!current.isAI) return;
    if (save.mode === 'webrtc' && !isRoomHost) return;

    const delay = animationsEnabled ? 240 : 100;
    const timer = window.setTimeout(() => {
      const latest = engineRef.current;
      if (latest.isGameOver()) return;
      const pl = latest.getCurrentPlayer();
      if (!pl.isAI) return;
      const move = computeBestMancalaMove(latest, pl.aiDifficulty, save.combinedSeed);
      if (move) {
        commitMoveAction(pl.id, move);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [version, isAnimating, save.mode, save.combinedSeed, isRoomHost, animationsEnabled, commitMoveAction]);

  const handleRequestUndo = () => {
    const currSave = activeSaveRef.current;
    if (currSave.moveHistory.length === 0) return;

    const hasAI = engineRef.current.players.some((p) => p.isAI);
    let targetMoveCount = Math.max(0, currSave.moveHistory.length - 1);

    // Step back to the most recent human move (handles AI extra-turn chains)
    if (currSave.mode === 'local' && hasAI) {
      const humanIds = new Set(
        engineRef.current.players.filter((p) => !p.isAI).map((p) => p.id)
      );
      for (let i = currSave.moveHistory.length - 1; i >= 0; i--) {
        if (humanIds.has(currSave.moveHistory[i].playerId)) {
          targetMoveCount = i;
          break;
        }
      }
    }

    const targetTurnNumber = targetMoveCount + 1;

    if (currSave.mode === 'webrtc') {
      mpManager.proposeRollback(targetMoveCount, targetTurnNumber);
      return;
    }

    const truncated: UniversalSaveRecord<MancalaMoveAction, MancalaConfig> = {
      ...currSave,
      updatedAt: Date.now(),
      isFinished: false,
      moveHistory: currSave.moveHistory.slice(0, targetMoveCount),
    };
    const verification = verifyAndReconstructMancalaSession(truncated);
    if (!verification.valid || !verification.engine) {
      showTemporaryNotice(verification.error || t('game.undoFailed'), true);
      return;
    }
    truncated.summaryText = buildSummaryText(verification.engine, truncated.moveHistory.length);
    cancelAnim();
    engineRef.current = verification.engine;
    activeSaveRef.current = truncated;
    onPersistSave(truncated);
    setEngine(verification.engine);
    setHideGameOverModal(false);
    playUndoSound();
    showTemporaryNotice(t('game.moveUndone', { count: truncated.moveHistory.length }));
    bumpVersion();
  };

  const currentPlayer = engine.getCurrentPlayer();
  const isLocalHumanTurn = !engine.isGameOver() && canLocalUserControlPlayer(currentPlayer);
  const reactionsEnabled = save.mode === 'webrtc';
  const scores = animFrame
    ? [animFrame.displayedPits[6] ?? 0, animFrame.displayedPits[13] ?? 0]
    : engine.getScores();
  const localOutcome = resolveOutcomeForWinner(engine.winnerId);

  const screenToBoardAnchor = useCallback(
    (clientX: number, clientY: number, containerRect: DOMRect): ReactionAnchor => {
      const svgRect = boardSvgRef.current?.getBoundingClientRect();
      if (
        svgRect &&
        svgRect.width > 10 &&
        svgRect.height > 10 &&
        clientX >= svgRect.left &&
        clientX <= svgRect.right &&
        clientY >= svgRect.top &&
        clientY <= svgRect.bottom
      ) {
        const ux = (clientX - svgRect.left) / svgRect.width;
        const uy = (clientY - svgRect.top) / svgRect.height;
        if (isPortraitRef.current) {
          return { scope: 'board-normalized', x: uy, y: 1 - ux };
        }
        return { scope: 'board-normalized', x: ux, y: uy };
      }
      return resolveDomReactionAnchor(clientX, clientY, containerRect);
    },
    []
  );

  const resolveBoardAnchorPosition = useCallback(
    (anchor: ReactionAnchor, containerRect: DOMRect): ReactionScreenPoint | null => {
      if (anchor.scope === 'board-normalized') {
        const svgRect = boardSvgRef.current?.getBoundingClientRect();
        if (svgRect && svgRect.width > 10 && svgRect.height > 10) {
          const px = isPortraitRef.current
            ? svgRect.left + (1 - anchor.y) * svgRect.width
            : svgRect.left + anchor.x * svgRect.width;
          const py = isPortraitRef.current
            ? svgRect.top + anchor.x * svgRect.height
            : svgRect.top + anchor.y * svgRect.height;
          return {
            x: px - containerRect.left,
            y: py - containerRect.top,
            visible: true,
          };
        }
        return {
          x: anchor.x * containerRect.width,
          y: anchor.y * containerRect.height,
          visible: true,
        };
      }
      return null;
    },
    []
  );

  const openStageReactionAt = (clientX: number, clientY: number) => {
    if (!reactionsEnabled || !mainStageRef.current) return;
    window.getSelection?.()?.removeAllRanges?.();
    const rect = mainStageRef.current.getBoundingClientRect();
    const anchor = screenToBoardAnchor(clientX, clientY, rect);
    setExternalPickerRequest({
      anchor,
      screenPos: { x: clientX - rect.left, y: clientY - rect.top },
      clientPos: { x: clientX, y: clientY },
      nonce: Date.now(),
    });
  };

  const previewSummary = (() => {
    if (!showPreview || !hoverPreview) return null;
    const parts: string[] = [
      t('game.previewStones', { stones: hoverPreview.stonesPicked }),
    ];
    if (hoverPreview.relayCount > 0) {
      parts.push(t('game.previewRelay', { relays: hoverPreview.relayCount }));
    }
    if (hoverPreview.capturedCount > 0) {
      parts.push(t('game.previewCapture', { count: hoverPreview.capturedCount }));
    } else if (hoverPreview.earnedExtraTurn) {
      parts.push(t('game.previewExtraTurn'));
    }
    return parts.join(' • ');
  })();

  return (
    <div className="game-theme-mancala play-game-enter no-touch-select relative w-screen app-dvh overflow-hidden flex flex-col">
      {/* Compact Header HUD */}
      <header className="z-20 game-header px-3 py-2 flex items-center justify-between gap-2 shadow-xl">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          {engine.players.map((pl, idx) => {
            const isCurrent = idx === engine.currentPlayerIndex && !engine.isGameOver();
            const isWinner = engine.winnerId === pl.id;
            const cMeta = getPlatformColorMeta(pl.color);
            const storeScore = scores[idx] ?? 0;
            const isMe =
              save.mode === 'webrtc' &&
              !pl.isAI &&
              pl.ownerPeerId === mpManager.localPeer.peerId;

            return (
              <div
                key={pl.id}
                className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border shrink-0 transition ${
                  isCurrent || isWinner
                    ? 'game-accent-card ring-1 ring-amber-400/60 shadow-md'
                    : 'game-surface opacity-85'
                }`}
              >
                <div
                  className="w-7 h-7 rounded-full border-2 border-white/60 shadow flex items-center justify-center shrink-0"
                  style={{ backgroundColor: cMeta.hex }}
                >
                  {pl.isAI ? (
                    <Bot className="w-3.5 h-3.5 text-white drop-shadow" />
                  ) : (
                    <User className="w-3.5 h-3.5 text-white drop-shadow" />
                  )}
                </div>

                <div className="min-w-0 leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-medium game-text-primary max-w-[115px] truncate">
                      {pl.name}
                    </span>
                    {isMe && (
                      <span className="text-sm font-medium text-emerald-600 dark:text-emerald-300">
                        {t('game.you')}
                      </span>
                    )}
                    {isCurrent && (
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                    )}
                  </div>
                  <div className="text-sm game-text-muted tabular-nums">★ {storeScore}</div>
                </div>
              </div>
            );
          })}

          {engine.config.ruleVariant === 'avalanche' && (
            <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-lg game-accent-badge text-sm font-medium shrink-0">
              {t('game.avalancheBadge')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {save.moveHistory.length > 0 && (
            <button
              type="button"
              onClick={handleRequestUndo}
              className="cursor-pointer flex items-center gap-1.5 px-3 py-2 rounded-xl game-control game-accent-text text-sm font-medium transition"
            >
              <Undo2 className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{t('game.undo')}</span>
            </button>
          )}

          {reactionsEnabled && (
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
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="cursor-pointer relative flex items-center gap-1.5 px-3.5 py-2 rounded-xl game-control text-sm font-medium transition"
          >
            <Settings className="w-4 h-4 game-accent-text shrink-0" />
            <span className="hidden sm:inline">{t('game.menu')}</span>
            {save.mode === 'webrtc' && connectedPeersCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            )}
          </button>
        </div>
      </header>

      {/* Main Board Stage */}
      <main
        ref={mainStageRef}
        onContextMenu={(e) => {
          if (!reactionsEnabled) return;
          e.preventDefault();
          openStageReactionAt(e.clientX, e.clientY);
        }}
        onTouchStart={(e) => {
          if (!reactionsEnabled || e.touches.length !== 1) return;
          const touch = e.touches[0];
          const cx = touch.clientX;
          const cy = touch.clientY;
          longPressTimerRef.current = window.setTimeout(() => {
            openStageReactionAt(cx, cy);
          }, 480);
        }}
        onTouchMove={() => {
          if (longPressTimerRef.current !== null) {
            window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
        }}
        onTouchEnd={() => {
          if (longPressTimerRef.current !== null) {
            window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
        }}
        onTouchCancel={() => {
          if (longPressTimerRef.current !== null) {
            window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
        }}
        className="relative flex-1 w-full overflow-hidden flex flex-col items-center justify-center"
      >
        <MancalaBoard
          engine={engine}
          version={version}
          canInteract={isLocalHumanTurn && !isAnimating && !reactionPickMode}
          animationsEnabled={animationsEnabled}
          showPreview={showPreview}
          resolvedTheme={resolvedTheme}
          modalOpen={showSettingsModal || showRulesModal}
          animFrame={animFrame}
          svgRef={boardSvgRef}
          onOrientationChange={(portrait) => {
            isPortraitRef.current = portrait;
          }}
          onSowPit={(pitIndex) => commitMoveAction(currentPlayer.id, { type: 'SOW', pitIndex })}
          onHoverPreviewChange={setHoverPreview}
        />

        {/* Reactions Overlay (Online Rooms Only) */}
        {reactionsEnabled && (
          <BoardReactionsOverlay
            reactions={reactions}
            defaultScope="board-normalized"
            externalPickerRequest={externalPickerRequest}
            externalPickMode={reactionPickMode}
            onExternalPickModeChange={setReactionPickMode}
            hideTriggerButton
            screenToAnchor={screenToBoardAnchor}
            resolveAnchorPosition={resolveBoardAnchorPosition}
            onSubmitReaction={onSendReaction}
            onNavigateReaction={(reaction) => {
              if (
                reaction.anchor.scope === 'lobby-card' &&
                reaction.anchor.contextKey === 'rules'
              ) {
                setShowSettingsModal(false);
                setShowRulesModal(true);
                return true;
              }
              return false;
            }}
          />
        )}

        {/* Turn / Status Pill */}
        {!engine.isGameOver() && (
          <div
            style={{ bottom: 'calc(0.85rem + env(safe-area-inset-bottom, 0px))' }}
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-4 py-1.5 rounded-full game-panel text-sm font-medium whitespace-nowrap"
          >
            {!isLocalHumanTurn ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-amber-400 border-t-transparent rounded-full animate-spin shrink-0" />
                <span className="game-accent-text">
                  {currentPlayer.isAI
                    ? t('game.aiThinking', { name: currentPlayer.name })
                    : t('game.turnOf', { name: currentPlayer.name })}
                </span>
              </>
            ) : (
              <>
                <span
                  className="w-3 h-3 rounded-full border border-white/60 shrink-0"
                  style={{ backgroundColor: getPlatformColorMeta(currentPlayer.color).hex }}
                />
                <span className="game-text-primary">
                  {previewSummary ?? t('game.yourTurn')}
                </span>
              </>
            )}
          </div>
        )}

        {/* Reopen Results Button when inspecting board */}
        {engine.isGameOver() && !isAnimating && hideGameOverModal && (
          <div
            style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
            className="absolute right-4 z-20"
          >
            <button
              type="button"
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
              {t('game.undoRequestText', { count: rollbackProposal.targetMoveCount })}
            </p>
            {rollbackProposal.status === 'rejected' ? (
              <div className="mt-3 text-sm font-medium text-rose-600 dark:text-rose-400">
                {t('game.undoRejected')}
              </div>
            ) : rollbackProposal.votes[mpManager.localPeer.peerId] === undefined ? (
              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => mpManager.voteRollback(false)}
                  className="w-24 h-9 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-sm font-medium inline-flex items-center justify-center"
                >
                  {t('game.decline')}
                </button>
                <button
                  type="button"
                  onClick={() => mpManager.voteRollback(true)}
                  className="w-24 h-9 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-medium inline-flex items-center justify-center"
                >
                  {t('game.accept')}
                </button>
              </div>
            ) : (
              <div className="mt-2.5 text-sm game-accent-text">{t('game.waitingPlayers')}</div>
            )}
          </div>
        )}
      </main>

      {showRulesModal && (
        <RulesModal config={engine.config} onClose={() => setShowRulesModal(false)} />
      )}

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
              onClick={() => {
                setAnimationsEnabled((prev) => {
                  const next = !prev;
                  if (!next) cancelAnim();
                  try {
                    localStorage.setItem(ANIMATIONS_STORAGE_KEY, String(next));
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
                {animationsEnabled ? t('setup.on') : t('setup.off')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowPreview((prev) => {
                  const next = !prev;
                  try {
                    localStorage.setItem(PREVIEW_STORAGE_KEY, String(next));
                  } catch {
                    // ignore
                  }
                  return next;
                });
              }}
              className={`w-full flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg border text-left ${
                showPreview ? 'game-accent-card' : 'game-control'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-4 h-4 game-accent-text shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-medium">{t('game.previewTitle')}</div>
                  <div className="text-sm game-text-muted">{t('game.previewDesc')}</div>
                </div>
              </div>
              <span className="w-16 h-7 rounded-md text-sm font-medium game-surface inline-flex items-center justify-center shrink-0">
                {showPreview ? t('setup.on') : t('setup.off')}
              </span>
            </button>
          </div>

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
                type="button"
                disabled={save.moveHistory.length === 0}
                onClick={() => {
                  handleRequestUndo();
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
                onClick={() => {
                  onCloneToManualSlot();
                  setShowSettingsModal(false);
                  showTemporaryNotice(t('game.snapshotSaved'));
                }}
                className="h-10 px-3 rounded-lg bg-emerald-500/18 dark:bg-emerald-950/70 hover:bg-emerald-500/28 dark:hover:bg-emerald-900 border border-emerald-500/60 text-emerald-800 dark:text-emerald-200 text-sm font-medium flex items-center justify-center gap-1.5"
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
            <div className="game-surface border-amber-500/50 rounded-xl p-3 flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-medium">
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
                  className="h-9 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Gamepad2 className="w-4 h-4 shrink-0" />
                  <span>{t('game.roomLobby')}</span>
                </button>
              )}
            </div>
          )}

          <button
            type="button"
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

      {engine.isGameOver() && !isAnimating && !hideGameOverModal && (
        <GameOverModal
          engine={engine}
          localOutcome={localOutcome}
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

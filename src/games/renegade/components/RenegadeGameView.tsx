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
  playDiscFlipSound,
  playDiscPlaceSound,
  playDrawSound,
  playPassTurnSound,
  playUndoSound,
  playVictorySound,
} from '../audio';
import { RenegadeConfig } from '../config';
import { computeBestRenegadeMove } from '../engine/AIPlayer';
import { RenegadeEngine, RenegadeMoveAction } from '../engine/RenegadeEngine';
import { verifyAndReconstructRenegadeSession } from '../engine/session';
import { useRenegadeT } from '../i18n';
import '../style.css';
import { GameOverModal } from './GameOverModal';
import { RenegadeBoard } from './RenegadeBoard';
import { RulesModal } from './RulesModal';

export type { ActiveGameBridge };
export type RenegadeGameViewProps = UniversalGameViewProps<RenegadeMoveAction, RenegadeConfig>;

const ANIMATIONS_STORAGE_KEY = 'renegade_animations_enabled_v1';
const HINTS_STORAGE_KEY = 'renegade_hints_enabled_v1';

export const RenegadeGameView: React.FC<RenegadeGameViewProps> = ({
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
  const { t } = useRenegadeT();
  const tRef = useRef(t);
  tRef.current = t;

  const [engine, setEngine] = useState<RenegadeEngine>(() => {
    const res = verifyAndReconstructRenegadeSession(save);
    return res.engine ?? verifyAndReconstructRenegadeSession({ ...save, moveHistory: [] }).engine!;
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
  const [hoveredFlipCount, setHoveredFlipCount] = useState<number | null>(null);
  const [reactionPickMode, setReactionPickMode] = useState(false);
  const [externalPickerRequest, setExternalPickerRequest] = useState<{
    anchor: ReactionAnchor;
    screenPos: { x: number; y: number };
    clientPos?: { x: number; y: number };
    nonce: number;
  } | null>(null);
  const mainStageRef = useRef<HTMLElement | null>(null);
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

  const [showHints, setShowHints] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(HINTS_STORAGE_KEY);
      return saved === null ? true : saved !== 'false';
    } catch {
      return true;
    }
  });

  // Reconstruct engine whenever sessionKey changes (new game / rematch / loaded save)
  const sessionKey = `${save.id}:${save.combinedSeed}:${save.createdAt}`;
  useEffect(() => {
    const verification = verifyAndReconstructRenegadeSession(save);
    const nextEngine =
      verification.engine ??
      verifyAndReconstructRenegadeSession({ ...save, moveHistory: [] }).engine!;
    engineRef.current = nextEngine;
    activeSaveRef.current = save;
    setEngine(nextEngine);
    setHideGameOverModal(false);
    setSyncNotice(null);
    setReactionPickMode(false);
    setHoveredFlipCount(null);
    mpManager.setActiveSessionMeta(save.id, save.moveHistory.length);
    bumpVersion();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    };
  }, []);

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

  const buildSummaryText = (eng: RenegadeEngine, movesLen: number): string => {
    if (eng.winnerId !== null) {
      const winner = eng.players.find((p) => p.id === eng.winnerId);
      return tRef.current('game.wins', { name: winner?.name || '' });
    }
    if (eng.isDraw) return tRef.current('game.draw');
    return tRef.current('game.movesCount', { count: movesLen });
  };

  const playMoveAudioAndNotices = useCallback(
    (eng: RenegadeEngine, flippedCount: number, passedOpponentId: number | null) => {
      playDiscPlaceSound();
      if (flippedCount > 0) {
        playDiscFlipSound(flippedCount);
      }
      if (passedOpponentId !== null) {
        const passed = eng.players.find((p) => p.id === passedOpponentId);
        if (passed) {
          window.setTimeout(() => playPassTurnSound(), 180);
          showTemporaryNotice(
            tRef.current('game.forcedPassNotice', { name: passed.name })
          );
        }
      }
      if (eng.winnerId !== null) {
        window.setTimeout(() => playVictorySound(), 240);
      } else if (eng.isDraw) {
        window.setTimeout(() => playDrawSound(), 240);
      }
    },
    [showTemporaryNotice]
  );

  const commitMoveAction = useCallback(
    (playerId: number, action: RenegadeMoveAction) => {
      const eng = engineRef.current;
      const currSave = activeSaveRef.current;
      const turnBefore = eng.turnNumber;
      const res = eng.applyMove(action);
      if (!res.ok) return false;

      playMoveAudioAndNotices(eng, res.flipped.length, res.passedOpponentId);

      const recorded: UniversalRecordedMove<RenegadeMoveAction> = {
        seq: currSave.moveHistory.length + 1,
        turnNumber: turnBefore,
        playerId,
        action,
        stateHash: eng.computeStateHash(),
      };

      const nextHistory = [...currSave.moveHistory, recorded];
      const nextSave: UniversalSaveRecord<RenegadeMoveAction, RenegadeConfig> = {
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
      if (eng.isGameOver()) {
        setHideGameOverModal(false);
      }
      bumpVersion();
      return true;
    },
    [mpManager, onPersistSave, bumpVersion, playMoveAudioAndNotices]
  );

  // Register P2P multiplayer bridge
  useEffect(() => {
    gameBridgeRef.current = {
      onMoveReceived: (sessionId, rawMove) => {
        const eng = engineRef.current;
        const currSave = activeSaveRef.current;
        if (sessionId !== currSave.id) return;

        const move = rawMove as UniversalRecordedMove<RenegadeMoveAction>;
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

        playMoveAudioAndNotices(eng, res.flipped.length, res.passedOpponentId);

        const nextHistory = [...currSave.moveHistory, move];
        const nextSave: UniversalSaveRecord<RenegadeMoveAction, RenegadeConfig> = {
          ...currSave,
          updatedAt: Date.now(),
          moveHistory: nextHistory,
          isFinished: eng.isGameOver(),
          summaryText: buildSummaryText(eng, nextHistory.length),
        };
        activeSaveRef.current = nextSave;
        onPersistSave(nextSave);
        mpManager.setActiveSessionMeta(nextSave.id, nextSave.moveHistory.length);
        if (eng.isGameOver()) {
          setHideGameOverModal(false);
        }
        bumpVersion();
      },
      onSyncRequested: (sessionId) => {
        const currSave = activeSaveRef.current;
        if (sessionId === '*' || currSave.id === sessionId) {
          mpManager.sendSyncResponse(currSave);
        }
      },
      onSyncResponseReceived: (remoteRaw) => {
        const remoteSave = remoteRaw as UniversalSaveRecord<RenegadeMoveAction, RenegadeConfig>;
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
          const mergedSave: UniversalSaveRecord<RenegadeMoveAction, RenegadeConfig> = {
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

        const verification = verifyAndReconstructRenegadeSession(remoteSave);
        if (!verification.valid || !verification.engine) return;

        const verifiedSave: UniversalSaveRecord<RenegadeMoveAction, RenegadeConfig> = {
          ...remoteSave,
          isFinished: verification.engine.isGameOver(),
        };
        engineRef.current = verification.engine;
        activeSaveRef.current = verifiedSave;
        onPersistSave(verifiedSave);
        setEngine(verification.engine);
        setHideGameOverModal(false);
        mpManager.setActiveSessionMeta(verifiedSave.id, verifiedSave.moveHistory.length);
        showTemporaryNotice(
          tRef.current('game.syncedState', { count: verifiedSave.moveHistory.length })
        );
        bumpVersion();
      },
      onRollbackExecuted: (targetMoveCount) => {
        const currSave = activeSaveRef.current;
        const truncated: UniversalSaveRecord<RenegadeMoveAction, RenegadeConfig> = {
          ...currSave,
          updatedAt: Date.now(),
          isFinished: false,
          moveHistory: currSave.moveHistory.slice(0, targetMoveCount),
        };
        const verification = verifyAndReconstructRenegadeSession(truncated);
        if (!verification.valid || !verification.engine) {
          showTemporaryNotice(verification.error || tRef.current('game.undoFailed'), true);
          return;
        }
        truncated.summaryText = buildSummaryText(
          verification.engine,
          truncated.moveHistory.length
        );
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
  }, [gameBridgeRef, mpManager, onPersistSave, bumpVersion, showTemporaryNotice, playMoveAudioAndNotices]);

  // AI Turn Driver
  useEffect(() => {
    const eng = engineRef.current;
    if (eng.isGameOver()) return;
    const current = eng.getCurrentPlayer();
    if (!current.isAI) return;
    if (save.mode === 'webrtc' && !isRoomHost) return;

    const delay = animationsEnabled ? 360 : 90;
    const timer = window.setTimeout(() => {
      const latest = engineRef.current;
      if (latest.isGameOver()) return;
      const pl = latest.getCurrentPlayer();
      if (!pl.isAI) return;
      const move = computeBestRenegadeMove(latest, pl.aiDifficulty, save.combinedSeed);
      if (move) {
        commitMoveAction(pl.id, move);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [version, save.mode, save.combinedSeed, isRoomHost, animationsEnabled, commitMoveAction]);

  const handleRequestUndo = () => {
    const currSave = activeSaveRef.current;
    if (currSave.moveHistory.length === 0) return;

    const hasAI = engineRef.current.players.some((p) => p.isAI);
    let targetMoveCount = Math.max(0, currSave.moveHistory.length - 1);

    // In local Solo vs AI, step back to the most recent human move (handles forced-pass AI streaks)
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

    const truncated: UniversalSaveRecord<RenegadeMoveAction, RenegadeConfig> = {
      ...currSave,
      updatedAt: Date.now(),
      isFinished: false,
      moveHistory: currSave.moveHistory.slice(0, targetMoveCount),
    };
    const verification = verifyAndReconstructRenegadeSession(truncated);
    if (!verification.valid || !verification.engine) {
      showTemporaryNotice(verification.error || t('game.undoFailed'), true);
      return;
    }
    truncated.summaryText = buildSummaryText(verification.engine, truncated.moveHistory.length);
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
  const counts = engine.getCounts();

  const localOutcome: 'win' | 'loss' | 'neutral' = (() => {
    if (engine.winnerId === null) return 'neutral';
    if (save.mode === 'webrtc') {
      const localSeats = engine.players.filter(
        (p) =>
          !p.isAI &&
          (p.ownerPeerId
            ? p.ownerPeerId === mpManager.localPeer.peerId
            : save.localPlayerIds.includes(p.id))
      );
      if (localSeats.length === 0) return 'neutral';
      return localSeats.some((p) => p.id === engine.winnerId) ? 'win' : 'loss';
    }
    const humanSeats = engine.players.filter((p) => !p.isAI);
    const aiSeats = engine.players.filter((p) => p.isAI);
    if (humanSeats.length === 1 && aiSeats.length >= 1) {
      return humanSeats[0].id === engine.winnerId ? 'win' : 'loss';
    }
    return 'neutral';
  })();

  const openStageReactionAt = (clientX: number, clientY: number) => {
    if (!reactionsEnabled || !mainStageRef.current) return;
    window.getSelection?.()?.removeAllRanges?.();
    const rect = mainStageRef.current.getBoundingClientRect();
    const anchor = resolveDomReactionAnchor(clientX, clientY, rect);
    setExternalPickerRequest({
      anchor,
      screenPos: { x: clientX - rect.left, y: clientY - rect.top },
      clientPos: { x: clientX, y: clientY },
      nonce: Date.now(),
    });
  };

  return (
    <div className="game-theme-renegade play-game-enter no-touch-select relative w-screen app-dvh overflow-hidden flex flex-col">
      {/* Compact Header HUD */}
      <header className="shrink-0 z-20 game-header px-3 py-2 flex items-center justify-between gap-2 shadow-xl">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          {engine.players.map((pl, idx) => {
            const isCurrent = idx === engine.currentPlayerIndex && !engine.isGameOver();
            const isWinner = engine.winnerId === pl.id;
            const cMeta = getPlatformColorMeta(pl.color);
            const discCount = counts[idx] ?? 0;
            const isMe =
              save.mode === 'webrtc' &&
              !pl.isAI &&
              pl.ownerPeerId === mpManager.localPeer.peerId;

            return (
              <div
                key={pl.id}
                className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border shrink-0 transition ${
                  isCurrent || isWinner
                    ? 'game-accent-card ring-1 ring-emerald-400/60 shadow-md'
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
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    )}
                  </div>
                  <div className="text-sm game-text-muted tabular-nums">×{discCount}</div>
                </div>
              </div>
            );
          })}

          {engine.config.misere && (
            <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-lg game-accent-badge text-sm font-medium shrink-0">
              {t('game.misereBadge')}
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
                  ? 'bg-emerald-400 border-emerald-300 text-slate-950'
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
        data-board-anchor="root"
        data-board-interactive={engine.isGameOver() ? 'false' : 'true'}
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
        <RenegadeBoard
          engine={engine}
          version={version}
          canInteract={isLocalHumanTurn && !reactionPickMode}
          animationsEnabled={animationsEnabled}
          showHints={showHints}
          resolvedTheme={resolvedTheme}
          modalOpen={showSettingsModal || showRulesModal}
          onPlaceDisc={(row, col) => commitMoveAction(currentPlayer.id, { type: 'PLACE', row, col })}
          onHoveredFlipCountChange={setHoveredFlipCount}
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
                <div className="w-3.5 h-3.5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin shrink-0" />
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
                  {hoveredFlipCount !== null
                    ? t('game.yourTurnFlips', { count: hoveredFlipCount })
                    : t('game.yourTurn')}
                </span>
              </>
            )}
          </div>
        )}

        {/* Reopen Results Button when inspecting board */}
        {engine.isGameOver() && hideGameOverModal && (
          <div
            style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
            className="absolute right-4 z-20"
          >
            <button
              type="button"
              data-match-results-btn="true"
              data-autofocus="primary"
              onClick={() => setHideGameOverModal(false)}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium text-base shadow-2xl"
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
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 game-panel border-2 border-emerald-500 rounded-2xl p-4 max-w-md w-full mx-4">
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
              aria-pressed={animationsEnabled}
              onClick={() => {
                setAnimationsEnabled((prev) => {
                  const next = !prev;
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
              aria-pressed={showHints}
              onClick={() => {
                setShowHints((prev) => {
                  const next = !prev;
                  try {
                    localStorage.setItem(HINTS_STORAGE_KEY, String(next));
                  } catch {
                    // ignore
                  }
                  return next;
                });
              }}
              className={`w-full flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg border text-left ${
                showHints ? 'game-accent-card' : 'game-control'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-4 h-4 game-accent-text shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-medium">{t('game.hintsTitle')}</div>
                  <div className="text-sm game-text-muted">{t('game.hintsDesc')}</div>
                </div>
              </div>
              <span className="w-16 h-7 rounded-md text-sm font-medium game-surface inline-flex items-center justify-center shrink-0">
                {showHints ? t('setup.on') : t('setup.off')}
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
                className="w-36 h-9 rounded-lg game-control game-accent-text border-emerald-500/50 disabled:opacity-40 text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>{t('game.undoMove')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={engine.isGameOver()}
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
            <div className="game-surface border-emerald-500/50 rounded-xl p-3 flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium">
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
                  className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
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

      {engine.isGameOver() && !hideGameOverModal && (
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

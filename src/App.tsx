import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { authProvider } from './platform/AuthProvider';
import { PLATFORM_ALL_COLORS, getPlatformColorMeta } from './platform/colors';
import {
  ConnectedPeerInfo,
  PlatformMultiplayerManager,
  RollbackProposal,
  RoomStatePayload,
} from './platform/MultiplayerSync';
import {
  convertSaveBetweenModes,
  ensurePersistentStorage,
  makeAutosaveId,
  makeScopeKey,
  saveRepository,
} from './platform/SaveRepository';
import { computeCombinedSeed, computeStartingPlayerIndex } from './platform/SeededRNG';
import { soundManager } from './platform/SoundManager';
import { AutosaveConflictModal } from './platform/components/AutosaveConflictModal';
import { BoardReactionsOverlay } from './platform/components/BoardReactionsOverlay';
import { GameOptionsStep } from './platform/components/GameOptionsStep';
import { GamePickerStep } from './platform/components/GamePickerStep';
import { IdentityStep } from './platform/components/IdentityStep';
import { ModeStep } from './platform/components/ModeStep';
import { PlatformTopBar } from './platform/components/PlatformTopBar';
import { GameAIPreset, PlayersStep } from './platform/components/PlayersStep';
import { RoomBanner } from './platform/components/RoomBanner';
import { RoomEntryStep } from './platform/components/RoomEntryStep';
import { SaveManagerModal } from './platform/components/SaveManagerModal';
import {
  BoardReaction,
  ReactionAnchor,
  RoomHistoryEntry,
  RoomLobbyStep,
  UniversalPlayerSlot,
  UniversalSaveRecord,
  UserProfile,
} from './platform/types';
import type { CarcassonneGameConfig } from './games/carcassonne/config';
import type {
  ActiveGameBridge,
  CarcassonneGameViewProps,
} from './games/carcassonne/components/CarcassonneGameView';
import {
  ACTIVE_GAME_MANIFESTS,
  LazyCarcassonneGameView,
  LazyCarcassonneSetupOptions,
  getGameManifest,
} from './games/registry';

type WizardScreen =
  | { kind: 'identity'; afterConfirm: 'mode' | 'room'; pendingRoomCode?: string }
  | { kind: 'mode' }
  | { kind: 'room-entry' }
  | { kind: 'setup'; playMode: 'local' | 'room'; roomCode?: string; step: RoomLobbyStep };

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function parseInitialScreen(): WizardScreen {
  const confirmed = authProvider.hasConfirmedName();
  if (typeof window === 'undefined') {
    return confirmed ? { kind: 'mode' } : { kind: 'identity', afterConfirm: 'mode' };
  }
  const path = window.location.pathname;
  const roomMatch = path.match(/^\/room\/([A-Za-z0-9_-]+)/i);
  if (roomMatch) {
    const code = decodeURIComponent(roomMatch[1]).toUpperCase();
    return confirmed
      ? { kind: 'setup', playMode: 'room', roomCode: code, step: 'game' }
      : { kind: 'identity', afterConfirm: 'room', pendingRoomCode: code };
  }
  const gameMatch = path.match(/^\/games\/([A-Za-z0-9_-]+)/i);
  if (gameMatch && getGameManifest(gameMatch[1])) {
    return confirmed
      ? { kind: 'setup', playMode: 'local', step: 'options' }
      : { kind: 'identity', afterConfirm: 'mode' };
  }
  return confirmed ? { kind: 'mode' } : { kind: 'identity', afterConfirm: 'mode' };
}

function createNeutralDefaultPlayers(
  localName: string,
  localPeerId?: string
): UniversalPlayerSlot[] {
  return [
    {
      name: localName || 'Player',
      isAI: false,
      aiPersonalityId: 3,
      aiDifficulty: 'medium',
      aggro: 1,
      color: PLATFORM_ALL_COLORS[0],
      portraitId: 3,
      ownerPeerId: localPeerId,
    },
    {
      name: 'Aldous',
      isAI: true,
      aiPersonalityId: 1,
      aiDifficulty: 'medium',
      aggro: 0.4,
      color: PLATFORM_ALL_COLORS[1],
      portraitId: 1,
    },
  ];
}

export const App: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile>(() => authProvider.getProfile());
  const [screen, setScreen] = useState<WizardScreen>(() => parseInitialScreen());

  const [saves, setSaves] = useState<UniversalSaveRecord[]>([]);
  const [recentRooms, setRecentRooms] = useState<RoomHistoryEntry[]>([]);

  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const [connectedPeers, setConnectedPeers] = useState<ConnectedPeerInfo[]>([]);
  const [hostPeerId, setHostPeerId] = useState<string>('');
  const [rollbackProposal, setRollbackProposal] = useState<RollbackProposal | null>(null);

  const defaultGame = ACTIVE_GAME_MANIFESTS[0]?.id || 'carcassonne';
  const [selectedGameId, setSelectedGameId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const m = window.location.pathname.match(/^\/games\/([A-Za-z0-9_-]+)/i);
      if (m && getGameManifest(m[1])) return m[1];
    }
    return defaultGame;
  });

  const [players, setPlayers] = useState<UniversalPlayerSlot[]>(() =>
    createNeutralDefaultPlayers(profile.displayName)
  );
  const [gameConfigs, setGameConfigs] = useState<Record<string, unknown>>({});
  const [aiPresetsByGame, setAiPresetsByGame] = useState<Record<string, GameAIPreset[]>>({});

  // Active running game session & modals
  const [activeSave, setActiveSave] = useState<UniversalSaveRecord | null>(null);
  const [showSaveManager, setShowSaveManager] = useState(false);
  const [autosaveConflict, setAutosaveConflict] = useState<{
    existingAutosave: UniversalSaveRecord;
    gameTitle: string;
    createNewSave: () => UniversalSaveRecord;
  } | null>(null);

  // Lobby spatial reactions
  const [reactions, setReactions] = useState<BoardReaction[]>([]);
  const [roomPickMode, setRoomPickMode] = useState(false);
  const [lobbyPickerRequest, setLobbyPickerRequest] = useState<{
    anchor: ReactionAnchor;
    screenPos: { x: number; y: number };
    nonce: number;
  } | null>(null);

  const shellRef = useRef<HTMLDivElement | null>(null);
  const roomAreaRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const gameBridgeRef = useRef<ActiveGameBridge | null>(null);
  const activeSaveRef = useRef(activeSave);
  activeSaveRef.current = activeSave;
  const screenRef = useRef(screen);
  screenRef.current = screen;

  const refreshPersistence = useCallback(async () => {
    const [allSaves, allRooms] = await Promise.all([
      saveRepository.listSaves(),
      saveRepository.listRecentRooms(),
    ]);
    setSaves(allSaves);
    setRecentRooms(allRooms);
  }, []);

  useEffect(() => {
    void ensurePersistentStorage();
    void refreshPersistence();
    saveRepository
      .loadGamePreferences<{
        players?: UniversalPlayerSlot[];
        config?: unknown;
      }>(defaultGame)
      .then((prefs) => {
        if (prefs?.players && prefs.players.length >= 2) {
          setPlayers(prefs.players);
        }
        if (prefs?.config) {
          setGameConfigs((prev) => ({ ...prev, [defaultGame]: prefs.config }));
        }
      });
  }, [defaultGame, refreshPersistence]);

  // Lazy load Carcassonne AI personalities & portraits ONLY when stepping into Carcassonne Options/Players
  useEffect(() => {
    const inGameSetupStep =
      screen.kind === 'setup' && (screen.step === 'options' || screen.step === 'players');
    if (!inGameSetupStep || selectedGameId !== 'carcassonne' || aiPresetsByGame.carcassonne) {
      return;
    }
    void import('./games/carcassonne/engine/resources').then((mod) => {
      const mapped: GameAIPreset[] = mod.AI_PERSONALITIES.map((ai) => ({
        id: ai.id,
        name: ai.name,
        title: ai.title,
        difficulty: ai.difficulty === 0 ? 'low' : ai.difficulty === 2 ? 'high' : 'medium',
        aggro: ai.aggro,
        portraitSmall: ai.portraitSmall,
      }));
      setAiPresetsByGame((prev) => ({ ...prev, carcassonne: mapped }));
    });
  }, [screen, selectedGameId, aiPresetsByGame.carcassonne]);

  // Capture PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Prune expired reactions (> 4s)
  useEffect(() => {
    if (reactions.length === 0) return undefined;
    const timer = window.setInterval(() => {
      const cutoff = Date.now() - 3900;
      setReactions((prev) => prev.filter((r) => r.createdAt > cutoff));
    }, 350);
    return () => window.clearInterval(timer);
  }, [reactions.length]);

  const syncUrl = useCallback((next: WizardScreen, gameId?: string) => {
    let url = '/';
    if (next.kind === 'setup' && next.playMode === 'room' && next.roomCode) {
      url = `/room/${encodeURIComponent(next.roomCode)}`;
    } else if (next.kind === 'identity' && next.pendingRoomCode) {
      url = `/room/${encodeURIComponent(next.pendingRoomCode)}`;
    } else if (next.kind === 'setup' && next.playMode === 'local' && gameId) {
      url = `/games/${encodeURIComponent(gameId)}`;
    }
    try {
      window.history.replaceState({ playScreen: next }, '', url);
    } catch {
      // ignore
    }
  }, []);

  const navigateScreen = useCallback(
    (next: WizardScreen, gameId?: string) => {
      setRoomPickMode(false);
      setScreen(next);
      syncUrl(next, gameId ?? selectedGameId);
    },
    [selectedGameId, syncUrl]
  );

  const mpManagerRef = useRef<PlatformMultiplayerManager | null>(null);
  if (!mpManagerRef.current) {
    mpManagerRef.current = new PlatformMultiplayerManager(profile.displayName, {
      onPeersUpdated: (peers) => {
        setConnectedPeers([...peers]);
        if (mpManagerRef.current) {
          setHostPeerId(mpManagerRef.current.getHostPeerId());
          if (mpManagerRef.current.roomCode) {
            void saveRepository
              .recordRoomVisit({
                roomCode: mpManagerRef.current.roomCode,
                lastGameId: selectedGameId,
                peerNames: peers.map((p) => p.playerName),
                updatedAt: Date.now(),
              })
              .then(() => saveRepository.listRecentRooms().then(setRecentRooms));
          }
        }
      },
      onRoomStateReceived: (state: RoomStatePayload) => {
        setHostPeerId(state.hostPeerId);
        if (state.selectedGameId) {
          setSelectedGameId(state.selectedGameId);
        }
        if (Array.isArray(state.playersConfig) && state.playersConfig.length > 0) {
          setPlayers(state.playersConfig);
        }
        if (state.selectedGameId && state.gameConfig !== undefined) {
          setGameConfigs((prev) => ({
            ...prev,
            [state.selectedGameId!]: state.gameConfig,
          }));
        }
        if (state.lobbyStep && screenRef.current.kind === 'setup' && screenRef.current.playMode === 'room') {
          const roomCode = screenRef.current.roomCode;
          if (screenRef.current.step !== state.lobbyStep) {
            setScreen({
              kind: 'setup',
              playMode: 'room',
              roomCode,
              step: state.lobbyStep,
            });
          }
        }
        if (!state.inGame && activeSaveRef.current?.mode === 'webrtc') {
          setActiveSave(null);
        }
      },
      onHostChanged: (newHost) => {
        setHostPeerId(newHost);
      },
      onReturnToRoomReceived: () => {
        setActiveSave(null);
      },
      onStartGameReceived: (remoteSave) => {
        void saveRepository.putSave(remoteSave).then(refreshPersistence);
        setActiveSave(remoteSave);
        mpManagerRef.current?.setActiveSessionMeta(
          remoteSave.id,
          remoteSave.moveHistory.length
        );
      },
      onMoveReceived: (sessionId, move) => {
        gameBridgeRef.current?.onMoveReceived(sessionId, move);
      },
      onSyncRequested: (sessionId) => {
        gameBridgeRef.current?.onSyncRequested(sessionId);
      },
      onSyncResponseReceived: (remoteSession) => {
        gameBridgeRef.current?.onSyncResponseReceived(remoteSession);
      },
      onRollbackProposalUpdated: (prop) => {
        setRollbackProposal(prop);
      },
      onRollbackExecuted: (targetMoveCount) => {
        gameBridgeRef.current?.onRollbackExecuted(targetMoveCount);
      },
      onReactionReceived: (reaction) => {
        soundManager.playReactionPop();
        setReactions((prev) => [...prev.slice(-18), reaction]);
      },
    });
  }
  const mpManager = mpManagerRef.current;

  // Auto-join room on direct `/room/PLAY-XXXX` entry once name is confirmed
  useEffect(() => {
    setHostPeerId(mpManager.getHostPeerId());
    if (screen.kind === 'setup' && screen.playMode === 'room' && screen.roomCode) {
      if (mpManager.roomCode !== screen.roomCode) {
        mpManager.joinRoom(screen.roomCode);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  const inRoomSetup = screen.kind === 'setup' && screen.playMode === 'room';
  const activeRoomCode = inRoomSetup ? screen.roomCode || null : null;
  const isHost = !inRoomSetup || mpManager.isLocalPeerHost();

  // Host auto-assigns joined room peers into open player slots
  useEffect(() => {
    if (!inRoomSetup || !isHost || activeSave) return;
    const manifest = getGameManifest(selectedGameId) || ACTIVE_GAME_MANIFESTS[0];
    setPlayers((prev) => {
      let changed = false;
      const next = prev.slice(0, manifest.maxPlayers).map((p, idx) => {
        if (idx === 0 && !p.isAI && !p.ownerPeerId) {
          changed = true;
          return {
            ...p,
            name: mpManager.localPeer.playerName,
            ownerPeerId: mpManager.localPeer.peerId,
          };
        }
        if (!p.isAI && p.ownerPeerId) {
          if (p.ownerPeerId === mpManager.localPeer.peerId) {
            if (p.name !== mpManager.localPeer.playerName) {
              changed = true;
              return { ...p, name: mpManager.localPeer.playerName };
            }
            return p;
          }
          const matched = connectedPeers.find((cp) => cp.peerId === p.ownerPeerId);
          if (matched && matched.playerName && matched.playerName !== p.name) {
            changed = true;
            return { ...p, name: matched.playerName };
          }
        }
        return p;
      });

      for (const peer of connectedPeers) {
        const assigned = next.some((p) => !p.isAI && p.ownerPeerId === peer.peerId);
        if (!assigned) {
          const openHuman = next.findIndex((p, i) => i > 0 && !p.isAI && !p.ownerPeerId);
          if (openHuman !== -1) {
            next[openHuman] = {
              ...next[openHuman],
              name: peer.playerName || `Player ${openHuman + 1}`,
              ownerPeerId: peer.peerId,
            };
            changed = true;
          } else if (
            next.length === 2 &&
            next[1].isAI &&
            !next.some((p, i) => i > 0 && !p.isAI)
          ) {
            next[1] = {
              ...next[1],
              isAI: false,
              name: peer.playerName || 'Player 2',
              ownerPeerId: peer.peerId,
            };
            changed = true;
          } else if (next.length < manifest.maxPlayers) {
            const used = new Set(next.map((x) => x.color));
            const color = PLATFORM_ALL_COLORS.find((c) => !used.has(c)) ?? PLATFORM_ALL_COLORS[0];
            next.push({
              name: peer.playerName || `Player ${next.length + 1}`,
              isAI: false,
              aiPersonalityId: next.length % 12,
              aiDifficulty: 'medium',
              aggro: 1,
              color,
              portraitId: next.length % 12,
              ownerPeerId: peer.peerId,
            });
            changed = true;
          }
        }
      }

      return changed ? next : prev;
    });
  }, [
    inRoomSetup,
    isHost,
    activeSave,
    selectedGameId,
    connectedPeers,
    mpManager.localPeer.peerId,
    mpManager.localPeer.playerName,
  ]);

  // Host broadcasts ROOM_STATE whenever step or config updates
  useEffect(() => {
    if (!inRoomSetup || !isHost) return;
    const assigned = new Set(players.map((p) => p.ownerPeerId).filter(Boolean) as string[]);
    const spectators = [
      mpManager.localPeer.peerId,
      ...connectedPeers.map((c) => c.peerId),
    ].filter((id) => !assigned.has(id));

    mpManager.broadcastRoomState({
      hostPeerId: mpManager.getHostPeerId(),
      selectedGameId,
      lobbyStep: screen.step,
      playersConfig: players,
      spectatorPeerIds: spectators,
      gameConfig: gameConfigs[selectedGameId] ?? getGameManifest(selectedGameId)?.defaultConfig,
      inGame: Boolean(activeSave && activeSave.mode === 'webrtc'),
    });
  }, [
    inRoomSetup,
    isHost,
    screen,
    selectedGameId,
    players,
    gameConfigs,
    activeSave,
    connectedPeers,
    mpManager,
  ]);

  const handleUpdatePlayerName = (name: string) => {
    const updated = authProvider.updateGuestName(name);
    setProfile(updated);
    mpManager.setLocalPlayerName(updated.displayName);
    setPlayers((prev) =>
      prev.map((p, idx) =>
        idx === 0 && !p.isAI ? { ...p, name: updated.displayName } : p
      )
    );
  };

  const enterRoom = (rawCode?: string) => {
    const code = (
      rawCode?.trim() || 'PLAY-' + Math.floor(1000 + Math.random() * 9000)
    ).toUpperCase();
    mpManager.joinRoom(code);
    setHostPeerId(mpManager.getHostPeerId());
    setActiveSave(null);
    navigateScreen({ kind: 'setup', playMode: 'room', roomCode: code, step: 'game' });
    void saveRepository
      .recordRoomVisit({
        roomCode: code,
        lastGameId: selectedGameId,
        peerNames: [],
        updatedAt: Date.now(),
      })
      .then(() => saveRepository.listRecentRooms().then(setRecentRooms));
  };

  const leaveRoomAndGoHome = () => {
    if (mpManager.roomCode) {
      mpManager.leaveRoom();
    }
    setActiveSave(null);
    navigateScreen({ kind: 'mode' });
  };

  const buildFreshSave = (
    gameId: string,
    mode: 'local' | 'webrtc',
    roomCode: string | null,
    slots: UniversalPlayerSlot[]
  ): UniversalSaveRecord => {
    mpManager.regenerateLocalSeed();
    const peerSeeds =
      mode === 'webrtc' ? mpManager.getAllPeerSeeds() : [{ ...mpManager.localPeer }];
    const seed = computeCombinedSeed(peerSeeds);
    const startingPlayerIndex = computeStartingPlayerIndex(seed, slots.length);
    const scopeKey = makeScopeKey(mode, roomCode);
    const manifest = getGameManifest(gameId);
    const cfg = gameConfigs[gameId] ?? manifest?.defaultConfig ?? {};

    const finalizedPlayers =
      mode === 'local'
        ? slots.map((s) => ({ ...s, ownerPeerId: undefined }))
        : slots;

    const localPlayerIds = finalizedPlayers
      .map((p, idx) => {
        if (p.isAI) return -1;
        if (mode === 'webrtc' && p.ownerPeerId && p.ownerPeerId !== mpManager.localPeer.peerId) {
          return -1;
        }
        return idx;
      })
      .filter((i) => i !== -1);

    const now = Date.now();
    return {
      id: makeAutosaveId(gameId, scopeKey),
      gameId,
      slotType: 'autosave',
      scopeKey,
      name:
        mode === 'webrtc'
          ? `${manifest?.title || gameId} (${roomCode})`
          : `${manifest?.title || gameId} • Local`,
      mode,
      roomCode,
      localPlayerIds,
      playersConfig: finalizedPlayers,
      gameConfig: cfg,
      startingPlayerIndex,
      peerSeeds,
      combinedSeed: seed,
      moveHistory: [],
      isFinished: false,
      summaryText: '',
      createdAt: now,
      updatedAt: now,
    };
  };

  const launchSaveRecord = useCallback(
    async (record: UniversalSaveRecord) => {
      await saveRepository.putSave(record);
      await refreshPersistence();
      setActiveSave(record);
      mpManager.setActiveSessionMeta(record.id, record.moveHistory.length);
      if (record.mode === 'webrtc') {
        mpManager.broadcastStartGame(record);
      }
      soundManager.play('button');
    },
    [mpManager, refreshPersistence]
  );

  const attemptStartNewGame = async (
    gameId: string,
    mode: 'local' | 'webrtc',
    roomCode: string | null,
    slots: UniversalPlayerSlot[]
  ) => {
    const manifest = getGameManifest(gameId);
    const scopeKey = makeScopeKey(mode, roomCode);

    await saveRepository.saveGamePreferences(gameId, {
      players: slots,
      config: gameConfigs[gameId] ?? manifest?.defaultConfig,
    });

    const existing = await saveRepository.getAutosave(gameId, scopeKey);
    if (existing && !existing.isFinished && existing.moveHistory.length > 0) {
      setAutosaveConflict({
        existingAutosave: existing,
        gameTitle: manifest?.title || gameId,
        createNewSave: () => buildFreshSave(gameId, mode, roomCode, slots),
      });
      return;
    }

    const fresh = buildFreshSave(gameId, mode, roomCode, slots);
    await launchSaveRecord(fresh);
  };

  const handleSendReaction = (
    kind: 'emoji' | 'phrase' | 'text',
    content: string,
    anchor: ReactionAnchor
  ) => {
    const mySlot =
      activeSave?.playersConfig.find(
        (p) => !p.isAI && p.ownerPeerId === mpManager.localPeer.peerId
      ) || players.find((p) => !p.isAI && p.ownerPeerId === mpManager.localPeer.peerId);
    const colorHex = mySlot ? getPlatformColorMeta(mySlot.color).hex : '#38bdf8';

    mpManager.sendBoardReaction({
      id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderPeerId: mpManager.localPeer.peerId,
      senderName: mpManager.localPeer.playerName,
      colorHex,
      kind,
      content,
      anchor,
      createdAt: Date.now(),
    });
  };

  const handleResumeFromAnySave = async (saveRecord: UniversalSaveRecord) => {
    setSelectedGameId(saveRecord.gameId);
    if (saveRecord.gameConfig !== undefined) {
      setGameConfigs((prev) => ({
        ...prev,
        [saveRecord.gameId]: saveRecord.gameConfig,
      }));
    }

    if (inRoomSetup && isHost && activeRoomCode) {
      const conv = convertSaveBetweenModes(saveRecord, 'webrtc', {
        roomCode: activeRoomCode,
        localPeerId: mpManager.localPeer.peerId,
        connectedPeers,
        asAutosave: true,
      });
      if (!conv.ok || !conv.save) {
        alert(conv.error || 'Could not load save into room.');
        return;
      }
      setShowSaveManager(false);
      await launchSaveRecord(conv.save);
      return;
    }

    if (saveRecord.mode === 'webrtc') {
      const conv = convertSaveBetweenModes(saveRecord, 'local', { asAutosave: false });
      if (conv.ok && conv.save) {
        setShowSaveManager(false);
        setActiveSave(conv.save);
        return;
      }
    }

    setShowSaveManager(false);
    setActiveSave(saveRecord);
  };

  const openLobbyReactionAt = (clientX: number, clientY: number) => {
    if (!inRoomSetup || !roomAreaRef.current) return;
    const rect = roomAreaRef.current.getBoundingClientRect();
    const nx = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / Math.max(1, rect.width)));
    const ny = Math.max(0.05, Math.min(0.95, (clientY - rect.top) / Math.max(1, rect.height)));
    setLobbyPickerRequest({
      anchor: { scope: 'board-normalized', x: nx, y: ny },
      screenPos: { x: clientX - rect.left, y: clientY - rect.top },
      nonce: Date.now(),
    });
  };

  // Active game render
  const renderActiveGame = () => {
    if (!activeSave) return null;
    if (activeSave.gameId === 'carcassonne') {
      const props: CarcassonneGameViewProps = {
        save: activeSave as UniversalSaveRecord<never, CarcassonneGameConfig>,
        mpManager,
        connectedPeersCount: connectedPeers.length,
        isRoomHost: isHost,
        gameBridgeRef,
        onPersistSave: (updated) => {
          setActiveSave(updated);
          void saveRepository.putSave(updated).then(refreshPersistence);
        },
        onCloneToManualSlot: () => {
          void saveRepository
            .cloneSaveToManual(activeSave.id)
            .then(() => refreshPersistence());
        },
        onOpenSaveManager: () => setShowSaveManager(true),
        onPlayAgain: () => {
          void attemptStartNewGame(
            activeSave.gameId,
            activeSave.mode === 'webrtc' ? 'webrtc' : 'local',
            activeSave.roomCode,
            activeSave.playersConfig
          );
        },
        onReturnToRoom: () => {
          if (activeSave.mode === 'webrtc' && isHost) {
            mpManager.broadcastReturnToRoom();
          }
          setActiveSave(null);
        },
        onExitToHome: leaveRoomAndGoHome,
        reactions,
        onSendReaction: handleSendReaction,
        rollbackProposal,
      };
      return (
        <Suspense
          fallback={
            <div className="app-dvh flex items-center justify-center bg-stone-950 text-amber-200 text-lg">
              Loading Carcassonne…
            </div>
          }
        >
          <LazyCarcassonneGameView {...props} />
        </Suspense>
      );
    }
    return null;
  };

  const selectedManifest = getGameManifest(selectedGameId) || ACTIVE_GAME_MANIFESTS[0];
  const insideGameTheme =
    screen.kind === 'setup' && (screen.step === 'options' || screen.step === 'players');

  const breadcrumbKey =
    screen.kind === 'identity'
      ? 'identity'
      : screen.kind === 'mode'
        ? 'mode'
        : screen.kind === 'room-entry'
          ? 'room-entry'
          : screen.step;

  const currentScopeKey = inRoomSetup
    ? makeScopeKey('webrtc', activeRoomCode)
    : 'local';
  const currentAutosave =
    saves.find(
      (s) =>
        s.gameId === selectedGameId &&
        s.slotType === 'autosave' &&
        s.scopeKey === currentScopeKey &&
        !s.isFinished
    ) ?? null;

  const unfinishedSaves = saves.filter((s) => !s.isFinished);

  const handleShellPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (insideGameTheme || !shellRef.current) return;
    shellRef.current.style.setProperty('--spot-x', `${e.clientX}px`);
    shellRef.current.style.setProperty('--spot-y', `${e.clientY}px`);
  };

  return (
    <>
      {activeSave ? (
        renderActiveGame()
      ) : (
        <div
          ref={shellRef}
          onPointerMove={handleShellPointerMove}
          className={`app-dvh w-screen overflow-y-auto overflow-x-hidden flex flex-col relative ${
            insideGameTheme ? selectedManifest.themeClass : 'platform-shell'
          }`}
        >
          {/* Bright Animated Background Layers ONLY on Platform Shell */}
          {!insideGameTheme && (
            <>
              <div className="platform-bg-pattern" aria-hidden="true" />
              <div className="platform-bg-spotlight" aria-hidden="true" />
              <div
                className="platform-bg-orb w-80 h-80 -top-24 -left-20 bg-indigo-500/20"
                aria-hidden="true"
              />
              <div
                className="platform-bg-orb w-96 h-96 -bottom-32 -right-24 bg-fuchsia-500/15"
                style={{ animationDelay: '-7s' }}
                aria-hidden="true"
              />
            </>
          )}

          {/* Persistent Top Bar */}
          <PlatformTopBar
            profile={profile}
            currentStep={breadcrumbKey}
            inRoom={inRoomSetup}
            roomCode={activeRoomCode}
            savesCount={saves.length}
            canInstallPwa={Boolean(deferredInstallPrompt)}
            onInstallPwa={() => {
              if (!deferredInstallPrompt) return;
              void deferredInstallPrompt.prompt();
              setDeferredInstallPrompt(null);
            }}
            onGoHome={leaveRoomAndGoHome}
            onEditIdentity={() =>
              navigateScreen({
                kind: 'identity',
                afterConfirm: inRoomSetup ? 'room' : 'mode',
                pendingRoomCode: activeRoomCode || undefined,
              })
            }
            onOpenSaveManager={() => setShowSaveManager(true)}
            insideGameTheme={insideGameTheme}
          />

          {/* Main Wizard Body */}
          <main
            ref={roomAreaRef}
            onContextMenu={(e) => {
              if (!inRoomSetup) return;
              e.preventDefault();
              openLobbyReactionAt(e.clientX, e.clientY);
            }}
            onTouchStart={(e) => {
              if (!inRoomSetup || e.touches.length !== 1) return;
              const t = e.touches[0];
              const cx = t.clientX;
              const cy = t.clientY;
              longPressTimerRef.current = window.setTimeout(() => {
                openLobbyReactionAt(cx, cy);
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
            className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 py-6 flex flex-col gap-5"
          >
            {/* Room Spatial Reaction Overlay (covers all room steps cleanly via right-click/long-press/React btn) */}
            {inRoomSetup && (
              <BoardReactionsOverlay
                reactions={reactions}
                onSubmitReaction={handleSendReaction}
                defaultScope="board-normalized"
                externalPickerRequest={lobbyPickerRequest}
                externalPickMode={roomPickMode}
                onExternalPickModeChange={setRoomPickMode}
                hideTriggerButton
              />
            )}

            {/* Room Banner when in an Online Room */}
            {inRoomSetup && activeRoomCode && (
              <RoomBanner
                mpManager={mpManager}
                roomCode={activeRoomCode}
                connectedPeers={connectedPeers}
                isHost={isHost}
                hostPeerId={hostPeerId}
                reactionPickMode={roomPickMode}
                onToggleReactionPickMode={() => setRoomPickMode((v) => !v)}
                onTransferHost={(pid) => mpManager.transferHost(pid)}
                onLeaveRoom={leaveRoomAndGoHome}
                insideGameTheme={insideGameTheme}
              />
            )}

            {/* Step 1: Identity */}
            {screen.kind === 'identity' && (
              <IdentityStep
                initialName={profile.displayName}
                pendingRoomCode={screen.pendingRoomCode}
                onSubmitName={(name) => {
                  handleUpdatePlayerName(name);
                  if (screen.afterConfirm === 'room' && screen.pendingRoomCode) {
                    enterRoom(screen.pendingRoomCode);
                  } else {
                    navigateScreen({ kind: 'mode' });
                  }
                }}
              />
            )}

            {/* Step 2: Mode Selection */}
            {screen.kind === 'mode' && (
              <ModeStep
                unfinishedSaves={unfinishedSaves}
                onChooseLocal={() =>
                  navigateScreen({ kind: 'setup', playMode: 'local', step: 'game' })
                }
                onChooseOnline={() => navigateScreen({ kind: 'room-entry' })}
                onResumeSave={(s) => void handleResumeFromAnySave(s)}
                onDeleteSave={(id) =>
                  void saveRepository.deleteSave(id).then(refreshPersistence)
                }
              />
            )}

            {/* Step 3 (Online only): Create or Join Room */}
            {screen.kind === 'room-entry' && (
              <RoomEntryStep
                recentRooms={recentRooms}
                onCreateRoom={() => enterRoom()}
                onJoinRoom={(code) => enterRoom(code)}
                onDeleteRoomHistory={(code) =>
                  void saveRepository.deleteRoomHistory(code).then(refreshPersistence)
                }
                onBack={() => navigateScreen({ kind: 'mode' })}
              />
            )}

            {/* Step 4: Game Selection */}
            {screen.kind === 'setup' && screen.step === 'game' && (
              <GamePickerStep
                selectedGameId={selectedGameId}
                canSelect={isHost}
                onSelectGame={(gid) => {
                  setSelectedGameId(gid);
                  const m = getGameManifest(gid);
                  if (m && players.length > m.maxPlayers) {
                    setPlayers((prev) => prev.slice(0, m.maxPlayers));
                  }
                  navigateScreen(
                    {
                      kind: 'setup',
                      playMode: screen.playMode,
                      roomCode: screen.roomCode,
                      step: 'options',
                    },
                    gid
                  );
                }}
                onBack={
                  screen.playMode === 'local'
                    ? () => navigateScreen({ kind: 'mode' })
                    : undefined
                }
              />
            )}

            {/* Step 5: Game-Specific Options / Expansions (Inside Game's Own Theme!) */}
            {screen.kind === 'setup' && screen.step === 'options' && (
              <GameOptionsStep
                manifest={selectedManifest}
                gameConfig={gameConfigs[selectedGameId] ?? selectedManifest.defaultConfig}
                onChangeGameConfig={(cfg) => {
                  setGameConfigs((prev) => ({ ...prev, [selectedGameId]: cfg }));
                  void saveRepository.saveGamePreferences(selectedGameId, {
                    players,
                    config: cfg,
                  });
                }}
                isHost={isHost}
                onBack={() =>
                  navigateScreen({
                    kind: 'setup',
                    playMode: screen.playMode,
                    roomCode: screen.roomCode,
                    step: 'game',
                  })
                }
                onNext={() =>
                  navigateScreen({
                    kind: 'setup',
                    playMode: screen.playMode,
                    roomCode: screen.roomCode,
                    step: 'players',
                  })
                }
                renderGameSetupOptions={({ gameId, config, onChangeConfig, readOnly }) => {
                  if (gameId === 'carcassonne') {
                    return (
                      <Suspense
                        fallback={<div className="text-sm text-stone-400">Loading options…</div>}
                      >
                        <LazyCarcassonneSetupOptions
                          config={config as CarcassonneGameConfig}
                          onChangeConfig={(c) => onChangeConfig(c)}
                          readOnly={readOnly}
                        />
                      </Suspense>
                    );
                  }
                  return null;
                }}
              />
            )}

            {/* Step 6: Players & Bots (Inside Game's Own Theme!) */}
            {screen.kind === 'setup' && screen.step === 'players' && (
              <PlayersStep
                manifest={selectedManifest}
                isOnlineRoom={inRoomSetup}
                isHost={isHost}
                localPeerId={mpManager.localPeer.peerId}
                localPlayerName={mpManager.localPeer.playerName}
                connectedPeers={connectedPeers}
                players={players}
                onChangePlayers={(next) => {
                  setPlayers(next);
                  void saveRepository.saveGamePreferences(selectedGameId, {
                    players: next,
                    config: gameConfigs[selectedGameId],
                  });
                }}
                aiPresets={aiPresetsByGame[selectedGameId]}
                autosave={currentAutosave}
                onResumeAutosave={(s) => void handleResumeFromAnySave(s)}
                onBack={() =>
                  navigateScreen({
                    kind: 'setup',
                    playMode: screen.playMode,
                    roomCode: screen.roomCode,
                    step: 'options',
                  })
                }
                onStartGame={() =>
                  void attemptStartNewGame(
                    selectedGameId,
                    inRoomSetup ? 'webrtc' : 'local',
                    activeRoomCode,
                    players
                  )
                }
              />
            )}
          </main>
        </div>
      )}

      {/* Save Manager Modal */}
      {showSaveManager && (
        <SaveManagerModal
          saves={saves}
          activeRoomContext={
            inRoomSetup && activeRoomCode
              ? {
                  roomCode: activeRoomCode,
                  isHost,
                  connectedCount: connectedPeers.length + 1,
                }
              : null
          }
          initialGameFilter={screen.kind === 'setup' ? selectedGameId : 'all'}
          onResumeLocal={(s) => void handleResumeFromAnySave(s)}
          onResumeInRoom={(s) => void handleResumeFromAnySave(s)}
          onRename={async (id, newName) => {
            await saveRepository.renameSave(id, newName);
            await refreshPersistence();
          }}
          onDelete={async (id) => {
            await saveRepository.deleteSave(id);
            await refreshPersistence();
          }}
          onClose={() => setShowSaveManager(false)}
        />
      )}

      {/* Autosave Overwrite Protection Modal */}
      {autosaveConflict && (
        <AutosaveConflictModal
          existingAutosave={autosaveConflict.existingAutosave}
          gameTitle={autosaveConflict.gameTitle}
          onSaveToManualAndProceed={async (manualName) => {
            await saveRepository.cloneSaveToManual(
              autosaveConflict.existingAutosave.id,
              manualName
            );
            const fresh = autosaveConflict.createNewSave();
            setAutosaveConflict(null);
            await launchSaveRecord(fresh);
          }}
          onOverwriteAndProceed={async () => {
            const fresh = autosaveConflict.createNewSave();
            setAutosaveConflict(null);
            await launchSaveRecord(fresh);
          }}
          onResumeExisting={() => {
            const existing = autosaveConflict.existingAutosave;
            setAutosaveConflict(null);
            setActiveSave(existing);
          }}
          onCancel={() => setAutosaveConflict(null)}
        />
      )}
    </>
  );
};

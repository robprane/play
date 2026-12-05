import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { authProvider } from './platform/AuthProvider';
import {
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
import { LocalGameSetup } from './platform/components/LocalGameSetup';
import { PlatformHome } from './platform/components/PlatformHome';
import { PLATFORM_ALL_COLORS, RoomHub } from './platform/components/RoomHub';
import { SaveManagerModal } from './platform/components/SaveManagerModal';
import { ConnectedPeerInfo } from './platform/MultiplayerSync';
import {
  BoardReaction,
  ReactionAnchor,
  RoomHistoryEntry,
  UniversalPlayerSlot,
  UniversalSaveRecord,
  UserProfile,
} from './platform/types';
import { AI_PERSONALITIES, getPlayerColorMeta } from './games/carcassonne/engine/resources';
import {
  ActiveGameBridge,
  CarcassonneGameViewProps,
} from './games/carcassonne/components/CarcassonneGameView';
import {
  ALL_GAME_MANIFESTS,
  LazyCarcassonneGameView,
  LazyCarcassonneSetupOptions,
  getGameManifest,
} from './games/registry';
import { CarcassonneGameConfig, DEFAULT_CARCASSONNE_CONFIG } from './games/carcassonne/config';

type PlatformView =
  | { view: 'home' }
  | { view: 'local-setup'; gameId: string }
  | { view: 'room'; roomCode: string };

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function parseRouteFromUrl(): PlatformView {
  if (typeof window === 'undefined') return { view: 'home' };
  const path = window.location.pathname;
  const roomMatch = path.match(/^\/room\/([A-Za-z0-9_-]+)/i);
  if (roomMatch) {
    return { view: 'room', roomCode: decodeURIComponent(roomMatch[1]).toUpperCase() };
  }
  const gameMatch = path.match(/^\/games\/([A-Za-z0-9_-]+)/i);
  if (gameMatch && getGameManifest(gameMatch[1])) {
    return { view: 'local-setup', gameId: gameMatch[1] };
  }
  return { view: 'home' };
}

function createDefaultPlayersForGame(
  localName: string,
  localPeerId?: string
): UniversalPlayerSlot[] {
  const ai = AI_PERSONALITIES[1];
  return [
    {
      name: localName || 'Игрок 1',
      isAI: false,
      aiPersonalityId: 3,
      aiDifficulty: 'medium',
      aggro: 1,
      color: PLATFORM_ALL_COLORS[0],
      portraitId: 3,
      ownerPeerId: localPeerId,
    },
    {
      name: ai.nameRu,
      isAI: true,
      aiPersonalityId: ai.id,
      aiDifficulty:
        ai.difficulty === 0 ? 'low' : ai.difficulty === 2 ? 'high' : 'medium',
      aggro: ai.aggro,
      color: PLATFORM_ALL_COLORS[1],
      portraitId: ai.id,
    },
  ];
}

export const App: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile>(() => authProvider.getProfile());
  const [route, setRoute] = useState<PlatformView>(() => parseRouteFromUrl());

  const [saves, setSaves] = useState<UniversalSaveRecord[]>([]);
  const [recentRooms, setRecentRooms] = useState<RoomHistoryEntry[]>([]);
  const [storagePersisted, setStoragePersisted] = useState(false);

  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const [connectedPeers, setConnectedPeers] = useState<ConnectedPeerInfo[]>([]);
  const [combinedSeed, setCombinedSeed] = useState<string>('');
  const [hostPeerId, setHostPeerId] = useState<string>('');
  const [rollbackProposal, setRollbackProposal] = useState<RollbackProposal | null>(null);

  // Room & local setup configuration state
  const [selectedGameId, setSelectedGameId] = useState<string>('carcassonne');
  const [players, setPlayers] = useState<UniversalPlayerSlot[]>(() =>
    createDefaultPlayersForGame(profile.displayName)
  );
  const [gameConfigs, setGameConfigs] = useState<Record<string, unknown>>({
    carcassonne: DEFAULT_CARCASSONNE_CONFIG,
  });

  // Active running game session & modals
  const [activeSave, setActiveSave] = useState<UniversalSaveRecord | null>(null);
  const [showSaveManager, setShowSaveManager] = useState(false);
  const [autosaveConflict, setAutosaveConflict] = useState<{
    existingAutosave: UniversalSaveRecord;
    gameTitle: string;
    createNewSave: () => UniversalSaveRecord;
  } | null>(null);

  // Live floating reactions (used in RoomHub and inside active boards)
  const [reactions, setReactions] = useState<BoardReaction[]>([]);

  const gameBridgeRef = useRef<ActiveGameBridge | null>(null);
  const routeRef = useRef(route);
  routeRef.current = route;
  const activeSaveRef = useRef(activeSave);
  activeSaveRef.current = activeSave;

  const refreshPersistence = useCallback(async () => {
    const [allSaves, allRooms] = await Promise.all([
      saveRepository.listSaves(),
      saveRepository.listRecentRooms(),
    ]);
    setSaves(allSaves);
    setRecentRooms(allRooms);
  }, []);

  // Load saved IndexedDB state, persistent storage request, and saved Carcassonne prefs on startup
  useEffect(() => {
    ensurePersistentStorage().then((res) => setStoragePersisted(res.persisted));
    void refreshPersistence();
    saveRepository
      .loadGamePreferences<{
        players?: UniversalPlayerSlot[];
        config?: CarcassonneGameConfig;
      }>('carcassonne')
      .then((prefs) => {
        if (prefs?.players && prefs.players.length >= 2) {
          setPlayers(prefs.players);
        }
        if (prefs?.config) {
          setGameConfigs((prev) => ({ ...prev, carcassonne: prefs.config }));
        }
      });
  }, [refreshPersistence]);

  // Capture PWA install prompt when available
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

  const navigate = useCallback((next: PlatformView, replace = false) => {
    let url = '/';
    if (next.view === 'room') {
      url = `/room/${encodeURIComponent(next.roomCode)}`;
    } else if (next.view === 'local-setup') {
      url = `/games/${encodeURIComponent(next.gameId)}`;
    }
    try {
      if (replace) {
        window.history.replaceState({ playRoute: next }, '', url);
      } else {
        window.history.pushState({ playRoute: next }, '', url);
      }
    } catch {
      // ignore
    }
    setRoute(next);
  }, []);

  const mpManagerRef = useRef<PlatformMultiplayerManager | null>(null);
  if (!mpManagerRef.current) {
    mpManagerRef.current = new PlatformMultiplayerManager(profile.displayName, {
      onPeersUpdated: (peers, seed) => {
        setConnectedPeers([...peers]);
        setCombinedSeed(seed);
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

  // Auto-join room if user opened https://play.oreki.co/room/PLAY-XXXX directly
  useEffect(() => {
    setHostPeerId(mpManager.getHostPeerId());
    setCombinedSeed(mpManager.getCombinedSeed());
    if (route.view === 'room' && mpManager.roomCode !== route.roomCode) {
      mpManager.joinRoom(route.roomCode);
      void saveRepository
        .recordRoomVisit({
          roomCode: route.roomCode,
          lastGameId: selectedGameId,
          peerNames: [],
          updatedAt: Date.now(),
        })
        .then(() => saveRepository.listRecentRooms().then(setRecentRooms));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Browser back button / popstate sync
  useEffect(() => {
    const onPopState = () => {
      const next = parseRouteFromUrl();
      if (next.view !== 'room' && mpManager.roomCode) {
        mpManager.leaveRoom();
      } else if (next.view === 'room' && mpManager.roomCode !== next.roomCode) {
        mpManager.joinRoom(next.roomCode);
      }
      if (activeSaveRef.current) {
        setActiveSave(null);
      }
      setRoute(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [mpManager]);

  const isHost = route.view !== 'room' || mpManager.isLocalPeerHost();

  // Keep RoomHost auto-binding newly joined peers to available human slots
  useEffect(() => {
    if (route.view !== 'room' || !isHost || activeSave) return;
    const manifest = getGameManifest(selectedGameId) || ALL_GAME_MANIFESTS[0];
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
              name: peer.playerName || `Игрок ${openHuman + 1}`,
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
              name: peer.playerName || 'Игрок 2',
              ownerPeerId: peer.peerId,
            };
            changed = true;
          } else if (next.length < manifest.maxPlayers) {
            const used = new Set(next.map((x) => x.color));
            const color = PLATFORM_ALL_COLORS.find((c) => !used.has(c)) ?? PLATFORM_ALL_COLORS[0];
            next.push({
              name: peer.playerName || `Игрок ${next.length + 1}`,
              isAI: false,
              aiPersonalityId: next.length % AI_PERSONALITIES.length,
              aiDifficulty: 'medium',
              aggro: 1,
              color,
              portraitId: next.length % AI_PERSONALITIES.length,
              ownerPeerId: peer.peerId,
            });
            changed = true;
          }
        }
      }

      return changed ? next : prev;
    });
  }, [route.view, isHost, activeSave, selectedGameId, connectedPeers, mpManager.localPeer.peerId, mpManager.localPeer.playerName]);

  // Host broadcasts ROOM_STATE whenever configuration updates
  useEffect(() => {
    if (route.view !== 'room' || !isHost) return;
    const assigned = new Set(players.map((p) => p.ownerPeerId).filter(Boolean) as string[]);
    const spectators = [
      mpManager.localPeer.peerId,
      ...connectedPeers.map((c) => c.peerId),
    ].filter((id) => !assigned.has(id));

    mpManager.broadcastRoomState({
      hostPeerId: mpManager.getHostPeerId(),
      selectedGameId,
      playersConfig: players,
      spectatorPeerIds: spectators,
      gameConfig: gameConfigs[selectedGameId] ?? getGameManifest(selectedGameId)?.defaultConfig,
      inGame: Boolean(activeSave && activeSave.mode === 'webrtc'),
    });
  }, [
    route.view,
    isHost,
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

  const handleCreateOrJoinRoom = (rawCode?: string) => {
    const code = (
      rawCode?.trim() || 'PLAY-' + Math.floor(1000 + Math.random() * 9000)
    ).toUpperCase();
    mpManager.joinRoom(code);
    setHostPeerId(mpManager.getHostPeerId());
    setActiveSave(null);
    navigate({ view: 'room', roomCode: code });
    void saveRepository
      .recordRoomVisit({
        roomCode: code,
        lastGameId: selectedGameId,
        peerNames: [],
        updatedAt: Date.now(),
      })
      .then(() => saveRepository.listRecentRooms().then(setRecentRooms));
  };

  const handleLeaveRoom = () => {
    mpManager.leaveRoom();
    setActiveSave(null);
    navigate({ view: 'home' });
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
          ? `${manifest?.titleRu || gameId} (${roomCode})`
          : `${manifest?.titleRu || gameId} • Локальная`,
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

    // Save local setup preferences for this game
    await saveRepository.saveGamePreferences(gameId, {
      players: slots,
      config: gameConfigs[gameId] ?? manifest?.defaultConfig,
    });

    const existing = await saveRepository.getAutosave(gameId, scopeKey);
    if (existing && !existing.isFinished && existing.moveHistory.length > 0) {
      setAutosaveConflict({
        existingAutosave: existing,
        gameTitle: manifest?.titleRu || gameId,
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
    const colorHex = mySlot ? getPlayerColorMeta(mySlot.color).hex : '#38bdf8';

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

    if (route.view === 'room' && isHost) {
      // Running inside an active online room -> convert/bind save to this room!
      const conv = convertSaveBetweenModes(saveRecord, 'webrtc', {
        roomCode: route.roomCode,
        localPeerId: mpManager.localPeer.peerId,
        connectedPeers,
        asAutosave: true,
      });
      if (!conv.ok || !conv.save) {
        alert(conv.error || 'Не удалось загрузить сохранение в комнату.');
        return;
      }
      setShowSaveManager(false);
      await launchSaveRecord(conv.save);
      return;
    }

    // Outside a room: if it was an online save, convert safely to Local so player can continue anytime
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

  // Current context autosave for Setup / Room screen
  const currentScopeKey =
    route.view === 'room' ? makeScopeKey('webrtc', route.roomCode) : 'local';
  const currentAutosave =
    saves.find(
      (s) =>
        s.gameId === selectedGameId &&
        s.slotType === 'autosave' &&
        s.scopeKey === currentScopeKey &&
        !s.isFinished
    ) ?? null;

  // Render active playable game if `activeSave` is set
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
        onExitToHome: () => {
          if (mpManager.roomCode) {
            mpManager.leaveRoom();
          }
          setActiveSave(null);
          navigate({ view: 'home' });
        },
        reactions,
        onSendReaction: handleSendReaction,
        rollbackProposal,
      };
      return (
        <Suspense
          fallback={
            <div className="app-dvh flex items-center justify-center bg-stone-950 text-amber-200 text-lg">
              Загрузка игры Каркассон…
            </div>
          }
        >
          <LazyCarcassonneGameView {...props} />
        </Suspense>
      );
    }
    return null;
  };

  return (
    <>
      {activeSave ? (
        renderActiveGame()
      ) : route.view === 'room' ? (
        <RoomHub
          mpManager={mpManager}
          roomCode={route.roomCode}
          connectedPeers={connectedPeers}
          combinedSeed={combinedSeed}
          isHost={isHost}
          hostPeerId={hostPeerId}
          selectedGameId={selectedGameId}
          onSelectGame={(gid) => {
            setSelectedGameId(gid);
            const m = getGameManifest(gid);
            if (m && players.length > m.maxPlayers) {
              setPlayers((prev) => prev.slice(0, m.maxPlayers));
            }
          }}
          players={players}
          onChangePlayers={setPlayers}
          gameConfig={
            gameConfigs[selectedGameId] ??
            getGameManifest(selectedGameId)?.defaultConfig ??
            {}
          }
          onChangeGameConfig={(cfg) =>
            setGameConfigs((prev) => ({ ...prev, [selectedGameId]: cfg }))
          }
          roomReactions={reactions}
          onSendReaction={handleSendReaction}
          roomAutosave={currentAutosave}
          onResumeRoomAutosave={(s) => void launchSaveRecord(s)}
          onOpenSaveManagerForRoom={() => setShowSaveManager(true)}
          onTransferHost={(peerId) => mpManager.transferHost(peerId)}
          onStartRoomGame={() =>
            void attemptStartNewGame(selectedGameId, 'webrtc', route.roomCode, players)
          }
          onLeaveRoom={handleLeaveRoom}
          renderGameSetupOptions={({ gameId, config, onChangeConfig, readOnly }) => {
            if (gameId === 'carcassonne') {
              return (
                <Suspense fallback={<div className="text-sm text-stone-400">Загрузка…</div>}>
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
      ) : route.view === 'local-setup' ? (
        <LocalGameSetup
          manifest={getGameManifest(route.gameId) || ALL_GAME_MANIFESTS[0]}
          players={players}
          onChangePlayers={(next) => {
            setPlayers(next);
            void saveRepository.saveGamePreferences(route.gameId, {
              players: next,
              config: gameConfigs[route.gameId],
            });
          }}
          gameConfig={
            gameConfigs[route.gameId] ??
            getGameManifest(route.gameId)?.defaultConfig ??
            {}
          }
          onChangeGameConfig={(cfg) => {
            setGameConfigs((prev) => ({ ...prev, [route.gameId]: cfg }));
            void saveRepository.saveGamePreferences(route.gameId, {
              players,
              config: cfg,
            });
          }}
          localAutosave={
            saves.find(
              (s) =>
                s.gameId === route.gameId &&
                s.slotType === 'autosave' &&
                s.scopeKey === 'local' &&
                !s.isFinished
            ) ?? null
          }
          onResumeAutosave={(s) => void handleResumeFromAnySave(s)}
          onOpenSaveManager={() => setShowSaveManager(true)}
          onStartLocalGame={() =>
            void attemptStartNewGame(route.gameId, 'local', null, players)
          }
          onBackHome={() => navigate({ view: 'home' })}
          renderGameSetupOptions={({ gameId, config, onChangeConfig, readOnly }) => {
            if (gameId === 'carcassonne') {
              return (
                <Suspense fallback={<div className="text-sm text-stone-400">Загрузка…</div>}>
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
      ) : (
        <PlatformHome
          profile={profile}
          onUpdatePlayerName={handleUpdatePlayerName}
          saves={saves}
          recentRooms={recentRooms}
          storagePersisted={storagePersisted}
          canInstallPwa={Boolean(deferredInstallPrompt)}
          onInstallPwa={() => {
            if (!deferredInstallPrompt) return;
            void deferredInstallPrompt.prompt();
            setDeferredInstallPrompt(null);
          }}
          onSelectLocalGame={(gameId) => {
            setSelectedGameId(gameId);
            navigate({ view: 'local-setup', gameId });
          }}
          onResumeSave={(s) => void handleResumeFromAnySave(s)}
          onDeleteSave={(id) => void saveRepository.deleteSave(id).then(refreshPersistence)}
          onCreateOrJoinRoom={handleCreateOrJoinRoom}
          onDeleteRoomHistory={(code) =>
            void saveRepository.deleteRoomHistory(code).then(refreshPersistence)
          }
          onOpenSaveManager={() => setShowSaveManager(true)}
        />
      )}

      {/* Save Manager Modal */}
      {showSaveManager && (
        <SaveManagerModal
          saves={saves}
          storagePersisted={storagePersisted}
          activeRoomContext={
            route.view === 'room'
              ? {
                  roomCode: route.roomCode,
                  isHost,
                  connectedCount: connectedPeers.length + 1,
                }
              : null
          }
          initialGameFilter={route.view === 'local-setup' ? route.gameId : 'all'}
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

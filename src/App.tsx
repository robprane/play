import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { authProvider } from './platform/AuthProvider';
import { PLATFORM_ALL_COLORS, getPlatformColorMeta } from './platform/colors';
import {
  ConnectedPeerInfo,
  GuestSeatAction,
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
import { PLATFORM_MENU_MUSIC_URL, soundManager } from './platform/SoundManager';
import {
  consumeDialogGuardForNavigation,
  handleDialogPopState,
} from './platform/dialogBackStack';
import {
  focusInitialElementIfKeyboardOrGamepad,
  installSpatialAndGamepadNavigation,
} from './platform/input/spatialNavigation';
import {
  installGlobalUiSoundListeners,
  playNavBack,
  playNavForward,
  playToggleOff,
  playToggleOn,
} from './platform/uiAudio';
import {
  PlatformI18nContext,
  PLATFORM_MESSAGES,
  interpolate,
  resolveLocalizedText,
  usePlatformLocaleState,
} from './platform/i18n';
import { PlatformThemeContext, usePlatformTheme } from './platform/theme';
import { AutosaveConflictModal } from './platform/components/AutosaveConflictModal';
import {
  BoardReactionsOverlay,
  getReactionDurationMs,
  resolveDomReactionAnchor,
} from './platform/components/BoardReactionsOverlay';
import { GameOptionsStep } from './platform/components/GameOptionsStep';
import { GamePickerStep } from './platform/components/GamePickerStep';
import { IdentityModal } from './platform/components/IdentityModal';
import { IdentityStep } from './platform/components/IdentityStep';
import { ModeStep } from './platform/components/ModeStep';
import { PlatformTopBar } from './platform/components/PlatformTopBar';
import { PlayersStep } from './platform/components/PlayersStep';
import { QuickSettingsModal } from './platform/components/QuickSettingsModal';
import { RadialWovenBackground } from './platform/components/RadialWovenBackground';
import { RoomBanner } from './platform/components/RoomBanner';
import { RoomEntryStep } from './platform/components/RoomEntryStep';
import { SaveManagerModal } from './platform/components/SaveManagerModal';
import {
  ActiveGameBridge,
  BoardReaction,
  GameAIPreset,
  ReactionAnchor,
  RoomHistoryEntry,
  RoomLobbyStep,
  UniversalPlayerSlot,
  UniversalSaveRecord,
  UserProfile,
} from './platform/types';
import {
  ACTIVE_GAME_MANIFESTS,
  getGameManifest,
  getGameModule,
} from './games/registry';

type WizardScreen =
  | {
    kind: 'identity';
    afterConfirm: 'mode' | 'room';
    pendingRoomCode?: string;
    returnScreen?: WizardScreen;
  }
  | { kind: 'mode' }
  | { kind: 'room-entry' }
  | { kind: 'setup'; playMode: 'local' | 'room'; roomCode?: string; step: RoomLobbyStep };

interface PlayHistoryState {
  playScreen?: WizardScreen;
  selectedGameId?: string;
  inGame?: boolean;
  playGuard?: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function screenToUrl(screen: WizardScreen, gameId: string): string {
  if (screen.kind === 'identity') {
    if (screen.pendingRoomCode) {
      return `/room/${encodeURIComponent(screen.pendingRoomCode)}`;
    }
    return screen.returnScreen ? '/profile' : '/';
  }
  if (screen.kind === 'room-entry') {
    return '/online';
  }
  if (screen.kind === 'setup') {
    if (screen.playMode === 'room' && screen.roomCode) {
      return `/room/${encodeURIComponent(screen.roomCode)}`;
    }
    if (screen.step === 'game') {
      return '/local';
    }
    return `/games/${encodeURIComponent(gameId)}/${screen.step}`;
  }
  return '/';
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
  const gameStepMatch = path.match(/^\/games\/([A-Za-z0-9_-]+)(?:\/(options|players))?$/i);
  if (gameStepMatch && getGameManifest(gameStepMatch[1])) {
    if (!confirmed) return { kind: 'identity', afterConfirm: 'mode' };
    const step: RoomLobbyStep = gameStepMatch[2] === 'players' ? 'players' : 'options';
    return { kind: 'setup', playMode: 'local', step };
  }
  if (path === '/local') {
    return confirmed
      ? { kind: 'setup', playMode: 'local', step: 'game' }
      : { kind: 'identity', afterConfirm: 'mode' };
  }
  if (path === '/online') {
    return confirmed
      ? { kind: 'room-entry' }
      : { kind: 'identity', afterConfirm: 'mode' };
  }
  if (path === '/profile') {
    return { kind: 'identity', afterConfirm: 'mode', returnScreen: { kind: 'mode' } };
  }
  return confirmed ? { kind: 'mode' } : { kind: 'identity', afterConfirm: 'mode' };
}

function createNeutralDefaultPlayers(
  localName: string,
  localPeerId?: string,
  localClientId?: string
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
      ownerClientId: localClientId,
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

function stripOwnerPeerIds(slots: UniversalPlayerSlot[]): UniversalPlayerSlot[] {
  return slots.map((s) => ({ ...s, ownerPeerId: undefined, ownerClientId: undefined }));
}

function withLocalPlayerIdsForPeer(
  record: UniversalSaveRecord,
  peerId: string,
  clientId?: string
): UniversalSaveRecord {
  if (record.mode !== 'webrtc') return record;
  const localPlayerIds = record.playersConfig
    .map((p, idx) => {
      if (p.isAI) return -1;
      if (p.ownerPeerId === peerId) return idx;
      if (!p.ownerPeerId && clientId && p.ownerClientId === clientId) return idx;
      return -1;
    })
    .filter((idx) => idx !== -1);
  return {
    ...record,
    localPlayerIds,
  };
}

function rebindActiveSaveSeats(
  currSave: UniversalSaveRecord,
  localPeer: { peerId: string; clientId?: string; playerName: string },
  peers: ConnectedPeerInfo[]
): { changed: boolean; updatedSave: UniversalSaveRecord } {
  const onlinePeerIds = new Set<string>([
    localPeer.peerId,
    ...peers.map((c) => c.peerId),
  ]);
  const takenPeerIds = new Set<string>();
  for (const p of currSave.playersConfig) {
    if (!p.isAI && p.ownerPeerId && onlinePeerIds.has(p.ownerPeerId)) {
      takenPeerIds.add(p.ownerPeerId);
    }
  }

  let changed = false;
  const nextPlayers = currSave.playersConfig.map((p) => {
    if (p.isAI) return p;
    if (p.ownerPeerId && onlinePeerIds.has(p.ownerPeerId)) return p;

    let matched = p.ownerClientId
      ? peers.find((c) => !takenPeerIds.has(c.peerId) && c.clientId === p.ownerClientId)
      : undefined;

    if (!matched) {
      const normSlotName = p.name.trim().toLowerCase();
      if (normSlotName) {
        matched = peers.find(
          (c) =>
            !takenPeerIds.has(c.peerId) &&
            c.playerName.trim().toLowerCase() === normSlotName
        );
      }
    }

    if (!matched) return p;

    takenPeerIds.add(matched.peerId);
    changed = true;
    return {
      ...p,
      ownerPeerId: matched.peerId,
      ownerClientId: matched.clientId ?? p.ownerClientId,
      name: matched.playerName || p.name,
    };
  });

  if (!changed) {
    return { changed: false, updatedSave: currSave };
  }

  const updatedSave = withLocalPlayerIdsForPeer(
    {
      ...currSave,
      updatedAt: Date.now(),
      playersConfig: nextPlayers,
    },
    localPeer.peerId,
    localPeer.clientId
  );
  return { changed: true, updatedSave };
}

export const App: React.FC = () => {
  const { preference: themePreference, resolvedTheme, setPreference: setThemePreference } =
    usePlatformTheme();
  const i18nState = usePlatformLocaleState();
  const localeDict = PLATFORM_MESSAGES[i18nState.locale] ?? PLATFORM_MESSAGES.en;
  const tp = (
    key: keyof typeof PLATFORM_MESSAGES.en,
    params?: Record<string, string | number>
  ) => interpolate(localeDict[key] ?? PLATFORM_MESSAGES.en[key], params);

  const [profile, setProfile] = useState<UserProfile>(() => authProvider.getProfile());
  const [screen, setScreen] = useState<WizardScreen>(() => parseInitialScreen());

  const [saves, setSaves] = useState<UniversalSaveRecord[]>([]);
  const [recentRooms, setRecentRooms] = useState<RoomHistoryEntry[]>([]);

  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const [connectedPeers, setConnectedPeers] = useState<ConnectedPeerInfo[]>([]);
  const [hostPeerId, setHostPeerId] = useState<string>('');
  const [rollbackProposal, setRollbackProposal] = useState<RollbackProposal | null>(null);

  const defaultGame = ACTIVE_GAME_MANIFESTS[0]?.id || '';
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
  const savedPlayersByGameRef = useRef<Record<string, UniversalPlayerSlot[]>>({});
  const [aiPresetsByGame, setAiPresetsByGame] = useState<Record<string, GameAIPreset[]>>({});

  // Active running game session & modals
  const [activeSave, setActiveSave] = useState<UniversalSaveRecord | null>(null);
  const [showSaveManager, setShowSaveManager] = useState(false);
  const [showQuickSettings, setShowQuickSettings] = useState(false);
  const [showIdentityModal, setShowIdentityModal] = useState(false);
  const [sfxOn, setSfxOn] = useState(() => soundManager.isSfxEnabled());
  const [musicOn, setMusicOn] = useState(() => soundManager.isMusicEnabled());
  const [navDirection, setNavDirection] = useState<'forward' | 'back'>('forward');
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
    clientPos?: { x: number; y: number };
    nonce: number;
  } | null>(null);

  const roomAreaRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const voluntarySpectatorsRef = useRef<Set<string>>(new Set());
  const connectedPeersRef = useRef<ConnectedPeerInfo[]>([]);
  connectedPeersRef.current = connectedPeers;
  const seatActionHandlerRef = useRef<(peerId: string, action: GuestSeatAction) => void>(() => { });
  const gameBridgeRef = useRef<ActiveGameBridge | null>(null);
  const activeSaveRef = useRef(activeSave);
  activeSaveRef.current = activeSave;
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const selectedGameIdRef = useRef(selectedGameId);
  selectedGameIdRef.current = selectedGameId;
  const historyDepthRef = useRef(0);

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
    void Promise.all(
      ACTIVE_GAME_MANIFESTS.map(async (manifest) => ({
        gameId: manifest.id,
        prefs: await saveRepository.loadGamePreferences<{
          players?: UniversalPlayerSlot[];
          config?: unknown;
        }>(manifest.id),
      }))
    ).then((entries) => {
      const loadedConfigs: Record<string, unknown> = {};
      for (const { gameId, prefs } of entries) {
        if (prefs?.config !== undefined) {
          loadedConfigs[gameId] = prefs.config;
        }
        if (prefs?.players && prefs.players.length >= 2) {
          savedPlayersByGameRef.current[gameId] = stripOwnerPeerIds(prefs.players);
        }
      }
      if (Object.keys(loadedConfigs).length > 0) {
        setGameConfigs((prev) => {
          const next = { ...prev };
          for (const [gid, cfg] of Object.entries(loadedConfigs)) {
            if (next[gid] === undefined) {
              next[gid] = cfg;
            }
          }
          return next;
        });
      }
      const activeId = selectedGameIdRef.current;
      const activePlayers = savedPlayersByGameRef.current[activeId];
      const currScr = screenRef.current;
      const inRoom = currScr.kind === 'setup' && currScr.playMode === 'room';
      if (!inRoom && activePlayers && activePlayers.length >= 2) {
        setPlayers(
          activePlayers.map((p, idx) =>
            idx === 0 && !p.isAI ? { ...p, name: profile.displayName } : p
          )
        );
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultGame, refreshPersistence]);

  // Preload selected game's theme CSS so Options/Players transitions never flash
  useEffect(() => {
    void getGameModule(selectedGameId)?.loadStyle?.();
  }, [selectedGameId]);

  // Sync background music track to the active game, game setup, or platform main menu
  const inGameSetup =
    screen.kind === 'setup' && (screen.step === 'options' || screen.step === 'players');
  const activeMusicUrl = activeSave
    ? (getGameManifest(activeSave.gameId)?.musicUrl ?? null)
    : inGameSetup
      ? (getGameManifest(selectedGameId)?.musicUrl ?? null)
      : PLATFORM_MENU_MUSIC_URL;
  useEffect(() => {
    soundManager.setMusicTrack(activeMusicUrl);
  }, [activeMusicUrl]);

  // Lazy load active game's AI presets ONLY when stepping into game Options/Players
  useEffect(() => {
    const inGameSetupStep =
      screen.kind === 'setup' && (screen.step === 'options' || screen.step === 'players');
    if (!inGameSetupStep || aiPresetsByGame[selectedGameId]) {
      return;
    }
    const loader = getGameModule(selectedGameId)?.loadAIPresets;
    if (!loader) return;
    let cancelled = false;
    void loader().then((mapped) => {
      if (cancelled) return;
      setAiPresetsByGame((prev) => ({ ...prev, [selectedGameId]: mapped }));
    });
    return () => {
      cancelled = true;
    };
  }, [screen, selectedGameId, aiPresetsByGame]);

  // Capture PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Install global UI sounds + Keyboard Arrow & Gamepad spatial navigation
  useEffect(() => {
    const cleanupAudio = installGlobalUiSoundListeners();
    const cleanupNav = installSpatialAndGamepadNavigation();
    return () => {
      cleanupAudio();
      cleanupNav();
    };
  }, []);

  // Auto-focus primary CTA or first card after screen/modal transitions in keyboard/gamepad mode
  useEffect(() => {
    const raf1 = window.requestAnimationFrame(() => {
      focusInitialElementIfKeyboardOrGamepad();
    });
    const timer = window.setTimeout(() => {
      focusInitialElementIfKeyboardOrGamepad();
    }, 90);
    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(timer);
    };
  }, [
    screen,
    selectedGameId,
    activeSave?.id,
    showQuickSettings,
    showSaveManager,
    showIdentityModal,
    autosaveConflict,
  ]);

  // Prune expired reactions based on dynamic text-length lifetime (>= 5s)
  useEffect(() => {
    if (reactions.length === 0) return undefined;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setReactions((prev) =>
        prev.filter((r) => now - r.createdAt < getReactionDurationMs(r) + 150)
      );
    }, 300);
    return () => window.clearInterval(timer);
  }, [reactions.length]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    };
  }, []);

  const pushGameHistoryEntry = useCallback(
    (gameId: string) => {
      playNavForward();
      try {
        const replacingGuard = consumeDialogGuardForNavigation();
        historyDepthRef.current += 1;
        const stateObj: PlayHistoryState = {
          playScreen: screenRef.current,
          selectedGameId: gameId,
          inGame: true,
        };
        const url = screenToUrl(screenRef.current, gameId);
        if (replacingGuard) {
          window.history.replaceState(stateObj, '', url);
        } else {
          window.history.pushState(stateObj, '', url);
        }
      } catch {
        // ignore
      }
    },
    []
  );

  const handleToggleSfx = useCallback(() => {
    const wasOn = soundManager.isSfxEnabled();
    if (wasOn) {
      playToggleOff();
      setSfxOn(soundManager.toggleSfx());
    } else {
      const next = soundManager.toggleSfx();
      setSfxOn(next);
      if (next) playToggleOn();
    }
  }, []);

  const handleToggleMusic = useCallback(() => {
    const next = soundManager.toggleMusic();
    setMusicOn(next);
    if (next) {
      playToggleOn();
    } else {
      playToggleOff();
    }
  }, []);

  const handleInstallPwa = useCallback(() => {
    if (!deferredInstallPrompt) return;
    void deferredInstallPrompt.prompt();
    setDeferredInstallPrompt(null);
  }, [deferredInstallPrompt]);

  const navigateScreen = useCallback(
    (
      next: WizardScreen,
      gameId?: string,
      replace = false,
      navSound: 'forward' | 'back' | 'none' = 'forward'
    ) => {
      if (navSound === 'forward') {
        playNavForward();
      } else if (navSound === 'back') {
        playNavBack();
      }
      const targetGameId = gameId ?? selectedGameIdRef.current;
      const url = screenToUrl(next, targetGameId);
      const stateObj: PlayHistoryState = {
        playScreen: next,
        selectedGameId: targetGameId,
        inGame: false,
      };
      const replacingGuard = consumeDialogGuardForNavigation();
      setNavDirection(navSound === 'back' ? 'back' : 'forward');
      setRoomPickMode(false);
      setScreen(next);
      try {
        if (replace) {
          window.history.replaceState(stateObj, '', url);
        } else if (replacingGuard) {
          historyDepthRef.current += 1;
          window.history.replaceState(stateObj, '', url);
        } else {
          historyDepthRef.current += 1;
          window.history.pushState(stateObj, '', url);
        }
      } catch {
        // ignore
      }
    },
    []
  );

  const goBackOrNavigate = useCallback(
    (fallback: WizardScreen, gameId?: string) => {
      setNavDirection('back');
      if (historyDepthRef.current > 0) {
        window.history.back();
        return;
      }
      navigateScreen(fallback, gameId, true, 'back');
    },
    [navigateScreen]
  );

  // Stamp initial history entry on mount so Back returns to it cleanly
  useEffect(() => {
    try {
      const currState = window.history.state as PlayHistoryState | null;
      if (!currState?.playScreen) {
        window.history.replaceState(
          {
            playScreen: screenRef.current,
            selectedGameId: selectedGameIdRef.current,
            inGame: false,
          } satisfies PlayHistoryState,
          '',
          screenToUrl(screenRef.current, selectedGameIdRef.current)
        );
      }
    } catch {
      // ignore
    }
  }, []);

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
        setHostPeerId(mpManagerRef.current?.getHostPeerId() ?? state.hostPeerId);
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
        if (state.inGame && !activeSaveRef.current) {
          mpManagerRef.current?.requestSessionSync('*');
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
        const localPeerId = mpManagerRef.current?.localPeer.peerId || '';
        const localClientId = mpManagerRef.current?.localPeer.clientId;
        const normalized = withLocalPlayerIdsForPeer(remoteSave, localPeerId, localClientId);
        void saveRepository.putSave(normalized).then(refreshPersistence);
        if (!activeSaveRef.current) {
          pushGameHistoryEntry(normalized.gameId);
        }
        setSelectedGameId(normalized.gameId);
        setActiveSave(normalized);
        mpManagerRef.current?.setActiveSessionMeta(
          normalized.id,
          normalized.moveHistory.length
        );
      },
      onMoveReceived: (sessionId, move) => {
        gameBridgeRef.current?.onMoveReceived(sessionId, move);
      },
      onSyncRequested: (sessionId) => {
        const currSave = activeSaveRef.current;
        const mgr = mpManagerRef.current;
        if (
          currSave &&
          currSave.mode === 'webrtc' &&
          mgr &&
          mgr.isLocalPeerHost() &&
          (sessionId === '*' || sessionId === currSave.id)
        ) {
          const { changed, updatedSave } = rebindActiveSaveSeats(
            currSave,
            mgr.localPeer,
            mgr.getConnectedPeers()
          );
          if (changed) {
            activeSaveRef.current = updatedSave;
            setActiveSave(updatedSave);
            void saveRepository.putSave(updatedSave).then(refreshPersistence);
          }
          mgr.sendSyncResponse(updatedSave);
          return;
        }
        gameBridgeRef.current?.onSyncRequested(sessionId);
      },
      onSyncResponseReceived: (remoteSession) => {
        const localPeerId = mpManagerRef.current?.localPeer.peerId || '';
        const localClientId = mpManagerRef.current?.localPeer.clientId;
        const normalized = withLocalPlayerIdsForPeer(remoteSession, localPeerId, localClientId);

        if (gameBridgeRef.current && activeSaveRef.current?.id === normalized.id) {
          gameBridgeRef.current.onSyncResponseReceived(normalized);
          return;
        }

        const currRoom = mpManagerRef.current?.roomCode;
        if (
          normalized.mode === 'webrtc' &&
          currRoom &&
          (!normalized.roomCode || normalized.roomCode.toUpperCase() === currRoom.toUpperCase())
        ) {
          void saveRepository.putSave(normalized).then(refreshPersistence);
          setSelectedGameId(normalized.gameId);
          if (!activeSaveRef.current) {
            pushGameHistoryEntry(normalized.gameId);
          }
          setActiveSave(normalized);
          mpManagerRef.current?.setActiveSessionMeta(
            normalized.id,
            normalized.moveHistory.length
          );
        }
      },
      onRollbackProposalUpdated: (prop) => {
        setRollbackProposal(prop);
      },
      onRollbackExecuted: (targetMoveCount) => {
        gameBridgeRef.current?.onRollbackExecuted(targetMoveCount);
      },
      onReactionReceived: (reaction) => {
        soundManager.playReactionPop();
        setReactions((prev) => [...prev.slice(-18), { ...reaction, createdAt: Date.now() }]);
      },
      onGuestSeatAction: (peerId, action) => {
        seatActionHandlerRef.current(peerId, action);
      },
    });
  }
  const mpManager = mpManagerRef.current;

  // Browser Back / Forward navigation listener
  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      if (handleDialogPopState()) {
        return;
      }

      if (activeSaveRef.current && gameBridgeRef.current?.handleBackNavigation?.()) {
        return;
      }

      const st = (event.state as PlayHistoryState | null) ?? null;
      if (st?.playGuard && !st.playScreen && historyDepthRef.current > 0) {
        window.history.back();
        return;
      }

      if (historyDepthRef.current > 0) {
        historyDepthRef.current -= 1;
      }

      playNavBack();
      setNavDirection('back');
      setShowSaveManager(false);
      setShowQuickSettings(false);
      setShowIdentityModal(false);
      setAutosaveConflict(null);
      setRoomPickMode(false);

      const targetScreen = st?.playScreen ?? parseInitialScreen();
      if (st?.selectedGameId && getGameManifest(st.selectedGameId)) {
        setSelectedGameId(st.selectedGameId);
      }

      if (
        targetScreen.kind === 'setup' &&
        targetScreen.playMode === 'room' &&
        targetScreen.roomCode
      ) {
        if (mpManager.roomCode !== targetScreen.roomCode) {
          mpManager.joinRoom(targetScreen.roomCode);
        }
      } else if (mpManager.roomCode) {
        mpManager.leaveRoom();
      }

      if (!st?.inGame && activeSaveRef.current) {
        setActiveSave(null);
      }

      setScreen(targetScreen);
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [mpManager]);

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
  const isHost = !inRoomSetup || hostPeerId === mpManager.localPeer.peerId;

  // Host auto-assigns local host and joined peers into open slots
  useEffect(() => {
    if (!inRoomSetup || !isHost || activeSave) return;
    const manifest = getGameManifest(selectedGameId) || ACTIVE_GAME_MANIFESTS[0];
    const activePeerIds = new Set<string>([
      mpManager.localPeer.peerId,
      ...connectedPeers.map((c) => c.peerId),
    ]);
    for (const vid of Array.from(voluntarySpectatorsRef.current)) {
      if (!activePeerIds.has(vid)) {
        voluntarySpectatorsRef.current.delete(vid);
      }
    }

    const orderedPeers = [
      {
        peerId: mpManager.localPeer.peerId,
        clientId: mpManager.localPeer.clientId,
        playerName: mpManager.localPeer.playerName,
      },
      ...connectedPeers.map((c) => ({
        peerId: c.peerId,
        clientId: c.clientId,
        playerName: c.playerName,
      })),
    ];

    setPlayers((prev) => {
      let changed = false;
      const next = prev.slice(0, manifest.maxPlayers).map((p, idx) => {
        if (!p.isAI && p.ownerPeerId) {
          if (!activePeerIds.has(p.ownerPeerId)) {
            changed = true;
            return {
              ...p,
              ownerPeerId: undefined,
              name: tp('players.seatFallback', { num: idx + 1 }),
            };
          }
          if (p.ownerPeerId === mpManager.localPeer.peerId) {
            const nextClientId = mpManager.localPeer.clientId ?? p.ownerClientId;
            if (p.name !== mpManager.localPeer.playerName || p.ownerClientId !== nextClientId) {
              changed = true;
              return { ...p, name: mpManager.localPeer.playerName, ownerClientId: nextClientId };
            }
            return p;
          }
          const matched = connectedPeers.find((cp) => cp.peerId === p.ownerPeerId);
          if (matched) {
            const nextClientId = matched.clientId ?? p.ownerClientId;
            if (
              (matched.playerName && matched.playerName !== p.name) ||
              p.ownerClientId !== nextClientId
            ) {
              changed = true;
              return {
                ...p,
                name: matched.playerName || p.name,
                ownerClientId: nextClientId,
              };
            }
          }
        }
        return p;
      });

      for (const peer of orderedPeers) {
        if (voluntarySpectatorsRef.current.has(peer.peerId)) continue;
        const alreadySeated = next.some((p) => !p.isAI && p.ownerPeerId === peer.peerId);
        if (alreadySeated) continue;

        const openHuman = next.findIndex((p) => !p.isAI && !p.ownerPeerId);
        if (openHuman !== -1) {
          next[openHuman] = {
            ...next[openHuman],
            name: peer.playerName || `Player ${openHuman + 1}`,
            ownerPeerId: peer.peerId,
            ownerClientId: peer.clientId,
          };
          changed = true;
        } else if (peer.peerId === mpManager.localPeer.peerId && next[0]?.isAI) {
          next[0] = {
            ...next[0],
            isAI: false,
            name: peer.playerName || 'Player 1',
            ownerPeerId: peer.peerId,
            ownerClientId: peer.clientId,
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
            ownerClientId: peer.clientId,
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
            ownerClientId: peer.clientId,
          });
          changed = true;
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
    mpManager.localPeer.clientId,
    mpManager.localPeer.playerName,
  ]);

  // Host automatically rebinds seats in an active online match when a reconnecting mobile peer gets a new peerId
  useEffect(() => {
    const currSave = activeSaveRef.current;
    if (!inRoomSetup || !isHost || !currSave || currSave.mode !== 'webrtc') return;

    const { changed, updatedSave } = rebindActiveSaveSeats(
      currSave,
      mpManager.localPeer,
      connectedPeers
    );
    if (!changed) return;

    activeSaveRef.current = updatedSave;
    setActiveSave(updatedSave);
    void saveRepository.putSave(updatedSave).then(refreshPersistence);
    mpManager.sendSyncResponse(updatedSave);
  }, [
    inRoomSetup,
    isHost,
    connectedPeers,
    activeSave?.id,
    mpManager,
    refreshPersistence,
  ]);

  seatActionHandlerRef.current = (peerId, action) => {
    if (!inRoomSetup || !isHost) return;
    const currActive = activeSaveRef.current;
    if (currActive) {
      if (currActive.mode === 'webrtc' && action.kind === 'join-seat') {
        const { changed, updatedSave } = rebindActiveSaveSeats(
          currActive,
          mpManager.localPeer,
          connectedPeersRef.current
        );
        if (changed) {
          activeSaveRef.current = updatedSave;
          setActiveSave(updatedSave);
          void saveRepository.putSave(updatedSave).then(refreshPersistence);
        }
        mpManager.sendSyncResponse(updatedSave);
      }
      return;
    }
    const manifest = getGameManifest(selectedGameId) || ACTIVE_GAME_MANIFESTS[0];
    const matchedPeer = connectedPeersRef.current.find((c) => c.peerId === peerId);
    const peerName =
      peerId === mpManager.localPeer.peerId
        ? mpManager.localPeer.playerName
        : matchedPeer?.playerName || 'Player';
    const peerClientId =
      peerId === mpManager.localPeer.peerId
        ? mpManager.localPeer.clientId
        : matchedPeer?.clientId;

    if (action.kind === 'pick-color') {
      if (!PLATFORM_ALL_COLORS.includes(action.color)) return;
      setPlayers((prev) => {
        const seatIdx = prev.findIndex((p) => !p.isAI && p.ownerPeerId === peerId);
        if (seatIdx === -1) return prev;
        const colorTaken = prev.some((p, idx) => idx !== seatIdx && p.color === action.color);
        if (colorTaken || prev[seatIdx].color === action.color) return prev;
        return prev.map((p, idx) => (idx === seatIdx ? { ...p, color: action.color } : p));
      });
      return;
    }

    if (action.kind === 'spectate') {
      voluntarySpectatorsRef.current.add(peerId);
      setPlayers((prev) => {
        const seatIdx = prev.findIndex((p) => !p.isAI && p.ownerPeerId === peerId);
        if (seatIdx === -1) return prev;
        if (prev.length > manifest.minPlayers) {
          return prev.filter((_, idx) => idx !== seatIdx);
        }
        return prev.map((p, idx) =>
          idx === seatIdx
            ? {
              ...p,
              ownerPeerId: undefined,
              name: tp('players.seatFallback', { num: idx + 1 }),
            }
            : p
        );
      });
      return;
    }

    if (action.kind === 'join-seat') {
      voluntarySpectatorsRef.current.delete(peerId);
      const onlineIds = new Set<string>([
        mpManager.localPeer.peerId,
        ...connectedPeersRef.current.map((c) => c.peerId),
      ]);
      setPlayers((prev) => {
        if (prev.some((p) => !p.isAI && p.ownerPeerId === peerId)) return prev;
        const openIdx = prev.findIndex(
          (p) => !p.isAI && (!p.ownerPeerId || !onlineIds.has(p.ownerPeerId))
        );
        if (openIdx !== -1) {
          return prev.map((p, idx) =>
            idx === openIdx
              ? { ...p, isAI: false, ownerPeerId: peerId, ownerClientId: peerClientId, name: peerName }
              : p
          );
        }
        if (prev.length < manifest.maxPlayers) {
          const used = new Set(prev.map((x) => x.color));
          const color = PLATFORM_ALL_COLORS.find((c) => !used.has(c)) ?? PLATFORM_ALL_COLORS[0];
          return [
            ...prev,
            {
              name: peerName,
              isAI: false,
              aiPersonalityId: prev.length % 12,
              aiDifficulty: 'medium',
              aggro: 1,
              color,
              portraitId: prev.length % 12,
              ownerPeerId: peerId,
              ownerClientId: peerClientId,
            },
          ];
        }
        let lastAiIdx = -1;
        for (let i = prev.length - 1; i >= 0; i--) {
          if (prev[i].isAI) {
            lastAiIdx = i;
            break;
          }
        }
        if (lastAiIdx !== -1) {
          return prev.map((p, idx) =>
            idx === lastAiIdx
              ? { ...p, isAI: false, ownerPeerId: peerId, ownerClientId: peerClientId, name: peerName }
              : p
          );
        }
        return prev;
      });
    }
  };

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
    voluntarySpectatorsRef.current.clear();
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
    voluntarySpectatorsRef.current.clear();
    if (mpManager.roomCode) {
      mpManager.leaveRoom();
    }
    setActiveSave(null);
    navigateScreen({ kind: 'mode' }, undefined, false, 'back');
  };

  const buildFreshSave = (
    gameId: string,
    mode: 'local' | 'webrtc',
    roomCode: string | null,
    slots: UniversalPlayerSlot[],
    overrideConfig?: unknown
  ): UniversalSaveRecord => {
    mpManager.regenerateLocalSeed();
    const peerSeeds =
      mode === 'webrtc' ? mpManager.getAllPeerSeeds() : [{ ...mpManager.localPeer }];
    const seed = computeCombinedSeed(peerSeeds);
    const startingPlayerIndex = computeStartingPlayerIndex(seed, slots.length);
    const scopeKey = makeScopeKey(mode, roomCode);
    const manifest = getGameManifest(gameId);
    const cfg = overrideConfig ?? gameConfigs[gameId] ?? manifest?.defaultConfig ?? {};

    const finalizedPlayers =
      mode === 'local'
        ? slots.map((s) => ({ ...s, ownerPeerId: undefined, ownerClientId: undefined }))
        : slots.map((s) => {
          if (s.isAI || !s.ownerPeerId) return s;
          if (s.ownerClientId) return s;
          const matchedClientId =
            s.ownerPeerId === mpManager.localPeer.peerId
              ? mpManager.localPeer.clientId
              : connectedPeersRef.current.find((c) => c.peerId === s.ownerPeerId)?.clientId;
          return matchedClientId ? { ...s, ownerClientId: matchedClientId } : s;
        });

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
    const gameTitle = manifest ? resolveLocalizedText(manifest.title, i18nState.locale) : gameId;
    return {
      id: makeAutosaveId(gameId, scopeKey),
      gameId,
      slotType: 'autosave',
      scopeKey,
      name:
        mode === 'webrtc'
          ? `${gameTitle} (${roomCode})`
          : `${gameTitle} • ${tp('app.localSuffix')}`,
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
      if (!activeSaveRef.current) {
        pushGameHistoryEntry(record.gameId);
      }
      setActiveSave(record);
      mpManager.setActiveSessionMeta(record.id, record.moveHistory.length);
      if (record.mode === 'webrtc') {
        mpManager.broadcastStartGame(record);
      }
      soundManager.play('button');
    },
    [mpManager, pushGameHistoryEntry, refreshPersistence]
  );

  const attemptStartNewGame = async (
    gameId: string,
    mode: 'local' | 'webrtc',
    roomCode: string | null,
    slots: UniversalPlayerSlot[],
    options?: { overrideConfig?: unknown; skipConflictCheck?: boolean }
  ) => {
    const manifest = getGameManifest(gameId);
    const scopeKey = makeScopeKey(mode, roomCode);
    const cfg = options?.overrideConfig ?? gameConfigs[gameId] ?? manifest?.defaultConfig;

    if (mode === 'webrtc') {
      const validIds = new Set<string>([
        mpManager.localPeer.peerId,
        ...connectedPeersRef.current.map((c) => c.peerId),
      ]);
      const hasOpenHuman = slots.some(
        (s) => !s.isAI && (!s.ownerPeerId || !validIds.has(s.ownerPeerId))
      );
      if (hasOpenHuman) return;
    }

    const strippedPlayers = stripOwnerPeerIds(slots);
    savedPlayersByGameRef.current[gameId] = strippedPlayers;
    await saveRepository.saveGamePreferences(gameId, {
      players: strippedPlayers,
      config: cfg,
    });

    if (!options?.skipConflictCheck) {
      const existing = await saveRepository.getAutosave(gameId, scopeKey);
      if (existing && !existing.isFinished && existing.moveHistory.length > 0) {
        setAutosaveConflict({
          existingAutosave: existing,
          gameTitle: manifest ? resolveLocalizedText(manifest.title, i18nState.locale) : gameId,
          createNewSave: () => buildFreshSave(gameId, mode, roomCode, slots, cfg),
        });
        return;
      }
    }

    const fresh = buildFreshSave(gameId, mode, roomCode, slots, cfg);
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

  const handleResumeFromAnySave = async (
    saveRecord: UniversalSaveRecord,
    options?: { forceLocal?: boolean }
  ) => {
    setSelectedGameId(saveRecord.gameId);
    if (saveRecord.gameConfig !== undefined) {
      setGameConfigs((prev) => ({
        ...prev,
        [saveRecord.gameId]: saveRecord.gameConfig,
      }));
    }

    if (!inRoomSetup && saveRecord.mode === 'webrtc' && saveRecord.roomCode && !options?.forceLocal) {
      setShowSaveManager(false);
      enterRoom(saveRecord.roomCode);
      return;
    }

    if (inRoomSetup && isHost && activeRoomCode) {
      const conv = convertSaveBetweenModes(saveRecord, 'webrtc', {
        roomCode: activeRoomCode,
        localPeerId: mpManager.localPeer.peerId,
        connectedPeers,
        asAutosave: true,
      });
      if (!conv.ok || !conv.save) {
        alert(conv.error || tp('saves.loadError'));
        return;
      }
      const enrichedSave: UniversalSaveRecord = {
        ...conv.save,
        playersConfig: conv.save.playersConfig.map((p) => {
          if (p.isAI || !p.ownerPeerId) return p;
          const clientId =
            p.ownerPeerId === mpManager.localPeer.peerId
              ? mpManager.localPeer.clientId
              : connectedPeers.find((c) => c.peerId === p.ownerPeerId)?.clientId;
          return clientId ? { ...p, ownerClientId: clientId } : p;
        }),
      };
      setShowSaveManager(false);
      await launchSaveRecord(enrichedSave);
      return;
    }

    if (inRoomSetup && !isHost) {
      return;
    }

    if (saveRecord.mode === 'webrtc') {
      const conv = convertSaveBetweenModes(saveRecord, 'local', { asAutosave: false });
      if (conv.ok && conv.save) {
        setShowSaveManager(false);
        if (!activeSaveRef.current) {
          pushGameHistoryEntry(conv.save.gameId);
        }
        setActiveSave(conv.save);
        return;
      }
    }

    setShowSaveManager(false);
    if (!activeSaveRef.current) {
      pushGameHistoryEntry(saveRecord.gameId);
    }
    setActiveSave(saveRecord);
  };

  const openLobbyReactionAt = (clientX: number, clientY: number) => {
    if (!inRoomSetup || !roomAreaRef.current) return;
    window.getSelection?.()?.removeAllRanges?.();
    const rect = roomAreaRef.current.getBoundingClientRect();
    const anchor = resolveDomReactionAnchor(clientX, clientY, rect);
    setLobbyPickerRequest({
      anchor,
      screenPos: { x: clientX - rect.left, y: clientY - rect.top },
      clientPos: { x: clientX, y: clientY },
      nonce: Date.now(),
    });
  };

  // Active game render
  const renderActiveGame = () => {
    if (!activeSave) return null;
    const gameModule = getGameModule(activeSave.gameId);
    if (!gameModule) return null;
    const GameView = gameModule.LazyGameView;

    const gameTitle = resolveLocalizedText(gameModule.manifest.title, i18nState.locale);

    return (
      <Suspense
        fallback={
          <div
            className={`${gameModule.manifest.themeClass} app-dvh flex items-center justify-center game-text text-lg`}
          >
            {tp('app.loadingGame', { title: gameTitle })}
          </div>
        }
      >
        <GameView
          key={`${activeSave.id}:${activeSave.combinedSeed}:${activeSave.createdAt}`}
          save={activeSave}
          mpManager={mpManager}
          connectedPeersCount={connectedPeers.length}
          isRoomHost={isHost}
          gameBridgeRef={gameBridgeRef}
          onPersistSave={(updated) => {
            setActiveSave(updated);
            if (updated.isFinished) {
              void saveRepository.deleteSave(updated.id).then(refreshPersistence);
            } else {
              void saveRepository.putSave(updated).then(refreshPersistence);
            }
          }}
          onCloneToManualSlot={() => {
            if (activeSave.isFinished) return;
            void saveRepository
              .cloneSaveToManual(activeSave.id)
              .then(() => refreshPersistence());
          }}
          onOpenSaveManager={() => setShowSaveManager(true)}
          onPlayAgain={() => {
            void attemptStartNewGame(
              activeSave.gameId,
              activeSave.mode === 'webrtc' ? 'webrtc' : 'local',
              activeSave.roomCode,
              activeSave.playersConfig,
              {
                overrideConfig: activeSave.gameConfig,
                skipConflictCheck: true,
              }
            );
          }}
          onReturnToRoom={() => {
            if (activeSave.mode === 'webrtc' && isHost) {
              mpManager.broadcastReturnToRoom();
            }
            playNavBack();
            setActiveSave(null);
          }}
          onExitToHome={leaveRoomAndGoHome}
          reactions={reactions}
          onSendReaction={handleSendReaction}
          rollbackProposal={rollbackProposal}
          themePreference={themePreference}
          resolvedTheme={resolvedTheme}
          onChangeTheme={setThemePreference}
          sfxOn={sfxOn}
          onToggleSfx={handleToggleSfx}
          musicOn={musicOn}
          onToggleMusic={handleToggleMusic}
          canInstallPwa={Boolean(deferredInstallPrompt)}
          onInstallPwa={handleInstallPwa}
        />
      </Suspense>
    );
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
  const stepTransitionKey =
    screen.kind === 'setup'
      ? `setup:${screen.playMode}:${screen.step}:${selectedGameId}`
      : screen.kind === 'identity'
        ? `identity:${screen.afterConfirm}:${screen.pendingRoomCode || ''}`
        : screen.kind;

  return (
    <PlatformI18nContext.Provider value={i18nState}>
      <PlatformThemeContext.Provider value={resolvedTheme}>
        {activeSave ? (
          renderActiveGame()
        ) : (
          <div
            className={`app-dvh w-screen overflow-y-auto overflow-x-hidden no-scrollbar flex flex-col relative ${insideGameTheme
              ? selectedManifest.shellThemeClass || selectedManifest.themeClass
              : 'platform-shell'
              }`}
          >
            {/* Cross-fading Layered Backdrops for Smooth Platform <-> Game Transitions */}
            <div
              aria-hidden="true"
              className={`fixed inset-0 pointer-events-none platform-shell-backdrop transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${insideGameTheme ? 'opacity-0 scale-[1.02]' : 'opacity-100 scale-100'
                }`}
            >
              <RadialWovenBackground theme={resolvedTheme} />
            </div>

            {selectedManifest.backdropClass && (
              <div
                aria-hidden="true"
                className={`fixed inset-0 pointer-events-none ${selectedManifest.backdropClass} transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${insideGameTheme ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.03]'
                  }`}
              />
            )}

            {/* Persistent Top Bar */}
            <PlatformTopBar
              profile={profile}
              currentStep={breadcrumbKey}
              inRoom={inRoomSetup}
              roomCode={activeRoomCode}
              onGoHome={leaveRoomAndGoHome}
              onEditIdentity={() => setShowIdentityModal(true)}
              onOpenQuickSettings={() => setShowQuickSettings(true)}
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
                const target = e.target instanceof Element ? e.target : null;
                if (target?.closest('input, textarea, select')) return;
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
              onTouchCancel={() => {
                if (longPressTimerRef.current !== null) {
                  window.clearTimeout(longPressTimerRef.current);
                  longPressTimerRef.current = null;
                }
              }}
              className={`relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 py-6 flex flex-col gap-5 ${inRoomSetup ? 'no-touch-select' : ''
                }`}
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

              <div
                key={stepTransitionKey}
                className={`${navDirection === 'back' ? 'play-step-back' : 'play-step-forward'
                  } flex-1 flex flex-col`}
              >
                {/* Step 1: Identity */}
                {screen.kind === 'identity' && (
                  <IdentityStep
                    initialName={profile.displayName}
                    pendingRoomCode={screen.pendingRoomCode}
                    onBack={
                      screen.returnScreen
                        ? () => goBackOrNavigate(screen.returnScreen!)
                        : undefined
                    }
                    onSubmitName={(name) => {
                      handleUpdatePlayerName(name);
                      if (screen.returnScreen) {
                        goBackOrNavigate(screen.returnScreen);
                      } else if (screen.afterConfirm === 'room' && screen.pendingRoomCode) {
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
                    totalSavesCount={saves.length}
                    onChooseLocal={() =>
                      navigateScreen({ kind: 'setup', playMode: 'local', step: 'game' })
                    }
                    onChooseOnline={() => navigateScreen({ kind: 'room-entry' })}
                    onResumeSave={(s) => void handleResumeFromAnySave(s)}
                    onDeleteSave={(id) =>
                      void saveRepository.deleteSave(id).then(refreshPersistence)
                    }
                    onOpenSaveManager={() => setShowSaveManager(true)}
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
                    onBack={() => goBackOrNavigate({ kind: 'mode' })}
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
                      if (screen.playMode === 'local') {
                        const savedPlayers = savedPlayersByGameRef.current[gid];
                        if (savedPlayers && savedPlayers.length >= (m?.minPlayers ?? 2)) {
                          const clamped = m ? savedPlayers.slice(0, m.maxPlayers) : savedPlayers;
                          setPlayers(
                            clamped.map((p, idx) =>
                              idx === 0 && !p.isAI ? { ...p, name: profile.displayName } : p
                            )
                          );
                        } else if (m && players.length > m.maxPlayers) {
                          setPlayers((prev) => prev.slice(0, m.maxPlayers));
                        }
                      } else if (m && players.length > m.maxPlayers) {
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
                        ? () => goBackOrNavigate({ kind: 'mode' })
                        : () => {
                          voluntarySpectatorsRef.current.clear();
                          if (mpManager.roomCode) {
                            mpManager.leaveRoom();
                          }
                          setActiveSave(null);
                          goBackOrNavigate({ kind: 'room-entry' });
                        }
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
                      const strippedPlayers = stripOwnerPeerIds(players);
                      savedPlayersByGameRef.current[selectedGameId] = strippedPlayers;
                      void saveRepository.saveGamePreferences(selectedGameId, {
                        players: strippedPlayers,
                        config: cfg,
                      });
                    }}
                    isHost={isHost}
                    onBack={() =>
                      goBackOrNavigate({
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
                      const SetupOptions = getGameModule(gameId)?.LazySetupOptions;
                      if (!SetupOptions) return null;
                      return (
                        <Suspense
                          fallback={
                            <div className="text-sm game-text-muted">{tp('options.loading')}</div>
                          }
                        >
                          <SetupOptions
                            config={config}
                            onChangeConfig={(c) => onChangeConfig(c)}
                            readOnly={readOnly}
                          />
                        </Suspense>
                      );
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
                      const enriched = inRoomSetup
                        ? next.map((p) => {
                          if (p.isAI || !p.ownerPeerId) {
                            return { ...p, ownerPeerId: undefined, ownerClientId: undefined };
                          }
                          const clientId =
                            p.ownerPeerId === mpManager.localPeer.peerId
                              ? mpManager.localPeer.clientId
                              : connectedPeers.find((c) => c.peerId === p.ownerPeerId)?.clientId;
                          return {
                            ...p,
                            ownerClientId: clientId ?? p.ownerClientId,
                          };
                        })
                        : next;
                      if (inRoomSetup) {
                        const prevAssigned = new Set(
                          players.filter((p) => !p.isAI && p.ownerPeerId).map((p) => p.ownerPeerId as string)
                        );
                        const nextAssigned = new Set(
                          enriched.filter((p) => !p.isAI && p.ownerPeerId).map((p) => p.ownerPeerId as string)
                        );
                        for (const pid of prevAssigned) {
                          if (!nextAssigned.has(pid)) {
                            voluntarySpectatorsRef.current.add(pid);
                          }
                        }
                        for (const pid of nextAssigned) {
                          voluntarySpectatorsRef.current.delete(pid);
                        }
                      }
                      const stripped = stripOwnerPeerIds(enriched);
                      savedPlayersByGameRef.current[selectedGameId] = stripped;
                      setPlayers(enriched);
                      void saveRepository.saveGamePreferences(selectedGameId, {
                        players: stripped,
                        config: gameConfigs[selectedGameId] ?? selectedManifest.defaultConfig,
                      });
                    }}
                    onRequestPickColor={(color) =>
                      mpManager.sendGuestSeatAction({ kind: 'pick-color', color })
                    }
                    onRequestSpectate={() => mpManager.sendGuestSeatAction({ kind: 'spectate' })}
                    onRequestJoinSeat={() => mpManager.sendGuestSeatAction({ kind: 'join-seat' })}
                    aiPresets={aiPresetsByGame[selectedGameId]}
                    autosave={currentAutosave}
                    onResumeAutosave={(s) => void handleResumeFromAnySave(s)}
                    onBack={() =>
                      goBackOrNavigate({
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
              </div>
            </main>
          </div>
        )}

        {/* Unified Quick Settings Modal (Platform Shell & Game Lobby) */}
        {showQuickSettings && !activeSave && (
          <QuickSettingsModal
            title={
              insideGameTheme
                ? tp('settings.gameTitle', {
                  title: resolveLocalizedText(selectedManifest.title, i18nState.locale),
                })
                : tp('settings.title')
            }
            variant={insideGameTheme ? 'game' : 'platform'}
            themePreference={themePreference}
            onChangeTheme={setThemePreference}
            sfxOn={sfxOn}
            onToggleSfx={handleToggleSfx}
            musicOn={musicOn}
            onToggleMusic={handleToggleMusic}
            canInstallPwa={Boolean(deferredInstallPrompt)}
            onInstallPwa={handleInstallPwa}
            savesCount={saves.length}
            onOpenSaveManager={() => setShowSaveManager(true)}
            onClose={() => setShowQuickSettings(false)}
          />
        )}

        {/* Player Identity Edit Modal */}
        {showIdentityModal && !activeSave && (
          <IdentityModal
            variant={insideGameTheme ? 'game' : 'platform'}
            initialName={profile.displayName}
            onSubmitName={(name) => {
              handleUpdatePlayerName(name);
              setShowIdentityModal(false);
            }}
            onClose={() => setShowIdentityModal(false)}
          />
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
            onResumeLocal={(s) => void handleResumeFromAnySave(s, { forceLocal: true })}
            onJoinRoom={(roomCode) => {
              setShowSaveManager(false);
              enterRoom(roomCode);
            }}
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
      </PlatformThemeContext.Provider>
    </PlatformI18nContext.Provider>
  );
};

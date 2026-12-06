import { LocalizedText } from './i18n';

export type GameModeId = 'solo-ai' | 'local' | 'online-room' | 'ranked';

export type GameStatus = 'playable' | 'coming-soon';

export type AIDifficulty = 'low' | 'medium' | 'high';

export type RoomLobbyStep = 'game' | 'options' | 'players';

export interface GameModeDefinition {
  id: GameModeId;
  label: LocalizedText;
  description: LocalizedText;
  enabled: boolean;
  transport: 'local' | 'webrtc' | 'server';
  ranked?: boolean;
}

export interface PeerSeedEntry {
  peerId: string;
  clientId?: string;
  playerName: string;
  seed: string;
}

export interface ConnectedPeerInfo {
  peerId: string;
  clientId?: string;
  playerName: string;
  seed: string;
  connectionState: 'connecting' | 'connected' | 'disconnected';
  via: 'webrtc' | 'sse-room';
  joinedAt?: number;
}

export interface UniversalPlayerSlot {
  name: string;
  isAI: boolean;
  aiPersonalityId: number;
  aiDifficulty: AIDifficulty;
  aggro: number;
  color: number;
  portraitId: number;
  ownerPeerId?: string;
  ownerClientId?: string;
}

export interface UniversalRecordedMove<TAction = unknown> {
  seq: number;
  turnNumber: number;
  playerId: number;
  action: TAction;
  stateHash: string;
}

export type SaveSlotType = 'autosave' | 'manual';

export interface UniversalSaveRecord<TAction = unknown, TConfig = unknown> {
  id: string;
  gameId: string;
  slotType: SaveSlotType;
  /** 'local' for local saves, or 'room:CODE' to isolate autosaves per online room */
  scopeKey: string;
  name: string;
  mode: 'local' | 'webrtc' | 'server';
  roomCode: string | null;
  localPlayerIds: number[];
  playersConfig: UniversalPlayerSlot[];
  gameConfig: TConfig;
  startingPlayerIndex?: number;
  peerSeeds: PeerSeedEntry[];
  combinedSeed: string;
  moveHistory: UniversalRecordedMove<TAction>[];
  isFinished: boolean;
  summaryText: string;
  createdAt: number;
  updatedAt: number;
}

export interface RoomHistoryEntry {
  roomCode: string;
  lastGameId: string | null;
  peerNames: string[];
  updatedAt: number;
}

export type ReactionAnchor =
  | {
      scope: 'lobby-card';
      targetId: string;
      fallbackTargetId?: string;
      contextKey?: 'rules';
      x: number;
      y: number;
    }
  | { scope: 'board-normalized'; x: number; y: number }
  | { scope: 'board-world'; x: number; y: number };

export interface BoardReaction {
  id: string;
  senderPeerId: string;
  senderName: string;
  colorHex: string;
  kind: 'emoji' | 'phrase' | 'text';
  content: string;
  anchor: ReactionAnchor;
  createdAt: number;
}

export interface UserProfile {
  id: string;
  displayName: string;
  isAuthenticated: boolean;
  provider: 'guest' | 'oreki';
  avatarId?: number;
}

export interface AuthProvider {
  getProfile(): UserProfile;
  hasConfirmedName(): boolean;
  updateGuestName(name: string): UserProfile;
  getAuthHeaders(): Record<string, string>;
}

export interface GameManifest<TConfig = unknown> {
  id: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  shortDescription: LocalizedText;
  enabled: boolean;
  status: GameStatus;
  releaseStage: 1 | 2 | 3;
  minPlayers: number;
  maxPlayers: number;
  modes: GameModeDefinition[];
  ratingSupported: boolean;
  boardCoordSpace: 'world' | 'normalized';
  coverImage?: string;
  accentHex: string;
  themeClass: string;
  shellThemeClass?: string;
  backdropClass?: string;
  musicUrl?: string;
  defaultConfig: TConfig;
}

export interface GameAIPreset {
  id: number;
  name: string;
  title: string;
  difficulty: AIDifficulty;
  aggro: number;
  portraitSmall: string;
}

export interface ActiveGameBridge {
  onMoveReceived: (
    sessionId: string,
    move: UniversalRecordedMove<unknown>
  ) => void;
  onSyncRequested: (sessionId: string) => void;
  onSyncResponseReceived: (remoteSave: UniversalSaveRecord<unknown, unknown>) => void;
  onRollbackExecuted: (targetMoveCount: number) => void;
  handleBackNavigation?: () => boolean;
}

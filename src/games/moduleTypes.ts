import React from 'react';
import { PlatformMultiplayerManager, RollbackProposal } from '../platform/MultiplayerSync';
import { ResolvedTheme, ThemePreference } from '../platform/theme';
import {
  ActiveGameBridge,
  BoardReaction,
  GameAIPreset,
  GameManifest,
  ReactionAnchor,
  UniversalSaveRecord,
} from '../platform/types';

export interface GameSetupOptionsProps<TConfig = unknown> {
  config: TConfig;
  onChangeConfig: (next: TConfig) => void;
  readOnly: boolean;
}

export interface UniversalGameViewProps<TAction = unknown, TConfig = unknown> {
  save: UniversalSaveRecord<TAction, TConfig>;
  mpManager: PlatformMultiplayerManager;
  connectedPeersCount: number;
  isRoomHost: boolean;
  gameBridgeRef: React.MutableRefObject<ActiveGameBridge | null>;
  onPersistSave: (updated: UniversalSaveRecord<TAction, TConfig>) => void;
  onCloneToManualSlot: () => void;
  onOpenSaveManager: () => void;
  onPlayAgain: () => void;
  onReturnToRoom: () => void;
  onExitToHome: () => void;
  reactions: BoardReaction[];
  onSendReaction: (
    kind: 'emoji' | 'phrase' | 'text',
    content: string,
    anchor: ReactionAnchor
  ) => void;
  rollbackProposal: RollbackProposal | null;
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  onChangeTheme: (next: ThemePreference) => void;
  sfxOn: boolean;
  onToggleSfx: () => void;
  musicOn: boolean;
  onToggleMusic: () => void;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
}

export interface GameModule<TAction = unknown, TConfig = unknown> {
  manifest: GameManifest<TConfig>;
  Icon: React.FC<{ className?: string }>;
  loadStyle?: () => Promise<unknown>;
  loadAIPresets?: () => Promise<GameAIPreset[]>;
  LazySetupOptions?: React.LazyExoticComponent<React.FC<GameSetupOptionsProps<TConfig>>>;
  LazyGameView: React.LazyExoticComponent<React.FC<UniversalGameViewProps<TAction, TConfig>>>;
}

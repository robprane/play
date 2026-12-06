import React from 'react';
import {
  Download,
  FolderOpen,
  Monitor,
  Moon,
  Music,
  Settings,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ThemePreference } from '../theme';

export interface QuickSettingsModalProps {
  title?: string;
  variant?: 'platform' | 'game';
  themePreference: ThemePreference;
  onChangeTheme: (next: ThemePreference) => void;
  sfxOn: boolean;
  onToggleSfx: () => void;
  musicOn: boolean;
  onToggleMusic: () => void;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
  savesCount?: number;
  onOpenSaveManager?: () => void;
  topSlot?: React.ReactNode;
  children?: React.ReactNode;
  onClose: () => void;
}

const THEME_OPTIONS: {
  id: ThemePreference;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'system', label: 'System', Icon: Monitor },
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
];

export const QuickSettingsModal: React.FC<QuickSettingsModalProps> = ({
  title = 'Quick Settings',
  variant = 'platform',
  themePreference,
  onChangeTheme,
  sfxOn,
  onToggleSfx,
  musicOn,
  onToggleMusic,
  canInstallPwa = false,
  onInstallPwa,
  savesCount = 0,
  onOpenSaveManager,
  topSlot,
  children,
  onClose,
}) => {
  const isGame = variant !== 'platform';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 play-modal-backdrop-enter ${
        isGame ? 'game-modal-backdrop' : 'play-backdrop'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`rounded-2xl sm:rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-5 space-y-4 play-modal-enter ${
          isGame ? 'game-modal' : 'play-glass'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center justify-between gap-3 pb-3 border-b ${
            isGame ? 'game-divider' : 'play-divider'
          }`}
        >
          <h2
            className={`text-xl font-medium flex items-center gap-2 min-w-0 truncate ${
              isGame ? 'game-text' : 'play-text'
            }`}
          >
            <Settings
              className={`w-5 h-5 shrink-0 ${
                isGame ? 'game-accent-text' : 'text-orange-500'
              }`}
            />
            <span className="truncate">{title}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className={`w-24 h-9 rounded-xl text-sm font-medium inline-flex items-center justify-center shrink-0 ${
              isGame ? 'game-control' : 'play-chip'
            }`}
          >
            Close
          </button>
        </div>

        {topSlot}

        {/* Shared Theme Switcher */}
        <div
          className={`rounded-xl p-3.5 space-y-2.5 border ${
            isGame ? 'game-surface' : 'play-surface'
          }`}
        >
          <div
            className={`text-base font-medium ${
              isGame ? 'game-accent-text' : 'play-text'
            }`}
          >
            Appearance
          </div>
          <div role="group" aria-label="Theme" className="grid grid-cols-3 gap-2">
            {THEME_OPTIONS.map(({ id, label, Icon }) => {
              const active = themePreference === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeTheme(id)}
                  aria-pressed={active}
                  className={`h-10 px-2 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    isGame
                      ? active
                        ? 'game-accent-card'
                        : 'game-control'
                      : active
                        ? 'play-gradient-btn border-transparent'
                        : 'play-chip'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Shared Audio Controls */}
        <div
          className={`rounded-xl p-3.5 space-y-2.5 border ${
            isGame ? 'game-surface' : 'play-surface'
          }`}
        >
          <div
            className={`text-base font-medium ${
              isGame ? 'game-accent-text' : 'play-text'
            }`}
          >
            Audio
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleSfx}
              aria-pressed={sfxOn}
              className={`h-10 px-3 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap ${
                isGame
                  ? sfxOn
                    ? 'game-accent-card'
                    : 'game-control game-text-muted'
                  : sfxOn
                    ? 'play-accent-pill'
                    : 'play-chip play-text-muted'
              }`}
            >
              {sfxOn ? (
                <Volume2 className="w-4 h-4 shrink-0" />
              ) : (
                <VolumeX className="w-4 h-4 shrink-0" />
              )}
              <span>SFX: {sfxOn ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMusic}
              aria-pressed={musicOn}
              className={`h-10 px-3 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap ${
                isGame
                  ? musicOn
                    ? 'game-accent-card'
                    : 'game-control game-text-muted'
                  : musicOn
                    ? 'play-accent-pill'
                    : 'play-chip play-text-muted'
              }`}
            >
              <Music className="w-4 h-4 shrink-0" />
              <span>Music: {musicOn ? 'On' : 'Off'}</span>
            </button>
          </div>
        </div>

        {/* Game-Specific Contextual Settings */}
        {children}

        {/* Optional Platform Shortcuts */}
        {canInstallPwa && onInstallPwa && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onInstallPwa();
            }}
            className="w-full h-11 px-4 rounded-xl bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-500/45 text-emerald-600 dark:text-emerald-400 text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Install App</span>
          </button>
        )}

        {!children && savesCount > 0 && onOpenSaveManager && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSaveManager();
            }}
            className={`w-full h-11 px-4 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap tabular-nums ${
              isGame ? 'game-control' : 'play-chip'
            }`}
          >
            <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
            <span>Saved Games ({savesCount})</span>
          </button>
        )}
      </div>
    </div>
  );
};

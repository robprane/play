import React, { useState } from 'react';
import {
  Download,
  FolderOpen,
  Globe,
  Monitor,
  Moon,
  Music,
  Pause,
  Settings,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PlatformMessageKey, SUPPORTED_LOCALES, useI18n } from '../i18n';
import { useDialogBackHandler } from '../dialogBackStack';
import { soundManager } from '../SoundManager';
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
  labelKey: PlatformMessageKey;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'system', labelKey: 'settings.themeSystem', Icon: Monitor },
  { id: 'light', labelKey: 'settings.themeLight', Icon: Sun },
  { id: 'dark', labelKey: 'settings.themeDark', Icon: Moon },
];

export const QuickSettingsModal: React.FC<QuickSettingsModalProps> = ({
  title,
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
  const { locale, setLocale, t } = useI18n();
  const isGame = variant !== 'platform';
  const resolvedTitle = title ?? t('settings.title');
  const [pauseUnfocused, setPauseUnfocused] = useState(() => soundManager.isPauseWhenUnfocused());

  useDialogBackHandler(true, onClose);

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
        aria-label={resolvedTitle}
        data-modal-scroll="true"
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
            <span className="truncate">{resolvedTitle}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className={`min-w-[6rem] px-3 h-9 rounded-xl text-sm font-medium inline-flex items-center justify-center whitespace-nowrap shrink-0 ${
              isGame ? 'game-control' : 'play-chip'
            }`}
          >
            {t('nav.close')}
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
            {t('settings.appearance')}
          </div>
          <div role="group" aria-label={t('settings.appearance')} className="grid grid-cols-3 gap-2">
            {THEME_OPTIONS.map(({ id, labelKey, Icon }) => {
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
                  <span>{t(labelKey)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Shared Language Switcher */}
        <div
          className={`rounded-xl p-3.5 space-y-2.5 border ${
            isGame ? 'game-surface' : 'play-surface'
          }`}
        >
          <div
            className={`text-base font-medium flex items-center gap-2 ${
              isGame ? 'game-accent-text' : 'play-text'
            }`}
          >
            <Globe className="w-4 h-4 shrink-0" />
            <span>{t('settings.language')}</span>
          </div>
          <div role="group" aria-label={t('settings.language')} className="grid grid-cols-2 gap-2">
            {SUPPORTED_LOCALES.map((loc) => {
              const active = locale === loc.id;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => setLocale(loc.id)}
                  aria-pressed={active}
                  className={`h-10 px-3 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                    isGame
                      ? active
                        ? 'game-accent-card'
                        : 'game-control'
                      : active
                        ? 'play-gradient-btn border-transparent'
                        : 'play-chip'
                  }`}
                >
                  <span>{loc.nativeLabel}</span>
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
            {t('settings.audio')}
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
              <span>{t(sfxOn ? 'settings.sfxOn' : 'settings.sfxOff')}</span>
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
              <span>{t(musicOn ? 'settings.musicOn' : 'settings.musicOff')}</span>
            </button>

            <button
              type="button"
              onClick={() => setPauseUnfocused(soundManager.togglePauseWhenUnfocused())}
              aria-pressed={pauseUnfocused}
              className={`col-span-2 h-10 px-3 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap ${
                isGame
                  ? pauseUnfocused
                    ? 'game-accent-card'
                    : 'game-control game-text-muted'
                  : pauseUnfocused
                    ? 'play-accent-pill'
                    : 'play-chip play-text-muted'
              }`}
            >
              <Pause className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {t(pauseUnfocused ? 'settings.pauseUnfocusedOn' : 'settings.pauseUnfocusedOff')}
              </span>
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
            <span>{t('settings.installApp')}</span>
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
            <span>{t('settings.savedGamesCount', { count: savesCount })}</span>
          </button>
        )}
      </div>
    </div>
  );
};

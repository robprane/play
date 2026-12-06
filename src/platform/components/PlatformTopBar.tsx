import React from 'react';
import { Download, FolderOpen, Monitor, Moon, Sun, User } from 'lucide-react';
import { ThemePreference } from '../theme';
import { UserProfile } from '../types';

export type WizardBreadcrumbKey =
  | 'identity'
  | 'mode'
  | 'room-entry'
  | 'game'
  | 'options'
  | 'players';

interface PlatformTopBarProps {
  profile: UserProfile;
  currentStep: WizardBreadcrumbKey;
  inRoom: boolean;
  roomCode?: string | null;
  savesCount: number;
  themePreference: ThemePreference;
  onChangeTheme: (next: ThemePreference) => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onGoHome: () => void;
  onEditIdentity: () => void;
  onOpenSaveManager: () => void;
  insideGameTheme?: boolean;
}

const THEME_OPTIONS: {
  id: ThemePreference;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'system', label: 'System theme', Icon: Monitor },
  { id: 'light', label: 'Light theme', Icon: Sun },
  { id: 'dark', label: 'Dark theme', Icon: Moon },
];

export const PlatformTopBar: React.FC<PlatformTopBarProps> = ({
  profile,
  currentStep,
  inRoom,
  savesCount,
  themePreference,
  onChangeTheme,
  canInstallPwa,
  onInstallPwa,
  onGoHome,
  onEditIdentity,
  onOpenSaveManager,
  insideGameTheme = false,
}) => {
  const steps: { key: WizardBreadcrumbKey; label: string }[] = inRoom
    ? [
        { key: 'game', label: 'Game' },
        { key: 'options', label: 'Options' },
        { key: 'players', label: 'Players' },
      ]
    : [
        { key: 'mode', label: 'Mode' },
        { key: 'game', label: 'Game' },
        { key: 'options', label: 'Options' },
        { key: 'players', label: 'Players' },
      ];

  const activeIdx = steps.findIndex((s) => s.key === currentStep);

  return (
    <header
      className={`w-full z-20 shrink-0 ${
        insideGameTheme
          ? 'bg-stone-950/85 border-b border-amber-700/35 backdrop-blur-md'
          : 'play-header'
      }`}
    >
      <div className="max-w-5xl mx-auto h-16 px-4 grid grid-cols-[auto_1fr_auto] items-center gap-3">
        {/* Left: Circular Woven Radial Brand */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left shrink-0 rounded-full pr-3 py-1 hover:opacity-90"
        >
          <img
            src="/icons/icon.svg?v=3"
            alt="PLAY"
            width={36}
            height={36}
            className="w-9 h-9 shrink-0"
          />
          <span
            className={`text-lg font-medium tracking-wide hidden sm:inline ${
              insideGameTheme ? 'text-white' : 'play-text'
            }`}
          >
            PLAY
          </span>
        </button>

        {/* Center: Step Progress */}
        <nav
          aria-label="Setup steps"
          className="hidden md:flex items-center justify-center gap-1.5 min-w-0"
        >
          {currentStep !== 'identity' &&
            currentStep !== 'room-entry' &&
            steps.map((st, idx) => {
              const isCurrent = idx === activeIdx;
              const isPast = activeIdx > idx;
              return (
                <React.Fragment key={st.key}>
                  <span
                    className={`px-3 py-1 rounded-full text-sm font-medium whitespace-nowrap border ${
                      insideGameTheme
                        ? isCurrent
                          ? 'bg-amber-500/20 border-amber-400/70 text-amber-100'
                          : isPast
                            ? 'bg-stone-900/70 border-stone-700 text-amber-300'
                            : 'bg-transparent border-transparent text-stone-500'
                        : isCurrent
                          ? 'play-accent-pill'
                          : isPast
                            ? 'play-chip play-text-secondary'
                            : 'bg-transparent border-transparent play-text-muted'
                    }`}
                  >
                    {st.label}
                  </span>
                  {idx < steps.length - 1 && (
                    <span className="text-zinc-500 text-sm select-none">/</span>
                  )}
                </React.Fragment>
              );
            })}
        </nav>
        <div className="md:hidden" />

        {/* Right: Theme Segmented Switcher + optional Install + Profile + SINGLE Saves */}
        <div className="flex items-center justify-end gap-2 shrink-0">
          {/* Theme Switcher: System / Light / Dark */}
          {!insideGameTheme && (
            <div
              role="group"
              aria-label="Theme"
              className="play-surface h-9 p-1 rounded-xl inline-flex items-center gap-0.5 shrink-0"
            >
              {THEME_OPTIONS.map(({ id, label, Icon }) => {
                const active = themePreference === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeTheme(id)}
                    title={label}
                    aria-label={label}
                    aria-pressed={active}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      active
                        ? 'play-gradient-btn shadow-sm'
                        : 'play-text-muted hover:opacity-90'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          )}

          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              title="Install App"
              className="h-9 px-3 rounded-xl bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-500/45 text-emerald-500 text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Install</span>
            </button>
          )}

          <button
            type="button"
            onClick={onEditIdentity}
            title="Edit player name"
            className={`h-9 min-w-[6rem] max-w-[9.5rem] px-3 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-1.5 shrink-0 ${
              insideGameTheme
                ? 'bg-white/8 hover:bg-white/14 border border-white/14 text-stone-100'
                : 'play-chip'
            }`}
          >
            <User className="w-4 h-4 text-orange-500 shrink-0" />
            <span className="truncate">{profile.displayName}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSaveManager}
            className={`h-9 min-w-[6.75rem] px-3 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap tabular-nums shrink-0 ${
              insideGameTheme
                ? 'bg-white/10 hover:bg-white/16 border border-white/18 text-white'
                : 'play-chip'
            }`}
          >
            <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
            <span>Saves ({savesCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
};

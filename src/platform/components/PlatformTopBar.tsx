import React from 'react';
import { Download, FolderOpen, User } from 'lucide-react';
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
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onGoHome: () => void;
  onEditIdentity: () => void;
  onOpenSaveManager: () => void;
  /** True when currently viewing a game's own themed setup steps (options/players) */
  insideGameTheme?: boolean;
}

export const PlatformTopBar: React.FC<PlatformTopBarProps> = ({
  profile,
  currentStep,
  inRoom,
  savesCount,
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
      className={`w-full border-b backdrop-blur-md z-20 shrink-0 ${
        insideGameTheme
          ? 'bg-stone-950/85 border-amber-700/35'
          : 'bg-indigo-950/55 border-indigo-300/15'
      }`}
    >
      <div className="max-w-5xl mx-auto h-16 px-4 grid grid-cols-[auto_1fr_auto] items-center gap-3">
        {/* Left: Unified Brand */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left shrink-0 rounded-xl pr-2 py-1 hover:bg-white/5"
        >
          <img
            src="/icons/icon.svg"
            alt="PLAY"
            width={36}
            height={36}
            className="w-9 h-9 rounded-xl shadow-md shrink-0"
          />
          <span className="text-lg font-medium tracking-wide text-white hidden sm:inline">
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
                      isCurrent
                        ? insideGameTheme
                          ? 'bg-amber-500/20 border-amber-400/70 text-amber-100'
                          : 'bg-cyan-400/20 border-cyan-300/60 text-white'
                        : isPast
                          ? insideGameTheme
                            ? 'bg-stone-900/70 border-stone-700 text-amber-300'
                            : 'bg-indigo-900/50 border-indigo-400/30 text-cyan-200'
                          : 'bg-transparent border-transparent text-slate-400'
                    }`}
                  >
                    {st.label}
                  </span>
                  {idx < steps.length - 1 && (
                    <span className="text-slate-500 text-sm select-none">/</span>
                  )}
                </React.Fragment>
              );
            })}
        </nav>
        <div className="md:hidden" />

        {/* Right: Single identity chip + optional Install + SINGLE Saves button */}
        <div className="flex items-center justify-end gap-2 shrink-0">
          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              title="Install App"
              className="h-9 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Install</span>
            </button>
          )}

          <button
            type="button"
            onClick={onEditIdentity}
            title="Edit player name"
            className="h-9 min-w-[6.5rem] max-w-[10rem] px-3 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-slate-100 text-sm font-medium inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <User className="w-4 h-4 text-cyan-300 shrink-0" />
            <span className="truncate">{profile.displayName}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSaveManager}
            className="h-9 min-w-[6.75rem] px-3 rounded-xl bg-white/10 hover:bg-white/16 border border-white/20 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap tabular-nums shrink-0"
          >
            <FolderOpen className="w-4 h-4 text-amber-300 shrink-0" />
            <span>Saves ({savesCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
};

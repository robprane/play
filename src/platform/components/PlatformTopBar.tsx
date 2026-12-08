import React from 'react';
import { Settings, User } from 'lucide-react';
import { useI18n } from '../i18n';
import { UserProfile } from '../types';
import { PlatformLogo } from './PlatformLogo';

export type WizardBreadcrumbKey =
  | 'identity'
  | 'mode'
  | 'room-entry'
  | 'game'
  | 'options'
  | 'players';

interface PlatformTopBarProps {
  profile: UserProfile;
  currentStep?: WizardBreadcrumbKey;
  inRoom?: boolean;
  roomCode?: string | null;
  onGoHome: () => void;
  onEditIdentity: () => void;
  onOpenQuickSettings: () => void;
  insideGameTheme?: boolean;
}

export const PlatformTopBar: React.FC<PlatformTopBarProps> = ({
  profile,
  onGoHome,
  onEditIdentity,
  onOpenQuickSettings,
  insideGameTheme = false,
}) => {
  const { t } = useI18n();
  /*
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
  */

  return (
    <header
      className={`sticky top-0 w-full z-20 shrink-0 transition-[background-color,border-color,color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        insideGameTheme ? 'game-header' : 'play-header'
      }`}
    >
      <div className="max-w-5xl mx-auto h-16 px-4 grid grid-cols-[auto_1fr_auto] items-center gap-3">
        {/* Left: Circular Woven Radial Brand */}
        <button
          type="button"
          onClick={onGoHome}
          aria-label={t('nav.home')}
          title={t('nav.home')}
          className="flex items-center shrink-0 rounded-full p-1 hover:opacity-90"
        >
          <PlatformLogo themed={insideGameTheme} className="w-9 h-9 shrink-0" />
        </button>

        {/* Center: Step Progress (hidden for now)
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
        */}
        <div />

        {/* Right: Profile + Unified Quick Settings Menu */}
        <div className="flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onEditIdentity}
            title={t('nav.editName')}
            className={`h-9 min-w-[5.5rem] max-w-[9.5rem] px-3 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors duration-500 ${
              insideGameTheme ? 'game-control' : 'play-chip'
            }`}
          >
            <User
              className={`w-4 h-4 shrink-0 transition-colors duration-500 ${
                insideGameTheme ? 'game-accent-text' : 'text-orange-500'
              }`}
            />
            <span className="truncate">{profile.displayName}</span>
          </button>

          <button
            type="button"
            data-platform-settings-btn="true"
            onClick={onOpenQuickSettings}
            title={t('nav.quickSettings')}
            aria-label={t('nav.quickSettings')}
            className={`h-9 px-3 sm:px-3.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-500 ${
              insideGameTheme ? 'game-control' : 'play-chip'
            }`}
          >
            <Settings
              className={`w-4 h-4 shrink-0 transition-colors duration-500 ${
                insideGameTheme ? 'game-accent-text' : 'text-orange-500'
              }`}
            />
            <span className="hidden sm:inline">{t('nav.menu')}</span>
          </button>
        </div>
      </div>
    </header>
  );
};

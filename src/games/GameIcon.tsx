import React from 'react';
import { getGameModule } from './registry';

interface GameIconProps {
  gameId: string;
  className?: string;
}

/**
 * Dedicated minimal crisp vector badge for each board game module.
 * Shared across the Game Picker, Save Manager, Room Banner, and Step Headers.
 */
export const GameIcon: React.FC<GameIconProps> = ({ gameId, className = 'w-11 h-11' }) => {
  const ModuleIcon = getGameModule(gameId)?.Icon;
  if (ModuleIcon) {
    return <ModuleIcon className={className} />;
  }

  switch (gameId) {
    case 'mancala':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#3b210e" />
          <rect x="8" y="18" width="48" height="28" rx="14" fill="#78350f" stroke="#f59e0b" strokeWidth="2.5" />
          <circle cx="15" cy="32" r="5" fill="#1c1917" />
          <circle cx="49" cy="32" r="5" fill="#1c1917" />
          <circle cx="26" cy="26" r="3" fill="#38bdf8" />
          <circle cx="38" cy="26" r="3" fill="#f472b6" />
          <circle cx="26" cy="38" r="3" fill="#fde047" />
          <circle cx="38" cy="38" r="3" fill="#4ade80" />
        </svg>
      );

    case 'four-in-a-row':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#0f2942" />
          <rect x="10" y="12" width="44" height="40" rx="8" fill="#0284c7" />
          <circle cx="21" cy="23" r="5.5" fill="#fde047" />
          <circle cx="32" cy="23" r="5.5" fill="#0f2942" />
          <circle cx="43" cy="23" r="5.5" fill="#ef4444" />
          <circle cx="21" cy="39" r="5.5" fill="#ef4444" />
          <circle cx="32" cy="39" r="5.5" fill="#fde047" />
          <circle cx="43" cy="39" r="5.5" fill="#fde047" />
        </svg>
      );

    case 'renegade':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#064e3b" />
          <path d="M32 10v44M10 32h44" stroke="#10b981" strokeOpacity="0.45" strokeWidth="2" />
          <circle cx="22" cy="22" r="8" fill="#f8fafc" />
          <circle cx="42" cy="22" r="8" fill="#0f172a" stroke="#475569" strokeWidth="2" />
          <circle cx="22" cy="42" r="8" fill="#0f172a" stroke="#475569" strokeWidth="2" />
          <circle cx="42" cy="42" r="8" fill="#f8fafc" />
        </svg>
      );

    case 'nine-mens-morris':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#2e1065" />
          <rect x="14" y="14" width="36" height="36" fill="none" stroke="#c4b5fd" strokeWidth="2.5" />
          <rect x="23" y="23" width="18" height="18" fill="none" stroke="#c4b5fd" strokeWidth="2.5" />
          <circle cx="14" cy="14" r="3.5" fill="#f472b6" />
          <circle cx="50" cy="14" r="3.5" fill="#38bdf8" />
          <circle cx="32" cy="23" r="3.5" fill="#fde047" />
        </svg>
      );

    case 'gomoku':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#4c0519" />
          <path d="M16 20h32M16 32h32M16 44h32M20 16v32M32 16v32M44 16v32" stroke="#fda4af" strokeOpacity="0.45" strokeWidth="2" />
          <circle cx="20" cy="20" r="5" fill="#0f172a" />
          <circle cx="32" cy="32" r="5" fill="#ffffff" />
          <circle cx="44" cy="44" r="5" fill="#0f172a" />
        </svg>
      );

    case 'hex':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#083344" />
          <polygon points="32,12 48,21 48,41 32,50 16,41 16,21" fill="#0e7490" stroke="#67e8f9" strokeWidth="3" />
          <polygon points="32,20 40,25 40,37 32,42 24,37 24,25" fill="#f43f5e" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#312e81" />
          <polygon points="24,18 46,32 24,46" fill="#ffffff" />
        </svg>
      );
  }
};

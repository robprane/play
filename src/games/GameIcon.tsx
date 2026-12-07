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

    case 'ultimate-tic-tac-toe':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#1e1b4b" />
          <path d="M25 13v38M39 13v38M13 25h38M13 39h38" stroke="#8b5cf6" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M16 16l6 6M22 16l-6 6" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="32" r="4" fill="none" stroke="#fb7185" strokeWidth="2.5" />
          <path d="M42 42l6 6M48 42l-6 6" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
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

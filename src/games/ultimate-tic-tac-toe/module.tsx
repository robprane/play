import React from 'react';
import { GameModule, GameSetupOptionsProps, UniversalGameViewProps } from '../moduleTypes';
import { ULTIMATE_TTT_MANIFEST, UltimateTTTConfig } from './config';
import { UltimateTTTMoveAction } from './engine/UltimateTTTEngine';
import { UltimateTTTIcon } from './components/UltimateTTTIcon';

export const ULTIMATE_TTT_MODULE: GameModule<UltimateTTTMoveAction, UltimateTTTConfig> = {
  manifest: ULTIMATE_TTT_MANIFEST,
  Icon: UltimateTTTIcon,
  loadStyle: () => import('./style.css'),
  LazySetupOptions: React.lazy(async () => {
    const mod = await import('./components/UltimateTTTSetupOptions');
    return {
      default: mod.UltimateTTTSetupOptions as React.FC<
        GameSetupOptionsProps<UltimateTTTConfig>
      >,
    };
  }),
  LazyGameView: React.lazy(async () => {
    const mod = await import('./components/UltimateTTTGameView');
    return {
      default: mod.UltimateTTTGameView as React.FC<
        UniversalGameViewProps<UltimateTTTMoveAction, UltimateTTTConfig>
      >,
    };
  }),
};

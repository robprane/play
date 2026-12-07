import React from 'react';
import { GameModule, GameSetupOptionsProps, UniversalGameViewProps } from '../moduleTypes';
import { GOMOKU_MANIFEST, GomokuConfig } from './config';
import { GomokuMoveAction } from './engine/GomokuEngine';
import { GomokuIcon } from './components/GomokuIcon';

export const GOMOKU_MODULE: GameModule<GomokuMoveAction, GomokuConfig> = {
  manifest: GOMOKU_MANIFEST,
  Icon: GomokuIcon,
  loadStyle: () => import('./style.css'),
  LazySetupOptions: React.lazy(async () => {
    const mod = await import('./components/GomokuSetupOptions');
    return {
      default: mod.GomokuSetupOptions as React.FC<GameSetupOptionsProps<GomokuConfig>>,
    };
  }),
  LazyGameView: React.lazy(async () => {
    const mod = await import('./components/GomokuGameView');
    return {
      default: mod.GomokuGameView as React.FC<
        UniversalGameViewProps<GomokuMoveAction, GomokuConfig>
      >,
    };
  }),
};

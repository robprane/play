import React from 'react';
import { GameModule, GameSetupOptionsProps, UniversalGameViewProps } from '../moduleTypes';
import { FOUR_IN_A_ROW_MANIFEST, FourInARowConfig } from './config';
import { FourInARowMoveAction } from './engine/FourInARowEngine';
import { FourInARowIcon } from './components/FourInARowIcon';

export const FOUR_IN_A_ROW_MODULE: GameModule<FourInARowMoveAction, FourInARowConfig> = {
  manifest: FOUR_IN_A_ROW_MANIFEST,
  Icon: FourInARowIcon,
  loadStyle: () => import('./style.css'),
  LazySetupOptions: React.lazy(async () => {
    const mod = await import('./components/FourInARowSetupOptions');
    return {
      default: mod.FourInARowSetupOptions as React.FC<
        GameSetupOptionsProps<FourInARowConfig>
      >,
    };
  }),
  LazyGameView: React.lazy(async () => {
    const mod = await import('./components/FourInARowGameView');
    return {
      default: mod.FourInARowGameView as React.FC<
        UniversalGameViewProps<FourInARowMoveAction, FourInARowConfig>
      >,
    };
  }),
};

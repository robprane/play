import React from 'react';
import { GameModule, GameSetupOptionsProps, UniversalGameViewProps } from '../moduleTypes';
import { RENEGADE_MANIFEST, RenegadeConfig } from './config';
import { RenegadeMoveAction } from './engine/RenegadeEngine';
import { RenegadeIcon } from './components/RenegadeIcon';

export const RENEGADE_MODULE: GameModule<RenegadeMoveAction, RenegadeConfig> = {
  manifest: RENEGADE_MANIFEST,
  Icon: RenegadeIcon,
  loadStyle: () => import('./style.css'),
  LazySetupOptions: React.lazy(async () => {
    const mod = await import('./components/RenegadeSetupOptions');
    return {
      default: mod.RenegadeSetupOptions as React.FC<GameSetupOptionsProps<RenegadeConfig>>,
    };
  }),
  LazyGameView: React.lazy(async () => {
    const mod = await import('./components/RenegadeGameView');
    return {
      default: mod.RenegadeGameView as React.FC<
        UniversalGameViewProps<RenegadeMoveAction, RenegadeConfig>
      >,
    };
  }),
};

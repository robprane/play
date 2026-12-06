import React from 'react';
import { GameModule, GameSetupOptionsProps, UniversalGameViewProps } from '../moduleTypes';
import { MANCALA_MANIFEST, MancalaConfig } from './config';
import { MancalaMoveAction } from './engine/MancalaEngine';
import { MancalaIcon } from './components/MancalaIcon';

export const MANCALA_MODULE: GameModule<MancalaMoveAction, MancalaConfig> = {
  manifest: MANCALA_MANIFEST,
  Icon: MancalaIcon,
  loadStyle: () => import('./style.css'),
  LazySetupOptions: React.lazy(async () => {
    const mod = await import('./components/MancalaSetupOptions');
    return {
      default: mod.MancalaSetupOptions as React.FC<GameSetupOptionsProps<MancalaConfig>>,
    };
  }),
  LazyGameView: React.lazy(async () => {
    const mod = await import('./components/MancalaGameView');
    return {
      default: mod.MancalaGameView as React.FC<
        UniversalGameViewProps<MancalaMoveAction, MancalaConfig>
      >,
    };
  }),
};

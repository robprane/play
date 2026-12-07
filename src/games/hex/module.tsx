import React from 'react';
import { GameModule, GameSetupOptionsProps, UniversalGameViewProps } from '../moduleTypes';
import { HEX_MANIFEST, HexConfig } from './config';
import { HexMoveAction } from './engine/HexEngine';
import { HexIcon } from './components/HexIcon';

export const HEX_MODULE: GameModule<HexMoveAction, HexConfig> = {
  manifest: HEX_MANIFEST,
  Icon: HexIcon,
  loadStyle: () => import('./style.css'),
  LazySetupOptions: React.lazy(async () => {
    const mod = await import('./components/HexSetupOptions');
    return {
      default: mod.HexSetupOptions as React.FC<GameSetupOptionsProps<HexConfig>>,
    };
  }),
  LazyGameView: React.lazy(async () => {
    const mod = await import('./components/HexGameView');
    return {
      default: mod.HexGameView as React.FC<
        UniversalGameViewProps<HexMoveAction, HexConfig>
      >,
    };
  }),
};

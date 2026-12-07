import React from 'react';
import { GameModule, GameSetupOptionsProps, UniversalGameViewProps } from '../moduleTypes';
import { NINE_MENS_MORRIS_MANIFEST, NineMensMorrisConfig } from './config';
import { NineMensMorrisMoveAction } from './engine/NineMensMorrisEngine';
import { NineMensMorrisIcon } from './components/NineMensMorrisIcon';

export const NINE_MENS_MORRIS_MODULE: GameModule<
  NineMensMorrisMoveAction,
  NineMensMorrisConfig
> = {
  manifest: NINE_MENS_MORRIS_MANIFEST,
  Icon: NineMensMorrisIcon,
  loadStyle: () => import('./style.css'),
  LazySetupOptions: React.lazy(async () => {
    const mod = await import('./components/NineMensMorrisSetupOptions');
    return {
      default: mod.NineMensMorrisSetupOptions as React.FC<
        GameSetupOptionsProps<NineMensMorrisConfig>
      >,
    };
  }),
  LazyGameView: React.lazy(async () => {
    const mod = await import('./components/NineMensMorrisGameView');
    return {
      default: mod.NineMensMorrisGameView as React.FC<
        UniversalGameViewProps<NineMensMorrisMoveAction, NineMensMorrisConfig>
      >,
    };
  }),
};

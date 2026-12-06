import React from 'react';
import { GameModule, GameSetupOptionsProps, UniversalGameViewProps } from '../moduleTypes';
import { GameAIPreset } from '../../platform/types';
import { CARCASSONNE_MANIFEST, CarcassonneGameConfig } from './config';
import { CarcassonneMoveAction } from './engine/session';
import { CarcassonneIcon } from './components/CarcassonneIcon';

export const CARCASSONNE_MODULE: GameModule<CarcassonneMoveAction, CarcassonneGameConfig> = {
  manifest: CARCASSONNE_MANIFEST,
  Icon: CarcassonneIcon,
  loadStyle: () => import('./style.css'),
  loadAIPresets: async () => {
    const mod = await import('./engine/resources');
    return mod.AI_PERSONALITIES.map(
      (ai): GameAIPreset => ({
        id: ai.id,
        name: ai.name,
        title: ai.title,
        difficulty: ai.difficulty === 0 ? 'low' : ai.difficulty === 2 ? 'high' : 'medium',
        aggro: ai.aggro,
        portraitSmall: ai.portraitSmall,
      })
    );
  },
  LazySetupOptions: React.lazy(async () => {
    const mod = await import('./components/CarcassonneSetupOptions');
    return {
      default: mod.CarcassonneSetupOptions as React.FC<
        GameSetupOptionsProps<CarcassonneGameConfig>
      >,
    };
  }),
  LazyGameView: React.lazy(async () => {
    const mod = await import('./components/CarcassonneGameView');
    return {
      default: mod.CarcassonneGameView as React.FC<
        UniversalGameViewProps<CarcassonneMoveAction, CarcassonneGameConfig>
      >,
    };
  }),
};

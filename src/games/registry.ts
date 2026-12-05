import React from 'react';
import {
  ACTIVE_GAME_MANIFESTS,
  ALL_GAME_MANIFESTS,
  getGameManifest,
} from './manifests';
import type { CarcassonneGameConfig } from './carcassonne/config';
import type { CarcassonneGameViewProps } from './carcassonne/components/CarcassonneGameView';

export { ACTIVE_GAME_MANIFESTS, ALL_GAME_MANIFESTS, getGameManifest };

export const LazyCarcassonneGameView = React.lazy(async () => {
  const mod = await import('./carcassonne/components/CarcassonneGameView');
  return {
    default: mod.CarcassonneGameView as React.FC<CarcassonneGameViewProps>,
  };
});

export const LazyCarcassonneSetupOptions = React.lazy(async () => {
  const mod = await import('./carcassonne/components/CarcassonneSetupOptions');
  return {
    default: mod.CarcassonneSetupOptions as React.FC<{
      config: CarcassonneGameConfig;
      onChangeConfig: (next: CarcassonneGameConfig) => void;
      readOnly: boolean;
    }>,
  };
});

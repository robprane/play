import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { GameIcon } from '../../games/GameIcon';
import { GameManifest } from '../types';

interface GameOptionsStepProps {
  manifest: GameManifest<unknown>;
  gameConfig: unknown;
  onChangeGameConfig: (next: unknown) => void;
  isHost: boolean;
  onBack: () => void;
  onNext: () => void;
  renderGameSetupOptions?: (ctx: {
    gameId: string;
    config: unknown;
    onChangeConfig: (next: unknown) => void;
    readOnly: boolean;
  }) => React.ReactNode;
}

export const GameOptionsStep: React.FC<GameOptionsStepProps> = ({
  manifest,
  gameConfig,
  onChangeGameConfig,
  isHost,
  onBack,
  onNext,
  renderGameSetupOptions,
}) => {
  return (
    <div className="w-full flex flex-col gap-5">
      <header className="w-full grid grid-cols-[auto_1fr_auto] items-center gap-3 bg-stone-900/90 border border-amber-600/35 rounded-2xl px-4 py-3 shadow-xl">
        <button
          type="button"
          onClick={onBack}
          className="h-10 px-3.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 text-amber-400" />
          <span>Back</span>
        </button>

        <div className="flex items-center justify-center gap-2.5 min-w-0">
          <GameIcon gameId={manifest.id} className="w-9 h-9 rounded-xl shrink-0" />
          <div className="min-w-0 text-left">
            <h1 className="text-lg sm:text-xl font-medium text-amber-100 truncate">
              {manifest.title} — Expansions & Rules
            </h1>
          </div>
        </div>

        {isHost ? (
          <button
            type="button"
            onClick={onNext}
            className="h-10 min-w-[8.5rem] px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-medium text-sm sm:text-base inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow shrink-0"
          >
            <span>Players</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <div className="min-w-[8.5rem] text-right text-sm text-amber-200/80 whitespace-nowrap">
            Host configuring…
          </div>
        )}
      </header>

      <div className="bg-stone-900/90 border border-amber-700/35 rounded-2xl p-4 sm:p-5 shadow-xl">
        {renderGameSetupOptions ? (
          renderGameSetupOptions({
            gameId: manifest.id,
            config: gameConfig,
            onChangeConfig: onChangeGameConfig,
            readOnly: !isHost,
          })
        ) : (
          <div className="text-sm text-stone-300">Standard game rules apply.</div>
        )}
      </div>
    </div>
  );
};

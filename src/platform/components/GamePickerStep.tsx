import React from 'react';
import { ArrowLeft, ArrowRight, Users } from 'lucide-react';
import { GameIcon } from '../../games/GameIcon';
import { ACTIVE_GAME_MANIFESTS } from '../../games/manifests';
import { GameManifest } from '../types';

interface GamePickerStepProps {
  selectedGameId: string;
  canSelect: boolean;
  onSelectGame: (gameId: string) => void;
  onBack?: () => void;
}

export const GamePickerStep: React.FC<GamePickerStepProps> = ({
  selectedGameId,
  canSelect,
  onSelectGame,
  onBack,
}) => {
  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/16 border border-white/14 text-zinc-100 text-sm font-medium inline-flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        ) : (
          <div className="w-20" />
        )}

        <h1 className="text-2xl sm:text-3xl font-medium text-white text-center">
          Select a Game
        </h1>

        <div className="w-20" />
      </div>

      {!canSelect && (
        <div className="text-center text-sm text-orange-200">
          Waiting for the room host to pick a game…
        </div>
      )}

      <div
        className={`grid gap-5 ${
          ACTIVE_GAME_MANIFESTS.length === 1
            ? 'grid-cols-1 max-w-md mx-auto w-full'
            : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {ACTIVE_GAME_MANIFESTS.map((game: GameManifest<unknown>) => {
          const isSelected = selectedGameId === game.id;
          return (
            <button
              key={game.id}
              type="button"
              disabled={!canSelect}
              onClick={() => onSelectGame(game.id)}
              className={`play-card rounded-3xl p-6 text-left flex flex-col justify-between gap-5 group ${
                isSelected ? 'ring-2 ring-orange-400/70' : ''
              } ${!canSelect ? 'opacity-85 cursor-default' : ''}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <GameIcon gameId={game.id} className="w-14 h-14 rounded-2xl shrink-0 shadow-lg" />
                  <div className="min-w-0">
                    <h2 className="text-xl font-medium text-white truncate">
                      {game.title}
                    </h2>
                    <div className="text-sm text-zinc-400 truncate">
                      {game.subtitle}
                    </div>
                  </div>
                </div>

                {canSelect && (
                  <ArrowRight className="w-5 h-5 text-zinc-400 group-hover:text-orange-300 group-hover:translate-x-1 transition-transform shrink-0 mt-1" />
                )}
              </div>

              <p className="text-sm text-zinc-300 leading-relaxed">
                {game.shortDescription}
              </p>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-200">
                  <Users className="w-4 h-4 text-orange-300 shrink-0" />
                  <span>
                    {game.minPlayers === game.maxPlayers
                      ? `${game.minPlayers} Players`
                      : `${game.minPlayers}–${game.maxPlayers} Players`}
                  </span>
                </span>

                <span className="px-3.5 py-1 rounded-full bg-orange-400/18 border border-orange-400/45 text-orange-200 text-sm font-medium">
                  Play
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

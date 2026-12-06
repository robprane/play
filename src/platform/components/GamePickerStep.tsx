import React from 'react';
import { ArrowLeft, ArrowRight, Users } from 'lucide-react';
import { GameIcon } from '../../games/GameIcon';
import { ACTIVE_GAME_MANIFESTS } from '../../games/manifests';
import { useI18n } from '../i18n';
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
  const { t, localize } = useI18n();

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="w-full grid grid-cols-[auto_1fr_auto] items-center gap-3 min-h-[2.75rem]">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="play-chip h-10 px-3.5 rounded-xl text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{t('nav.back')}</span>
          </button>
        ) : (
          <div className="w-[5.25rem]" />
        )}

        <h1 className="play-text text-2xl sm:text-3xl font-medium text-center truncate">
          {t('gamePicker.title')}
        </h1>

        <div className="w-[5.25rem]" />
      </div>

      {!canSelect && (
        <div className="play-accent-pill text-center text-sm py-2 px-4 rounded-xl mx-auto">
          {t('gamePicker.waitingHost')}
        </div>
      )}

      <div
        className={`grid gap-5 ${
          ACTIVE_GAME_MANIFESTS.length === 1
            ? 'grid-cols-1 max-w-md mx-auto w-full'
            : ACTIVE_GAME_MANIFESTS.length === 2
              ? 'grid-cols-1 md:grid-cols-2 max-w-3xl mx-auto w-full'
              : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {ACTIVE_GAME_MANIFESTS.map((game: GameManifest<unknown>) => {
          const isSelected = selectedGameId === game.id;
          return (
            <button
              key={game.id}
              data-reaction-target={`game:${game.id}`}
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
                    <h2 className="play-text text-xl font-medium truncate">
                      {localize(game.title)}
                    </h2>
                    <div className="play-text-muted text-sm truncate">
                      {localize(game.subtitle)}
                    </div>
                  </div>
                </div>

                {canSelect && (
                  <ArrowRight className="play-text-muted w-5 h-5 group-hover:text-orange-500 group-hover:translate-x-1 transition-transform shrink-0 mt-1" />
                )}
              </div>

              <p className="play-text-secondary text-sm leading-relaxed">
                {localize(game.shortDescription)}
              </p>

              <div className="flex items-center justify-between gap-2 pt-2 border-t play-divider">
                <span className="play-text-secondary inline-flex items-center gap-1.5 text-sm font-medium">
                  <Users className="w-4 h-4 text-orange-500 shrink-0" />
                  <span>
                    {game.minPlayers === game.maxPlayers
                      ? t('gamePicker.playersExact', { count: game.minPlayers })
                      : t('gamePicker.playersRange', {
                          min: game.minPlayers,
                          max: game.maxPlayers,
                        })}
                  </span>
                </span>

                <span className="play-accent-pill px-3.5 py-1 rounded-full text-sm font-medium">
                  {t('gamePicker.play')}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

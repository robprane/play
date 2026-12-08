import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { GameIcon } from '../../games/GameIcon';
import { useI18n } from '../i18n';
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
  const { t, localize } = useI18n();

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="w-full grid grid-cols-[auto_1fr] md:grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-3 min-h-[2.75rem]">
        <button
          type="button"
          data-nav-back="true"
          onClick={onBack}
          className="order-1 justify-self-start h-10 px-3.5 rounded-xl game-control backdrop-blur-md text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 game-accent-text shrink-0" />
          <span>{t('nav.back')}</span>
        </button>

        <div className="order-3 col-span-2 md:order-2 md:col-span-1 flex items-center justify-start md:justify-center gap-2.5 min-w-0">
          <GameIcon gameId={manifest.id} className="w-9 h-9 rounded-xl shrink-0 shadow-md" />
          <div className="min-w-0 text-left">
            <h1 className="text-xl sm:text-2xl font-medium game-text leading-snug md:truncate">
              {t('options.title', { title: localize(manifest.title) })}
            </h1>
          </div>
        </div>

        <div className="order-2 md:order-3 flex items-center justify-end gap-2 justify-self-end shrink-0">
          {isHost ? (
            <button
              data-reaction-target="options-next-btn"
              data-autofocus="primary"
              type="button"
              onClick={onNext}
              className="h-10 min-w-[8.5rem] px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-medium text-sm sm:text-base inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow shrink-0"
            >
              <span>{t('options.playersBtn')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <div className="min-w-[8.5rem] text-right text-sm game-accent-text whitespace-nowrap">
              {t('options.hostConfiguring')}
            </div>
          )}
        </div>
      </div>

      <div className="game-panel rounded-2xl p-4 sm:p-5">
        {renderGameSetupOptions ? (
          renderGameSetupOptions({
            gameId: manifest.id,
            config: gameConfig,
            onChangeConfig: onChangeGameConfig,
            readOnly: !isHost,
          })
        ) : (
          <div className="text-sm game-text-secondary">{t('options.standardRules')}</div>
        )}
      </div>
    </div>
  );
};

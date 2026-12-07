import React from 'react';
import { Compass, Grid3X3, Keyboard, Sparkles } from 'lucide-react';
import { GameRulesModal } from '../../../platform/components/GameRulesModal';
import { UltimateTTTConfig } from '../config';
import { useUltimateTTTT } from '../i18n';

interface RulesModalProps {
  config: UltimateTTTConfig;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ config, onClose }) => {
  const { t } = useUltimateTTTT();
  const subtitle = config.allowFreeChoiceOnWon
    ? t('setup.summaryClassic')
    : t('setup.summaryStrict');

  return (
    <GameRulesModal
      title={t('rules.title')}
      subtitle={subtitle}
      themeClass="game-theme-ultimate-tic-tac-toe-shell"
      onClose={onClose}
    >
      <section className="rounded-2xl border p-4 sm:p-5 game-accent-card shadow-lg">
        <div className="flex items-center gap-2 pb-2.5 border-b game-divider">
          <Sparkles className="w-5 h-5 game-accent-text shrink-0" />
          <h4 className="text-lg font-medium game-accent-text">{t('rules.goalTitle')}</h4>
        </div>

        <p className="text-base game-text-primary mt-3 leading-relaxed">
          {t('rules.goalBody')}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-4 text-base game-text-secondary leading-relaxed">
          <div className="game-control rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-base font-medium game-accent-text">
              <Compass className="w-4 h-4 shrink-0" />
              <span>{t('rules.routingTitle')}</span>
            </div>
            <p className="text-sm leading-relaxed">{t('rules.routingBody')}</p>
          </div>

          <div className="game-control rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-base font-medium game-accent-text">
              <Keyboard className="w-4 h-4 shrink-0" />
              <span>{t('rules.controlsTitle')}</span>
            </div>
            <p className="text-sm leading-relaxed">{t('rules.controlsBody')}</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border p-4 sm:p-5 game-surface shadow">
        <div className="flex items-center gap-2 pb-2.5 border-b game-divider">
          <Grid3X3 className="w-5 h-5 game-accent-text shrink-0" />
          <h4 className="text-lg font-medium game-text">{t('rules.freeChoiceTitle')}</h4>
        </div>
        <p className="text-sm sm:text-base game-text-secondary mt-3 leading-relaxed">
          {config.allowFreeChoiceOnWon ? t('rules.freeChoiceOn') : t('rules.freeChoiceOff')}
        </p>
      </section>
    </GameRulesModal>
  );
};

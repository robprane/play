import React from 'react';
import { ArrowLeftRight, Compass, Keyboard, Sparkles } from 'lucide-react';
import { GameRulesModal } from '../../../platform/components/GameRulesModal';
import { HexConfig } from '../config';
import { useHexT } from '../i18n';

interface RulesModalProps {
  config: HexConfig;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ config, onClose }) => {
  const { t } = useHexT();
  const subtitle = config.swapRule
    ? t('setup.summarySwap', { size: config.boardSize })
    : t('setup.summary', { size: config.boardSize });

  return (
    <GameRulesModal
      title={t('rules.title')}
      subtitle={subtitle}
      themeClass="game-theme-hex-shell"
      onClose={onClose}
    >
      <section className="rounded-2xl border p-4 sm:p-5 game-accent-card shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b game-divider">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 game-accent-text shrink-0" />
            <h4 className="text-lg font-medium game-accent-text">{t('rules.goalTitle')}</h4>
          </div>
          <span className="text-sm game-text-muted tabular-nums">
            {config.boardSize}×{config.boardSize}
          </span>
        </div>

        <p className="text-base game-text-primary mt-3 leading-relaxed">
          {t('rules.goalBody', { size: config.boardSize })}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-4 text-base game-text-secondary leading-relaxed">
          <div className="game-control rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-base font-medium game-accent-text">
              <Compass className="w-4 h-4 shrink-0" />
              <span>{t('rules.sidesTitle')}</span>
            </div>
            <p className="text-sm leading-relaxed">{t('rules.sidesBody')}</p>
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
          <ArrowLeftRight className="w-5 h-5 game-accent-text shrink-0" />
          <h4 className="text-lg font-medium game-text">{t('rules.swapTitle')}</h4>
        </div>
        <p className="text-sm sm:text-base game-text-secondary mt-3 leading-relaxed">
          {config.swapRule ? t('rules.swapOn') : t('rules.swapOff')}
        </p>
      </section>
    </GameRulesModal>
  );
};

import React from 'react';
import { CheckCircle2, Coins, Keyboard, MinusCircle, Sparkles, Zap } from 'lucide-react';
import { GameRulesModal } from '../../../platform/components/GameRulesModal';
import { MancalaConfig } from '../config';
import { useMancalaT } from '../i18n';

interface RulesModalProps {
  config: MancalaConfig;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ config, onClose }) => {
  const { t } = useMancalaT();
  const variantLabel =
    config.ruleVariant === 'avalanche' ? t('setup.variantAvalanche') : t('setup.variantCapture');

  return (
    <GameRulesModal
      title={t('rules.title')}
      subtitle={t('setup.summary', { stones: config.stonesPerPit, variant: variantLabel })}
      themeClass="game-theme-mancala-shell"
      onClose={onClose}
    >
      <section
        data-reaction-target="rules:mancala:base"
        className="rounded-2xl border p-4 sm:p-5 game-accent-card shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b game-divider">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 game-accent-text shrink-0" />
            <h4 className="text-lg font-medium game-accent-text">{t('rules.goalTitle')}</h4>
          </div>
          <span className="text-sm game-text-muted tabular-nums">
            {config.stonesPerPit} × 12
          </span>
        </div>

        <p className="text-base game-text-primary mt-3 leading-relaxed">
          {t('rules.goalBody', { stones: config.stonesPerPit })}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-4 text-base game-text-secondary leading-relaxed">
          <div className="game-control rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-base font-medium game-accent-text">
              <Coins className="w-4 h-4 shrink-0" />
              <span>{t('rules.turnTitle')}</span>
            </div>
            <p className="text-sm leading-relaxed">{t('rules.turnBody')}</p>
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

      <section
        data-reaction-target="rules:mancala:capture"
        className="rounded-2xl border p-4 sm:p-5 game-surface shadow"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b game-divider">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 game-accent-text shrink-0" />
            <h4 className="text-lg font-medium game-text">{t('rules.captureTitle')}</h4>
          </div>
          {config.extraTurn ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/18 dark:bg-emerald-950/90 border border-emerald-500/60 text-emerald-700 dark:text-emerald-300 text-sm font-medium uppercase tracking-wide">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {t('setup.extraTurnTitle')}: {t('setup.on')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full game-control game-text-muted text-sm font-medium uppercase tracking-wide">
              <MinusCircle className="w-3.5 h-3.5" />
              {t('setup.extraTurnTitle')}: {t('setup.off')}
            </span>
          )}
        </div>
        <p className="text-sm sm:text-base game-text-secondary mt-3 leading-relaxed">
          {t('rules.captureBody')}
        </p>
      </section>

      <section
        data-reaction-target="rules:mancala:avalanche"
        className={`rounded-2xl border p-4 sm:p-5 ${
          config.ruleVariant === 'avalanche' ? 'game-surface shadow' : 'game-surface opacity-85'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b game-divider">
          <h4 className="text-lg font-medium game-text">{t('rules.avalancheTitle')}</h4>
          <span className="text-sm font-medium game-accent-text">{variantLabel}</span>
        </div>
        <p className="text-sm sm:text-base game-text-secondary mt-3 leading-relaxed">
          {t('rules.avalancheBody')}
        </p>
      </section>
    </GameRulesModal>
  );
};

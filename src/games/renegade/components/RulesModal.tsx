import React from 'react';
import { CheckCircle2, Disc, Keyboard, MinusCircle, Repeat, Sparkles } from 'lucide-react';
import { GameRulesModal } from '../../../platform/components/GameRulesModal';
import { RenegadeConfig } from '../config';
import { useRenegadeT } from '../i18n';

interface RulesModalProps {
  config: RenegadeConfig;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ config, onClose }) => {
  const { t } = useRenegadeT();
  const subtitle = config.misere
    ? t('setup.summaryMisere', { size: config.boardSize })
    : t('setup.summary', {
        size: config.boardSize,
        opening:
          config.openingLayout === 'parallel'
            ? t('setup.openingParallel')
            : t('setup.openingCross'),
      });

  return (
    <GameRulesModal
      title={t('rules.title')}
      subtitle={subtitle}
      themeClass="game-theme-renegade-shell"
      onClose={onClose}
    >
      <section
        data-reaction-target="rules:renegade:base"
        className="rounded-2xl border p-4 sm:p-5 game-accent-card shadow-lg"
      >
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
          {config.misere
            ? t('rules.goalBodyMisere', { size: config.boardSize })
            : t('rules.goalBody', { size: config.boardSize })}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-4 text-base game-text-secondary leading-relaxed">
          <div className="game-control rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-base font-medium game-accent-text">
              <Disc className="w-4 h-4 shrink-0" />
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
        data-reaction-target="rules:renegade:pass"
        className="rounded-2xl border p-4 sm:p-5 game-surface shadow"
      >
        <div className="flex items-center gap-2 pb-2.5 border-b game-divider">
          <Repeat className="w-5 h-5 game-accent-text shrink-0" />
          <h4 className="text-lg font-medium game-text">{t('rules.passTitle')}</h4>
        </div>
        <p className="text-sm sm:text-base game-text-secondary mt-3 leading-relaxed">
          {t('rules.passBody')}
        </p>
      </section>

      <section
        data-reaction-target="rules:renegade:misere"
        className={`rounded-2xl border p-4 sm:p-5 ${
          config.misere ? 'game-surface shadow' : 'game-surface opacity-75'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b game-divider">
          <h4 className="text-lg font-medium game-text">{t('rules.misereTitle')}</h4>
          {config.misere ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/18 dark:bg-emerald-950/90 border border-emerald-500/60 text-emerald-700 dark:text-emerald-300 text-sm font-medium uppercase tracking-wide">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {t('setup.on')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full game-control game-text-muted text-sm font-medium uppercase tracking-wide">
              <MinusCircle className="w-3.5 h-3.5" />
              {t('setup.off')}
            </span>
          )}
        </div>
        <p className="text-sm sm:text-base game-text-secondary mt-3 leading-relaxed">
          {t('rules.misereBody')}
        </p>
      </section>
    </GameRulesModal>
  );
};

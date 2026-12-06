import React from 'react';
import { BookOpen, Disc, Keyboard, Sparkles, X } from 'lucide-react';
import { FourInARowConfig } from '../config';
import { useFourInARowT } from '../i18n';

interface RulesModalProps {
  config: FourInARowConfig;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ config, onClose }) => {
  const { t } = useFourInARowT();

  return (
    <div
      className="fixed inset-0 z-50 play-modal-enter game-modal-backdrop backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="game-panel rounded-2xl max-w-lg w-full max-h-[86vh] overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b game-divider flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 game-accent-text shrink-0" />
            <h2 className="text-lg font-medium game-text">{t('rules.title')}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('rules.close')}
            className="w-9 h-9 rounded-lg game-control flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-sm game-text-secondary">
          <div className="game-surface rounded-xl p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-base font-medium game-text-primary">
              <Sparkles className="w-4 h-4 game-accent-text shrink-0" />
              <span>{t('rules.goalTitle')}</span>
            </div>
            <p className="leading-relaxed">
              {t('rules.goalBody', { connect: config.connectLength })}
            </p>
          </div>

          <div className="game-surface rounded-xl p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-base font-medium game-text-primary">
              <Disc className="w-4 h-4 game-accent-text shrink-0" />
              <span>{t('rules.turnTitle')}</span>
            </div>
            <p className="leading-relaxed">{t('rules.turnBody')}</p>
          </div>

          <div className="game-surface rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-base font-medium game-text-primary">
                {t('rules.popOutTitle')}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-sm font-medium ${
                  config.popOut ? 'game-accent-badge' : 'game-control game-text-muted'
                }`}
              >
                {config.popOut ? t('setup.on') : t('setup.off')}
              </span>
            </div>
            <p className="leading-relaxed">{t('rules.popOutBody')}</p>
          </div>

          <div className="game-surface rounded-xl p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-base font-medium game-text-primary">
              <Keyboard className="w-4 h-4 game-accent-text shrink-0" />
              <span>{t('rules.controlsTitle')}</span>
            </div>
            <p className="leading-relaxed">{t('rules.controlsBody')}</p>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t game-divider flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-medium text-sm"
          >
            {t('rules.close')}
          </button>
        </div>
      </div>
    </div>
  );
};

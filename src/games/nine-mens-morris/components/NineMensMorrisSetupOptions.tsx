import React, { useState } from 'react';
import { BookOpen, Compass, Feather, SlidersHorizontal } from 'lucide-react';
import { GameSetupOptionsProps } from '../../moduleTypes';
import {
  NineMensMorrisConfig,
  normalizeNineMensMorrisConfig,
} from '../config';
import { useNMMT } from '../i18n';
import '../style.css';
import { RulesModal } from './RulesModal';

export const NineMensMorrisSetupOptions: React.FC<
  GameSetupOptionsProps<NineMensMorrisConfig>
> = ({ config, onChangeConfig, readOnly }) => {
  const { t } = useNMMT();
  const [showRules, setShowRules] = useState(false);
  const safeCfg = normalizeNineMensMorrisConfig(config);

  const update = (patch: Partial<NineMensMorrisConfig>) => {
    if (readOnly) return;
    onChangeConfig(normalizeNineMensMorrisConfig({ ...safeCfg, ...patch }));
  };

  const summaryText = safeCfg.allowDiagonals
    ? t('setup.summaryDiag')
    : safeCfg.allowFlying
      ? t('setup.summaryClassic')
      : t('setup.summaryStrict');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b game-divider">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5 game-accent-text" />
          <h3 className="text-lg font-medium game-text">{t('setup.title')}</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            data-reaction-target="rules-btn"
            type="button"
            onClick={() => setShowRules(true)}
            className="h-9 px-3 rounded-lg game-control game-accent-text text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 game-accent-text" />
            <span>{t('setup.rules')}</span>
          </button>
          <span className="h-9 px-3 rounded-lg game-accent-badge text-sm font-medium inline-flex items-center whitespace-nowrap">
            {summaryText}
          </span>
        </div>
      </div>

      {/* Flying at 3 Pieces */}
      <button
        type="button"
        disabled={readOnly}
        aria-pressed={safeCfg.allowFlying}
        onClick={() => update({ allowFlying: !safeCfg.allowFlying })}
        className={`p-3.5 rounded-xl border text-left transition flex items-start justify-between gap-3 disabled:opacity-80 ${
          safeCfg.allowFlying ? 'game-accent-card shadow' : 'game-surface-interactive'
        }`}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-base font-medium game-text">
            <Feather className="w-4 h-4 game-accent-text shrink-0" />
            <span>{t('setup.flyingTitle')}</span>
          </div>
          <p className="text-sm game-text-secondary leading-relaxed">
            {t('setup.flyingDesc')}
          </p>
        </div>
        <span
          className={`px-3 h-8 rounded-lg text-sm font-medium inline-flex items-center shrink-0 border ${
            safeCfg.allowFlying ? 'game-accent-badge' : 'game-control game-text-muted'
          }`}
        >
          {safeCfg.allowFlying ? t('setup.on') : t('setup.off')}
        </span>
      </button>

      {/* Corner Diagonals */}
      <button
        type="button"
        disabled={readOnly}
        aria-pressed={safeCfg.allowDiagonals}
        onClick={() => update({ allowDiagonals: !safeCfg.allowDiagonals })}
        className={`p-3.5 rounded-xl border text-left transition flex items-start justify-between gap-3 disabled:opacity-80 ${
          safeCfg.allowDiagonals ? 'game-accent-card shadow' : 'game-surface-interactive'
        }`}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-base font-medium game-text">
            <Compass className="w-4 h-4 game-accent-text shrink-0" />
            <span>{t('setup.diagonalsTitle')}</span>
          </div>
          <p className="text-sm game-text-secondary leading-relaxed">
            {t('setup.diagonalsDesc')}
          </p>
        </div>
        <span
          className={`px-3 h-8 rounded-lg text-sm font-medium inline-flex items-center shrink-0 border ${
            safeCfg.allowDiagonals ? 'game-accent-badge' : 'game-control game-text-muted'
          }`}
        >
          {safeCfg.allowDiagonals ? t('setup.on') : t('setup.off')}
        </span>
      </button>

      {showRules && <RulesModal config={safeCfg} onClose={() => setShowRules(false)} />}
    </div>
  );
};

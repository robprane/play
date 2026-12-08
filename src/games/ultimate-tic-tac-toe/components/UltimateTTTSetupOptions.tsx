import React, { useState } from 'react';
import { BookOpen, Compass, Scale, SlidersHorizontal } from 'lucide-react';
import { GameSetupOptionsProps } from '../../moduleTypes';
import { UltimateTTTConfig, normalizeUltimateTTTConfig } from '../config';
import { useUltimateTTTT } from '../i18n';
import '../style.css';
import { RulesModal } from './RulesModal';

export const UltimateTTTSetupOptions: React.FC<GameSetupOptionsProps<UltimateTTTConfig>> = ({
  config,
  onChangeConfig,
  readOnly,
}) => {
  const { t } = useUltimateTTTT();
  const [showRules, setShowRules] = useState(false);
  const safeCfg = normalizeUltimateTTTConfig(config);

  const update = (patch: Partial<UltimateTTTConfig>) => {
    if (readOnly) return;
    onChangeConfig(normalizeUltimateTTTConfig({ ...safeCfg, ...patch }));
  };

  const summaryText = safeCfg.allowFreeChoiceOnWon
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <button
          type="button"
          disabled={readOnly}
          aria-pressed={safeCfg.allowFreeChoiceOnWon}
          onClick={() => update({ allowFreeChoiceOnWon: !safeCfg.allowFreeChoiceOnWon })}
          className={`p-3.5 rounded-xl border text-left transition flex items-start justify-between gap-3 disabled:opacity-80 ${
            safeCfg.allowFreeChoiceOnWon ? 'game-accent-card shadow' : 'game-surface-interactive'
          }`}
        >
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-base font-medium game-text">
              <Compass className="w-4 h-4 game-accent-text shrink-0" />
              <span>{t('setup.freeChoiceTitle')}</span>
            </div>
            <p className="text-sm game-text-secondary leading-relaxed">
              {t('setup.freeChoiceDesc')}
            </p>
          </div>
          <span
            className={`px-3 h-8 rounded-lg text-sm font-medium inline-flex items-center shrink-0 border ${
              safeCfg.allowFreeChoiceOnWon ? 'game-accent-badge' : 'game-control game-text-muted'
            }`}
          >
            {safeCfg.allowFreeChoiceOnWon ? t('setup.on') : t('setup.off')}
          </span>
        </button>

        <button
          type="button"
          disabled={readOnly}
          aria-pressed={safeCfg.tiebreakBySubBoards}
          onClick={() => update({ tiebreakBySubBoards: !safeCfg.tiebreakBySubBoards })}
          className={`p-3.5 rounded-xl border text-left transition flex items-start justify-between gap-3 disabled:opacity-80 ${
            safeCfg.tiebreakBySubBoards ? 'game-accent-card shadow' : 'game-surface-interactive'
          }`}
        >
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-base font-medium game-text">
              <Scale className="w-4 h-4 game-accent-text shrink-0" />
              <span>{t('setup.tiebreakTitle')}</span>
            </div>
            <p className="text-sm game-text-secondary leading-relaxed">
              {t('setup.tiebreakDesc')}
            </p>
          </div>
          <span
            className={`px-3 h-8 rounded-lg text-sm font-medium inline-flex items-center shrink-0 border ${
              safeCfg.tiebreakBySubBoards ? 'game-accent-badge' : 'game-control game-text-muted'
            }`}
          >
            {safeCfg.tiebreakBySubBoards ? t('setup.on') : t('setup.off')}
          </span>
        </button>
      </div>

      {showRules && <RulesModal config={safeCfg} onClose={() => setShowRules(false)} />}
    </div>
  );
};

import React, { useState } from 'react';
import { ArrowLeftRight, BookOpen, Grid, SlidersHorizontal } from 'lucide-react';
import { GameSetupOptionsProps } from '../../moduleTypes';
import { HexBoardSize, HexConfig, normalizeHexConfig } from '../config';
import { useHexT } from '../i18n';
import '../style.css';
import { RulesModal } from './RulesModal';

const SIZE_PRESETS: {
  size: HexBoardSize;
  labelKey: 'setup.size7' | 'setup.size9' | 'setup.size11';
  descKey: 'setup.fast' | 'setup.medium' | 'setup.classic';
}[] = [
  { size: 7, labelKey: 'setup.size7', descKey: 'setup.fast' },
  { size: 9, labelKey: 'setup.size9', descKey: 'setup.medium' },
  { size: 11, labelKey: 'setup.size11', descKey: 'setup.classic' },
];

export const HexSetupOptions: React.FC<GameSetupOptionsProps<HexConfig>> = ({
  config,
  onChangeConfig,
  readOnly,
}) => {
  const { t } = useHexT();
  const [showRules, setShowRules] = useState(false);
  const safeCfg = normalizeHexConfig(config);

  const update = (patch: Partial<HexConfig>) => {
    if (readOnly) return;
    onChangeConfig(normalizeHexConfig({ ...safeCfg, ...patch }));
  };

  const summaryText = safeCfg.swapRule
    ? t('setup.summarySwap', { size: safeCfg.boardSize })
    : t('setup.summary', { size: safeCfg.boardSize });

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
          <span className="h-9 px-3 rounded-lg game-accent-badge text-sm font-medium inline-flex items-center tabular-nums whitespace-nowrap">
            {summaryText}
          </span>
        </div>
      </div>

      {/* Board Dimensions */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm font-medium game-text-muted">
          <Grid className="w-4 h-4 game-accent-text shrink-0" />
          <span>{t('setup.boardSize')}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {SIZE_PRESETS.map((preset) => {
            const active = safeCfg.boardSize === preset.size;
            return (
              <button
                key={preset.size}
                type="button"
                disabled={readOnly}
                onClick={() => update({ boardSize: preset.size })}
                className={`p-3.5 rounded-xl border text-left transition flex flex-col gap-1 disabled:opacity-80 ${
                  active ? 'game-accent-card shadow' : 'game-surface-interactive'
                }`}
              >
                <span className="text-base font-medium game-text tabular-nums">
                  {t(preset.labelKey)}
                </span>
                <span className="text-sm game-text-muted">{t(preset.descKey)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Swap Rule */}
      <button
        type="button"
        disabled={readOnly}
        aria-pressed={safeCfg.swapRule}
        onClick={() => update({ swapRule: !safeCfg.swapRule })}
        className={`p-3.5 rounded-xl border text-left transition flex items-start justify-between gap-3 disabled:opacity-80 ${
          safeCfg.swapRule ? 'game-accent-card shadow' : 'game-surface-interactive'
        }`}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-base font-medium game-text">
            <ArrowLeftRight className="w-4 h-4 game-accent-text shrink-0" />
            <span>{t('setup.swapTitle')}</span>
          </div>
          <p className="text-sm game-text-secondary leading-relaxed">{t('setup.swapDesc')}</p>
        </div>
        <span
          className={`px-3 h-8 rounded-lg text-sm font-medium inline-flex items-center shrink-0 border ${
            safeCfg.swapRule ? 'game-accent-badge' : 'game-control game-text-muted'
          }`}
        >
          {safeCfg.swapRule ? t('setup.on') : t('setup.off')}
        </span>
      </button>

      {showRules && <RulesModal config={safeCfg} onClose={() => setShowRules(false)} />}
    </div>
  );
};

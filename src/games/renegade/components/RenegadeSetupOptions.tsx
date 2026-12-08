import React, { useState } from 'react';
import { BookOpen, Compass, Grid, SlidersHorizontal } from 'lucide-react';
import { GameSetupOptionsProps } from '../../moduleTypes';
import {
  RenegadeBoardSize,
  RenegadeConfig,
  RenegadeOpeningLayout,
  normalizeRenegadeConfig,
} from '../config';
import { useRenegadeT } from '../i18n';
import '../style.css';
import { RulesModal } from './RulesModal';

const SIZE_PRESETS: {
  size: RenegadeBoardSize;
  labelKey: 'setup.size6' | 'setup.size8' | 'setup.size10';
  descKey: 'setup.blitz' | 'setup.classic' | 'setup.grand';
}[] = [
  { size: 6, labelKey: 'setup.size6', descKey: 'setup.blitz' },
  { size: 8, labelKey: 'setup.size8', descKey: 'setup.classic' },
  { size: 10, labelKey: 'setup.size10', descKey: 'setup.grand' },
];

export const RenegadeSetupOptions: React.FC<GameSetupOptionsProps<RenegadeConfig>> = ({
  config,
  onChangeConfig,
  readOnly,
}) => {
  const { t } = useRenegadeT();
  const [showRules, setShowRules] = useState(false);
  const safeCfg = normalizeRenegadeConfig(config);

  const update = (patch: Partial<RenegadeConfig>) => {
    if (readOnly) return;
    onChangeConfig(normalizeRenegadeConfig({ ...safeCfg, ...patch }));
  };

  const summaryText = safeCfg.misere
    ? t('setup.summaryMisere', { size: safeCfg.boardSize })
    : t('setup.summary', {
        size: safeCfg.boardSize,
        opening:
          safeCfg.openingLayout === 'parallel'
            ? t('setup.openingParallel')
            : t('setup.openingCross'),
      });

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
          <span
            data-reaction-target="renegade-summary-badge"
            className="h-9 px-3 rounded-lg game-accent-badge text-sm font-medium inline-flex items-center tabular-nums whitespace-nowrap"
          >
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
                data-reaction-target={`renegade-size:${preset.size}`}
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

      {/* Opening Setup & Reverse Reversi */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          data-reaction-target="renegade-opening"
          className="p-3.5 rounded-xl game-surface space-y-2.5"
        >
          <div className="flex items-center gap-2 text-sm font-medium game-text-muted">
            <Compass className="w-4 h-4 game-accent-text shrink-0" />
            <span>{t('setup.opening')}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['cross', 'parallel'] as RenegadeOpeningLayout[]).map((layout) => {
              const active = safeCfg.openingLayout === layout;
              return (
                <button
                  key={layout}
                  type="button"
                  disabled={readOnly}
                  onClick={() => update({ openingLayout: layout })}
                  className={`h-10 px-2 rounded-xl border text-sm font-medium transition disabled:opacity-80 truncate ${
                    active ? 'game-accent-card shadow' : 'game-control'
                  }`}
                >
                  {layout === 'cross' ? t('setup.openingCross') : t('setup.openingParallel')}
                </button>
              );
            })}
          </div>
        </div>

        <button
          data-reaction-target="renegade-misere"
          type="button"
          disabled={readOnly}
          aria-pressed={safeCfg.misere}
          onClick={() => update({ misere: !safeCfg.misere })}
          className={`p-3.5 rounded-xl border text-left transition flex items-start justify-between gap-3 disabled:opacity-80 ${
            safeCfg.misere ? 'game-accent-card shadow' : 'game-surface-interactive'
          }`}
        >
          <div className="min-w-0 space-y-1">
            <div className="text-base font-medium game-text">{t('setup.misereTitle')}</div>
            <p className="text-sm game-text-secondary leading-relaxed">
              {t('setup.misereDesc')}
            </p>
          </div>
          <span
            className={`px-3 h-8 rounded-lg text-sm font-medium inline-flex items-center shrink-0 border ${
              safeCfg.misere ? 'game-accent-badge' : 'game-control game-text-muted'
            }`}
          >
            {safeCfg.misere ? t('setup.on') : t('setup.off')}
          </span>
        </button>
      </div>

      {showRules && <RulesModal config={safeCfg} onClose={() => setShowRules(false)} />}
    </div>
  );
};

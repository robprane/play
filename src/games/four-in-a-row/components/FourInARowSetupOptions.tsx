import React, { useState } from 'react';
import { BookOpen, Grid, Layers, SlidersHorizontal } from 'lucide-react';
import { GameSetupOptionsProps } from '../../moduleTypes';
import {
  FourInARowConfig,
  normalizeFourInARowConfig,
} from '../config';
import { useFourInARowT } from '../i18n';
import '../style.css';
import { RulesModal } from './RulesModal';

const SIZE_PRESETS: {
  width: 7 | 8 | 9;
  height: 6 | 7;
  labelKey: 'setup.size7x6' | 'setup.size8x7' | 'setup.size9x7';
  descKey: 'setup.classic' | 'setup.extended' | 'setup.grand';
}[] = [
  { width: 7, height: 6, labelKey: 'setup.size7x6', descKey: 'setup.classic' },
  { width: 8, height: 7, labelKey: 'setup.size8x7', descKey: 'setup.extended' },
  { width: 9, height: 7, labelKey: 'setup.size9x7', descKey: 'setup.grand' },
];

export const FourInARowSetupOptions: React.FC<GameSetupOptionsProps<FourInARowConfig>> = ({
  config,
  onChangeConfig,
  readOnly,
}) => {
  const { t } = useFourInARowT();
  const [showRules, setShowRules] = useState(false);
  const safeCfg = normalizeFourInARowConfig(config);

  const update = (patch: Partial<FourInARowConfig>) => {
    if (readOnly) return;
    onChangeConfig(normalizeFourInARowConfig({ ...safeCfg, ...patch }));
  };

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
            data-reaction-target="f4-summary-badge"
            className="h-9 px-3 rounded-lg game-accent-badge text-sm font-medium inline-flex items-center tabular-nums whitespace-nowrap"
          >
            {t('setup.summary', {
              width: safeCfg.width,
              height: safeCfg.height,
              connect: safeCfg.connectLength,
            })}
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
            const active =
              safeCfg.width === preset.width && safeCfg.height === preset.height;
            return (
              <button
                key={`${preset.width}x${preset.height}`}
                data-reaction-target={`f4-size:${preset.width}x${preset.height}`}
                type="button"
                disabled={readOnly}
                onClick={() => update({ width: preset.width, height: preset.height })}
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

      {/* Winning Line & Pop Out */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          data-reaction-target="f4-winline"
          className="p-3.5 rounded-xl game-surface space-y-2.5"
        >
          <div className="flex items-center gap-2 text-sm font-medium game-text-muted">
            <Layers className="w-4 h-4 game-accent-text shrink-0" />
            <span>{t('setup.winLine')}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {([4, 5] as const).map((len) => {
              const active = safeCfg.connectLength === len;
              return (
                <button
                  key={len}
                  type="button"
                  disabled={readOnly}
                  onClick={() => update({ connectLength: len })}
                  className={`h-10 rounded-xl border text-sm font-medium transition disabled:opacity-80 ${
                    active ? 'game-accent-card shadow' : 'game-control'
                  }`}
                >
                  {len === 4 ? t('setup.connect4') : t('setup.connect5')}
                </button>
              );
            })}
          </div>
        </div>

        <button
          data-reaction-target="f4-popout"
          type="button"
          disabled={readOnly}
          aria-pressed={safeCfg.popOut}
          onClick={() => update({ popOut: !safeCfg.popOut })}
          className={`p-3.5 rounded-xl border text-left transition flex items-start justify-between gap-3 disabled:opacity-80 ${
            safeCfg.popOut ? 'game-accent-card shadow' : 'game-surface-interactive'
          }`}
        >
          <div className="min-w-0 space-y-1">
            <div className="text-base font-medium game-text">{t('setup.popOutTitle')}</div>
            <p className="text-sm game-text-secondary leading-relaxed">
              {t('setup.popOutDesc')}
            </p>
          </div>
          <span
            className={`px-3 h-8 rounded-lg text-sm font-medium inline-flex items-center shrink-0 border ${
              safeCfg.popOut ? 'game-accent-badge' : 'game-control game-text-muted'
            }`}
          >
            {safeCfg.popOut ? t('setup.on') : t('setup.off')}
          </span>
        </button>
      </div>

      {showRules && <RulesModal config={safeCfg} onClose={() => setShowRules(false)} />}
    </div>
  );
};

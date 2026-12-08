import React, { useState } from 'react';
import { BookOpen, CircleDot, Layers, SlidersHorizontal } from 'lucide-react';
import { GameSetupOptionsProps } from '../../moduleTypes';
import {
  MancalaConfig,
  MancalaRuleVariant,
  MancalaStonesPerPit,
  normalizeMancalaConfig,
} from '../config';
import { useMancalaT } from '../i18n';
import '../style.css';
import { RulesModal } from './RulesModal';

const STONES_PRESETS: {
  stones: MancalaStonesPerPit;
  labelKey: 'setup.stones3' | 'setup.stones4' | 'setup.stones5';
  descKey: 'setup.fast' | 'setup.classic' | 'setup.deep';
}[] = [
  { stones: 3, labelKey: 'setup.stones3', descKey: 'setup.fast' },
  { stones: 4, labelKey: 'setup.stones4', descKey: 'setup.classic' },
  { stones: 5, labelKey: 'setup.stones5', descKey: 'setup.deep' },
];

export const MancalaSetupOptions: React.FC<GameSetupOptionsProps<MancalaConfig>> = ({
  config,
  onChangeConfig,
  readOnly,
}) => {
  const { t } = useMancalaT();
  const [showRules, setShowRules] = useState(false);
  const safeCfg = normalizeMancalaConfig(config);

  const update = (patch: Partial<MancalaConfig>) => {
    if (readOnly) return;
    onChangeConfig(normalizeMancalaConfig({ ...safeCfg, ...patch }));
  };

  const variantLabel =
    safeCfg.ruleVariant === 'avalanche'
      ? t('setup.variantAvalanche')
      : t('setup.variantCapture');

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
            data-reaction-target="mancala-summary-badge"
            className="h-9 px-3 rounded-lg game-accent-badge text-sm font-medium inline-flex items-center tabular-nums whitespace-nowrap"
          >
            {t('setup.summary', { stones: safeCfg.stonesPerPit, variant: variantLabel })}
          </span>
        </div>
      </div>

      {/* Starting Stones */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm font-medium game-text-muted">
          <CircleDot className="w-4 h-4 game-accent-text shrink-0" />
          <span>{t('setup.stonesPerPit')}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {STONES_PRESETS.map((preset) => {
            const active = safeCfg.stonesPerPit === preset.stones;
            return (
              <button
                key={preset.stones}
                data-reaction-target={`mancala-stones:${preset.stones}`}
                type="button"
                disabled={readOnly}
                onClick={() => update({ stonesPerPit: preset.stones })}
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

      {/* Rule Variant & Extra Turn */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          data-reaction-target="mancala-variant"
          className="p-3.5 rounded-xl game-surface space-y-2.5"
        >
          <div className="flex items-center gap-2 text-sm font-medium game-text-muted">
            <Layers className="w-4 h-4 game-accent-text shrink-0" />
            <span>{t('setup.variant')}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['capture', 'avalanche'] as MancalaRuleVariant[]).map((variant) => {
              const active = safeCfg.ruleVariant === variant;
              return (
                <button
                  key={variant}
                  type="button"
                  disabled={readOnly}
                  onClick={() => update({ ruleVariant: variant })}
                  className={`h-10 px-2 rounded-xl border text-sm font-medium transition disabled:opacity-80 truncate ${
                    active ? 'game-accent-card shadow' : 'game-control'
                  }`}
                >
                  {variant === 'capture'
                    ? t('setup.variantCapture')
                    : t('setup.variantAvalanche')}
                </button>
              );
            })}
          </div>
          <p className="text-sm game-text-muted leading-snug">
            {safeCfg.ruleVariant === 'capture'
              ? t('setup.variantCaptureDesc')
              : t('setup.variantAvalancheDesc')}
          </p>
        </div>

        <button
          data-reaction-target="mancala-extraturn"
          type="button"
          disabled={readOnly}
          aria-pressed={safeCfg.extraTurn}
          onClick={() => update({ extraTurn: !safeCfg.extraTurn })}
          className={`p-3.5 rounded-xl border text-left transition flex items-start justify-between gap-3 disabled:opacity-80 ${
            safeCfg.extraTurn ? 'game-accent-card shadow' : 'game-surface-interactive'
          }`}
        >
          <div className="min-w-0 space-y-1">
            <div className="text-base font-medium game-text">{t('setup.extraTurnTitle')}</div>
            <p className="text-sm game-text-secondary leading-relaxed">
              {t('setup.extraTurnDesc')}
            </p>
          </div>
          <span
            className={`px-3 h-8 rounded-lg text-sm font-medium inline-flex items-center shrink-0 border ${
              safeCfg.extraTurn ? 'game-accent-badge' : 'game-control game-text-muted'
            }`}
          >
            {safeCfg.extraTurn ? t('setup.on') : t('setup.off')}
          </span>
        </button>
      </div>

      {showRules && <RulesModal config={safeCfg} onClose={() => setShowRules(false)} />}
    </div>
  );
};

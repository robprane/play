import React from 'react';
import { Eye, Home, RotateCcw, Scale, Trophy } from 'lucide-react';
import { getPlatformColorMeta } from '../../../platform/colors';
import { useDialogBackHandler } from '../../../platform/dialogBackStack';
import { RenegadeEngine } from '../engine/RenegadeEngine';
import { useRenegadeT } from '../i18n';

interface GameOverModalProps {
  engine: RenegadeEngine;
  localOutcome?: 'win' | 'loss' | 'neutral';
  isRoomGame: boolean;
  canStartRematch: boolean;
  onPlayAgain: () => void;
  onBackToMenu: () => void;
  onInspectBoard: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  engine,
  localOutcome = 'neutral',
  isRoomGame,
  canStartRematch,
  onPlayAgain,
  onBackToMenu,
  onInspectBoard,
}) => {
  useDialogBackHandler(true, onInspectBoard);
  const { t } = useRenegadeT();
  const winner =
    engine.winnerId !== null
      ? engine.players.find((p) => p.id === engine.winnerId) ?? null
      : null;
  const winnerColor = winner ? getPlatformColorMeta(winner.color) : null;
  const counts = engine.getCounts();

  const rulesetSummary = engine.config.misere
    ? `${engine.config.boardSize}×${engine.config.boardSize} • ${t('game.misereBadge')}`
    : `${engine.config.boardSize}×${engine.config.boardSize}`;

  return (
    <div className="fixed inset-0 z-50 play-modal-enter game-modal-backdrop backdrop-blur-sm flex items-center justify-center p-4">
      <div className="game-panel border-2 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl">
        <div className="p-6 text-center space-y-3 border-b game-divider">
          <div className="w-16 h-16 mx-auto rounded-2xl game-surface flex items-center justify-center shadow-inner">
            {winner && winnerColor ? (
              <div
                className="w-10 h-10 rounded-full border-2 border-white/70 shadow-lg flex items-center justify-center"
                style={{ backgroundColor: winnerColor.hex }}
              >
                <Trophy className="w-5 h-5 text-white drop-shadow" />
              </div>
            ) : (
              <Scale className="w-8 h-8 game-accent-text" />
            )}
          </div>

          <h2
            className={`text-2xl font-medium ${
              winner && localOutcome === 'loss'
                ? 'text-rose-600 dark:text-rose-300'
                : 'game-text'
            }`}
          >
            {!winner
              ? t('gameOver.drawTitle')
              : localOutcome === 'win'
                ? t('gameOver.winTitle')
                : localOutcome === 'loss'
                  ? t('gameOver.defeatTitle')
                  : t('gameOver.completeTitle')}
          </h2>

          {winner && winnerColor ? (
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full game-accent-badge text-base font-medium">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/60 shrink-0"
                  style={{ backgroundColor: winnerColor.hex }}
                />
                <span>
                  {t('gameOver.winner')} {winner.name}
                </span>
              </div>
              {engine.config.misere && (
                <p className="text-sm game-text-muted">{t('gameOver.misereWinNote')}</p>
              )}
            </div>
          ) : (
            <p className="text-sm game-text-secondary">{t('gameOver.drawDesc')}</p>
          )}
        </div>

        <div className="p-5 space-y-4">
          {/* Player Final Disc Counts */}
          <div className="grid grid-cols-2 gap-3">
            {engine.players.map((pl, idx) => {
              const cMeta = getPlatformColorMeta(pl.color);
              const isWinner = engine.winnerId === pl.id;
              return (
                <div
                  key={pl.id}
                  className={`rounded-xl p-3 border text-center ${
                    isWinner ? 'game-accent-card shadow' : 'game-surface'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5 text-sm game-text-secondary">
                    <span
                      className="w-3 h-3 rounded-full border border-white/60 shrink-0"
                      style={{ backgroundColor: cMeta.hex }}
                    />
                    <span className="truncate max-w-[9rem]">{pl.name}</span>
                  </div>
                  <div className="text-2xl font-medium game-text tabular-nums mt-0.5">
                    {counts[idx] ?? 0}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="game-surface rounded-xl p-3 text-center">
              <div className="text-sm game-text-muted">{t('gameOver.totalMoves')}</div>
              <div className="text-xl font-medium game-text tabular-nums mt-0.5">
                {engine.moveCount}
              </div>
            </div>
            <div className="game-surface rounded-xl p-3 text-center">
              <div className="text-sm game-text-muted">{t('gameOver.boardSummary')}</div>
              <div className="text-xl font-medium game-text tabular-nums mt-0.5">
                {rulesetSummary}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={onInspectBoard}
              className="flex-1 min-w-[8.5rem] h-11 px-4 rounded-xl game-control text-sm font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Eye className="w-4 h-4 game-accent-text shrink-0" />
              <span>{t('gameOver.inspectBoard')}</span>
            </button>

            {(!isRoomGame || canStartRematch) && (
              <button
                type="button"
                onClick={onPlayAgain}
                className="flex-1 min-w-[8.5rem] h-11 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-medium inline-flex items-center justify-center gap-1.5 shadow"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>{t('gameOver.playAgain')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onBackToMenu}
              className="w-full h-11 px-4 rounded-xl game-surface-interactive border text-sm font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Home className="w-4 h-4 game-accent-text shrink-0" />
              <span>{isRoomGame ? t('gameOver.backToRoom') : t('gameOver.backToMenu')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

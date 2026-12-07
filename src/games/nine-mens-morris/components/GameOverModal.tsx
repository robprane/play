import React from 'react';
import { Eye, Handshake, Home, RotateCcw, Trophy } from 'lucide-react';
import { getPlatformColorMeta } from '../../../platform/colors';
import { useDialogBackHandler } from '../../../platform/dialogBackStack';
import { NineMensMorrisEngine } from '../engine/NineMensMorrisEngine';
import { useNMMT } from '../i18n';

interface GameOverModalProps {
  engine: NineMensMorrisEngine;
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
  const { t } = useNMMT();
  const winner =
    engine.winnerId !== null
      ? engine.players.find((p) => p.id === engine.winnerId) ?? null
      : null;
  const winnerColor = winner ? getPlatformColorMeta(winner.color) : null;
  const boardCounts = engine.getBoardCounts();
  const rem0 = boardCounts[0] + engine.piecesInHand[0];
  const rem1 = boardCounts[1] + engine.piecesInHand[1];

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
              <Handshake className="w-8 h-8 game-accent-text" />
            )}
          </div>

          <h2
            className={`text-2xl font-medium ${
              winner && localOutcome === 'loss'
                ? 'text-rose-600 dark:text-rose-300'
                : 'game-text'
            }`}
          >
            {engine.isDraw
              ? t('gameOver.drawTitle')
              : localOutcome === 'win'
                ? t('gameOver.winTitle')
                : localOutcome === 'loss'
                  ? t('gameOver.defeatTitle')
                  : t('gameOver.completeTitle')}
          </h2>

          {winner && winnerColor ? (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full game-accent-badge text-base font-medium">
              <span
                className="w-3.5 h-3.5 rounded-full border border-white/60 shrink-0"
                style={{ backgroundColor: winnerColor.hex }}
              />
              <span>
                {t('gameOver.winner')} {winner.name}
              </span>
            </div>
          ) : (
            <p className="text-sm game-text-muted">{t('gameOver.drawDesc')}</p>
          )}
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="game-surface rounded-xl p-3 text-center">
              <div className="text-sm game-text-muted">{t('gameOver.totalMoves')}</div>
              <div className="text-xl font-medium game-text tabular-nums mt-0.5">
                {engine.moveCount}
              </div>
            </div>
            <div className="game-surface rounded-xl p-3 text-center">
              <div className="text-sm game-text-muted">{t('gameOver.remainingPieces')}</div>
              <div className="text-xl font-medium game-text tabular-nums mt-0.5">
                {rem0} : {rem1}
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
                className="flex-1 min-w-[8.5rem] h-11 px-4 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 shadow"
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

import React from 'react';
import { Trophy, RotateCcw, Home, Eye } from 'lucide-react';
import { useDialogBackHandler } from '../../../platform/dialogBackStack';
import { CarcassonneEngine } from '../engine/GameEngine';
import { AI_PERSONALITIES, PLAYER_COLORS } from '../engine/resources';
import { DeckName } from '../engine/types';
import { useCarcassonneT } from '../i18n';

interface GameOverModalProps {
  engine: CarcassonneEngine;
  isRoomGame?: boolean;
  canStartRematch?: boolean;
  onPlayAgain: () => void;
  onBackToMenu: () => void;
  onInspectBoard: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  engine,
  isRoomGame = false,
  canStartRematch = true,
  onPlayAgain,
  onBackToMenu,
  onInspectBoard,
}) => {
  useDialogBackHandler(true, onInspectBoard);
  const { t } = useCarcassonneT();
  const sortedPlayers = [...engine.players].sort((a, b) => b.score - a.score);
  const topScore = sortedPlayers[0]?.score ?? 0;
  const hasTraders = engine.enabledDecks.includes(DeckName.TradersAndBuilders);

  const getPortraitUrl = (portraitId: number) => {
    const p = AI_PERSONALITIES.find((a) => a.id === portraitId);
    return p ? p.portraitSmall : AI_PERSONALITIES[0].portraitSmall;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center game-modal-backdrop play-modal-backdrop-enter p-4">
      <div className="game-modal play-modal-enter rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 game-modal-header flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl game-accent-badge flex items-center justify-center">
              <Trophy className="w-7 h-7 game-accent-text" />
            </div>
            <div>
              <h2 className="text-2xl font-medium game-text">{t('gameOver.title')}</h2>
              <p className="text-base game-accent-text">
                {t('gameOver.winner')}{' '}
                <strong className="game-text">
                  {sortedPlayers
                    .filter((p) => p.score === topScore)
                    .map((p) => p.name)
                    .join(', ')}
                </strong>{' '}
                ({topScore} {t('game.pts')})
              </p>
            </div>
          </div>

          <button
            onClick={onInspectBoard}
            className="flex items-center gap-2 px-4 py-2 rounded-xl game-control text-sm sm:text-base font-medium transition"
          >
            <Eye className="w-4 h-4" />
            <span>{t('gameOver.inspectBoard')}</span>
          </button>
        </div>

        {/* Score Breakdown Table */}
        <div className="p-6 overflow-x-auto overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b game-divider text-sm uppercase tracking-wider game-text-muted">
                <th className="py-3 px-3">{t('gameOver.rank')}</th>
                <th className="py-3 px-3">{t('gameOver.player')}</th>
                <th className="py-3 px-2 text-center">{t('gameOver.cities')}</th>
                <th className="py-3 px-2 text-center">{t('gameOver.roads')}</th>
                <th className="py-3 px-2 text-center">{t('gameOver.cloisters')}</th>
                <th className="py-3 px-2 text-center">{t('gameOver.fields')}</th>
                <th className="py-3 px-2 text-center">{t('gameOver.incomplete')}</th>
                {hasTraders && <th className="py-3 px-2 text-center">{t('gameOver.goods')}</th>}
                <th className="py-3 px-3 text-right game-accent-text">{t('gameOver.total')}</th>
              </tr>
            </thead>
            <tbody className="divide-y game-divider text-base">
              {sortedPlayers.map((pl, idx) => {
                const isWinner = pl.score === topScore;
                const openTotal =
                  pl.summary.openCities + pl.summary.openRoads + pl.summary.openCloisters;
                const colorMeta = PLAYER_COLORS[pl.color];
                return (
                  <tr
                    key={pl.id}
                    className={
                      isWinner
                        ? 'bg-amber-500/12 font-medium game-text'
                        : 'game-text-primary hover:bg-amber-500/6'
                    }
                  >
                    <td className="py-3.5 px-3 font-medium">
                      {isWinner ? (
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-500 text-stone-950 font-medium">
                          1
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full game-surface game-text-muted">
                          {idx + 1}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={getPortraitUrl(pl.portraitId)}
                          alt={pl.name}
                          className="w-10 h-10 rounded-lg object-cover border-2"
                          style={{ borderColor: colorMeta.hex }}
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full inline-block"
                              style={{ backgroundColor: colorMeta.hex }}
                            />
                            <span className="font-medium">{pl.name}</span>
                          </div>
                          <span className="text-sm game-text-muted">
                            {pl.isAI ? t('gameOver.aiBot') : t('gameOver.human')}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-2 text-center">{pl.summary.closedCities}</td>
                    <td className="py-3.5 px-2 text-center">{pl.summary.closedRoads}</td>
                    <td className="py-3.5 px-2 text-center">{pl.summary.closedCloisters}</td>
                    <td className="py-3.5 px-2 text-center">{pl.summary.fields}</td>
                    <td className="py-3.5 px-2 text-center game-text-secondary">{openTotal}</td>
                    {hasTraders && (
                      <td className="py-3.5 px-2 text-center">
                        <div>{pl.summary.goodsBonus}</div>
                        <div className="text-sm game-text-muted">
                          🍷{pl.goods.wine} 🌾{pl.goods.crop} 🧵{pl.goods.cloth}
                        </div>
                      </td>
                    )}
                    <td className="py-3.5 px-3 text-right text-xl font-medium game-accent-text">
                      {pl.score}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 game-surface border-t game-divider flex flex-wrap items-center justify-end gap-3">
          <button
            onClick={onBackToMenu}
            className="cursor-pointer flex items-center gap-2 px-5 py-2.5 rounded-xl game-control font-medium transition"
          >
            <Home className="w-4 h-4" />
            <span>{isRoomGame ? t('gameOver.backToRoom') : t('gameOver.backToMenu')}</span>
          </button>
          {canStartRematch && (
            <button
              onClick={onPlayAgain}
              className="cursor-pointer flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-medium shadow-lg transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t('gameOver.playAgain')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};


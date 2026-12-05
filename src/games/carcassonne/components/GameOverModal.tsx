import React from 'react';
import { Trophy, RotateCcw, Home, Eye } from 'lucide-react';
import { CarcassonneEngine } from '../engine/GameEngine';
import { AI_PERSONALITIES, PLAYER_COLORS } from '../engine/resources';
import { DeckName } from '../engine/types';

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
  const sortedPlayers = [...engine.players].sort((a, b) => b.score - a.score);
  const topScore = sortedPlayers[0]?.score ?? 0;
  const hasTraders = engine.enabledDecks.includes(DeckName.TradersAndBuilders);

  const getPortraitUrl = (portraitId: number) => {
    const p = AI_PERSONALITIES.find((a) => a.id === portraitId);
    return p ? p.portraitSmall : AI_PERSONALITIES[0].portraitSmall;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="bg-stone-900 border-2 border-amber-500 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 border-b border-amber-600/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center">
              <Trophy className="w-7 h-7 text-amber-400" />
            </div>
            <div>
              <h2 className="text-2xl font-medium text-amber-100">Игра окончена!</h2>
              <p className="text-base text-amber-300/90">
                Победитель:{' '}
                <strong className="text-amber-200">
                  {sortedPlayers
                    .filter((p) => p.score === topScore)
                    .map((p) => p.name)
                    .join(', ')}
                </strong>{' '}
                ({topScore} очк.)
              </p>
            </div>
          </div>

          <button
            onClick={onInspectBoard}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-sm sm:text-base font-medium border border-stone-600 transition"
          >
            <Eye className="w-4 h-4" />
            <span>Осмотреть поле</span>
          </button>
        </div>

        {/* Score Breakdown Table */}
        <div className="p-6 overflow-x-auto overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-700 text-sm uppercase tracking-wider text-stone-400">
                <th className="py-3 px-3">Место</th>
                <th className="py-3 px-3">Игрок</th>
                <th className="py-3 px-2 text-center">Города</th>
                <th className="py-3 px-2 text-center">Дороги</th>
                <th className="py-3 px-2 text-center">Монастыри</th>
                <th className="py-3 px-2 text-center">Поля</th>
                <th className="py-3 px-2 text-center">Незаверш.</th>
                {hasTraders && <th className="py-3 px-2 text-center">Товары</th>}
                <th className="py-3 px-3 text-right text-amber-300">Итого</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800 text-base">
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
                        ? 'bg-amber-950/35 font-medium text-amber-50'
                        : 'text-stone-200 hover:bg-stone-800/40'
                    }
                  >
                    <td className="py-3.5 px-3 font-medium">
                      {isWinner ? (
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-500 text-stone-950 font-medium">
                          1
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-stone-800 text-stone-400">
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
                          <span className="text-sm text-stone-400">
                            {pl.isAI ? 'ИИ-соперник' : 'Игрок'}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-2 text-center">{pl.summary.closedCities}</td>
                    <td className="py-3.5 px-2 text-center">{pl.summary.closedRoads}</td>
                    <td className="py-3.5 px-2 text-center">{pl.summary.closedCloisters}</td>
                    <td className="py-3.5 px-2 text-center">{pl.summary.fields}</td>
                    <td className="py-3.5 px-2 text-center text-stone-300">{openTotal}</td>
                    {hasTraders && (
                      <td className="py-3.5 px-2 text-center">
                        <div>{pl.summary.goodsBonus}</div>
                        <div className="text-sm text-stone-400">
                          🍷{pl.goods.wine} 🌾{pl.goods.crop} 🧵{pl.goods.cloth}
                        </div>
                      </td>
                    )}
                    <td className="py-3.5 px-3 text-right text-xl font-medium text-amber-400">
                      {pl.score}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-stone-950 border-t border-stone-800 flex flex-wrap items-center justify-end gap-3">
          <button
            onClick={onBackToMenu}
            className="cursor-pointer flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-medium transition"
          >
            <Home className="w-4 h-4" />
            <span>{isRoomGame ? 'К выбору игр в комнате' : 'На главную'}</span>
          </button>
          {canStartRematch && (
            <button
              onClick={onPlayAgain}
              className="cursor-pointer flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-medium shadow-lg transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Сыграть ещё раз</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};


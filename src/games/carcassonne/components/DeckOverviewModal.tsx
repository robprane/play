import React from 'react';
import { X, Layers } from 'lucide-react';
import { useDialogBackHandler } from '../../../platform/dialogBackStack';
import { CarcassonneEngine } from '../engine/GameEngine';
import { getTileSpriteUrl } from '../engine/resources';
import { translateCarcassonneDeckCategory, useCarcassonneT } from '../i18n';

interface DeckOverviewModalProps {
  engine: CarcassonneEngine;
  onClose: () => void;
}

export const DeckOverviewModal: React.FC<DeckOverviewModalProps> = ({ engine, onClose }) => {
  useDialogBackHandler(true, onClose);
  const { locale, t } = useCarcassonneT();
  // Count remaining copies of each tileId in engine.deck (+ engine.currentTile)
  const remainingCounts = new Map<string, number>();
  for (const id of engine.deck) {
    remainingCounts.set(id, (remainingCounts.get(id) || 0) + 1);
  }
  if (engine.currentTile) {
    remainingCounts.set(
      engine.currentTile.id,
      (remainingCounts.get(engine.currentTile.id) || 0) + 1
    );
  }

  // Count placed copies of each tileId on the board
  const placedCounts = new Map<string, number>();
  for (const pt of engine.placedTiles.values()) {
    placedCounts.set(pt.spec.id, (placedCounts.get(pt.spec.id) || 0) + 1);
  }

  // All unique tile IDs involved in this game
  const allIds = Array.from(
    new Set([...remainingCounts.keys(), ...placedCounts.keys()])
  ).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

  const getDeckCategoryName = (id: string) => {
    const num = parseInt(id, 10);
    if (num < 100) return 'Base Game';
    if (num < 200) return 'The River II';
    if (num < 300) return 'Inns & Cathedrals';
    if (num < 400) return 'Traders & Builders';
    if (num < 500) return 'Crop Circles';
    return 'The Festival';
  };

  const grouped = new Map<string, string[]>();
  for (const id of allIds) {
    const cat = getDeckCategoryName(id);
    if (!grouped.has(cat)) grouped.set(cat, []);
    grouped.get(cat)!.push(id);
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center game-modal-backdrop play-modal-backdrop-enter p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="game-modal play-modal-enter rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden"
      >
        <div className="game-modal-header flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Layers className="w-6 h-6 game-accent-text" />
            <div>
              <h2 className="text-xl font-medium game-text">{t('deckModal.title')}</h2>
              <p className="text-sm game-accent-text">
                {t('deckModal.stats', {
                  deck: engine.deck.length + (engine.currentTile ? 1 : 0),
                  board: engine.placedTiles.size,
                })}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg game-control transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {Array.from(grouped.entries()).map(([catName, ids]) => (
            <div key={catName}>
              <h3 className="text-base font-medium uppercase tracking-wider game-accent-text mb-3 border-b game-divider pb-1.5">
                {translateCarcassonneDeckCategory(catName, locale)}
              </h3>
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-3">
                {ids.map((id) => {
                  const rem = remainingCounts.get(id) || 0;
                  const placed = placedCounts.get(id) || 0;
                  const total = rem + placed;
                  return (
                    <div
                      key={id}
                      className={`relative rounded-xl p-2 border flex flex-col items-center transition ${
                        rem > 0
                          ? 'game-accent-card shadow-md'
                          : 'game-surface opacity-45 grayscale'
                      }`}
                    >
                      <img
                        src={getTileSpriteUrl(id)}
                        alt={t('deckModal.tileAlt', { id })}
                        className="w-16 h-16 rounded-md object-cover shadow"
                      />
                      <div className="mt-1.5 text-sm font-medium game-text">
                        {rem} <span className="game-text-muted font-normal">/ {total}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};


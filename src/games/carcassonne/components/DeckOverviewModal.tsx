import React from 'react';
import { X, Layers } from 'lucide-react';
import { CarcassonneEngine } from '../engine/GameEngine';
import { getTileSpriteUrl } from '../engine/resources';

interface DeckOverviewModalProps {
  engine: CarcassonneEngine;
  onClose: () => void;
}

export const DeckOverviewModal: React.FC<DeckOverviewModalProps> = ({ engine, onClose }) => {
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
    if (num < 100) return 'Базовый набор';
    if (num < 200) return 'Река (The River II)';
    if (num < 300) return 'Таверны и соборы (Inns & Cathedrals)';
    if (num < 400) return 'Купцы и строители (Traders & Builders)';
    if (num < 500) return 'Круги на полях (Crop Circles)';
    return 'Праздник (The Festival)';
  };

  const grouped = new Map<string, string[]>();
  for (const id of allIds) {
    const cat = getDeckCategoryName(id);
    if (!grouped.has(cat)) grouped.set(cat, []);
    grouped.get(cat)!.push(id);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-stone-900 border-2 border-amber-600/70 rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 border-b border-amber-700/40">
          <div className="flex items-center gap-3">
            <Layers className="w-6 h-6 text-amber-400" />
            <div>
              <h2 className="text-xl font-medium text-amber-100">Обзор оставшихся плиток</h2>
              <p className="text-sm text-amber-300/80">
                Осталось в стопке: {engine.deck.length + (engine.currentTile ? 1 : 0)} шт. • На поле:{' '}
                {engine.placedTiles.size} шт.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {Array.from(grouped.entries()).map(([catName, ids]) => (
            <div key={catName}>
              <h3 className="text-base font-medium uppercase tracking-wider text-amber-400 mb-3 border-b border-stone-700/80 pb-1.5">
                {catName}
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
                          ? 'bg-stone-800/90 border-amber-600/40 shadow-md'
                          : 'bg-stone-900/60 border-stone-800 opacity-45 grayscale'
                      }`}
                    >
                      <img
                        src={getTileSpriteUrl(id)}
                        alt={`Tile ${id}`}
                        className="w-16 h-16 rounded-md object-cover shadow"
                      />
                      <div className="mt-1.5 text-sm font-medium text-amber-100">
                        {rem} <span className="text-stone-400 font-normal">/ {total}</span>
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


import React from 'react';
import {
  ArrowLeft,
  Bot,
  FolderOpen,
  Play,
  Plus,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { AI_PERSONALITIES, getPlayerColorMeta } from '../../games/carcassonne/engine/resources';
import { AIDifficulty, GameManifest, UniversalPlayerSlot, UniversalSaveRecord } from '../types';
import { PLATFORM_ALL_COLORS } from './RoomHub';

interface LocalGameSetupProps {
  manifest: GameManifest<unknown>;
  players: UniversalPlayerSlot[];
  onChangePlayers: (next: UniversalPlayerSlot[]) => void;
  gameConfig: unknown;
  onChangeGameConfig: (next: unknown) => void;
  localAutosave: UniversalSaveRecord | null;
  onResumeAutosave: (save: UniversalSaveRecord) => void;
  onOpenSaveManager: () => void;
  onStartLocalGame: () => void;
  onBackHome: () => void;
  renderGameSetupOptions?: (ctx: {
    gameId: string;
    config: unknown;
    onChangeConfig: (next: unknown) => void;
    readOnly: boolean;
  }) => React.ReactNode;
}

export const LocalGameSetup: React.FC<LocalGameSetupProps> = ({
  manifest,
  players,
  onChangePlayers,
  gameConfig,
  onChangeGameConfig,
  localAutosave,
  onResumeAutosave,
  onOpenSaveManager,
  onStartLocalGame,
  onBackHome,
  renderGameSetupOptions,
}) => {
  const getNextAvailableColor = (curr: UniversalPlayerSlot[]) => {
    const used = new Set(curr.map((p) => p.color));
    return PLATFORM_ALL_COLORS.find((c) => !used.has(c)) ?? PLATFORM_ALL_COLORS[0];
  };

  const addPlayerSlot = (asAI: boolean) => {
    if (players.length >= manifest.maxPlayers) return;
    const color = getNextAvailableColor(players);
    const usedAi = new Set(players.map((p) => p.aiPersonalityId));
    const ai =
      AI_PERSONALITIES.find((a) => !usedAi.has(a.id)) ||
      AI_PERSONALITIES[players.length % AI_PERSONALITIES.length];

    if (asAI) {
      onChangePlayers([
        ...players,
        {
          name: ai.nameRu,
          isAI: true,
          aiPersonalityId: ai.id,
          aiDifficulty:
            ai.difficulty === 0 ? 'low' : ai.difficulty === 2 ? 'high' : 'medium',
          aggro: ai.aggro,
          color,
          portraitId: ai.id,
        },
      ]);
    } else {
      const humanIndex = players.filter((p) => !p.isAI).length + 1;
      onChangePlayers([
        ...players,
        {
          name: `Игрок ${humanIndex}`,
          isAI: false,
          aiPersonalityId: ai.id,
          aiDifficulty: 'medium',
          aggro: 1,
          color,
          portraitId: ai.id,
        },
      ]);
    }
  };

  const applyPreset = (humanCount: number, aiCount: number) => {
    const total = Math.min(manifest.maxPlayers, Math.max(manifest.minPlayers, humanCount + aiCount));
    const next: UniversalPlayerSlot[] = [];
    for (let i = 0; i < humanCount && next.length < total; i++) {
      next.push({
        name: players[i]?.name || `Игрок ${i + 1}`,
        isAI: false,
        aiPersonalityId: 3,
        aiDifficulty: 'medium',
        aggro: 1,
        color: PLATFORM_ALL_COLORS[next.length % PLATFORM_ALL_COLORS.length],
        portraitId: (3 + i) % AI_PERSONALITIES.length,
      });
    }
    const aiIndices = [1, 4, 8, 11, 2];
    for (let i = 0; next.length < total; i++) {
      const ai = AI_PERSONALITIES[aiIndices[i % aiIndices.length]];
      next.push({
        name: ai.nameRu,
        isAI: true,
        aiPersonalityId: ai.id,
        aiDifficulty:
          ai.difficulty === 0 ? 'low' : ai.difficulty === 2 ? 'high' : 'medium',
        aggro: ai.aggro,
        color: PLATFORM_ALL_COLORS[next.length % PLATFORM_ALL_COLORS.length],
        portraitId: ai.id,
      });
    }
    onChangePlayers(next);
  };

  const toDifficultyLabel = (d: AIDifficulty) =>
    d === 'low' ? 'Лёгкий ИИ' : d === 'high' ? 'Мастер ИИ' : 'Средний ИИ';

  return (
    <div
      className="app-dvh w-screen overflow-y-auto overflow-x-hidden text-stone-100 flex flex-col items-center py-6 px-4"
      style={{
        backgroundImage: `linear-gradient(rgba(18, 12, 7, 0.85), rgba(10, 7, 4, 0.95)), url('/assets/ui/table2.png')`,
        backgroundRepeat: 'repeat',
      }}
    >
      <div className="max-w-5xl w-full flex flex-col gap-5 pb-10">
        <header className="w-full flex flex-wrap items-center justify-between gap-3 bg-stone-900/95 border border-amber-600/40 rounded-2xl px-4 sm:px-6 py-3.5 shadow-xl">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackHome}
              className="cursor-pointer flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-sm font-medium transition"
            >
              <ArrowLeft className="w-4 h-4 text-amber-400" />
              <span>К играм</span>
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-medium text-amber-100">
                {manifest.titleRu} — Локальная партия
              </h1>
              <p className="text-sm text-stone-400">
                Настройте участников, ботов ИИ и параметры партии
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {localAutosave && !localAutosave.isFinished && (
              <button
                type="button"
                onClick={() => onResumeAutosave(localAutosave)}
                className="cursor-pointer flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm shadow transition"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Продолжить ({localAutosave.moveHistory.length} х.)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSaveManager}
              className="cursor-pointer flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-amber-200 font-medium text-sm transition"
            >
              <FolderOpen className="w-4 h-4 text-amber-400" />
              <span>Слоты</span>
            </button>
            <button
              type="button"
              onClick={onStartLocalGame}
              className="cursor-pointer flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-medium text-base shadow-lg transition"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Начать партию</span>
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Players Block (7 cols) */}
          <section className="lg:col-span-7 bg-stone-900/90 border border-amber-700/40 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-800">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-400" />
                <h2 className="text-lg font-medium text-amber-100">
                  Участники ({players.length} / {manifest.maxPlayers})
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-sm">
                <button
                  type="button"
                  onClick={() => applyPreset(1, 1)}
                  className="cursor-pointer px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 transition"
                >
                  1 vs 1 ИИ
                </button>
                {manifest.maxPlayers >= 4 && (
                  <button
                    type="button"
                    onClick={() => applyPreset(1, 3)}
                    className="cursor-pointer px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 transition"
                  >
                    1 + 3 ИИ
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => applyPreset(2, 0)}
                  className="cursor-pointer px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 border border-amber-700/50 text-amber-300 transition"
                >
                  2 Игрока
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {players.map((p, idx) => {
                const aiMeta =
                  AI_PERSONALITIES.find((a) => a.id === p.aiPersonalityId) ||
                  AI_PERSONALITIES[0];
                const portraitMeta =
                  AI_PERSONALITIES.find((a) => a.id === p.portraitId) || AI_PERSONALITIES[0];
                const colorMeta = getPlayerColorMeta(p.color);

                return (
                  <div
                    key={idx}
                    className="bg-stone-950/80 border border-stone-800 rounded-xl p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <img
                        src={p.isAI ? aiMeta.portraitSmall : portraitMeta.portraitSmall}
                        alt={p.name}
                        className="w-11 h-11 rounded-xl object-cover border-2 shrink-0"
                        style={{ borderColor: colorMeta.hex }}
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (!p.isAI) {
                                onChangePlayers(
                                  players.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          isAI: true,
                                          name: aiMeta.nameRu,
                                        }
                                      : item
                                  )
                                );
                              } else {
                                onChangePlayers(
                                  players.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          isAI: false,
                                          name: `Игрок ${idx + 1}`,
                                        }
                                      : item
                                  )
                                );
                              }
                            }}
                            className={`cursor-pointer inline-flex items-center gap-1 px-2 py-0.5 rounded text-sm font-medium border ${
                              p.isAI
                                ? 'bg-purple-950/70 text-purple-200 border-purple-700/60'
                                : 'bg-sky-950/70 text-sky-200 border-sky-700/60'
                            }`}
                          >
                            {p.isAI ? <Bot className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                            <span>{p.isAI ? 'Бот ИИ' : 'Человек'}</span>
                          </button>

                          {p.isAI && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-700/60 text-sm">
                              {toDifficultyLabel(p.aiDifficulty)}
                            </span>
                          )}
                        </div>

                        {p.isAI ? (
                          <select
                            value={p.aiPersonalityId}
                            onChange={(e) => {
                              const newId = Number(e.target.value);
                              const chosen = AI_PERSONALITIES.find((a) => a.id === newId)!;
                              onChangePlayers(
                                players.map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        aiPersonalityId: chosen.id,
                                        portraitId: chosen.id,
                                        name: chosen.nameRu,
                                        aiDifficulty:
                                          chosen.difficulty === 0
                                            ? 'low'
                                            : chosen.difficulty === 2
                                              ? 'high'
                                              : 'medium',
                                        aggro: chosen.aggro,
                                      }
                                    : item
                                )
                              );
                            }}
                            className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1 text-sm font-medium text-amber-100 w-full sm:w-56"
                          >
                            {AI_PERSONALITIES.map((ai) => (
                              <option key={ai.id} value={ai.id}>
                                {ai.titleRu}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={p.name}
                            onChange={(e) =>
                              onChangePlayers(
                                players.map((item, i) =>
                                  i === idx ? { ...item, name: e.target.value } : item
                                )
                              )
                            }
                            className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1 text-sm font-medium text-white w-full sm:w-52"
                          />
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <div className="flex items-center gap-1 bg-stone-900 p-1.5 rounded-lg border border-stone-800">
                        {PLATFORM_ALL_COLORS.map((col) => {
                          const cMeta = getPlayerColorMeta(col);
                          const isCol = p.color === col;
                          return (
                            <button
                              key={col}
                              type="button"
                              title={cMeta.nameRu}
                              onClick={() => {
                                const otherIdx = players.findIndex(
                                  (other, oIdx) => oIdx !== idx && other.color === col
                                );
                                if (otherIdx !== -1) {
                                  const oldColor = p.color;
                                  onChangePlayers(
                                    players.map((item, i) =>
                                      i === idx
                                        ? { ...item, color: col }
                                        : i === otherIdx
                                          ? { ...item, color: oldColor }
                                          : item
                                    )
                                  );
                                } else {
                                  onChangePlayers(
                                    players.map((item, i) =>
                                      i === idx ? { ...item, color: col } : item
                                    )
                                  );
                                }
                              }}
                              className={`cursor-pointer w-4 h-4 rounded-full transition ${
                                isCol ? 'scale-125 ring-2 ring-white' : 'opacity-65 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: cMeta.hex }}
                            />
                          );
                        })}
                      </div>
                      {players.length > manifest.minPlayers && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangePlayers(players.filter((_, i) => i !== idx))
                          }
                          className="cursor-pointer p-1.5 rounded-lg bg-stone-900 hover:bg-rose-950 text-stone-400 hover:text-rose-300 border border-stone-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {players.length < manifest.maxPlayers && (
              <div className="pt-2 border-t border-stone-800 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => addPlayerSlot(false)}
                  className="cursor-pointer flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-sky-200 border border-sky-700/40 text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  <span>Добавить человека</span>
                </button>
                <button
                  type="button"
                  onClick={() => addPlayerSlot(true)}
                  className="cursor-pointer flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-purple-200 border border-purple-700/40 text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  <span>Добавить бота (ИИ)</span>
                </button>
              </div>
            )}
          </section>

          {/* Custom Setup Options (5 cols) */}
          <section className="lg:col-span-5 bg-stone-900/90 border border-amber-700/40 rounded-2xl p-4 sm:p-5 shadow-xl">
            {renderGameSetupOptions ? (
              renderGameSetupOptions({
                gameId: manifest.id,
                config: gameConfig,
                onChangeConfig: onChangeGameConfig,
                readOnly: false,
              })
            ) : (
              <div className="text-sm text-stone-400">
                Стандартные правила игры.
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

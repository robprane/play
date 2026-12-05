import React from 'react';
import { ArrowLeft, Bot, Eye, Play, Plus, Trash2, User, Users } from 'lucide-react';
import { GameIcon } from '../../games/GameIcon';
import { PLATFORM_ALL_COLORS, getPlatformColorMeta } from '../colors';
import { ConnectedPeerInfo } from '../MultiplayerSync';
import {
  AIDifficulty,
  GameManifest,
  UniversalPlayerSlot,
  UniversalSaveRecord,
} from '../types';

export interface GameAIPreset {
  id: number;
  name: string;
  title: string;
  difficulty: AIDifficulty;
  aggro: number;
  portraitSmall: string;
}

interface PlayersStepProps {
  manifest: GameManifest<unknown>;
  isOnlineRoom: boolean;
  isHost: boolean;
  localPeerId: string;
  localPlayerName: string;
  connectedPeers: ConnectedPeerInfo[];
  players: UniversalPlayerSlot[];
  onChangePlayers: (next: UniversalPlayerSlot[]) => void;
  aiPresets?: GameAIPreset[];
  autosave: UniversalSaveRecord | null;
  onResumeAutosave: (save: UniversalSaveRecord) => void;
  onBack: () => void;
  onStartGame: () => void;
}

const DEFAULT_AI_PRESETS: GameAIPreset[] = [
  { id: 0, name: 'Rook', title: 'Rook (Easy)', difficulty: 'low', aggro: 0.25, portraitSmall: '' },
  { id: 1, name: 'Clara', title: 'Clara (Medium)', difficulty: 'medium', aggro: 0.5, portraitSmall: '' },
  { id: 2, name: 'Vex', title: 'Vex (Master)', difficulty: 'high', aggro: 0.8, portraitSmall: '' },
];

export const PlayersStep: React.FC<PlayersStepProps> = ({
  manifest,
  isOnlineRoom,
  isHost,
  localPeerId,
  localPlayerName,
  connectedPeers,
  players,
  onChangePlayers,
  aiPresets,
  autosave,
  onResumeAutosave,
  onBack,
  onStartGame,
}) => {
  const bots = aiPresets && aiPresets.length > 0 ? aiPresets : DEFAULT_AI_PRESETS;

  const allPeers = [
    { peerId: localPeerId, playerName: localPlayerName },
    ...connectedPeers.map((p) => ({ peerId: p.peerId, playerName: p.playerName })),
  ];

  const assignedPeerIds = new Set(
    players.filter((p) => !p.isAI && p.ownerPeerId).map((p) => p.ownerPeerId as string)
  );
  const spectators = isOnlineRoom
    ? allPeers.filter((p) => !assignedPeerIds.has(p.peerId))
    : [];

  const getNextAvailableColor = (curr: UniversalPlayerSlot[]) => {
    const used = new Set(curr.map((p) => p.color));
    return PLATFORM_ALL_COLORS.find((c) => !used.has(c)) ?? PLATFORM_ALL_COLORS[0];
  };

  const addPlayerSlot = (asAI: boolean) => {
    if (!isHost || players.length >= manifest.maxPlayers) return;
    const color = getNextAvailableColor(players);
    const usedAi = new Set(players.map((p) => p.aiPersonalityId));
    const bot = bots.find((a) => !usedAi.has(a.id)) || bots[players.length % bots.length];

    if (asAI) {
      onChangePlayers([
        ...players,
        {
          name: bot.name,
          isAI: true,
          aiPersonalityId: bot.id,
          aiDifficulty: bot.difficulty,
          aggro: bot.aggro,
          color,
          portraitId: bot.id,
        },
      ]);
    } else {
      const humanCount = players.filter((p) => !p.isAI).length + 1;
      onChangePlayers([
        ...players,
        {
          name: `Player ${humanCount}`,
          isAI: false,
          aiPersonalityId: bot.id,
          aiDifficulty: 'medium',
          aggro: 1,
          color,
          portraitId: bot.id,
        },
      ]);
    }
  };

  const applyPreset = (humanCount: number, aiCount: number) => {
    if (!isHost) return;
    const total = Math.min(manifest.maxPlayers, Math.max(manifest.minPlayers, humanCount + aiCount));
    const next: UniversalPlayerSlot[] = [];
    for (let i = 0; i < humanCount && next.length < total; i++) {
      next.push({
        name: i === 0 ? localPlayerName : players[i]?.name || `Player ${i + 1}`,
        isAI: false,
        aiPersonalityId: bots[0].id,
        aiDifficulty: 'medium',
        aggro: 1,
        color: PLATFORM_ALL_COLORS[next.length % PLATFORM_ALL_COLORS.length],
        portraitId: bots[(i + 1) % bots.length].id,
        ownerPeerId: isOnlineRoom && i === 0 ? localPeerId : undefined,
      });
    }
    for (let i = 0; next.length < total; i++) {
      const bot = bots[(i + 1) % bots.length];
      next.push({
        name: bot.name,
        isAI: true,
        aiPersonalityId: bot.id,
        aiDifficulty: bot.difficulty,
        aggro: bot.aggro,
        color: PLATFORM_ALL_COLORS[next.length % PLATFORM_ALL_COLORS.length],
        portraitId: bot.id,
      });
    }
    onChangePlayers(next);
  };

  const updatePlayer = (idx: number, patch: Partial<UniversalPlayerSlot>) => {
    if (!isHost) return;
    onChangePlayers(players.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const difficultyLabel = (d: AIDifficulty) =>
    d === 'low' ? 'Easy' : d === 'high' ? 'Master' : 'Medium';

  return (
    <div className="w-full flex flex-col gap-5">
      <header className="w-full flex flex-wrap items-center justify-between gap-3 bg-stone-900/90 border border-amber-600/35 rounded-2xl px-4 py-3 shadow-xl">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="h-10 px-3.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-amber-400" />
            <span>Back</span>
          </button>

          <GameIcon gameId={manifest.id} className="w-9 h-9 rounded-xl shrink-0" />
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-medium text-amber-100 truncate">
              {manifest.title} — Players ({players.length}/{manifest.maxPlayers})
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 ml-auto shrink-0">
          {autosave && !autosave.isFinished && isHost && (
            <button
              type="button"
              onClick={() => onResumeAutosave(autosave)}
              className="h-10 min-w-[8.5rem] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap tabular-nums shadow shrink-0"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>Resume ({autosave.moveHistory.length})</span>
            </button>
          )}

          {isHost ? (
            <button
              type="button"
              onClick={onStartGame}
              className="h-10 min-w-[8.5rem] px-5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-medium text-base inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-lg shrink-0"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>Start Match</span>
            </button>
          ) : (
            <div className="min-w-[8.5rem] text-right text-sm text-amber-200/80 whitespace-nowrap">
              Waiting for Host…
            </div>
          )}
        </div>
      </header>

      {/* Main Players Panel */}
      <section className="bg-stone-900/90 border border-amber-700/35 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
        {/* Local Quick Presets */}
        {!isOnlineRoom && isHost && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-800">
            <span className="text-sm font-medium text-stone-400 inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-amber-400" />
              Quick Presets
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyPreset(1, 1)}
                className="w-24 h-8 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-sm font-medium inline-flex items-center justify-center whitespace-nowrap"
              >
                1 vs AI
              </button>
              {manifest.maxPlayers >= 4 && (
                <button
                  type="button"
                  onClick={() => applyPreset(1, 3)}
                  className="w-24 h-8 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-sm font-medium inline-flex items-center justify-center whitespace-nowrap"
                >
                  1 + 3 AI
                </button>
              )}
              <button
                type="button"
                onClick={() => applyPreset(2, 0)}
                className="w-24 h-8 rounded-lg bg-stone-800 hover:bg-stone-700 border border-amber-700/50 text-amber-300 text-sm font-medium inline-flex items-center justify-center whitespace-nowrap"
              >
                2 Players
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          {players.map((p, idx) => {
            const botMeta = bots.find((a) => a.id === p.aiPersonalityId) || bots[0];
            const portraitMeta = bots.find((a) => a.id === p.portraitId) || bots[0];
            const colorMeta = getPlatformColorMeta(p.color);
            const isMyOnlineSeat = isOnlineRoom && !p.isAI && p.ownerPeerId === localPeerId;
            const avatarSrc = p.isAI ? botMeta.portraitSmall : portraitMeta.portraitSmall;

            return (
              <div
                key={idx}
                className="bg-stone-950/85 border border-stone-800 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-[1fr_auto] items-center gap-3"
              >
                {/* Left: Avatar + Role Badge + Name / Bot / Peer Assignment */}
                <div className="grid grid-cols-[auto_1fr] items-center gap-3 min-w-0">
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={p.name}
                      className="w-11 h-11 rounded-xl object-cover border-2 shrink-0"
                      style={{ borderColor: colorMeta.hex }}
                    />
                  ) : (
                    <div
                      className="w-11 h-11 rounded-xl border-2 bg-stone-900 flex items-center justify-center shrink-0"
                      style={{ borderColor: colorMeta.hex, color: colorMeta.hex }}
                    >
                      {p.isAI ? <Bot className="w-5 h-5" /> : <User className="w-5 h-5" />}
                    </div>
                  )}

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={!isHost || isMyOnlineSeat}
                        onClick={() => {
                          if (p.isAI) {
                            updatePlayer(idx, {
                              isAI: false,
                              ownerPeerId: undefined,
                              name: `Player ${idx + 1}`,
                            });
                          } else {
                            updatePlayer(idx, {
                              isAI: true,
                              ownerPeerId: undefined,
                              name: botMeta.name,
                            });
                          }
                        }}
                        className={`w-24 h-7 rounded-lg text-sm font-medium border inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                          p.isAI
                            ? 'bg-purple-950/70 text-purple-200 border-purple-700/60'
                            : 'bg-sky-950/70 text-sky-200 border-sky-700/60'
                        }`}
                      >
                        {p.isAI ? <Bot className="w-3.5 h-3.5 shrink-0" /> : <User className="w-3.5 h-3.5 shrink-0" />}
                        <span>{p.isAI ? 'AI Bot' : 'Human'}</span>
                      </button>

                      {p.isAI && (
                        <span className="w-20 h-7 rounded-full bg-amber-950/90 text-amber-300 border border-amber-700/60 text-sm font-medium inline-flex items-center justify-center whitespace-nowrap">
                          {difficultyLabel(p.aiDifficulty)}
                        </span>
                      )}

                      {isOnlineRoom && isMyOnlineSeat && (
                        <span className="px-2 h-7 rounded-lg bg-emerald-950/70 border border-emerald-600/50 text-emerald-300 text-sm inline-flex items-center">
                          You
                        </span>
                      )}
                    </div>

                    {p.isAI ? (
                      <select
                        disabled={!isHost}
                        value={p.aiPersonalityId}
                        onChange={(e) => {
                          const newId = Number(e.target.value);
                          const chosen = bots.find((a) => a.id === newId) || bots[0];
                          updatePlayer(idx, {
                            aiPersonalityId: chosen.id,
                            portraitId: chosen.id,
                            name: chosen.name,
                            aiDifficulty: chosen.difficulty,
                            aggro: chosen.aggro,
                          });
                        }}
                        className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 h-9 text-sm font-medium text-amber-100 w-full sm:w-64 disabled:opacity-75"
                      >
                        {bots.map((ai) => (
                          <option key={ai.id} value={ai.id}>
                            {ai.title}
                          </option>
                        ))}
                      </select>
                    ) : isOnlineRoom ? (
                      <select
                        disabled={!isHost}
                        value={p.ownerPeerId || ''}
                        onChange={(e) => {
                          const pid = e.target.value || undefined;
                          const matched = allPeers.find((pr) => pr.peerId === pid);
                          updatePlayer(idx, {
                            ownerPeerId: pid,
                            name: matched ? matched.playerName : `Seat ${idx + 1}`,
                          });
                        }}
                        className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 h-9 text-sm font-medium text-white w-full sm:w-64 disabled:opacity-75"
                      >
                        <option value="">Open Seat</option>
                        {allPeers.map((pr) => (
                          <option key={pr.peerId} value={pr.peerId}>
                            {pr.playerName}
                            {pr.peerId === localPeerId ? ' (You)' : ''}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        maxLength={24}
                        value={p.name}
                        onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                        className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 h-9 text-sm font-medium text-white w-full sm:w-64 focus:outline-none focus:border-amber-400"
                      />
                    )}
                  </div>
                </div>

                {/* Right: Color Dots + Fixed-Width Remove Slot */}
                <div className="flex items-center justify-end gap-2 shrink-0">
                  <div className="flex items-center gap-1.5 bg-stone-900 px-2.5 py-2 rounded-xl border border-stone-800">
                    {PLATFORM_ALL_COLORS.map((col) => {
                      const cMeta = getPlatformColorMeta(col);
                      const isCol = p.color === col;
                      return (
                        <button
                          key={col}
                          type="button"
                          disabled={!isHost}
                          title={cMeta.name}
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
                              updatePlayer(idx, { color: col });
                            }
                          }}
                          className={`w-4 h-4 rounded-full transition ${
                            isCol ? 'scale-125 ring-2 ring-white' : 'opacity-65 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: cMeta.hex }}
                        />
                      );
                    })}
                  </div>

                  {/* Always reserve w-9 column width so rows align cleanly */}
                  <button
                    type="button"
                    disabled={!isHost || players.length <= manifest.minPlayers}
                    onClick={() =>
                      onChangePlayers(players.filter((_, i) => i !== idx))
                    }
                    title="Remove player"
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                      isHost && players.length > manifest.minPlayers
                        ? 'bg-stone-900 hover:bg-rose-950 text-stone-400 hover:text-rose-300 border-stone-800'
                        : 'invisible pointer-events-none'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Player / Add Bot */}
        {isHost && players.length < manifest.maxPlayers && (
          <div className="pt-2 border-t border-stone-800 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => addPlayerSlot(false)}
              className="h-10 rounded-xl bg-stone-800 hover:bg-stone-700 text-sky-200 border border-sky-700/40 text-sm font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Human</span>
            </button>
            <button
              type="button"
              onClick={() => addPlayerSlot(true)}
              className="h-10 rounded-xl bg-stone-800 hover:bg-stone-700 text-purple-200 border border-purple-700/40 text-sm font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add AI Bot</span>
            </button>
          </div>
        )}

        {/* Spectators Bar */}
        {isOnlineRoom && spectators.length > 0 && (
          <div className="pt-3 border-t border-stone-800 flex flex-wrap items-center gap-2 text-sm text-stone-300">
            <span className="inline-flex items-center gap-1.5 text-stone-400">
              <Eye className="w-4 h-4 text-sky-400" />
              Spectators:
            </span>
            {spectators.map((sp) => (
              <span
                key={sp.peerId}
                className="px-2.5 py-0.5 rounded-lg bg-stone-950 border border-stone-800 text-stone-200"
              >
                {sp.playerName}
                {sp.peerId === localPeerId ? ' (You)' : ''}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

import React from 'react';
import { ArrowLeft, Bot, Eye, Play, Plus, Trash2, User, Users } from 'lucide-react';
import { GameIcon } from '../../games/GameIcon';
import { PLATFORM_ALL_COLORS, getPlatformColorLabel, getPlatformColorMeta } from '../colors';
import { useI18n } from '../i18n';
import { ConnectedPeerInfo } from '../MultiplayerSync';
import {
  AIDifficulty,
  GameAIPreset,
  GameManifest,
  UniversalPlayerSlot,
  UniversalSaveRecord,
} from '../types';

export type { GameAIPreset };

interface PlayersStepProps {
  manifest: GameManifest<unknown>;
  isOnlineRoom: boolean;
  isHost: boolean;
  localPeerId: string;
  localPlayerName: string;
  connectedPeers: ConnectedPeerInfo[];
  players: UniversalPlayerSlot[];
  onChangePlayers: (next: UniversalPlayerSlot[]) => void;
  onRequestPickColor?: (color: number) => void;
  onRequestSpectate?: () => void;
  onRequestJoinSeat?: () => void;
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
  onRequestPickColor,
  onRequestSpectate,
  onRequestJoinSeat,
  aiPresets,
  autosave,
  onResumeAutosave,
  onBack,
  onStartGame,
}) => {
  const { locale, t, localize } = useI18n();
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
  const validPeerIdSet = new Set(allPeers.map((pr) => pr.peerId));
  const openHumanSeatsCount = isOnlineRoom
    ? players.filter((p) => !p.isAI && (!p.ownerPeerId || !validPeerIdSet.has(p.ownerPeerId)))
        .length
    : 0;
  const canStartMatch =
    isHost && players.length >= manifest.minPlayers && openHumanSeatsCount === 0;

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
          name: t('players.playerFallback', { num: humanCount }),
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
        name: i === 0 ? localPlayerName : players[i]?.name || t('players.playerFallback', { num: i + 1 }),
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
    d === 'low' ? t('players.diffLow') : d === 'high' ? t('players.diffHigh') : t('players.diffMedium');

  const hasAutosaveBtn = Boolean(autosave && !autosave.isFinished && isHost);

  return (
    <div className="w-full flex flex-col gap-6">
      <div
        className={`w-full grid grid-cols-[auto_1fr] ${
          hasAutosaveBtn ? 'lg:grid-cols-[auto_1fr_auto]' : 'md:grid-cols-[auto_1fr_auto]'
        } items-center gap-x-3 gap-y-3 min-h-[2.75rem]`}
      >
        <button
          type="button"
          data-nav-back="true"
          onClick={onBack}
          className="order-1 justify-self-start h-10 px-3.5 rounded-xl game-control backdrop-blur-md text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 game-accent-text shrink-0" />
          <span>{t('nav.back')}</span>
        </button>

        <div
          className={`order-3 col-span-2 ${
            hasAutosaveBtn
              ? 'lg:order-2 lg:col-span-1 lg:justify-center'
              : 'md:order-2 md:col-span-1 md:justify-center'
          } flex items-center justify-start gap-2.5 min-w-0`}
        >
          <GameIcon gameId={manifest.id} className="w-9 h-9 rounded-xl shrink-0 shadow-md" />
          <div className="min-w-0 text-left">
            <h1
              className={`text-xl sm:text-2xl font-medium game-text leading-snug ${
                hasAutosaveBtn ? 'lg:truncate' : 'md:truncate'
              }`}
            >
              {t('players.title', {
                title: localize(manifest.title),
                count: players.length,
                max: manifest.maxPlayers,
              })}
            </h1>
          </div>
        </div>

        <div
          className={`order-2 ${
            hasAutosaveBtn ? 'lg:order-3' : 'md:order-3'
          } flex flex-wrap items-center justify-end gap-2 justify-self-end shrink-0`}
        >
          {hasAutosaveBtn && autosave && (
            <button
              type="button"
              onClick={() => onResumeAutosave(autosave)}
              className="h-10 sm:min-w-[8.5rem] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap tabular-nums shadow shrink-0"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>{t('players.resume', { count: autosave.moveHistory.length })}</span>
            </button>
          )}

          {isHost ? (
            <button
              data-reaction-target="start-match-btn"
              data-autofocus="primary"
              type="button"
              disabled={!canStartMatch}
              onClick={onStartGame}
              className="h-10 sm:min-w-[8.5rem] px-4 sm:px-5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-medium text-sm sm:text-base inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-lg shrink-0 disabled:opacity-45"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>{t('players.startMatch')}</span>
            </button>
          ) : (
            <div className="sm:min-w-[8.5rem] text-right text-sm game-accent-text whitespace-nowrap">
              {t('players.waitingHost')}
            </div>
          )}
        </div>
      </div>

      {/* Main Players Panel */}
      <section className="game-panel rounded-2xl p-4 sm:p-5 space-y-4">
        {/* Local Quick Presets */}
        {!isOnlineRoom && isHost && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b game-divider">
            <span className="text-sm font-medium game-text-muted inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 game-accent-text" />
              {t('players.quickPresets')}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyPreset(1, 1)}
                className="min-w-[6.25rem] px-2.5 h-8 rounded-lg game-control text-sm font-medium inline-flex items-center justify-center whitespace-nowrap"
              >
                {t('players.preset1v1')}
              </button>
              {manifest.maxPlayers >= 4 && (
                <button
                  type="button"
                  onClick={() => applyPreset(1, 3)}
                  className="min-w-[6.25rem] px-2.5 h-8 rounded-lg game-control text-sm font-medium inline-flex items-center justify-center whitespace-nowrap"
                >
                  {t('players.preset1v3')}
                </button>
              )}
              <button
                type="button"
                onClick={() => applyPreset(2, 0)}
                className="min-w-[6.25rem] px-2.5 h-8 rounded-lg game-accent-card text-sm font-medium inline-flex items-center justify-center whitespace-nowrap"
              >
                {t('players.preset2p')}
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
                data-reaction-target={`player-slot:${idx}`}
                className="game-surface rounded-xl p-3 grid grid-cols-1 sm:grid-cols-[1fr_auto] items-center gap-3"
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
                      className="w-11 h-11 rounded-xl border-2 game-input flex items-center justify-center shrink-0"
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
                              name: t('players.playerFallback', { num: idx + 1 }),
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
                            ? 'bg-purple-500/15 dark:bg-purple-950/70 text-purple-800 dark:text-purple-200 border-purple-500/45 dark:border-purple-700/60'
                            : 'bg-sky-500/15 dark:bg-sky-950/70 text-sky-800 dark:text-sky-200 border-sky-500/45 dark:border-sky-700/60'
                        }`}
                      >
                        {p.isAI ? <Bot className="w-3.5 h-3.5 shrink-0" /> : <User className="w-3.5 h-3.5 shrink-0" />}
                        <span>{p.isAI ? t('players.aiBot') : t('players.human')}</span>
                      </button>

                      {p.isAI && (
                        <span className="w-20 h-7 rounded-full game-accent-badge text-sm font-medium inline-flex items-center justify-center whitespace-nowrap">
                          {difficultyLabel(p.aiDifficulty)}
                        </span>
                      )}

                      {isOnlineRoom && isMyOnlineSeat && (
                        <>
                          <span className="px-2 h-7 rounded-lg bg-emerald-500/15 dark:bg-emerald-950/70 border border-emerald-500/50 text-emerald-700 dark:text-emerald-300 text-sm inline-flex items-center">
                            {t('players.you')}
                          </span>
                          {onRequestSpectate && (
                            <button
                              type="button"
                              onClick={onRequestSpectate}
                              className="px-2.5 h-7 rounded-lg game-control text-sm font-medium inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
                              <span>{t('players.spectate')}</span>
                            </button>
                          )}
                        </>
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
                        className="game-input rounded-lg px-2.5 h-9 text-sm font-medium w-full sm:w-64 disabled:opacity-75"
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
                            name: matched ? matched.playerName : t('players.seatFallback', { num: idx + 1 }),
                          });
                        }}
                        className="game-input rounded-lg px-2.5 h-9 text-sm font-medium w-full sm:w-64 disabled:opacity-75"
                      >
                        <option value="">{t('players.openSeat')}</option>
                        {allPeers.map((pr) => (
                          <option key={pr.peerId} value={pr.peerId}>
                            {pr.playerName}
                            {pr.peerId === localPeerId ? t('players.youSuffix') : ''}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        maxLength={24}
                        value={p.name}
                        onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                        className="game-input rounded-lg px-2.5 h-9 text-sm font-medium w-full sm:w-64"
                      />
                    )}
                  </div>
                </div>

                {/* Right: Color Dots + Fixed-Width Remove Slot */}
                <div className="flex items-center justify-end gap-2 shrink-0">
                  <div className="flex items-center gap-1.5 game-surface px-2.5 py-2 rounded-xl">
                    {PLATFORM_ALL_COLORS.map((col) => {
                      const cMeta = getPlatformColorMeta(col);
                      const isCol = p.color === col;
                      const colorTakenByOther = players.some(
                        (other, oIdx) => oIdx !== idx && other.color === col
                      );
                      const canGuestPick =
                        !isHost &&
                        isMyOnlineSeat &&
                        !colorTakenByOther &&
                        Boolean(onRequestPickColor);
                      const dotDisabled = isHost ? false : !canGuestPick;
                      const colorLabel = getPlatformColorLabel(col, locale);

                      return (
                        <button
                          key={col}
                          type="button"
                          disabled={dotDisabled}
                          title={
                            !isHost && isMyOnlineSeat && colorTakenByOther
                              ? t('players.colorTaken', { color: colorLabel })
                              : colorLabel
                          }
                          onClick={() => {
                            if (isHost) {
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
                            } else if (canGuestPick && !isCol) {
                              onRequestPickColor?.(col);
                            }
                          }}
                          className={`w-4 h-4 rounded-full transition ${
                            isCol
                              ? 'scale-125 ring-2 ring-amber-500 dark:ring-white'
                              : !isHost && isMyOnlineSeat && colorTakenByOther
                                ? 'opacity-20 cursor-not-allowed'
                                : 'opacity-65 hover:opacity-100'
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
                    title={t('players.removePlayer')}
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                      isHost && players.length > manifest.minPlayers
                        ? 'game-control hover:bg-rose-500/20 hover:text-rose-600 dark:hover:text-rose-300 hover:border-rose-500/50'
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
          <div className="pt-2 border-t game-divider grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              data-reaction-target="add-human-btn"
              type="button"
              onClick={() => addPlayerSlot(false)}
              className="h-10 rounded-xl game-control text-sky-700 dark:text-sky-200 border-sky-500/40 text-sm font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{t('players.addHuman')}</span>
            </button>
            <button
              data-reaction-target="add-bot-btn"
              type="button"
              onClick={() => addPlayerSlot(true)}
              className="h-10 rounded-xl game-control text-purple-700 dark:text-purple-200 border-purple-500/40 text-sm font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{t('players.addBot')}</span>
            </button>
          </div>
        )}

        {/* Open Seat Launch Guard Notice */}
        {isOnlineRoom && openHumanSeatsCount > 0 && (
          <div className="rounded-xl game-accent-card px-3.5 py-2.5 text-sm game-accent-text">
            {t('players.openSeatWarning')}
          </div>
        )}

        {/* Spectators Bar */}
        {isOnlineRoom && spectators.length > 0 && (() => {
          const isLocalSpectator = spectators.some((sp) => sp.peerId === localPeerId);
          const canLocalJoinSeat =
            isLocalSpectator &&
            (openHumanSeatsCount > 0 ||
              players.length < manifest.maxPlayers ||
              players.some((p) => p.isAI));

          return (
            <div
              data-reaction-target="spectators"
              className="pt-3 border-t game-divider flex flex-wrap items-center justify-between gap-2 text-sm game-text-secondary"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 game-text-muted">
                  <Eye className="w-4 h-4 text-sky-500 dark:text-sky-400" />
                  {t('players.spectators')}
                </span>
                {spectators.map((sp) => (
                  <span
                    key={sp.peerId}
                    className="px-2.5 py-0.5 rounded-lg game-surface game-text-primary"
                  >
                    {sp.playerName}
                    {sp.peerId === localPeerId ? t('players.youSuffix') : ''}
                  </span>
                ))}
              </div>
              {canLocalJoinSeat && onRequestJoinSeat && (
                <button
                  type="button"
                  onClick={onRequestJoinSeat}
                  className="h-8 px-3 rounded-lg game-accent-card text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <User className="w-3.5 h-3.5 game-accent-text shrink-0" />
                  <span>{t('players.joinSeat')}</span>
                </button>
              )}
            </div>
          );
        })()}
      </section>
    </div>
  );
};

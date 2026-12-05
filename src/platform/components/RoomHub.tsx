import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Crown,
  Eye,
  FolderOpen,
  Gamepad2,
  Link2,
  MessageCircle,
  Play,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { ALL_GAME_MANIFESTS, getGameManifest } from '../../games/manifests';
import { AI_PERSONALITIES, getPlayerColorMeta } from '../../games/carcassonne/engine/resources';
import { ConnectedPeerInfo, PlatformMultiplayerManager } from '../MultiplayerSync';
import {
  AIDifficulty,
  BoardReaction,
  ReactionAnchor,
  UniversalPlayerSlot,
  UniversalSaveRecord,
} from '../types';

export const PLATFORM_ALL_COLORS = [2, 0, 1, 5, 3, 4, 6]; // Blue, Red, Green, Yellow, Purple, Cyan, Black

interface RoomHubProps {
  mpManager: PlatformMultiplayerManager;
  roomCode: string;
  connectedPeers: ConnectedPeerInfo[];
  combinedSeed: string;
  isHost: boolean;
  hostPeerId: string;
  selectedGameId: string;
  onSelectGame: (gameId: string) => void;
  players: UniversalPlayerSlot[];
  onChangePlayers: (next: UniversalPlayerSlot[]) => void;
  gameConfig: unknown;
  onChangeGameConfig: (next: unknown) => void;
  roomReactions: BoardReaction[];
  onSendReaction: (
    kind: 'emoji' | 'phrase' | 'text',
    content: string,
    anchor: ReactionAnchor
  ) => void;
  roomAutosave: UniversalSaveRecord | null;
  onResumeRoomAutosave: (save: UniversalSaveRecord) => void;
  onOpenSaveManagerForRoom: () => void;
  onTransferHost: (newHostPeerId: string) => void;
  onStartRoomGame: () => void;
  onLeaveRoom: () => void;
  renderGameSetupOptions?: (ctx: {
    gameId: string;
    config: unknown;
    onChangeConfig: (next: unknown) => void;
    readOnly: boolean;
  }) => React.ReactNode;
}

const LOBBY_EMOJIS = ['👏', '🔥', '🏰', '🤔', '😂', '👍'];
const LOBBY_PHRASES = ['Сыграем в это!', 'Готов!', 'Я за!', 'Подождите…'];

export const RoomHub: React.FC<RoomHubProps> = ({
  mpManager,
  roomCode,
  connectedPeers,
  combinedSeed,
  isHost,
  hostPeerId,
  selectedGameId,
  onSelectGame,
  players,
  onChangePlayers,
  gameConfig,
  onChangeGameConfig,
  roomReactions,
  onSendReaction,
  roomAutosave,
  onResumeRoomAutosave,
  onOpenSaveManagerForRoom,
  onTransferHost,
  onStartRoomGame,
  onLeaveRoom,
  renderGameSetupOptions,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showServerlessBox, setShowServerlessBox] = useState(false);
  const [generatedOfferToken, setGeneratedOfferToken] = useState('');
  const [incomingOfferInput, setIncomingOfferInput] = useState('');
  const [generatedAnswerToken, setGeneratedAnswerToken] = useState('');
  const [incomingAnswerInput, setIncomingAnswerInput] = useState('');
  const [webrtcBusy, setWebrtcBusy] = useState(false);
  const [webrtcMsg, setWebrtcMsg] = useState<string | null>(null);
  const [webrtcErr, setWebrtcErr] = useState<string | null>(null);

  const [reactionTargetGameId, setReactionTargetGameId] = useState<string | null>(null);
  const [reactionText, setReactionText] = useState('');
  const longPressTimerRef = useRef<number | null>(null);

  const selectedManifest = getGameManifest(selectedGameId) || ALL_GAME_MANIFESTS[0];
  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/room/${encodeURIComponent(roomCode)}`
      : `/room/${roomCode}`;

  const allRoomPeers = useMemo(() => {
    return [
      {
        peerId: mpManager.localPeer.peerId,
        playerName: mpManager.localPeer.playerName,
        seed: mpManager.localPeer.seed,
        isLocal: true,
      },
      ...connectedPeers.map((p) => ({
        peerId: p.peerId,
        playerName: p.playerName,
        seed: p.seed,
        isLocal: false,
      })),
    ];
  }, [mpManager.localPeer.peerId, mpManager.localPeer.playerName, mpManager.localPeer.seed, connectedPeers]);

  // Spectators are room participants not assigned to any active human player slot
  const activeAssignedPeerIds = useMemo(() => {
    const set = new Set<string>();
    players.forEach((p) => {
      if (!p.isAI && p.ownerPeerId) set.add(p.ownerPeerId);
    });
    return set;
  }, [players]);

  const spectatorPeers = useMemo(
    () => allRoomPeers.filter((p) => !activeAssignedPeerIds.has(p.peerId)),
    [allRoomPeers, activeAssignedPeerIds]
  );

  // Clean timer
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(label);
    window.setTimeout(() => setCopiedKey(null), 2000);
  };

  const getNextAvailableColor = (curr: UniversalPlayerSlot[]) => {
    const used = new Set(curr.map((p) => p.color));
    return PLATFORM_ALL_COLORS.find((c) => !used.has(c)) ?? PLATFORM_ALL_COLORS[0];
  };

  const addPlayerSlot = (asAI: boolean) => {
    if (!isHost || players.length >= selectedManifest.maxPlayers) return;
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
      return;
    }

    const unassignedPeer = allRoomPeers.find((rp) => !activeAssignedPeerIds.has(rp.peerId));
    onChangePlayers([
      ...players,
      {
        name: unassignedPeer?.playerName || `Игрок ${players.length + 1}`,
        isAI: false,
        aiPersonalityId: ai.id,
        aiDifficulty: 'medium',
        aggro: 1,
        color,
        portraitId: ai.id,
        ownerPeerId: unassignedPeer?.peerId,
      },
    ]);
  };

  const removePlayerSlot = (idx: number) => {
    if (!isHost || players.length <= selectedManifest.minPlayers) return;
    onChangePlayers(players.filter((_, i) => i !== idx));
  };

  const updatePlayer = (idx: number, patch: Partial<UniversalPlayerSlot>) => {
    onChangePlayers(
      players.map((p, i) => {
        if (i !== idx) return p;
        const next = { ...p, ...patch };
        if (
          !next.isAI &&
          next.ownerPeerId === mpManager.localPeer.peerId &&
          patch.name !== undefined
        ) {
          mpManager.setLocalPlayerName(next.name);
        }
        return next;
      })
    );
  };

  const sendCardReaction = (
    gameId: string,
    kind: 'emoji' | 'phrase' | 'text',
    content: string
  ) => {
    const clean = content.trim().slice(0, 60);
    if (!clean) return;
    onSendReaction(kind, clean, {
      scope: 'lobby-card',
      targetId: gameId,
      x: 0.5,
      y: 0.25,
    });
    setReactionTargetGameId(null);
    setReactionText('');
  };

  const toUiDifficultyLabel = (d: AIDifficulty) =>
    d === 'low' ? 'Лёгкий ИИ' : d === 'high' ? 'Мастер ИИ' : 'Средний ИИ';

  return (
    <div
      className="app-dvh w-screen overflow-y-auto overflow-x-hidden text-stone-100 flex flex-col items-center py-5 px-4"
      style={{
        backgroundImage: `linear-gradient(rgba(18, 12, 7, 0.86), rgba(10, 7, 4, 0.96)), url('/assets/ui/table2.png')`,
        backgroundRepeat: 'repeat',
      }}
    >
      <div className="max-w-6xl w-full flex flex-col gap-5 pb-12">
        {/* Top Room Header */}
        <header className="bg-stone-900/95 border border-sky-500/50 rounded-3xl px-4 sm:px-6 py-4 shadow-2xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onLeaveRoom}
              className="cursor-pointer flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-sm font-medium transition"
            >
              <ArrowLeft className="w-4 h-4 text-amber-400" />
              <span>На главную</span>
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-medium text-sky-100">
                  Комната {roomCode}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-500/60 text-emerald-300 text-sm font-medium">
                  Участников: {allRoomPeers.length}
                </span>
              </div>
              <p className="text-sm text-stone-400">
                {isHost
                  ? 'Вы — хост комнаты. Выбирайте игру, настраивайте слоты и запускайте партию.'
                  : 'Вы в комнате. Реагируйте на карточки игр — хост видит всё в реальном времени.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copyText(inviteUrl, 'invite')}
              className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-medium shadow transition"
            >
              <Copy className="w-4 h-4" />
              <span>
                {copiedKey === 'invite' ? 'Ссылка скопирована!' : 'Скопировать ссылку-приглашение'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowServerlessBox((v) => !v)}
              className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-300 text-sm font-medium transition"
            >
              <Link2 className="w-4 h-4 text-amber-400" />
              <span>P2P вручную</span>
            </button>
          </div>
        </header>

        {/* Serverless CC1 fallback box */}
        {showServerlessBox && (
          <section className="bg-stone-900/95 border border-amber-600/40 rounded-2xl p-4 space-y-3">
            <div className="text-sm sm:text-base font-medium text-amber-200">
              Резервное прямое подключение P2P без сервера (коды CC1-...)
            </div>
            {(webrtcMsg || webrtcErr) && (
              <div
                className={`px-3 py-2 rounded-xl text-sm border ${
                  webrtcErr
                    ? 'bg-rose-950/80 border-rose-600 text-rose-200'
                    : 'bg-sky-950/70 border-sky-600 text-sky-200'
                }`}
              >
                {webrtcErr || webrtcMsg}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div className="bg-stone-950/80 border border-stone-800 rounded-xl p-3 space-y-2">
                <button
                  type="button"
                  disabled={webrtcBusy}
                  onClick={async () => {
                    setWebrtcBusy(true);
                    setWebrtcErr(null);
                    try {
                      const { token } = await mpManager.createManualOfferToken();
                      setGeneratedOfferToken(token);
                      setWebrtcMsg('Offer готов — отправьте другу.');
                    } catch (e) {
                      setWebrtcErr(String(e));
                    } finally {
                      setWebrtcBusy(false);
                    }
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-medium"
                >
                  1. Создать Offer (Хост)
                </button>
                {generatedOfferToken && (
                  <div className="flex gap-1.5">
                    <input
                      readOnly
                      value={generatedOfferToken}
                      className="flex-1 bg-stone-900 border border-stone-700 rounded px-2 py-1 font-mono text-sm text-amber-200"
                    />
                    <button
                      type="button"
                      onClick={() => copyText(generatedOfferToken, 'offer')}
                      className="px-2.5 py-1 rounded bg-stone-800 text-amber-300"
                    >
                      {copiedKey === 'offer' ? 'OK' : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                )}
                <div className="flex gap-1.5">
                  <input
                    value={incomingAnswerInput}
                    onChange={(e) => setIncomingAnswerInput(e.target.value)}
                    placeholder="Вставьте Answer..."
                    className="flex-1 bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 font-mono text-sm"
                  />
                  <button
                    type="button"
                    disabled={webrtcBusy || !incomingAnswerInput.trim()}
                    onClick={async () => {
                      setWebrtcBusy(true);
                      setWebrtcErr(null);
                      try {
                        await mpManager.acceptManualAnswerToken(incomingAnswerInput);
                        setIncomingAnswerInput('');
                        setWebrtcMsg('Соединение установлено!');
                      } catch (e) {
                        setWebrtcErr(String(e));
                      } finally {
                        setWebrtcBusy(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-medium"
                  >
                    ОК
                  </button>
                </div>
              </div>

              <div className="bg-stone-950/80 border border-stone-800 rounded-xl p-3 space-y-2">
                <div className="flex gap-1.5">
                  <input
                    value={incomingOfferInput}
                    onChange={(e) => setIncomingOfferInput(e.target.value)}
                    placeholder="Вставьте Offer от хоста..."
                    className="flex-1 bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 font-mono text-sm"
                  />
                  <button
                    type="button"
                    disabled={webrtcBusy || !incomingOfferInput.trim()}
                    onClick={async () => {
                      setWebrtcBusy(true);
                      setWebrtcErr(null);
                      try {
                        const ans = await mpManager.acceptManualOfferAndCreateAnswer(
                          incomingOfferInput
                        );
                        setGeneratedAnswerToken(ans);
                        setWebrtcMsg('Ответ готов — отправьте хосту.');
                      } catch (e) {
                        setWebrtcErr(String(e));
                      } finally {
                        setWebrtcBusy(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-medium"
                  >
                    Принять
                  </button>
                </div>
                {generatedAnswerToken && (
                  <div className="flex gap-1.5">
                    <input
                      readOnly
                      value={generatedAnswerToken}
                      className="flex-1 bg-stone-900 border border-stone-700 rounded px-2 py-1 font-mono text-sm text-sky-200"
                    />
                    <button
                      type="button"
                      onClick={() => copyText(generatedAnswerToken, 'answer')}
                      className="px-2.5 py-1 rounded bg-stone-800 text-sky-300"
                    >
                      {copiedKey === 'answer' ? 'OK' : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Connected Room Peers + Host Transfer + Combined Seed */}
        <section className="bg-stone-900/90 border border-stone-800 rounded-2xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300 mr-1">
              <ShieldCheck className="w-4 h-4" />
              В комнате:
            </span>
            {allRoomPeers.map((peer) => {
              const peerIsHost = peer.peerId === hostPeerId;
              const isSpectator = !activeAssignedPeerIds.has(peer.peerId);
              return (
                <div
                  key={peer.peerId}
                  className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 ${
                    peerIsHost
                      ? 'bg-amber-950/70 border-amber-500/60 text-amber-100'
                      : 'bg-stone-950/90 border-stone-700 text-stone-200'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span className="font-medium">
                    {peer.playerName}
                    {peer.isLocal ? ' (Вы)' : ''}
                  </span>
                  {peerIsHost && (
                    <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                      <Crown className="w-3.5 h-3.5" />
                      Хост
                    </span>
                  )}
                  {isSpectator && (
                    <span className="inline-flex items-center gap-1 text-sky-300">
                      <Eye className="w-3.5 h-3.5" />
                      Зритель
                    </span>
                  )}
                  {isHost && !peer.isLocal && (
                    <button
                      type="button"
                      onClick={() => onTransferHost(peer.peerId)}
                      title={`Передать права хоста игроку ${peer.playerName}`}
                      className="cursor-pointer px-2 py-0.5 rounded-lg bg-stone-800 hover:bg-amber-500 hover:text-stone-950 text-amber-300 border border-stone-700 text-sm font-medium transition"
                    >
                      Передать хоста
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm font-mono bg-stone-950 px-2.5 py-1 rounded-lg border border-stone-800 text-amber-300">
              Seed: {combinedSeed.slice(0, 10)}…
            </span>
            <button
              type="button"
              onClick={() => mpManager.regenerateLocalSeed()}
              title="Обновить случайное зерно ГПСЧ"
              className="p-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-700"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* Shared Game Shelf inside the Room (with Spatial Reaction Bubbles!) */}
        <section className="bg-stone-900/90 border border-amber-700/40 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-amber-400" />
              <h2 className="text-lg sm:text-xl font-medium text-amber-100">
                Выбор игры в комнате
              </h2>
            </div>
            <span className="text-sm text-stone-400">
              Нажмите 💬 или удерживайте карточку, чтобы предложить игру с эмодзи-облачком
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {ALL_GAME_MANIFESTS.map((game) => {
              const isSelected = game.id === selectedManifest.id;
              const isPlayable = game.status === 'playable';
              const cardReactions = roomReactions.filter(
                (r) =>
                  r.anchor.scope === 'lobby-card' &&
                  r.anchor.targetId === game.id
              );

              return (
                <div
                  key={game.id}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setReactionTargetGameId(game.id);
                  }}
                  onPointerDown={() => {
                    longPressTimerRef.current = window.setTimeout(() => {
                      setReactionTargetGameId(game.id);
                    }, 480);
                  }}
                  onPointerUp={() => {
                    if (longPressTimerRef.current !== null) {
                      window.clearTimeout(longPressTimerRef.current);
                    }
                  }}
                  onPointerCancel={() => {
                    if (longPressTimerRef.current !== null) {
                      window.clearTimeout(longPressTimerRef.current);
                    }
                  }}
                  className={`relative rounded-2xl border p-3.5 transition flex flex-col justify-between gap-2.5 ${
                    isSelected
                      ? 'bg-amber-950/60 border-amber-400 ring-2 ring-amber-400/50 shadow-lg'
                      : isPlayable
                        ? 'bg-stone-950/85 hover:bg-stone-900 border-stone-800 hover:border-amber-500/60'
                        : 'bg-stone-950/50 border-stone-800/80 opacity-75'
                  }`}
                >
                  {/* Floating reaction bubbles attached directly to this game card */}
                  {cardReactions.map((r, idx) => (
                    <div
                      key={r.id}
                      style={{
                        left: `${35 + (idx % 3) * 20}%`,
                        top: `${16 + (idx % 2) * 14}%`,
                      }}
                      className="pointer-events-none absolute z-20 animate-reaction-bubble"
                    >
                      <div
                        className="bg-stone-950/95 border-2 rounded-2xl px-2.5 py-1 shadow-2xl flex items-center gap-1.5"
                        style={{ borderColor: r.colorHex }}
                      >
                        <span className="text-sm text-stone-400">{r.senderName}:</span>
                        <span
                          className={
                            r.kind === 'emoji'
                              ? 'text-xl leading-none'
                              : 'text-sm font-medium text-amber-100 whitespace-nowrap'
                          }
                        >
                          {r.content}
                        </span>
                      </div>
                    </div>
                  ))}

                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {game.coverImage ? (
                        <img
                          src={game.coverImage}
                          alt={game.titleRu}
                          className="w-10 h-10 rounded-xl object-cover border border-stone-600 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-stone-900 border border-stone-700 flex items-center justify-center shrink-0">
                          <Sparkles className="w-5 h-5" style={{ color: game.accentHex }} />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-base font-medium text-amber-100 truncate">
                          {game.titleRu}
                        </div>
                        <div className="text-sm text-stone-400">
                          {game.minPlayers === game.maxPlayers
                            ? `${game.minPlayers} игр.`
                            : `${game.minPlayers}–${game.maxPlayers} игр.`}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setReactionTargetGameId((prev) =>
                          prev === game.id ? null : game.id
                        );
                      }}
                      title="Отправить реакцию на эту игру"
                      className="cursor-pointer p-1.5 rounded-lg bg-stone-800 hover:bg-amber-500 hover:text-stone-950 text-amber-300 border border-stone-700 shrink-0"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                  </div>

                  {isHost ? (
                    <button
                      type="button"
                      disabled={!isPlayable}
                      onClick={() => onSelectGame(game.id)}
                      className={`w-full py-1.5 px-3 rounded-xl text-sm font-medium border flex items-center justify-center gap-1.5 transition ${
                        !isPlayable
                          ? 'bg-stone-950 border-stone-800 text-stone-500 cursor-not-allowed'
                          : isSelected
                            ? 'bg-amber-500 border-amber-400 text-stone-950'
                            : 'cursor-pointer bg-stone-800 hover:bg-stone-700 border-stone-700 text-stone-200'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Выбрано</span>
                        </>
                      ) : isPlayable ? (
                        <span>Выбрать</span>
                      ) : (
                        <span>Этап {game.releaseStage}</span>
                      )}
                    </button>
                  ) : (
                    <div
                      className={`w-full py-1.5 px-3 rounded-xl text-center text-sm font-medium border ${
                        isSelected
                          ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                          : 'bg-stone-950/70 border-stone-800 text-stone-400'
                      }`}
                    >
                      {isSelected
                        ? 'Выбрано хостом'
                        : isPlayable
                          ? 'Ожидание хоста'
                          : `Этап ${game.releaseStage}`}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Lobby Card Reaction Picker Modal */}
        {reactionTargetGameId && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setReactionTargetGameId(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-sm w-full bg-stone-900 border-2 border-amber-500/70 rounded-2xl p-4 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-base font-medium text-amber-200">
                  Реакция на игру «{getGameManifest(reactionTargetGameId)?.titleRu}»
                </span>
                <button
                  type="button"
                  onClick={() => setReactionTargetGameId(null)}
                  className="p-1 rounded-lg bg-stone-800 text-stone-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {LOBBY_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => sendCardReaction(reactionTargetGameId, 'emoji', em)}
                    className="h-10 rounded-xl bg-stone-950 hover:bg-amber-950 border border-stone-800 hover:border-amber-500 text-2xl flex items-center justify-center"
                  >
                    {em}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LOBBY_PHRASES.map((ph) => (
                  <button
                    key={ph}
                    type="button"
                    onClick={() => sendCardReaction(reactionTargetGameId, 'phrase', ph)}
                    className="px-3 py-1 rounded-lg bg-stone-800 hover:bg-amber-500 hover:text-stone-950 text-stone-100 text-sm font-medium border border-stone-700"
                  >
                    {ph}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendCardReaction(reactionTargetGameId, 'text', reactionText);
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  maxLength={60}
                  value={reactionText}
                  onChange={(e) => setReactionText(e.target.value)}
                  placeholder="Сообщение (до 60 симв.)"
                  className="flex-1 bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={!reactionText.trim()}
                  className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 font-medium"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Selected Game Setup inside Room: Players/Spectators + Game Config + Save/Start */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Players & Spectators Block (7 cols) */}
          <section className="lg:col-span-7 bg-stone-900/90 border border-amber-700/40 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-800">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-400" />
                <h3 className="text-lg font-medium text-amber-100">
                  Участники ({players.length} / {selectedManifest.maxPlayers})
                </h3>
              </div>
              {roomAutosave && isHost && (
                <button
                  type="button"
                  onClick={() => onResumeRoomAutosave(roomAutosave)}
                  className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium shadow transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    Продолжить автосохранение ({roomAutosave.moveHistory.length} х.)
                  </span>
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {players.map((p, idx) => {
                const aiMeta =
                  AI_PERSONALITIES.find((a) => a.id === p.aiPersonalityId) ||
                  AI_PERSONALITIES[0];
                const portraitMeta =
                  AI_PERSONALITIES.find((a) => a.id === p.portraitId) || AI_PERSONALITIES[0];
                const colorMeta = getPlayerColorMeta(p.color);
                const isMySlot = !p.isAI && p.ownerPeerId === mpManager.localPeer.peerId;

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
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!isHost}
                            onClick={() => {
                              if (!isHost) return;
                              if (!p.isAI) {
                                updatePlayer(idx, {
                                  isAI: true,
                                  name: aiMeta.nameRu,
                                  ownerPeerId: undefined,
                                });
                              } else {
                                updatePlayer(idx, {
                                  isAI: false,
                                  name: `Игрок ${idx + 1}`,
                                });
                              }
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-sm font-medium border ${
                              p.isAI
                                ? 'bg-purple-950/70 text-purple-200 border-purple-700/60'
                                : 'bg-sky-950/70 text-sky-200 border-sky-700/60'
                            }`}
                          >
                            {p.isAI ? <Bot className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                            <span>{p.isAI ? 'Бот ИИ' : 'Человек'}</span>
                          </button>

                          {!p.isAI && isHost && allRoomPeers.length > 0 && (
                            <select
                              value={p.ownerPeerId || ''}
                              onChange={(e) => {
                                const peerId = e.target.value || undefined;
                                const rp = allRoomPeers.find((r) => r.peerId === peerId);
                                updatePlayer(idx, {
                                  ownerPeerId: peerId,
                                  name: rp?.playerName || p.name,
                                });
                              }}
                              className="bg-stone-900 border border-stone-700 rounded-lg px-2 py-0.5 text-sm text-sky-200"
                            >
                              <option value="">Свободный слот</option>
                              {allRoomPeers.map((rp) => (
                                <option key={rp.peerId} value={rp.peerId}>
                                  {rp.playerName}
                                  {rp.isLocal ? ' (Вы)' : ''}
                                </option>
                              ))}
                            </select>
                          )}

                          {p.isAI && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-700/60 text-sm">
                              {toUiDifficultyLabel(p.aiDifficulty)}
                            </span>
                          )}

                          {isMySlot && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-700/60 text-sm font-medium">
                              Ваш слот
                            </span>
                          )}
                        </div>

                        {p.isAI ? (
                          <select
                            disabled={!isHost}
                            value={p.aiPersonalityId}
                            onChange={(e) => {
                              const newId = Number(e.target.value);
                              const chosen = AI_PERSONALITIES.find((a) => a.id === newId)!;
                              updatePlayer(idx, {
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
                              });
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
                            disabled={!isHost && !isMySlot}
                            value={p.name}
                            onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                            className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1 text-sm font-medium text-white w-full sm:w-52 disabled:opacity-75"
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
                              disabled={!isHost}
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
                      {isHost && players.length > selectedManifest.minPlayers && (
                        <button
                          type="button"
                          onClick={() => removePlayerSlot(idx)}
                          className="p-1.5 rounded-lg bg-stone-900 hover:bg-rose-950 text-stone-400 hover:text-rose-300 border border-stone-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {spectatorPeers.length > 0 && (
              <div className="bg-sky-950/40 border border-sky-700/40 rounded-xl p-3 text-sm text-sky-200 flex flex-wrap items-center gap-2">
                <Eye className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="font-medium">Зрители (видят партию и ставят реакции):</span>
                <span>{spectatorPeers.map((sp) => sp.playerName).join(', ')}</span>
              </div>
            )}

            {isHost && players.length < selectedManifest.maxPlayers && (
              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => addPlayerSlot(false)}
                  className="cursor-pointer flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-sky-200 border border-sky-700/40 text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  <span>Добавить человека</span>
                </button>
                <button
                  type="button"
                  onClick={() => addPlayerSlot(true)}
                  className="cursor-pointer flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-purple-200 border border-purple-700/40 text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  <span>Добавить бота (ИИ)</span>
                </button>
              </div>
            )}

            {/* Launch & Convert Controls */}
            <div className="pt-3 border-t border-stone-800 flex flex-wrap items-center justify-between gap-2">
              {isHost && (
                <button
                  type="button"
                  onClick={onOpenSaveManagerForRoom}
                  className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-amber-200 text-sm font-medium transition"
                >
                  <FolderOpen className="w-4 h-4 text-amber-400" />
                  <span>Загрузить сохранение в комнату</span>
                </button>
              )}

              {isHost ? (
                <button
                  type="button"
                  onClick={onStartRoomGame}
                  className="cursor-pointer ml-auto inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-medium text-base shadow-lg transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Начать «{selectedManifest.titleRu}»</span>
                </button>
              ) : (
                <div className="ml-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-950/80 border border-sky-600/50 text-sky-200 font-medium text-sm">
                  <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                  <span>Ожидание запуска от хоста…</span>
                </div>
              )}
            </div>
          </section>

          {/* Game-specific setup options (5 cols) */}
          <section className="lg:col-span-5 bg-stone-900/90 border border-amber-700/40 rounded-2xl p-4 sm:p-5 shadow-xl">
            {renderGameSetupOptions ? (
              renderGameSetupOptions({
                gameId: selectedManifest.id,
                config: gameConfig,
                onChangeConfig: onChangeGameConfig,
                readOnly: !isHost,
              })
            ) : (
              <div className="text-sm text-stone-400">
                Для этой игры используются стандартные настройки правил Clubhouse Classics.
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
